# fsrsdeck

<p align="center">
  <img src="assets/hero-card.svg" alt="fsrsdeck editorial summary card" width="100%" />
</p>

<p align="center">
  <img src="assets/badge.svg" alt="fsrsdeck badge" />
  <img src="https://img.shields.io/badge/node-%E2%89%A520-2f6f5e?style=flat-square" alt="Node >= 20" />
  <img src="https://img.shields.io/badge/runtime%20deps-0-d94832?style=flat-square" alt="Zero runtime dependencies" />
  <img src="https://img.shields.io/badge/license-MIT-2e4a7d?style=flat-square" alt="MIT License" />
</p>

<p align="center">
  <strong>Turn any Markdown study notes into an offline FSRS-5 spaced-repetition flashcard studio, directed knowledge graph, mastery heatmap, and cloze quizzer.</strong><br />
  <a href="README.zh-CN.md">简体中文</a> · <a href="#quick-start">Quick Start</a> · <a href="#markdown-syntax">Markdown Syntax</a> · <a href="#cli-reference">CLI Reference</a>
</p>

---

## Preview

<p align="center">
  <img src="assets/demo.gif" alt="fsrsdeck interactive studio walkthrough" width="100%" />
</p>

| Review Studio (FSRS-5 DSR + live next intervals) | Directed Knowledge Graph + 365-Day Mastery Heatmap |
| :---: | :---: |
| <img src="assets/demo-studio.png" alt="fsrsdeck review mode" width="100%" /> | <img src="assets/demo-graph.png" alt="fsrsdeck knowledge graph and heatmap" width="100%" /> |

---

## Why fsrsdeck?

- **Zero runtime dependencies, zero server** — compiles your Markdown vault into one portable, offline-ready HTML file backed by `localStorage`, plus crisp SVG, JSON, and Anki TSV exports.
- **Faithful FSRS-5 scheduler** — implements the 19-parameter **DSR** model (`Difficulty`, `Stability`, `Retrievability`) with `Again / Hard / Good / Easy` ratings, live next-interval previews, monotonic power-law forgetting curves, 30-day due forecasts, and a target-retention workload simulator.
- **Directed Knowledge Graph** — extracts `[[wikilinks]]` and `#tags` to compute PageRank-style centrality, hubs, weakly connected clusters, prerequisites, cycles, orphan notes, and unresolved links.
- **Deck Health Linter** — catches unbalanced/empty cloze deletions, duplicate or near-duplicate cards, overly long answers, missing backlinks, unresolved wikilinks, and orphan notes (exits `1` on errors for CI!).
- **Tactile Academic Editorial UI** — archival parchment light theme, obsidian dark mode toggle, keyboard-driven review (`Space` / `1-4` / `U`), draggable zoomable graph, hoverable 90d/365d heatmap, and safe XSS-escaped JSON embedding.

---

## Quick Start

> **Note:** Until `fsrsdeck` is published to the npm registry, run directly from the GitHub Release tarball or a local clone:

```bash
# Run the built-in Distributed Systems + ML + Rust demo from the release tarball
npx https://github.com/yokelyaooooo/fsrsdeck/releases/download/v0.1.0/fsrsdeck-0.1.0.tgz --demo --html demo-studio.html

# Or install/run after npm publish
npx fsrsdeck --demo --html demo-studio.html
```

To build from source:

```bash
git clone https://github.com/yokelyaooooo/fsrsdeck.git
cd fsrsdeck
npm install
npm test
node dist/cli.js --demo --html demo-studio.html --svg assets/hero-card.svg --badge assets/badge.svg
```

Open `demo-studio.html` directly in any modern browser — no local HTTP server required.

---

## Markdown Syntax

`fsrsdeck` recursively scans `.md` and `.markdown` files (ignoring `node_modules`, `.git`, `dist`, and hidden folders) and ignores fenced code blocks / inline backticks when extracting syntax.

````markdown
---
title: Raft Consensus
tags: [distributed, consensus]
---

# Raft Consensus

Raft separates consensus into leader election and log replication for [[Replicated State Machines]].

A candidate wins after collecting votes from a {{c1::strict majority (quorum)::N/2 + 1}} of servers.

A leader commits once replicated on ==a majority of cluster nodes==.

Q: What are the three server states in Raft?
A: Follower, Candidate, and Leader.

## Log Matching Property
If two logs contain an entry with the same index and term, then the logs are identical up through that index.
````

Supported formats:
- **Q/A pairs**: `Q: ...` followed by `A: ...` (multiline answers supported)
- **Heading concept cards**: `## Concept` / `### Concept` followed by prose
- **Anki cloze**: `{{c1::answer}}` or `{{c1::answer::hint}}`
- **Highlight cloze**: `==highlighted term==`
- **Graph edges & taxonomy**: `[[Topic]]`, `[[Topic|Alias]]`, `[[Topic#Heading]]`, and `#tags`

---

## CLI Reference

```text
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
  -h, --help             Show help message
```

Common workflows:

```bash
# Lint your notes vault in CI (fails if unbalanced/empty cloze errors exist)
node dist/cli.js ./notes --lint

# Compile study studio + Anki TSV + shareable hero card
node dist/cli.js ./notes --html study.html --anki cards.tsv --svg summary.svg --retention 0.92
```

---

## Keyboard Shortcuts (HTML Studio)

| Key | Action |
| --- | --- |
| `Space` | Flip card / reveal answer |
| `1` / `2` / `3` / `4` | Rate card `Again` / `Hard` / `Good` / `Easy` |
| `U` | Undo last rating |

---

## FSRS-5 Scheduling Notes

`fsrsdeck` uses the 19-parameter FSRS-5 default weight vector with power-law decay `DECAY = -0.5` and `FACTOR = 19/81`, ensuring `R(S, S) = 0.9` exactly. Retrievability decays monotonically with elapsed days, `Good`/`Easy` increase stability on due reviews, `Again` lowers stability and increments lapses, and difficulty remains clamped to `[1, 10]`.

All review state stays inside your browser's `localStorage` and can be exported anytime as JSON or Anki 2.1.54+ TSV (`#separator:tab`, `#html:true`, `#tags column:4`).

---

## Security & Privacy

- Zero telemetry, zero backend, zero runtime npm dependencies.
- Embedded JSON escapes `<`, `>`, `&`, `\u2028`, and `\u2029`; DOM rendering escapes all note content to neutralize XSS payloads.
- See [SECURITY.md](SECURITY.md) for reporting vulnerabilities and [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines.

## License

MIT © 2026 [yokelyaooooo](https://github.com/yokelyaooooo)
