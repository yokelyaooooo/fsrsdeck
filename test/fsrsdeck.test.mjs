import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  buildForgettingCurve,
  compareRetentionTargets,
  createDemoDeck,
  createNewCardState,
  DEFAULT_FSRS_CONFIG,
  escapeJsonForScript,
  forecastWorkload,
  formatInterval,
  initialDifficulty,
  initialStability,
  intervalFromStability,
  MS_PER_DAY,
  parseStudyNotes,
  previewRatings,
  renderAnkiTsv,
  renderBadgeSvg,
  renderHeroSvg,
  renderHtmlStudio,
  retrievability,
  scheduleCard,
  simulateRetention,
} from "../dist/index.js";

const CLI_PATH = path.resolve(process.cwd(), "dist/cli.js");
const FIXED_NOW = Date.UTC(2026, 11, 20, 12, 0, 0);

test("FSRS retrievability satisfies R(0, S)=1, R(S, S)=0.9, and decays monotonically", () => {
  const s = 12.5;
  assert.equal(retrievability(0, s), 1);
  assert.ok(Math.abs(retrievability(s, s) - 0.9) < 1e-6, "R(S, S) must equal 0.9");

  let prev = retrievability(0, s);
  for (const t of [0.5, 1, 3, 7, 12.5, 25, 60, 180]) {
    const cur = retrievability(t, s);
    assert.ok(cur < prev, `R(${t}) should be strictly < R(prev)`);
    assert.ok(cur > 0 && cur <= 1);
    prev = cur;
  }

  const iv90 = intervalFromStability(s, 0.9);
  assert.ok(Math.abs(iv90 - s) < 1e-6, "intervalFromStability(S, 0.9) === S");
  const iv95 = intervalFromStability(s, 0.95);
  const iv80 = intervalFromStability(s, 0.8);
  assert.ok(iv95 < iv90 && iv90 < iv80, "higher retention target must shorten intervals");
});

test("FSRS scheduling increases stability on Good/Easy, drops on Again, and orders intervals", () => {
  const fresh = createNewCardState(FIXED_NOW);
  const pNew = previewRatings(fresh, FIXED_NOW, DEFAULT_FSRS_CONFIG);

  assert.ok(pNew[1].state.stability < pNew[2].state.stability);
  assert.ok(pNew[2].state.stability < pNew[3].state.stability);
  assert.ok(pNew[3].state.stability < pNew[4].state.stability);
  assert.ok(pNew[1].intervalDays < pNew[2].intervalDays);
  assert.ok(pNew[2].intervalDays < pNew[3].intervalDays);
  assert.ok(pNew[3].intervalDays < pNew[4].intervalDays);

  // Check difficulty bounds and monotonic ordering (Easy easier than Again)
  assert.ok(initialDifficulty(4) < initialDifficulty(1));
  assert.ok(initialStability(4) > initialStability(1));

  // Advance a mature review card at due date
  const learned = pNew[3].state;
  const dueNow = learned.dueMs;
  const pRev = previewRatings(learned, dueNow, DEFAULT_FSRS_CONFIG);

  assert.ok(
    pRev[3].state.stability > learned.stability,
    "Good on due card must increase stability"
  );
  assert.ok(
    pRev[4].state.stability > pRev[3].state.stability,
    "Easy must yield higher stability than Good"
  );
  assert.ok(
    pRev[1].state.stability < learned.stability,
    "Again on mature card must drop stability"
  );
  assert.equal(pRev[1].state.lapses, learned.lapses + 1, "Again must increment lapses");
  assert.ok(
    pRev[1].intervalDays < pRev[2].intervalDays &&
      pRev[2].intervalDays < pRev[3].intervalDays &&
      pRev[3].intervalDays < pRev[4].intervalDays,
    "Intervals must order Again < Hard < Good < Easy"
  );

  // Ensure difficulty stays clamped in [1, 10] after repeated extremes
  let state = fresh;
  for (let i = 0; i < 20; i++) {
    state = scheduleCard(state, 1, FIXED_NOW + i * MS_PER_DAY).state;
    assert.ok(state.difficulty >= 1 && state.difficulty <= 10);
  }
  for (let i = 0; i < 20; i++) {
    state = scheduleCard(state, 4, FIXED_NOW + (20 + i) * MS_PER_DAY).state;
    assert.ok(state.difficulty >= 1 && state.difficulty <= 10);
  }
});

