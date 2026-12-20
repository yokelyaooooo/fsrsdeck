import fs from "node:fs";
import path from "node:path";
import { createNewCardState } from "./fsrs.js";
import type {
  Flashcard,
  GraphCluster,
  GraphEdge,
  GraphNode,
  KnowledgeGraph,
  LintIssue,
  NoteRecord,
} from "./types.js";

export interface SourceNoteInput {
  filePath: string;
  content: string;
  track?: string;
}

export interface ParsedCorpus {
  notes: NoteRecord[];
  cards: Flashcard[];
  graph: KnowledgeGraph;
  lint: LintIssue[];
}

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "coverage",
  ".next",
]);

const LONG_ANSWER_CHARS = 520;
const LONG_ANSWER_WORDS = 90;

export function stableHash(input: string): string {
  // Deterministic 32-bit FNV-1a hex digest for stable localStorage keys & card IDs
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "") || "note";
}

function normalizeKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function stripInlineCodeAndFences(text: string): string {
  // Preserve line count while masking code blocks and inline code spans
  const maskedFences = text.replace(/```[\s\S]*?```/g, (block) =>
    block.replace(/[^\n]/g, " ")
  );
  return maskedFences.replace(/`[^`\n]*`/g, (span) => " ".repeat(span.length));
}

function parseFrontmatter(raw: string): {
  title?: string;
  tags: string[];
  track?: string;
  body: string;
  bodyStartLine: number;
} {
  const normalized = raw.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { tags: [], body: normalized, bodyStartLine: 1 };
  }
  const endIdx = normalized.indexOf("\n---\n", 4);
  const endIdxEof = endIdx === -1 && normalized.endsWith("\n---") ? normalized.length - 4 : -1;
  const closePos = endIdx !== -1 ? endIdx : endIdxEof;
  if (closePos === -1) {
    return { tags: [], body: normalized, bodyStartLine: 1 };
  }

  const block = normalized.slice(4, closePos);
  const body = endIdx !== -1 ? normalized.slice(endIdx + 5) : "";
  const bodyStartLine = block.split("\n").length + 3;

  let title: string | undefined;
  let track: string | undefined;
  const tags: string[] = [];
  let readingTagsList = false;

  for (const line of block.split("\n")) {
    const trimmed = line.trim();
    if (readingTagsList && trimmed.startsWith("- ")) {
      const tag = trimmed.slice(2).trim().replace(/^['"]|['"]$/g, "").replace(/^#/, "");
      if (tag) tags.push(tag.toLowerCase());
      continue;
    }
    readingTagsList = false;
    const match = trimmed.match(/^([A-Za-z_-]+)\s*:\s*(.*)$/);
    if (!match) continue;
    const key = (match[1] ?? "").toLowerCase();
    const val = (match[2] ?? "").trim().replace(/^['"]|['"]$/g, "");
    if (key === "title" && val) title = val;
    if ((key === "track" || key === "deck" || key === "topic") && val) track = val;
    if (key === "tags") {
      if (!val) {
        readingTagsList = true;
      } else if (val.startsWith("[") && val.endsWith("]")) {
        for (const item of val.slice(1, -1).split(",")) {
          const tag = item.trim().replace(/^['"]|['"]$/g, "").replace(/^#/, "");
          if (tag) tags.push(tag.toLowerCase());
        }
      } else {
        for (const item of val.split(/[,\s]+/)) {
          const tag = item.trim().replace(/^#/, "");
          if (tag) tags.push(tag.toLowerCase());
        }
      }
    }
  }

  return { title, tags: [...new Set(tags)], track, body, bodyStartLine };
}

function extractWikilinks(text: string): string[] {
  const safe = stripInlineCodeAndFences(text);
  const links: string[] = [];
  const regex = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(safe)) !== null) {
    const target = (m[1] ?? "").trim();
    if (target) links.push(target);
  }
  return links;
}

function extractTags(text: string): string[] {
  const safe = stripInlineCodeAndFences(text);
  const tags: string[] = [];
  for (const line of safe.split("\n")) {
    // Strip markdown heading markers at start of line
    const cleanLine = line.replace(/^\s{0,3}#{1,6}\s+/, "");
    const regex = /(^|[\s,;(])#([A-Za-z][A-Za-z0-9_/-]*)/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(cleanLine)) !== null) {
      const candidate = (m[2] ?? "").trim();
      // Ignore pure hex colors like #ff00aa or #fff
      if (/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(candidate)) continue;
      if (candidate.length >= 2) {
        tags.push(candidate.toLowerCase());
      }
    }
  }
  return [...new Set(tags)];
}

function wordCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function tokenizeForSimilarity(text: string): Set<string> {
  const clean = text
    .toLowerCase()
    .replace(/\{\{c\d+::([^}:]+)(?:::[^}]*)?\}\}/g, "$1")
    .replace(/==([^=]+)==/g, "$1")
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, "$2 $1")
    .replace(/[^\p{L}\p{N}\s]/gu, " ");
  const tokens = clean
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  return new Set(tokens);
}

function inferTrack(filePath: string, fmTrack?: string): string {
  if (fmTrack) return fmTrack;
  const normalized = filePath.replace(/\\/g, "/");
  const parts = normalized.split("/").filter(Boolean);
  if (parts.length > 1) {
    const dir = parts[parts.length - 2] ?? "General";
    return dir
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return "General";
}

function detectUnbalancedCloze(
  body: string,
  bodyStartLine: number,
  filePath: string,
  noteTitle: string
): LintIssue[] {
  const issues: LintIssue[] = [];
  const safe = stripInlineCodeAndFences(body);
  const lines = safe.split("\n");
  const rawLines = body.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const rawLine = rawLines[i] ?? "";
    const lineNo = bodyStartLine + i;

    // Check {{c1::... missing closing }}
    const opens = (line.match(/\{\{c\d+::/g) ?? []).length;
    const closedClozes = (line.match(/\{\{c\d+::[^{}]*?\}\}/g) ?? []).length;
    if (opens > closedClozes) {
      issues.push({
        id: `lint-${stableHash(`${filePath}:unbalanced:${lineNo}:open`)}`,
        rule: "unbalanced-cloze",
        severity: "error",
        message: `Unbalanced cloze deletion on line ${lineNo}: missing closing "}}".`,
        filePath,
        noteTitle,
        line: lineNo,
      });
    } else if (/\{\{c\d+::\s*(?:::[^}]*)?\}\}/.test(line)) {
      issues.push({
        id: `lint-${stableHash(`${filePath}:unbalanced:${lineNo}:empty`)}`,
        rule: "unbalanced-cloze",
        severity: "error",
        message: `Empty cloze deletion on line ${lineNo}.`,
        filePath,
        noteTitle,
        line: lineNo,
      });
    }

    // Check stray closing }} without opening {{ on same line when cloze-like
    const openBraces = (line.match(/\{\{/g) ?? []).length;
    const closeBraces = (line.match(/\}\}/g) ?? []).length;
    if (closeBraces > openBraces && rawLine.includes("}}")) {
      issues.push({
        id: `lint-${stableHash(`${filePath}:unbalanced:${lineNo}:close`)}`,
        rule: "unbalanced-cloze",
        severity: "error",
        message: `Unbalanced cloze delimiter on line ${lineNo}: extra "}}".`,
        filePath,
        noteTitle,
        line: lineNo,
      });
    }

    // Check odd number of == highlight markers (ignoring === / !== operators)
    const strippedOps = line.replace(/={3,}|!==|===/g, "   ");
    const highlightMarkers = strippedOps.match(/(?<![=!])==(?!=)/g) ?? [];
    if (highlightMarkers.length % 2 === 1) {
      issues.push({
        id: `lint-${stableHash(`${filePath}:unbalanced:${lineNo}:hl`)}`,
        rule: "unbalanced-cloze",
        severity: "error",
        message: `Unbalanced highlight cloze marker "==" on line ${lineNo}.`,
        filePath,
        noteTitle,
        line: lineNo,
      });
    }
  }
  return issues;
}

function makeCardId(filePath: string, type: Flashcard["type"], prompt: string, clozeIdx?: number): string {
  const key = `${filePath}|${type}|${normalizeKey(prompt)}|${clozeIdx ?? 0}`;
  return `card-${stableHash(key)}`;
}

function extractNoteAndCards(
  input: SourceNoteInput,
  nowMs: number
): { note: NoteRecord; cards: Flashcard[]; clozeLint: LintIssue[] } {
  const filePath = input.filePath.replace(/\\/g, "/");
  const fm = parseFrontmatter(input.content);
  const lines = fm.body.split("\n");
  const safeBody = stripInlineCodeAndFences(fm.body);
  const safeLines = safeBody.split("\n");

  const baseName = path.basename(filePath, path.extname(filePath));
  let h1Title: string | undefined;
  let inFence = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const h1 = line.match(/^#\s+(.+?)\s*$/);
    if (h1 && h1[1]) {
      h1Title = h1[1].trim();
      break;
    }
  }

  const title = fm.title || h1Title || baseName.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const noteId = `note-${slugify(baseName)}-${stableHash(filePath).slice(0, 6)}`;
  const track = inferTrack(filePath, input.track || fm.track);
  const wikilinks = extractWikilinks(fm.body);
  const bodyTags = extractTags(fm.body);
  const tags = [...new Set([...fm.tags, ...bodyTags])];
  const clozeLint = detectUnbalancedCloze(fm.body, fm.bodyStartLine, filePath, title);

  const cards: Flashcard[] = [];
  const seenCardIds = new Set<string>();
  const qaLineIndices = new Set<number>();

  const pushCard = (card: Flashcard) => {
    let uniqueId = card.id;
    let suffix = 2;
    while (seenCardIds.has(uniqueId)) {
      uniqueId = `${card.id}-${suffix}`;
      suffix += 1;
    }
    seenCardIds.add(uniqueId);
    cards.push({ ...card, id: uniqueId });
  };

  // 1) Parse Q: / A: cards (multiline answer supported)
  inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const qMatch = line.match(/^(?:[-*]\s+)?(?:\*\*)?Q:(?:\*\*)?\s+(.+?)\s*$/i);
    if (!qMatch || !qMatch[1]) continue;

    const qLineNo = fm.bodyStartLine + i;
    const question = qMatch[1].trim();
    qaLineIndices.add(i);

    let j = i + 1;
    // Allow at most one blank line between Q: and A:
    if (j < lines.length && (lines[j] ?? "").trim() === "") {
      j += 1;
    }
    const aMatch = (lines[j] ?? "").match(/^(?:[-*]\s+)?(?:\*\*)?A:(?:\*\*)?\s+(.+?)\s*$/i);
    if (!aMatch || !aMatch[1]) continue;

    qaLineIndices.add(j);
    const answerLines = [aMatch[1].trim()];
    let k = j + 1;
    let ansFence = false;
    while (k < lines.length) {
      const next = lines[k] ?? "";
      if (/^\s*```/.test(next)) {
        ansFence = !ansFence;
        answerLines.push(next);
        qaLineIndices.add(k);
        k += 1;
        continue;
      }
      if (!ansFence) {
        if (next.trim() === "") break;
        if (/^#{1,6}\s+/.test(next)) break;
        if (/^(?:[-*]\s+)?(?:\*\*)?Q:(?:\*\*)?\s+/i.test(next)) break;
      }
      answerLines.push(next.trimEnd());
      qaLineIndices.add(k);
      k += 1;
    }

    const answer = answerLines.join("\n").trim();
    pushCard({
      id: makeCardId(filePath, "qa", question),
      noteId,
      noteTitle: title,
      filePath,
      track,
      type: "qa",
      prompt: question,
      answer,
      tags: [...new Set([...tags, ...extractTags(question + " " + answer)])],
      wikilinks: [...new Set(extractWikilinks(question + " " + answer))],
      state: createNewCardState(nowMs),
      line: qLineNo,
    });
    i = k - 1;
  }

  // 2) Parse Cloze deletions ({{c1::answer}} / {{c1::answer::hint}} and ==highlight==)
  // Scan paragraph-by-paragraph outside fenced code blocks and Q/A answer lines
  inFence = false;
  let paraLines: string[] = [];
  let paraSafeLines: string[] = [];
  let paraStartIdx = 0;

  const flushParagraph = () => {
    if (paraLines.length === 0) return;
    const rawPara = paraLines.join("\n").trim();
    const safePara = paraSafeLines.join("\n").trim();
    const lineNo = fm.bodyStartLine + paraStartIdx;
    paraLines = [];
    paraSafeLines = [];

    if (!rawPara || /^#{1,6}\s+/.test(rawPara)) return;

    // Anki-style {{cN::answer(::hint)?}}
    const ankiRegex = /\{\{c(\d+)::([^{}:]+?)(?:::([^{}]*?))?\}\}/g;
    const ankiMatches: Array<{ index: number; answer: string; hint?: string; full: string }> = [];
    let m: RegExpExecArray | null;
    while ((m = ankiRegex.exec(safePara)) !== null) {
      const idx = Number(m[1] ?? "1");
      const ans = (m[2] ?? "").trim();
      const hint = m[3]?.trim() || undefined;
      if (ans) {
        ankiMatches.push({ index: idx, answer: ans, hint, full: m[0] });
      }
    }

    if (ankiMatches.length > 0) {
      const uniqueIndices = [...new Set(ankiMatches.map((item) => item.index))].sort((a, b) => a - b);
      for (const cIdx of uniqueIndices) {
        const targets = ankiMatches.filter((item) => item.index === cIdx);
        const primary = targets[0];
        if (!primary) continue;
        // Build prompt text replacing only this cloze index with blank placeholder, revealing other indices
        const promptText = rawPara.replace(
          /\{\{c(\d+)::([^{}:]+?)(?:::([^{}]*?))?\}\}/g,
          (_full, gIdx: string, gAns: string, gHint?: string) => {
            if (Number(gIdx) === cIdx) {
              return gHint?.trim() ? `[... · ${gHint.trim()}]` : "[...]";
            }
            return gAns.trim();
          }
        );
        const answerText = rawPara.replace(
          /\{\{c(\d+)::([^{}:]+?)(?:::([^{}]*?))?\}\}/g,
          (_full, _gIdx: string, gAns: string) => gAns.trim()
        );
        pushCard({
          id: makeCardId(filePath, "cloze", promptText, cIdx),
          noteId,
          noteTitle: title,
          filePath,
          track,
          type: "cloze",
          prompt: promptText,
          answer: answerText,
          cloze: {
            index: cIdx,
            answer: targets.map((t) => t.answer).join(" / "),
            hint: primary.hint,
            syntax: "anki",
          },
          tags: [...new Set([...tags, ...extractTags(rawPara)])],
          wikilinks: [...new Set(extractWikilinks(rawPara))],
          state: createNewCardState(nowMs),
          line: lineNo,
        });
      }
    }

    // Highlight-style ==term== (avoid matching operators === / !==)
    const hlRegex = /(?<![=!])==([^=\n]+?)==(?!=)/g;
    const hlTargets: string[] = [];
    let hm: RegExpExecArray | null;
    while ((hm = hlRegex.exec(safePara)) !== null) {
      const term = (hm[1] ?? "").trim();
      if (term) hlTargets.push(term);
    }

    if (hlTargets.length > 0) {
      const seenHl = new Set<string>();
      hlTargets.forEach((target, idx) => {
        const key = normalizeKey(target);
        if (seenHl.has(key)) return;
        seenHl.add(key);

        let replacedOnce = false;
        const promptText = rawPara.replace(
          /(?<![=!])==([^=\n]+?)==(?!=)/g,
          (_full, inner: string) => {
            if (!replacedOnce && normalizeKey(inner) === key) {
              replacedOnce = true;
              return "[...]";
            }
            return inner.trim();
          }
        );
        const answerText = rawPara.replace(
          /(?<![=!])==([^=\n]+?)==(?!=)/g,
          (_full, inner: string) => inner.trim()
        );

        pushCard({
          id: makeCardId(filePath, "cloze", promptText, 100 + idx),
          noteId,
          noteTitle: title,
          filePath,
          track,
          type: "cloze",
          prompt: promptText,
          answer: answerText,
          cloze: {
            index: idx + 1,
            answer: target,
            syntax: "highlight",
          },
          tags: [...new Set([...tags, ...extractTags(rawPara)])],
          wikilinks: [...new Set(extractWikilinks(rawPara))],
          state: createNewCardState(nowMs),
          line: lineNo,
        });
      });
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const safeLine = safeLines[i] ?? "";
    if (/^\s*```/.test(line)) {
      flushParagraph();
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (qaLineIndices.has(i) || line.trim() === "" || /^#{1,6}\s+/.test(line)) {
      flushParagraph();
      continue;
    }
    if (paraLines.length === 0) paraStartIdx = i;
    paraLines.push(line);
    paraSafeLines.push(safeLine);
  }
  flushParagraph();

  // 3) Parse Heading-to-body concept cards (## or ###)
  inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const hMatch = line.match(/^(#{2,3})\s+(.+?)\s*$/);
    if (!hMatch || !hMatch[2]) continue;

    const heading = hMatch[2].trim();
    const hLineNo = fm.bodyStartLine + i;
    const bodyLines: string[] = [];
    let hasQaOnly = true;
    let hasNonEmpty = false;
    let sectionFence = false;
    let j = i + 1;
    while (j < lines.length) {
      const next = lines[j] ?? "";
      if (/^\s*```/.test(next)) {
        sectionFence = !sectionFence;
        bodyLines.push(next);
        hasQaOnly = false;
        hasNonEmpty = true;
        j += 1;
        continue;
      }
      if (!sectionFence && /^#{1,3}\s+/.test(next)) break;
      if (next.trim() !== "") {
        hasNonEmpty = true;
        if (!qaLineIndices.has(j)) hasQaOnly = false;
      }
      bodyLines.push(next);
      j += 1;
    }

    const bodyText = bodyLines
      .join("\n")
      .trim()
      .replace(/\{\{c\d+::([^{}:]+?)(?:::([^{}]*?))?\}\}/g, "$1")
      .replace(/(?<![=!])==([^=\n]+?)==(?!=)/g, "$1");

    // Skip empty headings, headings purely containing Q/A pairs, or tiny tag-only lines
    const strippedBody = bodyText.replace(/(^|\s)#[A-Za-z][A-Za-z0-9_/-]*/g, "").trim();
    const skipHeadings = /^(notes|references|links|see also|related|quiz|flashcards|questions|q&a|summary|tags)$/i;
    if (
      !hasNonEmpty ||
      hasQaOnly ||
      skipHeadings.test(heading) ||
      strippedBody.length < 24 ||
      cards.some((c) => c.type === "cloze" && c.line >= hLineNo && c.line < fm.bodyStartLine + j && bodyLines.filter((l) => l.trim()).length <= 2)
    ) {
      i = j - 1;
      continue;
    }

    pushCard({
      id: makeCardId(filePath, "heading", heading),
      noteId,
      noteTitle: title,
      filePath,
      track,
      type: "heading",
      prompt: heading,
      answer: bodyText,
      tags: [...new Set([...tags, ...extractTags(bodyText)])],
      wikilinks: [...new Set(extractWikilinks(bodyText))],
      state: createNewCardState(nowMs),
      line: hLineNo,
    });

    i = j - 1;
  }

  const note: NoteRecord = {
    id: noteId,
    title,
    filePath,
    track,
    tags,
    wikilinks: [...new Set(wikilinks)],
    cardIds: cards.map((c) => c.id),
    wordCount: wordCount(fm.body),
  };

  return { note, cards, clozeLint };
}

function buildKnowledgeGraph(
  notes: readonly NoteRecord[],
  cards: readonly Flashcard[],
  nowMs: number
): KnowledgeGraph {
  const noteByKey = new Map<string, NoteRecord>();
  for (const note of notes) {
    noteByKey.set(normalizeKey(note.title), note);
    const base = path.basename(note.filePath, path.extname(note.filePath));
    noteByKey.set(normalizeKey(base), note);
    noteByKey.set(normalizeKey(note.id), note);
  }

  const nodeMap = new Map<string, GraphNode>();
  const cardsByNote = new Map<string, Flashcard[]>();
  for (const card of cards) {
    const bucket = cardsByNote.get(card.noteId) ?? [];
    bucket.push(card);
    cardsByNote.set(card.noteId, bucket);
  }

  for (const note of notes) {
    const noteCards = cardsByNote.get(note.id) ?? [];
    const dueCount = noteCards.filter((c) => c.state.dueMs <= nowMs).length;
    const masteryValues = noteCards.map((c) =>
      c.state.stability > 0 ? Math.min(1, Math.log10(c.state.stability + 1) / Math.log10(45)) : 0
    );
    const mastery =
      masteryValues.length > 0
        ? masteryValues.reduce((a, b) => a + b, 0) / masteryValues.length
        : 0;

    nodeMap.set(note.id, {
      id: note.id,
      label: note.title,
      noteId: note.id,
      track: note.track,
      kind: "note",
      tags: note.tags,
      cardCount: noteCards.length,
      dueCount,
      mastery: Number(mastery.toFixed(3)),
      inDegree: 0,
      outDegree: 0,
      degree: 0,
      centrality: 0,
      hubScore: 0,
      clusterId: 0,
      isOrphan: false,
      isPrerequisite: false,
    });
  }

  const edgeCounts = new Map<string, { source: string; target: string; weight: number }>();
  for (const note of notes) {
    for (const rawTarget of note.wikilinks) {
      const targetNote = noteByKey.get(normalizeKey(rawTarget));
      let targetId: string;
      if (targetNote) {
        if (targetNote.id === note.id) continue; // ignore self-loops
        targetId = targetNote.id;
      } else {
        targetId = `missing-${slugify(rawTarget)}`;
        if (!nodeMap.has(targetId)) {
          nodeMap.set(targetId, {
            id: targetId,
            label: rawTarget,
            track: "Unresolved",
            kind: "missing",
            tags: [],
            cardCount: 0,
            dueCount: 0,
            mastery: 0,
            inDegree: 0,
            outDegree: 0,
            degree: 0,
            centrality: 0,
            hubScore: 0,
            clusterId: 0,
            isOrphan: false,
            isPrerequisite: false,
          });
        }
      }
      const key = `${note.id}->${targetId}`;
      const existing = edgeCounts.get(key);
      if (existing) {
        existing.weight += 1;
      } else {
        edgeCounts.set(key, { source: note.id, target: targetId, weight: 1 });
      }
    }
  }

  const edges: GraphEdge[] = [...edgeCounts.values()].map((e) => ({
    ...e,
    kind: "wikilink",
    reciprocal: edgeCounts.has(`${e.target}->${e.source}`),
  }));

  for (const edge of edges) {
    const src = nodeMap.get(edge.source);
    const tgt = nodeMap.get(edge.target);
    if (src) src.outDegree += 1;
    if (tgt) tgt.inDegree += 1;
  }

  const nodes = [...nodeMap.values()];
  let maxDegree = 1;
  for (const n of nodes) {
    n.degree = n.inDegree + n.outDegree;
    if (n.degree > maxDegree) maxDegree = n.degree;
    n.isOrphan = n.kind === "note" && n.inDegree === 0 && n.outDegree === 0;
  }

  // Iterative PageRank centrality (damping = 0.85, 24 iterations)
  const N = nodes.length;
  const pr = new Map<string, number>();
  const outMap = new Map<string, string[]>();
  for (const n of nodes) {
    pr.set(n.id, 1 / Math.max(1, N));
    outMap.set(n.id, []);
  }
  for (const e of edges) {
    const list = outMap.get(e.source);
    if (list) list.push(e.target);
  }
  const damping = 0.85;
  for (let iter = 0; iter < 24; iter++) {
    const nextPr = new Map<string, number>();
    let sinkMass = 0;
    for (const n of nodes) {
      if ((outMap.get(n.id)?.length ?? 0) === 0) {
        sinkMass += pr.get(n.id) ?? 0;
      }
    }
    const base = (1 - damping) / Math.max(1, N) + (damping * sinkMass) / Math.max(1, N);
    for (const n of nodes) nextPr.set(n.id, base);
    for (const e of edges) {
      const srcDeg = outMap.get(e.source)?.length ?? 0;
      if (srcDeg > 0) {
        nextPr.set(
          e.target,
          (nextPr.get(e.target) ?? 0) + (damping * (pr.get(e.source) ?? 0)) / srcDeg
        );
      }
    }
    for (const [k, v] of nextPr.entries()) pr.set(k, v);
  }

  let maxPr = 0.0001;
  for (const v of pr.values()) if (v > maxPr) maxPr = v;
  for (const n of nodes) {
    n.centrality = Number(((pr.get(n.id) ?? 0) / maxPr).toFixed(3));
    n.hubScore = Number((n.degree / maxDegree).toFixed(3));
    // Foundational nodes are heavily referenced or link outward as hubs
    n.isPrerequisite = n.kind === "note" && n.inDegree >= 2 && n.inDegree >= n.outDegree;
  }

  // Weakly connected components -> clusters
  const adj = new Map<string, Set<string>>();
  for (const n of nodes) adj.set(n.id, new Set());
  for (const e of edges) {
    adj.get(e.source)?.add(e.target);
    adj.get(e.target)?.add(e.source);
  }
  const visited = new Set<string>();
  const clusters: GraphCluster[] = [];
  let clusterId = 0;
  for (const n of nodes) {
    if (visited.has(n.id)) continue;
    const queue = [n.id];
    visited.add(n.id);
    const members: GraphNode[] = [];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      const node = nodeMap.get(curr);
      if (node) {
        node.clusterId = clusterId;
        members.push(node);
      }
      for (const nbr of adj.get(curr) ?? []) {
        if (!visited.has(nbr)) {
          visited.add(nbr);
          queue.push(nbr);
        }
      }
    }
    members.sort((a, b) => b.centrality - a.centrality || b.degree - a.degree);
    const leader = members[0];
    clusters.push({
      id: clusterId,
      label: leader ? leader.label : `Cluster ${clusterId + 1}`,
      track: leader?.track ?? "General",
      nodeIds: members.map((m) => m.id),
      size: members.length,
    });
    clusterId += 1;
  }

  // Detect directed cycles via DFS coloring (0=unvisited, 1=active, 2=done)
  const color = new Map<string, number>();
  let cycleCount = 0;
  const dfs = (id: string) => {
    color.set(id, 1);
    for (const next of outMap.get(id) ?? []) {
      const c = color.get(next) ?? 0;
      if (c === 1) cycleCount += 1;
      else if (c === 0) dfs(next);
    }
    color.set(id, 2);
  };
  for (const n of nodes) {
    if ((color.get(n.id) ?? 0) === 0) dfs(n.id);
  }

  const hubRanking = [...nodes]
    .filter((n) => n.kind === "note")
    .sort((a, b) => b.centrality - a.centrality || b.degree - a.degree)
    .map((n) => n.id);

  const prerequisites = [...nodes]
    .filter((n) => n.isPrerequisite)
    .sort((a, b) => b.inDegree - a.inDegree || b.centrality - a.centrality)
    .map((n) => n.id);

  return {
    nodes,
    edges,
    clusters,
    orphanNodeIds: nodes.filter((n) => n.isOrphan).map((n) => n.id),
    missingNodeIds: nodes.filter((n) => n.kind === "missing").map((n) => n.id),
    prerequisites,
    cycleCount,
    hubRanking,
  };
}

export function lintCorpus(
  notes: readonly NoteRecord[],
  cards: readonly Flashcard[],
  graph: KnowledgeGraph,
  clozeLint: readonly LintIssue[]
): LintIssue[] {
  const issues: LintIssue[] = [...clozeLint];
  const noteById = new Map(notes.map((n) => [n.id, n]));
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));

  // 1) Too-long answers
  for (const card of cards) {
    const wc = wordCount(card.answer);
    if (card.answer.length > LONG_ANSWER_CHARS || wc > LONG_ANSWER_WORDS) {
      issues.push({
        id: `lint-${stableHash(`${card.id}:long`)}`,
        rule: "too-long-answer",
        severity: "warn",
        message: `Answer is lengthy (${wc} words, ${card.answer.length} chars) — consider splitting into atomic cards.`,
        filePath: card.filePath,
        noteTitle: card.noteTitle,
        cardId: card.id,
        line: card.line,
      });
    }
  }

  // 2) Duplicate & near-duplicate card prompts
  const exactPrompt = new Map<string, Flashcard>();
  const cardTokens = cards.map((c) => ({ card: c, tokens: tokenizeForSimilarity(c.prompt) }));

  for (const card of cards) {
    const key = normalizeKey(card.prompt);
    const existing = exactPrompt.get(key);
    if (existing) {
      issues.push({
        id: `lint-${stableHash(`${existing.id}:${card.id}:dup`)}`,
        rule: "duplicate-card",
        severity: "warn",
        message: `Duplicate card prompt also found in "${existing.noteTitle}" (line ${existing.line}).`,
        filePath: card.filePath,
        noteTitle: card.noteTitle,
        cardId: card.id,
        line: card.line,
      });
    } else {
      exactPrompt.set(key, card);
    }
  }

  const flaggedNearPairs = new Set<string>();
  for (let i = 0; i < cardTokens.length; i++) {
    const a = cardTokens[i]!;
    if (a.tokens.size < 4) continue;
    for (let j = i + 1; j < cardTokens.length; j++) {
      const b = cardTokens[j]!;
      if (b.tokens.size < 4) continue;
      if (normalizeKey(a.card.prompt) === normalizeKey(b.card.prompt)) continue;
      let intersect = 0;
      for (const tok of a.tokens) {
        if (b.tokens.has(tok)) intersect += 1;
      }
      const union = a.tokens.size + b.tokens.size - intersect;
      const jaccard = union > 0 ? intersect / union : 0;
      if (jaccard >= 0.85) {
        const pairKey = [a.card.id, b.card.id].sort().join(":");
        if (!flaggedNearPairs.has(pairKey)) {
          flaggedNearPairs.add(pairKey);
          issues.push({
            id: `lint-${stableHash(`${pairKey}:neardup`)}`,
            rule: "duplicate-card",
            severity: "info",
            message: `Near-duplicate prompt (${Math.round(jaccard * 100)}% overlap) with "${a.card.noteTitle}" (line ${a.card.line}).`,
            filePath: b.card.filePath,
            noteTitle: b.card.noteTitle,
            cardId: b.card.id,
            line: b.card.line,
          });
        }
      }
    }
  }

  // 3) Unresolved links & missing backlinks
  for (const edge of graph.edges) {
    const srcNote = noteById.get(edge.source);
    const tgtNode = nodeById.get(edge.target);
    if (!srcNote || !tgtNode) continue;

    if (tgtNode.kind === "missing") {
      issues.push({
        id: `lint-${stableHash(`${edge.source}:${edge.target}:missing`)}`,
        rule: "unresolved-link",
        severity: "warn",
        message: `Unresolved wikilink [[${tgtNode.label}]] — no matching note exists.`,
        filePath: srcNote.filePath,
        noteTitle: srcNote.title,
      });
    } else if (!edge.reciprocal) {
      issues.push({
        id: `lint-${stableHash(`${edge.source}:${edge.target}:backlink`)}`,
        rule: "missing-backlink",
        severity: "info",
        message: `One-way link to [[${tgtNode.label}]] — consider adding a reciprocal backlink from "${tgtNode.label}".`,
        filePath: srcNote.filePath,
        noteTitle: srcNote.title,
      });
    }
  }

  // 4) Orphan notes
  for (const orphanId of graph.orphanNodeIds) {
    const note = noteById.get(orphanId);
    if (!note) continue;
    issues.push({
      id: `lint-${stableHash(`${orphanId}:orphan`)}`,
      rule: "orphan-note",
      severity: "info",
      message: `Orphan note "${note.title}" has no incoming or outgoing [[wikilinks]].`,
      filePath: note.filePath,
      noteTitle: note.title,
    });
  }

  const order: Record<LintIssue["severity"], number> = { error: 0, warn: 1, info: 2 };
  return issues.sort((a, b) => order[a.severity] - order[b.severity] || a.filePath.localeCompare(b.filePath));
}

