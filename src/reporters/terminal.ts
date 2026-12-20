import type { StudyDeck } from "../types.js";

function useColors(noColor?: boolean): boolean {
  if (noColor) return false;
  if (process.env.NO_COLOR) return false;
  return Boolean(process.stdout.isTTY);
}

function paint(text: string, code: string, enabled: boolean): string {
  return enabled ? `\x1b[${code}m${text}\x1b[0m` : text;
}

const SPARK_BLOCKS = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"];

function sparkline(values: readonly number[]): string {
  if (values.length === 0) return "";
  const max = Math.max(1, ...values);
  return values
    .map((v) => {
      if (v <= 0) return "·";
      const idx = Math.min(
        SPARK_BLOCKS.length - 1,
        Math.floor((v / max) * (SPARK_BLOCKS.length - 1))
      );
      return SPARK_BLOCKS[idx] ?? "▁";
    })
    .join("");
}

export function renderTerminalSummary(
  deck: StudyDeck,
  options?: { noColor?: boolean }
): string {
  const c = useColors(options?.noColor);
  const { stats, graph, lint, forecast30d } = deck;
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));

  const lines: string[] = [];
  lines.push("");
  lines.push(
    `${paint("fsrsdeck", "1;31", c)} ${paint("·", "2", c)} ${paint(deck.title, "1", c)}`
  );
  lines.push(paint("─".repeat(62), "2", c));
  lines.push(
    `Source       ${deck.sourceDir}`
  );
  lines.push(
    `Corpus       ${paint(String(stats.totalNotes), "1", c)} notes · ${paint(String(stats.totalCards), "1", c)} cards (Q&A ${stats.cardsByType.qa}, Heading ${stats.cardsByType.heading}, Cloze ${stats.cardsByType.cloze})`
  );
  lines.push(
    `Queue        ${paint(String(stats.dueTodayCount), "33;1", c)} due today · ${stats.newCount} new · ${stats.reviewCount} review · ${stats.masteredCount} mastered`
  );
  lines.push(
    `FSRS-5       R₃₀=${paint(`${Math.round(stats.retentionRate30d * 100)}%`, "32;1", c)} · target=${Math.round(deck.config.requestRetention * 100)}% · avg S=${stats.avgStability.toFixed(1)}d · avg D=${stats.avgDifficulty.toFixed(1)} · streak=${stats.streakDays}d`
  );

  const forecast14 = forecast30d.slice(0, 14).map((d) => d.dueCount);
  lines.push(
    `14d Forecast ${paint(sparkline(forecast14), "36", c)}  (max ${Math.max(0, ...forecast14)}/day)`
  );

  lines.push("");
  lines.push(paint("Knowledge Graph", "1", c));
  lines.push(
    `  Nodes ${stats.totalNotes} (+${graph.missingNodeIds.length} unresolved) · Edges ${graph.edges.length} · Clusters ${graph.clusters.length} · Orphans ${graph.orphanNodeIds.length} · Cycles ${graph.cycleCount}`
  );
  const topHubs = graph.hubRanking
    .slice(0, 5)
    .map((id) => nodeById.get(id))
    .filter((n): n is NonNullable<typeof n> => Boolean(n));
  if (topHubs.length > 0) {
    lines.push(
      `  Top hubs: ${topHubs.map((h) => `${h.label} (${h.inDegree}↙/${h.outDegree}↗)`).join(", ")}`
    );
  }

  lines.push("");
  lines.push(
    `${paint("Deck Health", "1", c)}  ${paint(`${stats.lintCounts.error} errors`, stats.lintCounts.error > 0 ? "31;1" : "32", c)} · ${paint(`${stats.lintCounts.warn} warnings`, stats.lintCounts.warn > 0 ? "33" : "2", c)} · ${stats.lintCounts.info} info`
  );
  for (const issue of lint.slice(0, 5)) {
    const badge =
      issue.severity === "error"
        ? paint("ERR ", "31;1", c)
        : issue.severity === "warn"
          ? paint("WARN", "33;1", c)
          : paint("INFO", "34", c);
    lines.push(`  ${badge} ${issue.filePath}: ${issue.message}`);
  }
  if (lint.length > 5) {
    lines.push(paint(`  … and ${lint.length - 5} more (run --lint for full report)`, "2", c));
  }
  lines.push("");
  return lines.join("\n");
}

export function renderLintReport(
  deck: StudyDeck,
  options?: { noColor?: boolean }
): string {
  const c = useColors(options?.noColor);
  const lines: string[] = [];
  lines.push(`${paint("fsrsdeck --lint", "1;31", c)} · ${deck.sourceDir}`);
  lines.push(paint("─".repeat(62), "2", c));

  if (deck.lint.length === 0) {
    lines.push(paint("No lint issues found. Deck is healthy.", "32;1", c));
    return `${lines.join("\n")}\n`;
  }

  for (const issue of deck.lint) {
    const sev =
      issue.severity === "error"
        ? paint("ERROR", "31;1", c)
        : issue.severity === "warn"
          ? paint("WARN ", "33;1", c)
          : paint("INFO ", "34", c);
    const loc = issue.line ? `${issue.filePath}:${issue.line}` : issue.filePath;
    lines.push(`${sev} [${issue.rule}] ${loc}`);
    lines.push(`      ${issue.message}`);
  }

  lines.push(paint("─".repeat(62), "2", c));
  lines.push(
    `Total: ${deck.stats.lintCounts.error} error(s), ${deck.stats.lintCounts.warn} warning(s), ${deck.stats.lintCounts.info} info.`
  );
  return `${lines.join("\n")}\n`;
}

function escapeHtmlBasic(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sanitizeTsvField(value: string): string {
  return escapeHtmlBasic(value)
    .replace(/\r?\n/g, "<br>")
    .replace(/\t/g, "    ");
}

/**
 * Exports cards in Anki 2.1.54+ text-import TSV format.
 * Columns: Front, Back, Note/Track, Tags
 */
export function renderAnkiTsv(deck: StudyDeck): string {
  const rows: string[] = [
    "#separator:tab",
    "#html:true",
    `#deck:${deck.title.replace(/[\r\n\t]+/g, " ")}`,
    "#tags column:4",
  ];

  for (const card of deck.cards) {
    let front: string;
    let back: string;
    if (card.type === "cloze" && card.cloze) {
      front = sanitizeTsvField(card.prompt);
      back = `${sanitizeTsvField(card.answer)}<br><small>Cloze: <b>${sanitizeTsvField(card.cloze.answer)}</b></small>`;
    } else {
      front = sanitizeTsvField(card.prompt);
      back = sanitizeTsvField(card.answer);
    }
    const sourceMeta = sanitizeTsvField(`${card.track} · ${card.noteTitle}`);
    const tags = [
      `fsrsdeck::${card.type}`,
      ...card.tags.map((t) => t.replace(/\s+/g, "_")),
    ]
      .filter(Boolean)
      .join(" ");

    rows.push(`${front}\t${back}\t${sourceMeta}\t${tags}`);
  }

  return `${rows.join("\n")}\n`;
}