test("FSRS forgetting curve, interval formatting, forecast, and retention simulation", () => {
  assert.equal(formatInterval(0), "now");
  assert.equal(formatInterval(10 / 1440), "10m");
  assert.equal(formatInterval(0.5), "12h");
  assert.equal(formatInterval(4), "4d");
  assert.equal(formatInterval(60), "2mo");
  assert.equal(formatInterval(400), "1.1y");

  const curve = buildForgettingCurve(10, 30, 30);
  assert.equal(curve.length, 31);
  assert.equal(curve[0].retrievability, 1);
  assert.ok(curve[30].retrievability < curve[10].retrievability);

  const demo = createDemoDeck(FIXED_NOW);
  const fc = forecastWorkload(demo.cards, 14, FIXED_NOW);
  assert.equal(fc.length, 14);
  assert.ok(fc[13].cumulativeDue >= fc[0].cumulativeDue);

  const simLow = simulateRetention(demo.cards, 0.8, 30, FIXED_NOW);
  const simHigh = simulateRetention(demo.cards, 0.95, 30, FIXED_NOW);
  assert.ok(simHigh.steadyStateRetention > simLow.steadyStateRetention);
  assert.ok(simHigh.avgReviewsPerDay >= simLow.avgReviewsPerDay);
  assert.equal(compareRetentionTargets(demo.cards, [0.8, 0.9, 0.95], 30, FIXED_NOW).length, 3);
});

test("Markdown parser extracts Q/A, heading, cloze, wikilinks, tags, and ignores code blocks", () => {
  const corpus = parseStudyNotes(
    [
      {
        filePath: "systems/alpha.md",
        content: `---
title: Alpha Note
tags: [systems, theory]
---

# Alpha Note

Intro links to [[Beta Note|Beta]] and [[Ghost Topic#Section]]. #core-concept #ff00aa

\`\`\`md
Q: Fake question inside code block?
A: Should be ignored.
{{c1::fake_cloze}} [[Fake Link]] #not_a_tag
\`\`\`

Also inline \`{{c1::inline_fake}}\` and \`[[Inline Fake]]\` stay ignored.

Anki cloze uses {{c1::quorum::majority}} and ==highlight term== together.

Q: What is consensus?
A: Agreement among replicas on a single ordered log.
Even across continuation lines.

## Safety Invariant
No two nodes may ever decide conflicting values for the same log index position in a term.
`,
      },
      {
        filePath: "systems/beta.md",
        content: `---
title: Beta Note
tags: [systems]
---

# Beta Note

Q: Who links to Beta?
A: Alpha Note references Beta, and Beta links back to [[Alpha Note]].
`,
      },
      {
        filePath: "misc/orphan.md",
        content: `# Lonely Note

Q: Why am I an orphan?
A: Because no wikilinks enter or exit this note.
`,
      },
    ],
    FIXED_NOW
  );

  assert.equal(corpus.notes.length, 3);

  const qaCards = corpus.cards.filter((c) => c.type === "qa");
  const clozeCards = corpus.cards.filter((c) => c.type === "cloze");
  const headingCards = corpus.cards.filter((c) => c.type === "heading");

  assert.ok(qaCards.some((c) => c.prompt === "What is consensus?" && c.answer.includes("continuation lines")));
  assert.ok(!qaCards.some((c) => c.prompt.includes("Fake question")));
  assert.ok(clozeCards.some((c) => c.cloze?.answer === "quorum" && c.cloze?.hint === "majority"));
  assert.ok(clozeCards.some((c) => c.cloze?.answer === "highlight term" && c.cloze?.syntax === "highlight"));
  assert.ok(!clozeCards.some((c) => c.cloze?.answer.includes("fake_cloze") || c.cloze?.answer.includes("inline_fake")));
  assert.ok(headingCards.some((c) => c.prompt === "Safety Invariant"));

  const alphaNote = corpus.notes.find((n) => n.title === "Alpha Note");
  assert.ok(alphaNote);
  assert.ok(alphaNote.tags.includes("core-concept"));
  assert.ok(!alphaNote.tags.includes("ff00aa"), "hex color must not be parsed as tag");
  assert.ok(!alphaNote.tags.includes("not_a_tag"), "tag inside code block must be ignored");
  assert.deepEqual(alphaNote.wikilinks.sort(), ["Beta Note", "Ghost Topic"]);

  // Directed graph assertions
  assert.equal(corpus.graph.orphanNodeIds.length, 1);
  assert.equal(corpus.graph.missingNodeIds.length, 1);
  const reciprocal = corpus.graph.edges.filter((e) => e.reciprocal);
  assert.equal(reciprocal.length, 2, "Alpha <-> Beta edge pair must be marked reciprocal");
  assert.ok(corpus.graph.hubRanking.length >= 2);
});