export function parseStudyNotes(
  inputs: readonly SourceNoteInput[],
  nowMs: number = Date.now()
): ParsedCorpus {
  const notes: NoteRecord[] = [];
  const cards: Flashcard[] = [];
  const clozeLint: LintIssue[] = [];

  for (const input of inputs) {
    const parsed = extractNoteAndCards(input, nowMs);
    notes.push(parsed.note);
    cards.push(...parsed.cards);
    clozeLint.push(...parsed.clozeLint);
  }

  const graph = buildKnowledgeGraph(notes, cards, nowMs);
  const lint = lintCorpus(notes, cards, graph, clozeLint);
  return { notes, cards, graph, lint };
}

export function collectMarkdownFiles(dirPath: string): string[] {
  const absRoot = path.resolve(dirPath);
  const stat = fs.statSync(absRoot);
  if (stat.isFile()) {
    return /\.(md|markdown)$/i.test(absRoot) ? [absRoot] : [];
  }

  const files: string[] = [];
  const walk = (curr: string) => {
    const entries = fs.readdirSync(curr, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;
      const full = path.join(curr, entry.name);
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name)) walk(full);
      } else if (entry.isFile() && /\.(md|markdown)$/i.test(entry.name)) {
        files.push(full);
      }
    }
  };
  walk(absRoot);
  return files.sort((a, b) => a.localeCompare(b));
}

export function loadDirectoryCorpus(dirPath: string, nowMs: number = Date.now()): ParsedCorpus {
  const absRoot = path.resolve(dirPath);
  const stat = fs.statSync(absRoot);
  const baseDir = stat.isFile() ? path.dirname(absRoot) : absRoot;
  const files = collectMarkdownFiles(absRoot);

  const inputs: SourceNoteInput[] = files.map((file) => ({
    filePath: path.relative(baseDir, file).replace(/\\/g, "/"),
    content: fs.readFileSync(file, "utf8"),
  }));

  return parseStudyNotes(inputs, nowMs);
}
