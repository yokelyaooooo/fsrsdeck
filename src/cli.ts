#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { assembleStudyDeck } from "./deck.js";
import { createDemoDeck } from "./demo.js";
import { loadDirectoryCorpus } from "./parser.js";
import { renderHtmlStudio } from "./reporters/html.js";
import { renderBadgeSvg, renderHeroSvg } from "./reporters/svg.js";
import {
  renderAnkiTsv,
  renderLintReport,
  renderTerminalSummary,
} from "./reporters/terminal.js";
import type { StudyDeck } from "./types.js";

const VERSION = "0.1.0";

const HELP_TEXT = `fsrsdeck v${VERSION} — Turn Markdown study notes into an offline FSRS-5 flashcard studio

Usage:
  fsrsdeck [dir] [options]

Options:
  --demo                 Use the built-in Distributed Systems + ML + Rust study corpus
  --html <file>          Write single-file interactive HTML study studio
  --svg <file>           Write 1200x630 editorial summary card SVG
  --badge <file>         Write compact shield badge SVG
  --anki <file>          Write Anki-compatible TSV export
  --json [file]          Print JSON deck payload (or write to file if path supplied)
  --lint                 Print full deck health lint report (exits 1 on errors)
  --retention <0.7-0.98> Target FSRS retention rate (default: 0.90)
  --title <name>         Override deck title
  --no-color             Disable ANSI terminal colors
  -v, --version          Print version and exit
  -h, --help             Show this help message

Examples:
  fsrsdeck --demo --html demo-studio.html
  fsrsdeck ./notes --lint
  fsrsdeck ./notes --html study.html --svg hero.svg --anki cards.tsv
  fsrsdeck --demo --json deck.json
`;

interface CliArgs {
  targetDir?: string;
  demo: boolean;
  htmlFile?: string;
  svgFile?: string;
  badgeFile?: string;
  ankiFile?: string;
  jsonMode: boolean;
  jsonFile?: string;
  lint: boolean;
  retention?: number;
  title?: string;
  noColor: boolean;
  version: boolean;
  help: boolean;
}

function requireValue(argv: readonly string[], idx: number, flag: string): string {
  const val = argv[idx + 1];
  if (!val || val.startsWith("-")) {
    throw new Error(`Missing required file/value argument after ${flag}`);
  }
  return val;
}

function parseArgs(argv: readonly string[]): CliArgs {
  const args: CliArgs = {
    demo: false,
    jsonMode: false,
    lint: false,
    noColor: false,
    version: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]!;
    if (token === "--demo") {
      args.demo = true;
    } else if (token === "--html") {
      args.htmlFile = requireValue(argv, i, token);
      i += 1;
    } else if (token === "--svg") {
      args.svgFile = requireValue(argv, i, token);
      i += 1;
    } else if (token === "--badge") {
      args.badgeFile = requireValue(argv, i, token);
      i += 1;
    } else if (token === "--anki") {
      args.ankiFile = requireValue(argv, i, token);
      i += 1;
    } else if (token === "--json") {
      args.jsonMode = true;
      const next = argv[i + 1];
      if (next && !next.startsWith("-")) {
        args.jsonFile = next;
        i += 1;
      }
    } else if (token === "--lint") {
      args.lint = true;
    } else if (token === "--retention") {
      const raw = requireValue(argv, i, token);
      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || parsed < 0.7 || parsed > 0.98) {
        throw new Error(`Invalid --retention value "${raw}". Expected number between 0.7 and 0.98.`);
      }
      args.retention = parsed;
      i += 1;
    } else if (token === "--title") {
      args.title = requireValue(argv, i, token);
      i += 1;
    } else if (token === "--no-color") {
      args.noColor = true;
    } else if (token === "--version" || token === "-v") {
      args.version = true;
    } else if (token === "--help" || token === "-h") {
      args.help = true;
    } else if (token.startsWith("-")) {
      throw new Error(`Unknown flag: ${token}`);
    } else if (!args.targetDir) {
      args.targetDir = token;
    } else {
      throw new Error(`Unexpected extra positional argument: ${token}`);
    }
  }

  return args;
}

function writeFileWithDirs(filePath: string, content: string): string {
  const abs = path.resolve(filePath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, "utf8");
  return abs;
}

function main(): number {
  let args: CliArgs;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`Error: ${(err as Error).message}\nRun "fsrsdeck --help" for usage.\n`);
    return 1;
  }

  if (args.help) {
    process.stdout.write(HELP_TEXT);
    return 0;
  }
  if (args.version) {
    process.stdout.write(`${VERSION}\n`);
    return 0;
  }

  const nowMs = Date.now();
  const config = args.retention !== undefined ? { requestRetention: args.retention } : undefined;
  let deck: StudyDeck;

  if (args.demo) {
    deck = createDemoDeck(nowMs, config);
    if (args.title) deck = { ...deck, title: args.title };
  } else {
    const dir = path.resolve(args.targetDir ?? ".");
    if (!fs.existsSync(dir)) {
      process.stderr.write(`Error: directory or file does not exist: ${dir}\n`);
      return 1;
    }
    const corpus = loadDirectoryCorpus(dir, nowMs);
    if (corpus.notes.length === 0) {
      process.stderr.write(`Error: no Markdown notes (.md/.markdown) found in ${dir}\n`);
      return 1;
    }
    const inferredTitle =
      args.title ||
      (path.basename(dir) === "." ? "Study Deck" : path.basename(dir).replace(/[-_]+/g, " "));
    deck = assembleStudyDeck({
      title: inferredTitle,
      sourceDir: dir,
      isDemo: false,
      corpus,
      nowMs,
      config,
    });
  }

  const written: string[] = [];

  if (args.htmlFile) {
    const out = writeFileWithDirs(args.htmlFile, renderHtmlStudio(deck));
    written.push(`HTML studio → ${out}`);
  }
  if (args.svgFile) {
    const out = writeFileWithDirs(args.svgFile, renderHeroSvg(deck));
    written.push(`Hero SVG    → ${out}`);
  }
  if (args.badgeFile) {
    const out = writeFileWithDirs(args.badgeFile, renderBadgeSvg(deck));
    written.push(`Badge SVG   → ${out}`);
  }
  if (args.ankiFile) {
    const out = writeFileWithDirs(args.ankiFile, renderAnkiTsv(deck));
    written.push(`Anki TSV    → ${out}`);
  }
  if (args.jsonMode) {
    const payload = JSON.stringify(deck, null, 2);
    if (args.jsonFile) {
      const out = writeFileWithDirs(args.jsonFile, `${payload}\n`);
      written.push(`JSON deck   → ${out}`);
    } else {
      process.stdout.write(`${payload}\n`);
      if (args.lint) {
        return deck.stats.lintCounts.error > 0 ? 1 : 0;
      }
      return 0;
    }
  }

  if (args.lint) {
    process.stdout.write(renderLintReport(deck, { noColor: args.noColor }));
    for (const line of written) process.stdout.write(`  Wrote ${line}\n`);
    return deck.stats.lintCounts.error > 0 ? 1 : 0;
  }

  process.stdout.write(renderTerminalSummary(deck, { noColor: args.noColor }));
  for (const line of written) {
    process.stdout.write(`  Wrote ${line}\n`);
  }
  if (written.length > 0) process.stdout.write("\n");
  return 0;
}

process.exitCode = main();