test("Deck linter detects too-long answer, duplicate card, unbalanced cloze, missing backlink, unresolved link, and orphan", () => {
  const longText = "word ".repeat(110).trim();
  const corpus = parseStudyNotes(
    [
      {
        filePath: "a.md",
        content: `# Note A

Unclosed cloze {{c1::broken start here.
Unbalanced highlight ==missing end

Q: Exact duplicate?
A: First answer.

Q: Verbose question?
A: ${longText}

Links to [[Note B]] and [[Does Not Exist]].
`,
      },
      {
        filePath: "b.md",
        content: `# Note B

Q: Exact duplicate?
A: Second answer.

Empty cloze {{c1::}} here.
`,
      },
      {
        filePath: "c.md",
        content: `# Note C

Q: Isolated card?
A: Yes, completely disconnected.
`,
      },
    ],
    FIXED_NOW
  );

  const rules = new Set(corpus.lint.map((l) => l.rule));
  assert.ok(rules.has("unbalanced-cloze"), "must catch unbalanced/empty cloze");
  assert.ok(rules.has("duplicate-card"), "must catch duplicate prompt");
  assert.ok(rules.has("too-long-answer"), "must catch overly long answer");
  assert.ok(rules.has("unresolved-link"), "must catch missing wikilink target");
  assert.ok(rules.has("missing-backlink"), "must catch one-way wikilink");
  assert.ok(rules.has("orphan-note"), "must catch orphan note");
});

test("HTML studio neutralizes XSS payloads, escapes line separators, and passes new Function() syntax check", () => {
  const xssPayload = `</script><script>alert(1)</script><img src=x onerror=alert(2)>\u2028\u2029`;
  const corpus = parseStudyNotes(
    [
      {
        filePath: "xss.md",
        content: `# Title ${xssPayload}

Q: Test ${xssPayload}?
A: Answer ${xssPayload} with {{c1::ok}}.
`,
      },
    ],
    FIXED_NOW
  );

  const escapedJson = escapeJsonForScript({ payload: xssPayload });
  assert.ok(!escapedJson.includes("</script>"));
  assert.ok(!escapedJson.includes("\u2028"));
  assert.ok(!escapedJson.includes("\u2029"));
  assert.ok(escapedJson.includes("\\u003c/script\\u003e"));

  const demo = createDemoDeck(FIXED_NOW);
  const deckWithXss = {
    ...demo,
    title: `XSS Test ${xssPayload}`,
    cards: [...demo.cards, ...corpus.cards],
  };

  const html = renderHtmlStudio(deckWithXss);
  assert.ok(!html.includes("<script>alert(1)</script>"), "raw XSS script must never appear");
  assert.ok(!html.includes("</script><script>"), "closing script breakout must be escaped");
  assert.ok(!html.includes("\u2028") && !html.includes("\u2029"));

  // Extract inline application script and verify valid JS syntax
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 2, "expected 1 JSON data script + 1 inline app script");
  const jsonText = scripts[0][1];
  const appScript = scripts[1][1];

  const parsedEmbedded = JSON.parse(jsonText);
  assert.ok(parsedEmbedded.title.includes("</script>"), "JSON data round-trips intact");
  assert.doesNotThrow(() => new Function(appScript), "inline <script> must parse with zero syntax errors");
});

test("SVG hero, badge, and Anki TSV exporters produce valid well-formed output", () => {
  const demo = createDemoDeck(FIXED_NOW);
  const hero = renderHeroSvg(demo);
  assert.ok(hero.startsWith("<?xml version=\"1.0\""));
  assert.ok(hero.includes('viewBox="0 0 1200 630"'));
  assert.ok(hero.includes("fsrsdeck"));
  assert.ok(hero.includes("FORGETTING CURVE"));
  assert.ok(hero.includes("KNOWLEDGE GRAPH"));
  assert.ok(!hero.includes("NaN") && !hero.includes("undefined"));

  const badge = renderBadgeSvg(demo);
  assert.ok(badge.includes("<svg"));
  assert.ok(badge.includes("fsrsdeck"));
  assert.ok(badge.includes("cards"));

  const tsv = renderAnkiTsv(demo);
  const lines = tsv.trimEnd().split("\n");
  assert.equal(lines[0], "#separator:tab");
  assert.equal(lines[1], "#html:true");
  assert.equal(lines[3], "#tags column:4");
  const dataLines = lines.slice(4);
  assert.equal(dataLines.length, demo.cards.length);
  for (const row of dataLines) {
    assert.equal(row.split("\t").length, 4, "every Anki TSV row must have 4 tab-separated columns");
  }
});

test("CLI end-to-end works for --version, --help, --demo outputs, and --lint exit codes", () => {
  const version = execFileSync(process.execPath, [CLI_PATH, "--version"], { encoding: "utf8" }).trim();
  assert.equal(version, "0.1.0");

  const help = execFileSync(process.execPath, [CLI_PATH, "--help"], { encoding: "utf8" });
  assert.ok(help.includes("--demo") && help.includes("--anki") && help.includes("--lint"));

  const jsonOut = execFileSync(process.execPath, [CLI_PATH, "--demo", "--json"], { encoding: "utf8" });
  const parsed = JSON.parse(jsonOut);
  assert.equal(parsed.isDemo, true);
  assert.ok(parsed.cards.length >= 25);
  assert.ok(parsed.graph.edges.length >= 10);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fsrsdeck-cli-"));
  try {
    const htmlPath = path.join(tmpDir, "studio.html");
    const svgPath = path.join(tmpDir, "hero.svg");
    const badgePath = path.join(tmpDir, "badge.svg");
    const ankiPath = path.join(tmpDir, "deck.tsv");

    const summary = execFileSync(
      process.execPath,
      [CLI_PATH, "--demo", "--no-color", "--html", htmlPath, "--svg", svgPath, "--badge", badgePath, "--anki", ankiPath],
      { encoding: "utf8" }
    );
    assert.ok(summary.includes("fsrsdeck"));
    assert.ok(fs.statSync(htmlPath).size > 20_000);
    assert.ok(fs.readFileSync(svgPath, "utf8").includes("1200"));
    assert.ok(fs.readFileSync(badgePath, "utf8").includes("fsrsdeck"));
    assert.ok(fs.readFileSync(ankiPath, "utf8").includes("#separator:tab"));

    // Clean real notes dir should exit 0 under --lint
    const cleanDir = path.join(tmpDir, "clean-notes");
    fs.mkdirSync(cleanDir);
    fs.writeFileSync(path.join(cleanDir, "one.md"), "# One\n\nQ: Question?\nA: Answer.\n");
    const cleanLint = execFileSync(process.execPath, [CLI_PATH, cleanDir, "--lint", "--no-color"], {
      encoding: "utf8",
    });
    assert.ok(cleanLint.includes("0 error(s)"));

    // Broken cloze note should exit 1 under --lint
    const badDir = path.join(tmpDir, "bad-notes");
    fs.mkdirSync(badDir);
    fs.writeFileSync(path.join(badDir, "bad.md"), "# Bad\n\nBroken {{c1::oops\n");
    assert.throws(
      () => execFileSync(process.execPath, [CLI_PATH, badDir, "--lint", "--no-color"], { encoding: "utf8" }),
      (err) => err.status === 1
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
