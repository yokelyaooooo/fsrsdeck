import { stableHash } from "../parser.js";
import type { StudyDeck } from "../types.js";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/\u2028/g, "&#x2028;")
    .replace(/\u2029/g, "&#x2029;");
}

/**
 * Safely serializes JSON for direct embedding inside an HTML <script> block.
 * Escapes <, >, &, U+2028, and U+2029 to prevent </script> breakout and JS line-terminator bugs.
 */
export function escapeJsonForScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function renderHtmlStudio(deck: StudyDeck): string {
  const storageKey = `fsrsdeck:v1:${stableHash(`${deck.title}|${deck.sourceDir}`)}`;
  const safeTitle = escapeHtml(deck.title);
  const embeddedJson = escapeJsonForScript(deck);
  const embeddedKey = escapeJsonForScript(storageKey);

  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle} — fsrsdeck</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #f8f5ee;
      --bg-dot: #d6cebe;
      --surface: #fffdf8;
      --surface-alt: #f2ede2;
      --surface-hover: #ece6d8;
      --border: #dcd4c5;
      --border-strong: #c5baa6;
      --ink: #181b20;
      --ink-muted: #5b554b;
      --ink-faint: #847d70;
      --vermilion: #d94832;
      --vermilion-soft: #fbeae7;
      --sage: #2f6f5e;
      --sage-soft: #e6f0ec;
      --amber: #b8761a;
      --amber-soft: #f9f0e0;
      --indigo: #2e4a7d;
      --indigo-soft: #e8edf5;
      --plum: #6b4f7d;
      --shadow: 0 10px 28px rgba(24, 27, 32, 0.06), 0 2px 6px rgba(24, 27, 32, 0.04);
      --shadow-card: 0 16px 40px rgba(24, 27, 32, 0.08), 0 2px 8px rgba(24, 27, 32, 0.04);
      --heat-0: #ebe5d8;
      --heat-1: #b4d1c6;
      --heat-2: #6ea292;
      --heat-3: #2f6f5e;
      --heat-4: #1d4e41;
      --serif: "Instrument Serif", "Newsreader", "Iowan Old Style", "Palatino Linotype", Georgia, serif;
      --body: "Newsreader", "Iowan Old Style", Georgia, serif;
      --mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      --sans: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }

    html[data-theme="dark"] {
      --bg: #13161b;
      --bg-dot: #262b35;
      --surface: #1b1f27;
      --surface-alt: #232833;
      --surface-hover: #2c3340;
      --border: #313846;
      --border-strong: #465063;
      --ink: #f0ebe1;
      --ink-muted: #b0a99d;
      --ink-faint: #7d776d;
      --vermilion: #ef6a54;
      --vermilion-soft: #3a201d;
      --sage: #58b198;
      --sage-soft: #1a2f29;
      --amber: #e2a241;
      --amber-soft: #342817;
      --indigo: #7399d8;
      --indigo-soft: #1f2a3d;
      --plum: #a88abf;
      --shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
      --shadow-card: 0 18px 46px rgba(0, 0, 0, 0.45);
      --heat-0: #252b36;
      --heat-1: #1f473c;
      --heat-2: #2e6d5b;
      --heat-3: #45967f;
      --heat-4: #6cc9ae;
    }

    *, *::before, *::after { box-sizing: border-box; }

    body {
      margin: 0;
      min-height: 100vh;
      background-color: var(--bg);
      background-image: radial-gradient(var(--bg-dot) 0.9px, transparent 0.9px);
      background-size: 22px 22px;
      color: var(--ink);
      font-family: var(--body);
      line-height: 1.5;
      transition: background-color 0.2s ease, color 0.2s ease;
    }

    .app-shell {
      max-width: 1260px;
      margin: 0 auto;
      padding: 20px 24px 56px;
    }

    /* Masthead */
    .masthead {
      border-bottom: 1.5px solid var(--border-strong);
      padding-bottom: 16px;
      margin-bottom: 18px;
    }
    .masthead-top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .brand {
      display: flex;
      align-items: baseline;
      gap: 14px;
      min-width: 0;
    }
    .brand-accent {
      display: inline-block;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--vermilion);
      transform: translateY(-4px);
      flex-shrink: 0;
    }
    .wordmark {
      font-family: var(--serif);
      font-size: 2.35rem;
      line-height: 1;
      letter-spacing: -0.02em;
      font-weight: 400;
      margin: 0;
    }
    .deck-subtitle {
      font-family: var(--mono);
      font-size: 0.72rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--ink-muted);
      border-left: 1px solid var(--border-strong);
      padding-left: 12px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 380px;
    }
    .masthead-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    /* Buttons */
    button, .btn {
      font-family: var(--mono);
      font-size: 0.74rem;
      letter-spacing: 0.02em;
      border: 1px solid var(--border-strong);
      background: var(--surface);
      color: var(--ink);
      padding: 6px 12px;
      border-radius: 7px;
      cursor: pointer;
      transition: background 0.14s ease, border-color 0.14s ease, transform 0.1s ease;
    }
    button:hover { background: var(--surface-hover); border-color: var(--ink-muted); }
    button:active { transform: translateY(1px); }
    button.primary {
      background: var(--ink);
      color: var(--bg);
      border-color: var(--ink);
    }
    button.primary:hover { opacity: 0.9; }
    button.accent-sage {
      background: var(--sage);
      color: #fffdf8;
      border-color: var(--sage);
    }
    button.ghost {
      background: transparent;
      border-color: var(--border);
    }
    button:disabled { opacity: 0.45; cursor: not-allowed; }

    /* KPI Strip */
    .kpi-strip {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 10px;
      margin-top: 14px;
    }
    .kpi-box {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px 14px;
      box-shadow: var(--shadow);
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .kpi-label {
      font-family: var(--mono);
      font-size: 0.65rem;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: var(--ink-faint);
    }
    .kpi-val {
      font-family: var(--serif);
      font-size: 1.85rem;
      line-height: 1.1;
      color: var(--ink);
    }
    .kpi-val.due { color: var(--vermilion); }
    .kpi-val.sage { color: var(--sage); }
    .kpi-sub {
      font-family: var(--mono);
      font-size: 0.66rem;
      color: var(--ink-muted);
    }

    /* Navigation Tabs */
    .nav-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 20px;
      flex-wrap: wrap;
    }
    .tabs {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
    }
    .tab-btn {
      font-family: var(--mono);
      font-size: 0.78rem;
      background: transparent;
      border: none;
      border-bottom: 2.5px solid transparent;
      border-radius: 0;
      padding: 10px 15px 9px;
      color: var(--ink-muted);
      cursor: pointer;
    }
    .tab-btn:hover { background: transparent; color: var(--ink); border-bottom-color: var(--border-strong); }
    .tab-btn.active {
      color: var(--ink);
      font-weight: 600;
      border-bottom-color: var(--vermilion);
    }
    .tab-badge {
      display: inline-block;
      margin-left: 6px;
      padding: 1px 6px;
      font-size: 0.65rem;
      border-radius: 99px;
      background: var(--surface-alt);
      color: var(--ink-muted);
      border: 1px solid var(--border);
    }
    .tab-badge.alert { background: var(--vermilion-soft); color: var(--vermilion); border-color: var(--vermilion); }
    .deck-chip-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding-bottom: 6px;
    }
    select, input[type="search"], input[type="range"] {
      font-family: var(--mono);
      font-size: 0.74rem;
      background: var(--surface);
      color: var(--ink);
      border: 1px solid var(--border-strong);
      border-radius: 7px;
      padding: 5px 10px;
    }
    input[type="range"] { padding: 0; border: none; background: transparent; accent-color: var(--sage); }

    .panel { display: none; }
    .panel.active { display: block; }

    /* Card Surface */
    .surface-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 18px 20px;
      box-shadow: var(--shadow);
      min-width: 0;
    }
    .section-eyebrow {
      font-family: var(--mono);
      font-size: 0.66rem;
      font-weight: 600;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--ink-faint);
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    /* Review Desk */
    .review-layout {
      display: grid;
      grid-template-columns: minmax(0, 1.8fr) minmax(300px, 1fr);
      gap: 20px;
      align-items: start;
    }
    .review-layout > *, .graph-layout > *, .browse-grid > *, .analytics-grid > *, .side-stack > * {
      min-width: 0;
    }
    .queue-controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 12px;
    }
    .filter-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .pill {
      font-family: var(--mono);
      font-size: 0.7rem;
      padding: 4px 10px;
      border-radius: 99px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--ink-muted);
      cursor: pointer;
    }
    .pill.active {
      background: var(--ink);
      color: var(--bg);
      border-color: var(--ink);
    }
    .pill.node-pill {
      background: var(--indigo-soft);
      color: var(--indigo);
      border-color: var(--indigo);
    }

    .study-card {
      position: relative;
      background: var(--surface);
      border: 1px solid var(--border-strong);
      border-top: 4px solid var(--sage);
      border-radius: 14px;
      padding: 28px 32px 26px;
      min-height: 360px;
      box-shadow: var(--shadow-card);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      cursor: pointer;
      transition: border-color 0.18s ease, transform 0.15s ease;
    }
    .study-card[data-type="cloze"] { border-top-color: var(--vermilion); }
    .study-card[data-type="heading"] { border-top-color: var(--indigo); }
    .study-card-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      border-bottom: 1px dashed var(--border);
      padding-bottom: 12px;
      margin-bottom: 20px;
      flex-wrap: wrap;
    }
    .meta-badges {
      display: flex;
      align-items: center;
      gap: 7px;
      flex-wrap: wrap;
    }
    .badge {
      font-family: var(--mono);
      font-size: 0.65rem;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      padding: 2px 8px;
      border-radius: 4px;
      background: var(--surface-alt);
      color: var(--ink-muted);
      border: 1px solid var(--border);
    }
    .badge.cloze { background: var(--vermilion-soft); color: var(--vermilion); border-color: transparent; }
    .badge.qa { background: var(--sage-soft); color: var(--sage); border-color: transparent; }
    .badge.heading { background: var(--indigo-soft); color: var(--indigo); border-color: transparent; }
    .badge.new { background: var(--amber-soft); color: var(--amber); border-color: transparent; }
    .note-ref {
      font-family: var(--mono);
      font-size: 0.7rem;
      color: var(--ink-faint);
    }

    .card-body-area {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 16px;
      padding: 8px 0 14px;
    }
    .prompt-text {
      font-family: var(--body);
      font-size: 1.48rem;
      line-height: 1.44;
      color: var(--ink);
      margin: 0;
      white-space: pre-wrap;
    }
    .cloze-blank {
      display: inline-block;
      font-family: var(--mono);
      font-size: 0.85em;
      font-weight: 600;
      color: var(--vermilion);
      background: var(--vermilion-soft);
      border: 1.5px dashed var(--vermilion);
      border-radius: 6px;
      padding: 1px 10px;
      margin: 0 2px;
      vertical-align: baseline;
    }
    .cloze-reveal {
      display: inline-block;
      font-weight: 600;
      color: var(--sage);
      background: var(--sage-soft);
      border-bottom: 2px solid var(--sage);
      border-radius: 4px;
      padding: 0 6px;
    }
    .answer-block {
      border-top: 1px solid var(--border);
      padding-top: 18px;
      font-family: var(--body);
      font-size: 1.12rem;
      line-height: 1.6;
      color: var(--ink);
      white-space: pre-wrap;
    }
    .answer-block code, .prompt-text code {
      font-family: var(--mono);
      font-size: 0.84em;
      background: var(--surface-alt);
      padding: 1px 5px;
      border-radius: 4px;
      border: 1px solid var(--border);
    }
    .wikilink-inline {
      font-family: var(--mono);
      font-size: 0.82em;
      color: var(--indigo);
      background: var(--indigo-soft);
      padding: 1px 6px;
      border-radius: 4px;
      cursor: pointer;
      border: none;
    }
    .wikilink-inline:hover { text-decoration: underline; }
    .card-footer-tags {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-top: 12px;
      padding-top: 10px;
      border-top: 1px dashed var(--border);
      font-family: var(--mono);
      font-size: 0.68rem;
      color: var(--ink-faint);
      flex-wrap: wrap;
    }

    .action-dock {
      margin-top: 14px;
      display: grid;
      gap: 10px;
    }
    .reveal-btn {
      width: 100%;
      padding: 14px;
      font-family: var(--mono);
      font-size: 0.84rem;
      font-weight: 600;
      letter-spacing: 0.04em;
      background: var(--ink);
      color: var(--bg);
      border-radius: 10px;
      border: 1px solid var(--ink);
    }
    .rating-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
    }
    .rate-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      padding: 12px 8px;
      border-radius: 10px;
      border: 1.5px solid var(--border-strong);
      background: var(--surface);
      cursor: pointer;
    }
    .rate-btn .r-name { font-family: var(--mono); font-size: 0.82rem; font-weight: 600; }
    .rate-btn .r-iv { font-family: var(--mono); font-size: 0.7rem; color: var(--ink-muted); }
    .rate-btn .r-key { font-family: var(--mono); font-size: 0.62rem; color: var(--ink-faint); }
    .rate-btn[data-rating="1"] { border-color: var(--vermilion); background: var(--vermilion-soft); }
    .rate-btn[data-rating="1"] .r-name { color: var(--vermilion); }
    .rate-btn[data-rating="2"] { border-color: var(--amber); background: var(--amber-soft); }
    .rate-btn[data-rating="2"] .r-name { color: var(--amber); }
    .rate-btn[data-rating="3"] { border-color: var(--sage); background: var(--sage-soft); }
    .rate-btn[data-rating="3"] .r-name { color: var(--sage); }
    .rate-btn[data-rating="4"] { border-color: var(--indigo); background: var(--indigo-soft); }
    .rate-btn[data-rating="4"] .r-name { color: var(--indigo); }
    .rate-btn:hover { filter: brightness(0.96); transform: translateY(-1px); }

    .hotkey-hint {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: var(--mono);
      font-size: 0.68rem;
      color: var(--ink-faint);
      flex-wrap: wrap;
      gap: 8px;
    }
    kbd {
      font-family: var(--mono);
      font-size: 0.66rem;
      padding: 1px 5px;
      border-radius: 4px;
      background: var(--surface-alt);
      border: 1px solid var(--border-strong);
      color: var(--ink-muted);
    }

    /* Telemetry Sidebar */
    .side-stack { display: grid; gap: 14px; min-width: 0; }
    .dsr-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      margin-bottom: 12px;
    }
    .dsr-tile {
      background: var(--surface-alt);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 8px 6px;
      text-align: center;
      min-width: 0;
    }
    .dsr-tile .d-k { font-family: var(--mono); font-size: 0.62rem; color: var(--ink-faint); text-transform: uppercase; letter-spacing: 0.08em; }
    .dsr-tile .d-v { font-family: var(--serif); font-size: 1.45rem; line-height: 1.15; }
    .queue-mini { display: grid; gap: 6px; margin-top: 6px; min-width: 0; }
    .queue-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 7px 10px;
      border-radius: 7px;
      border: 1px solid var(--border);
      background: var(--surface-alt);
      cursor: pointer;
      font-size: 0.85rem;
      min-width: 0;
      overflow: hidden;
    }
    .queue-item:hover { background: var(--surface-hover); }
    .queue-item.current { border-color: var(--vermilion); background: var(--vermilion-soft); }
    .queue-item-title {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-family: var(--body);
    }

    /* Knowledge Graph Panel */
    .graph-layout {
      display: grid;
      grid-template-columns: minmax(0, 1.9fr) minmax(275px, 0.85fr);
      gap: 18px;
      align-items: stretch;
    }
    .graph-stage {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      box-shadow: var(--shadow);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .graph-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 10px 14px;
      border-bottom: 1px solid var(--border);
      background: var(--surface-alt);
      flex-wrap: wrap;
    }
    .graph-legend {
      display: flex;
      align-items: center;
      gap: 10px;
      font-family: var(--mono);
      font-size: 0.67rem;
      color: var(--ink-muted);
      flex-wrap: wrap;
    }
    .legend-dot {
      display: inline-block;
      width: 9px;
      height: 9px;
      border-radius: 50%;
      margin-right: 4px;
      vertical-align: middle;
    }
    .graph-svg-wrap {
      position: relative;
      height: 365px;
      background:
        radial-gradient(var(--border) 0.75px, transparent 0.75px);
      background-size: 20px 20px;
    }
    #graph-svg { width: 100%; height: 100%; display: block; cursor: grab; user-select: none; }
    #graph-svg:active { cursor: grabbing; }
    .graph-node { cursor: pointer; transition: opacity 0.16s ease; }
    .graph-node text { paint-order: stroke; stroke: var(--surface); stroke-width: 3.8px; stroke-linejoin: round; }
    .graph-edge { transition: opacity 0.16s ease, stroke-width 0.16s ease; }
    .dimmed { opacity: 0.18 !important; }
    .inspector-box {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .meter-bar {
      width: 100%;
      height: 8px;
      background: var(--surface-alt);
      border-radius: 99px;
      overflow: hidden;
      border: 1px solid var(--border);
    }
    .meter-fill {
      height: 100%;
      background: var(--sage);
      border-radius: 99px;
    }
    .link-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .link-chip {
      font-family: var(--mono);
      font-size: 0.67rem;
      padding: 3px 8px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: var(--surface-alt);
      color: var(--ink);
      cursor: pointer;
    }
    .link-chip:hover { border-color: var(--indigo); color: var(--indigo); }
    .link-chip.missing { border-style: dashed; border-color: var(--vermilion); color: var(--vermilion); }

    /* Heatmap */
    .heatmap-card { margin-top: 14px; padding: 14px 18px; }
    .heatmap-wrap {
      overflow-x: auto;
      padding: 4px 0 2px;
    }
    .heatmap-svg { display: block; min-width: 320px; }
    .heatmap-cell { cursor: pointer; transition: stroke 0.1s ease; }
    .heatmap-cell:hover { stroke: var(--ink); stroke-width: 1.4; }
    .heat-legend {
      display: flex;
      align-items: center;
      gap: 5px;
      font-family: var(--mono);
      font-size: 0.66rem;
      color: var(--ink-faint);
    }
    .heat-swatch { width: 10px; height: 10px; border-radius: 2px; display: inline-block; }

    /* Analytics Grid */
    .analytics-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 18px;
      margin-top: 18px;
    }
    .sim-box {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 10px;
      margin-top: 12px;
    }
    .sim-stat {
      background: var(--surface-alt);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 10px 12px;
    }

    /* Browse & Lint */
    .browse-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.55fr) minmax(300px, 0.95fr);
      gap: 18px;
      align-items: start;
    }
    .table-wrap { overflow-x: auto; }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.88rem;
    }
    th {
      font-family: var(--mono);
      font-size: 0.65rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--ink-faint);
      text-align: left;
      padding: 8px 10px;
      border-bottom: 1.5px solid var(--border-strong);
    }
    td {
      padding: 9px 10px;
      border-bottom: 1px solid var(--border);
      vertical-align: top;
    }
    tr.clickable-row { cursor: pointer; }
    tr.clickable-row:hover { background: var(--surface-alt); }
    .lint-list { display: grid; gap: 8px; max-height: 520px; overflow-y: auto; }
    .lint-item {
      border: 1px solid var(--border);
      border-left: 4px solid var(--indigo);
      border-radius: 8px;
      padding: 10px 12px;
      background: var(--surface-alt);
    }
    .lint-item.error { border-left-color: var(--vermilion); background: var(--vermilion-soft); }
    .lint-item.warn { border-left-color: var(--amber); background: var(--amber-soft); }
    .lint-item-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: var(--mono);
      font-size: 0.66rem;
      font-weight: 600;
      margin-bottom: 4px;
    }

    /* Tooltip */
    #tooltip {
      position: fixed;
      pointer-events: none;
      z-index: 999;
      background: var(--ink);
      color: var(--bg);
      font-family: var(--mono);
      font-size: 0.68rem;
      padding: 6px 10px;
      border-radius: 6px;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.25);
      opacity: 0;
      transition: opacity 0.1s ease;
      max-width: 260px;
      line-height: 1.4;
    }
    #tooltip.visible { opacity: 1; }

    .toast {
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 998;
      background: var(--ink);
      color: var(--bg);
      font-family: var(--mono);
      font-size: 0.74rem;
      padding: 10px 14px;
      border-radius: 8px;
      box-shadow: var(--shadow-card);
      opacity: 0;
      transform: translateY(8px);
      transition: opacity 0.2s ease, transform 0.2s ease;
      pointer-events: none;
    }
    .toast.show { opacity: 1; transform: translateY(0); }

    @media (max-width: 980px) {
      .kpi-strip { grid-template-columns: repeat(2, 1fr); }
      .review-layout, .graph-layout, .browse-grid, .analytics-grid {
        grid-template-columns: 1fr;
      }
      .rating-grid { grid-template-columns: repeat(2, 1fr); }
    }
    @media (max-width: 560px) {
      .app-shell { padding: 14px 12px 44px; }
      .study-card { padding: 20px; }
      .prompt-text { font-size: 1.24rem; }
    }
  </style>
</head>
<body>
  <div class="app-shell">
    <header class="masthead">
      <div class="masthead-top">
        <div class="brand">
          <span class="brand-accent" aria-hidden="true"></span>
          <h1 class="wordmark">fsrsdeck</h1>
          <span class="deck-subtitle" id="deck-title-label">${safeTitle}</span>
        </div>
        <div class="masthead-actions">
          <button type="button" id="btn-export-anki" title="Download Anki-compatible TSV">Export Anki TSV</button>
          <button type="button" id="btn-export-json" title="Download JSON backup of progress">Export JSON</button>
          <button type="button" id="btn-theme" title="Toggle light/dark mode">Dark Mode</button>
        </div>
      </div>
      <div class="kpi-strip" id="kpi-strip"></div>
    </header>

    <nav class="nav-bar" aria-label="Workspace views">
      <div class="tabs">
        <button type="button" class="tab-btn active" data-tab="review">Review<span class="tab-badge" id="badge-due">0</span></button>
        <button type="button" class="tab-btn" data-tab="graph">Knowledge Graph<span class="tab-badge" id="badge-nodes">0</span></button>
        <button type="button" class="tab-btn" data-tab="analytics">Analytics</button>
        <button type="button" class="tab-btn" data-tab="browse">Browse &amp; Lint<span class="tab-badge" id="badge-lint">0</span></button>
      </div>
      <div class="deck-chip-bar">
        <select id="track-filter" aria-label="Filter by track">
          <option value="">All Tracks</option>
        </select>
        <button type="button" class="ghost" id="btn-reset" title="Reset local review progress">Reset Progress</button>
      </div>
    </nav>

    <!-- VIEW 1: REVIEW STUDIO -->
    <section class="panel active" id="panel-review">
      <div class="review-layout">
        <div>
          <div class="queue-controls">
            <div class="filter-pills" id="queue-pills">
              <button type="button" class="pill active" data-qmode="due">Due Queue</button>
              <button type="button" class="pill" data-qmode="all">All Cards</button>
              <button type="button" class="pill" data-qmode="cloze">Cloze</button>
              <button type="button" class="pill" data-qmode="qa">Q&amp;A</button>
              <button type="button" class="pill" data-qmode="heading">Concept</button>
            </div>
            <div class="filter-pills">
              <button type="button" class="pill" id="btn-undo" disabled>Undo (U)</button>
            </div>
          </div>

          <div id="study-stage"></div>

          <div class="action-dock" id="action-dock"></div>

          <div class="hotkey-hint" style="margin-top: 10px;">
            <span><kbd>Space</kbd> flip · <kbd>1</kbd> Again · <kbd>2</kbd> Hard · <kbd>3</kbd> Good · <kbd>4</kbd> Easy · <kbd>U</kbd> undo</span>
            <span id="session-progress-label">0 reviewed this session</span>
          </div>
        </div>

        <aside class="side-stack">
          <div class="surface-card">
            <div class="section-eyebrow">
              <span>Current Card · FSRS-5 DSR</span>
              <span id="side-state-kind">—</span>
            </div>
            <div class="dsr-grid" id="side-dsr"></div>
            <div class="section-eyebrow" style="margin-top: 4px;">
              <span>Forgetting Curve · R(t, S)</span>
              <span id="side-curve-caption">—</span>
            </div>
            <svg id="mini-curve-svg" viewBox="0 0 320 128" style="width:100%; height:auto; display:block;"></svg>
          </div>

          <div class="surface-card">
            <div class="section-eyebrow">
              <span>Up Next in Queue</span>
              <span id="queue-count-label">0</span>
            </div>
            <div class="queue-mini" id="queue-mini-list"></div>
          </div>
        </aside>
      </div>
    </section>

    <!-- VIEW 2: KNOWLEDGE GRAPH + HEATMAP -->
    <section class="panel" id="panel-graph">
      <div class="graph-layout">
        <div class="graph-stage">
          <div class="graph-toolbar">
            <div class="graph-legend" id="graph-legend"></div>
            <div style="display:flex; gap:6px; align-items:center;">
              <button type="button" class="ghost" id="btn-zoom-in" title="Zoom in">+</button>
              <button type="button" class="ghost" id="btn-zoom-out" title="Zoom out">−</button>
              <button type="button" class="ghost" id="btn-zoom-reset" title="Reset view">Reset</button>
            </div>
          </div>
          <div class="graph-svg-wrap">
            <svg id="graph-svg" viewBox="0 0 820 390" role="img" aria-label="Directed Knowledge Graph"></svg>
          </div>
        </div>

        <aside class="surface-card inspector-box" id="node-inspector"></aside>
      </div>

      <div class="surface-card heatmap-card">
        <div class="section-eyebrow">
          <span>Mastery &amp; Review Activity Heatmap</span>
          <div style="display:flex; align-items:center; gap:8px;">
            <button type="button" class="pill" data-hmrange="90" data-hmtarget="graph">90d</button>
            <button type="button" class="pill active" data-hmrange="365" data-hmtarget="graph">365d</button>
          </div>
        </div>
        <div class="heatmap-wrap">
          <svg id="heatmap-graph-svg" class="heatmap-svg"></svg>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px; flex-wrap:wrap; gap:8px;">
          <span class="note-ref" id="hm-graph-summary"></span>
          <div class="heat-legend">
            <span>Less</span>
            <span class="heat-swatch" style="background:var(--heat-0)"></span>
            <span class="heat-swatch" style="background:var(--heat-1)"></span>
            <span class="heat-swatch" style="background:var(--heat-2)"></span>
            <span class="heat-swatch" style="background:var(--heat-3)"></span>
            <span class="heat-swatch" style="background:var(--heat-4)"></span>
            <span>More</span>
          </div>
        </div>
      </div>
    </section>

    <!-- VIEW 3: ANALYTICS -->
    <section class="panel" id="panel-analytics">
      <div class="surface-card">
        <div class="section-eyebrow">
          <span>Full Review Heatmap</span>
          <div style="display:flex; align-items:center; gap:8px;">
            <button type="button" class="pill active" data-hmrange="365" data-hmtarget="analytics">365d</button>
            <button type="button" class="pill" data-hmrange="90" data-hmtarget="analytics">90d</button>
          </div>
        </div>
        <div class="heatmap-wrap">
          <svg id="heatmap-analytics-svg" class="heatmap-svg"></svg>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px;">
          <span class="note-ref" id="hm-analytics-summary"></span>
          <div class="heat-legend">
            <span>Less</span>
            <span class="heat-swatch" style="background:var(--heat-0)"></span>
            <span class="heat-swatch" style="background:var(--heat-1)"></span>
            <span class="heat-swatch" style="background:var(--heat-2)"></span>
            <span class="heat-swatch" style="background:var(--heat-3)"></span>
            <span class="heat-swatch" style="background:var(--heat-4)"></span>
            <span>More</span>
          </div>
        </div>
      </div>

      <div class="analytics-grid">
        <div class="surface-card">
          <div class="section-eyebrow">
            <span>Forgetting Curve Explorer · R(t, S)</span>
            <span id="analytics-curve-label"></span>
          </div>
          <svg id="analytics-curve-svg" viewBox="0 0 540 210" style="width:100%; height:auto; display:block;"></svg>
          <div style="margin-top:10px; display:flex; align-items:center; gap:12px;">
            <label for="sim-retention-slider" class="note-ref" style="white-space:nowrap;">Target Retention: <strong id="sim-ret-val">90%</strong></label>
            <input type="range" id="sim-retention-slider" min="80" max="96" step="1" value="90" style="flex:1;" />
          </div>
          <div class="sim-box" id="sim-results"></div>
        </div>

        <div class="surface-card">
          <div class="section-eyebrow">
            <span>30-Day Due Forecast</span>
            <span id="forecast-summary"></span>
          </div>
          <svg id="forecast-svg" viewBox="0 0 540 210" style="width:100%; height:auto; display:block;"></svg>
          <div class="section-eyebrow" style="margin-top:14px;">
            <span>Rating Distribution</span>
            <span id="rating-total-label"></span>
          </div>
          <div id="rating-dist-bars"></div>
        </div>
      </div>
    </section>

    <!-- VIEW 4: BROWSE & LINT -->
    <section class="panel" id="panel-browse">
      <div class="browse-grid">
        <div class="surface-card">
          <div class="section-eyebrow">
            <span>Card Library</span>
            <span id="browse-count">0 cards</span>
          </div>
          <div style="display:flex; gap:8px; margin-bottom:12px; flex-wrap:wrap;">
            <input type="search" id="browse-search" placeholder="Search prompts, answers, #tags..." style="flex:1; min-width:180px;" />
            <select id="browse-type">
              <option value="">All Types</option>
              <option value="cloze">Cloze</option>
              <option value="qa">Q&amp;A</option>
              <option value="heading">Concept</option>
            </select>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Prompt &amp; Note</th>
                  <th>S / D / R</th>
                  <th>Due</th>
                </tr>
              </thead>
              <tbody id="browse-tbody"></tbody>
            </table>
          </div>
        </div>

        <aside class="surface-card">
          <div class="section-eyebrow">
            <span>Deck Health Linter</span>
            <span id="lint-summary-label"></span>
          </div>
          <div class="lint-list" id="lint-list"></div>
          <div style="margin-top:14px; display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="accent-sage" id="btn-lint-anki">Download Anki TSV</button>
            <button type="button" id="btn-lint-json">Export Backup JSON</button>
          </div>
        </aside>
      </div>
    </section>
  </div>

  <div id="tooltip" role="tooltip"></div>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>

  <script id="fsrsdeck-data" type="application/json">${embeddedJson}</script>
  <script>
  (function() {
    "use strict";

    var STORAGE_KEY = ${embeddedKey};
    var MS_PER_DAY = 86400000;
    var FSRS_DECAY = -0.5;
    var FSRS_FACTOR = Math.pow(0.9, 1 / FSRS_DECAY) - 1;
    var DEFAULT_W = [
      0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575,
      0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621
    ];
    var RATING_LABELS = { 1: "Again", 2: "Hard", 3: "Good", 4: "Easy" };
    var TRACK_COLORS = ["#2f6f5e", "#d94832", "#2e4a7d", "#b8761a", "#6b4f7d"];

    var DECK = JSON.parse(document.getElementById("fsrsdeck-data").textContent || "{}");
    var weights = (DECK.config && DECK.config.weights && DECK.config.weights.length >= 19)
      ? DECK.config.weights
      : DEFAULT_W;

    function esc(str) {
      return String(str == null ? "" : str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

    function formatUtcDate(ms) {
      var d = new Date(ms);
      var y = d.getUTCFullYear();
      var m = String(d.getUTCMonth() + 1).padStart(2, "0");
      var day = String(d.getUTCDate()).padStart(2, "0");
      return y + "-" + m + "-" + day;
    }

    function startOfUtcDay(ms) {
      var d = new Date(ms);
      return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    }

    function retrievability(elapsedDays, stability) {
      if (stability <= 0) return 0;
      return clamp(Math.pow(1 + FSRS_FACTOR * Math.max(0, elapsedDays) / stability, FSRS_DECAY), 0, 1);
    }

    function intervalFromStability(stability, reqR) {
      if (stability <= 0) return 0;
      var r = clamp(reqR, 0.5, 0.995);
      return clamp((stability / FSRS_FACTOR) * (Math.pow(r, 1 / FSRS_DECAY) - 1), 0.1, 36500);
    }

    function initS(g) { return Math.max(weights[g - 1], 0.1); }
    function initD(g) { return clamp(weights[4] - Math.exp(weights[5] * (g - 1)) + 1, 1, 10); }
    function nextD(d, g) {
      var dd = -weights[6] * (g - 3);
      var damped = d + dd * (10 - d) / 9;
      return clamp(weights[7] * initD(4) + (1 - weights[7]) * damped, 1, 10);
    }
    function shortTermS(s, g) {
      return Math.max(0.1, s * Math.exp(weights[17] * (g - 3 + weights[18])));
    }
    function recallS(d, s, r, g) {
      var hp = g === 2 ? weights[15] : 1;
      var eb = g === 4 ? weights[16] : 1;
      return Math.max(0.1, s * (Math.exp(weights[8]) * (11 - d) * Math.pow(s, -weights[9]) * (Math.exp(weights[10] * (1 - r)) - 1) * hp * eb + 1));
    }
    function forgetS(d, s, r) {
      var f = weights[11] * Math.pow(d, -weights[12]) * (Math.pow(s + 1, weights[13]) - 1) * Math.exp(weights[14] * (1 - r));
      return clamp(f, 0.1, Math.max(0.1, s));
    }
    function formatInterval(days) {
      if (days <= 0) return "now";
      if (days < 1 / 24) return Math.max(1, Math.round(days * 1440)) + "m";
      if (days < 1) return Math.max(1, Math.round(days * 24)) + "h";
      if (days < 30) return Math.round(days) + "d";
      if (days < 365) return (days / 30).toFixed(1).replace(/\\.0$/, "") + "mo";
      return (days / 365).toFixed(1).replace(/\\.0$/, "") + "y";
    }

    function scheduleCard(state, rating, nowMs, reqR) {
      var elapsed = state.lastReviewMs === null ? 0 : Math.max(0, (nowMs - state.lastReviewMs) / MS_PER_DAY);
      var curR = state.stability > 0 ? retrievability(elapsed, state.stability) : 0;
      var s, d, kind, iv, lapses = state.lapses;

      if (state.kind === "new" || state.stability <= 0) {
        s = initS(rating);
        d = initD(rating);
        if (rating === 1) { kind = "learning"; iv = 10 / 1440; }
        else if (rating === 2) { kind = "learning"; iv = 0.5; }
        else if (rating === 3) { kind = "review"; iv = Math.max(1, Math.round(intervalFromStability(s, reqR))); }
        else { kind = "review"; iv = Math.max(2, Math.round(intervalFromStability(s, reqR))); }
      } else if (state.kind === "learning" || state.kind === "relearning") {
        d = nextD(state.difficulty, rating);
        if (rating === 1) {
          s = Math.max(0.1, Math.min(state.stability, shortTermS(state.stability, 1)));
          kind = state.kind;
          if (state.kind === "relearning") lapses += 1;
          iv = 10 / 1440;
        } else if (rating === 2) {
          s = shortTermS(state.stability, 2);
          kind = "learning";
          iv = 0.5;
        } else if (rating === 3) {
          s = Math.max(state.stability, shortTermS(state.stability, 3));
          kind = "review";
          iv = Math.max(1, Math.round(intervalFromStability(s, reqR)));
        } else {
          s = Math.max(state.stability, shortTermS(state.stability, 4));
          kind = "review";
          iv = Math.max(2, Math.round(intervalFromStability(s, reqR)));
        }
      } else {
        d = nextD(state.difficulty, rating);
        if (rating === 1) {
          s = forgetS(state.difficulty, state.stability, curR);
          if (s >= state.stability) s = Math.max(0.1, state.stability * 0.5);
          kind = "relearning";
          lapses += 1;
          iv = 10 / 1440;
        } else {
          var cand = elapsed < 1 ? shortTermS(state.stability, rating) : recallS(state.difficulty, state.stability, curR, rating);
          s = rating >= 3 ? Math.max(state.stability * 1.01, cand) : Math.max(0.1, cand);
          kind = "review";
          var hardIv = Math.max(1, Math.round(intervalFromStability(Math.min(s, recallS(state.difficulty, state.stability, curR, 2)), reqR)));
          var goodIv = Math.max(2, Math.round(intervalFromStability(recallS(state.difficulty, state.stability, curR, 3), reqR)));
          if (rating === 2) iv = Math.max(1, Math.min(hardIv, Math.max(1, goodIv - 1)));
          else if (rating === 3) iv = Math.max(2, Math.max(goodIv, hardIv + 1));
          else iv = Math.max(3, Math.max(Math.round(intervalFromStability(s, reqR)), goodIv + 1));
        }
      }

      var nextState = {
        kind: kind,
        stability: Number(s.toFixed(4)),
        difficulty: Number(d.toFixed(4)),
        reps: state.reps + 1,
        lapses: lapses,
        lastReviewMs: nowMs,
        dueMs: Math.round(nowMs + iv * MS_PER_DAY),
        scheduledDays: iv >= 1 ? Math.round(iv) : Number(iv.toFixed(4))
      };
      return {
        rating: rating,
        label: RATING_LABELS[rating],
        state: nextState,
        intervalDays: iv,
        intervalLabel: formatInterval(iv),
        retrievability: curR
      };
    }

    // --- Persisted State ---
    var appState = {
      theme: "light",
      targetRetention: (DECK.config && DECK.config.requestRetention) || 0.9,
      cardStates: {},
      reviewLog: DECK.reviewLog ? DECK.reviewLog.slice() : [],
      activeTab: "review",
      queueMode: "due",
      trackFilter: "",
      nodeFilter: "",
      currentCardId: null,
      revealed: false,
      sessionReviewed: 0,
      undoStack: [],
      selectedNodeId: (DECK.graph.hubRanking && DECK.graph.hubRanking[0]) || (DECK.graph.nodes[0] && DECK.graph.nodes[0].id) || null,
      hmGraphRange: 365,
      hmAnalyticsRange: 365
    };

    function seedCardStates() {
      appState.cardStates = {};
      DECK.cards.forEach(function(c) {
        appState.cardStates[c.id] = Object.assign({}, c.state);
      });
    }

    function loadPersisted() {
      seedCardStates();
      try {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        var saved = JSON.parse(raw);
        if (saved.theme === "dark" || saved.theme === "light") appState.theme = saved.theme;
        if (typeof saved.targetRetention === "number") appState.targetRetention = clamp(saved.targetRetention, 0.8, 0.96);
        if (saved.cardStates && typeof saved.cardStates === "object") {
          Object.keys(saved.cardStates).forEach(function(id) {
            if (appState.cardStates[id]) appState.cardStates[id] = saved.cardStates[id];
          });
        }
        if (Array.isArray(saved.reviewLog)) appState.reviewLog = saved.reviewLog;
      } catch (_err) {
        // ignore storage errors in restricted offline modes
      }
    }

    function savePersisted() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          theme: appState.theme,
          targetRetention: appState.targetRetention,
          cardStates: appState.cardStates,
          reviewLog: appState.reviewLog
        }));
      } catch (_err) {
        // ignore storage quota errors
      }
    }

    function toast(msg) {
      var el = document.getElementById("toast");
      el.textContent = msg;
      el.classList.add("show");
      clearTimeout(toast._t);
      toast._t = setTimeout(function() { el.classList.remove("show"); }, 2200);
    }

    var tracks = Array.from(new Set(DECK.notes.map(function(n) { return n.track; })));
    function trackColor(track) {
      if (track === "Unresolved") return "var(--vermilion)";
      var idx = tracks.indexOf(track);
      return TRACK_COLORS[(idx >= 0 ? idx : 0) % TRACK_COLORS.length];
    }

    function getState(cardId) {
      return appState.cardStates[cardId];
    }

    function cardRet(cardId, nowMs) {
      var st = getState(cardId);
      if (!st || st.stability <= 0 || st.lastReviewMs === null) return 0;
      return retrievability(Math.max(0, (nowMs - st.lastReviewMs) / MS_PER_DAY), st.stability);
    }

    function computeLiveStats() {
      var now = Date.now();
      var endToday = startOfUtcDay(now) + MS_PER_DAY - 1;
      var due = 0, mastered = 0, active = 0, stabSum = 0, diffSum = 0, retSum = 0;
      DECK.cards.forEach(function(c) {
        var st = getState(c.id);
        if (st.dueMs <= endToday) due += 1;
        if (st.kind === "review" && st.stability >= 14) mastered += 1;
        if (st.stability > 0) {
          active += 1;
          stabSum += st.stability;
          diffSum += st.difficulty;
          retSum += cardRet(c.id, now);
        }
      });
      var cut30 = now - 30 * MS_PER_DAY;
      var rec = appState.reviewLog.filter(function(r) { return r.reviewedAtMs >= cut30; });
      var recPass = rec.filter(function(r) { return r.rating >= 2; }).length;
      var r30 = rec.length > 0 ? recPass / rec.length : (active > 0 ? retSum / active : 0);

      var daySet = {};
      var ratings = { 1: 0, 2: 0, 3: 0, 4: 0 };
      appState.reviewLog.forEach(function(r) {
        var d = formatUtcDate(r.reviewedAtMs);
        daySet[d] = (daySet[d] || 0) + 1;
        ratings[r.rating] = (ratings[r.rating] || 0) + 1;
      });
      var cursor = startOfUtcDay(now);
      if (!daySet[formatUtcDate(cursor)]) cursor -= MS_PER_DAY;
      var streak = 0;
      while (daySet[formatUtcDate(cursor)]) { streak += 1; cursor -= MS_PER_DAY; }

      return {
        due: due,
        mastered: mastered,
        avgS: active > 0 ? stabSum / active : 0,
        avgD: active > 0 ? diffSum / active : 0,
        avgR: active > 0 ? retSum / active : 0,
        r30: r30,
        streak: streak,
        ratings: ratings,
        totalReviews: appState.reviewLog.length
      };
    }

    function renderKpis() {
      var s = computeLiveStats();
      var html = [
        ["Due Today", s.due, "due", DECK.cards.length + " total cards"],
        ["Mastered", s.mastered, "sage", "stability >= 14d"],
        ["30d Retention", Math.round(s.r30 * 100) + "%", "sage", "target " + Math.round(appState.targetRetention * 100) + "%"],
        ["Avg Stability", s.avgS.toFixed(1) + "d", "", "avg D " + s.avgD.toFixed(1) + " / 10"],
        ["Study Streak", s.streak + "d", "", s.totalReviews + " logged reviews"]
      ].map(function(k) {
        return '<div class="kpi-box"><span class="kpi-label">' + esc(k[0]) +
          '</span><span class="kpi-val ' + k[2] + '">' + esc(k[1]) +
          '</span><span class="kpi-sub">' + esc(k[3]) + '</span></div>';
      }).join("");
      document.getElementById("kpi-strip").innerHTML = html;
      document.getElementById("badge-due").textContent = String(s.due);
      document.getElementById("badge-nodes").textContent = String(DECK.notes.length);
      var lintBadge = document.getElementById("badge-lint");
      lintBadge.textContent = String(DECK.lint.length);
      lintBadge.classList.toggle("alert", DECK.stats.lintCounts.error > 0);
    }

    function getFilteredQueue() {
      var now = Date.now();
      var endToday = startOfUtcDay(now) + MS_PER_DAY - 1;
      var list = DECK.cards.filter(function(c) {
        if (appState.trackFilter && c.track !== appState.trackFilter) return false;
        if (appState.nodeFilter && c.noteId !== appState.nodeFilter) return false;
        if (appState.queueMode === "cloze") return c.type === "cloze";
        if (appState.queueMode === "qa") return c.type === "qa";
        if (appState.queueMode === "heading") return c.type === "heading";
        if (appState.queueMode === "due") return getState(c.id).dueMs <= endToday;
        return true;
      });
      list.sort(function(a, b) {
        var sa = getState(a.id), sb = getState(b.id);
        return sa.dueMs - sb.dueMs || a.id.localeCompare(b.id);
      });
      return list;
    }

    function renderRichText(text, card, isAnswer) {
      var safe = esc(text);
      // Inline code
      safe = safe.replace(/\`([^\`]+)\`/g, "<code>$1</code>");
      // Inline wikilink button
      safe = safe.replace(/\\[\\[([^\\]|#]+)(?:#[^\\]|]*)?(?:\\|([^\\]]+))?\\]\\]/g, function(_m, target, alias) {
        var label = alias || target;
        return '<button type="button" class="wikilink-inline" data-jump-label="' + target.trim() + '">' + label.trim() + '</button>';
      });
      // Cloze blank / reveal formatting
      if (card.type === "cloze" && card.cloze) {
        if (!isAnswer) {
          safe = safe.replace(/\\[\\.\\.\\.(?:\\s*·\\s*([^\\]]+))?\\]/g, function(_m, hint) {
            return '<span class="cloze-blank">' + (hint ? "[ ... · " + hint + " ]" : "[ ... ]") + '</span>';
          });
        } else {
          var ansEsc = esc(card.cloze.answer.split(" / ")[0]);
          if (ansEsc.length >= 2) {
            var idx = safe.toLowerCase().indexOf(ansEsc.toLowerCase());
            if (idx !== -1) {
              safe = safe.slice(0, idx) + '<span class="cloze-reveal">' + safe.slice(idx, idx + ansEsc.length) + '</span>' + safe.slice(idx + ansEsc.length);
            }
          }
        }
      }
      return safe;
    }

    function renderCurveSvg(svgEl, stability, w, h, deckAvgS) {
      var pad = { l: 34, r: 12, t: 14, b: 24 };
      var pw = w - pad.l - pad.r;
      var ph = h - pad.t - pad.b;
      var s = Math.max(0.5, stability || deckAvgS || 7.5);
      var maxD = Math.max(14, Math.min(90, Math.round(Math.max(s, deckAvgS || 7.5) * 3)));
      var pts = [];
      var avgPts = [];
      for (var i = 0; i <= 48; i++) {
        var d = (maxD * i) / 48;
        var x = pad.l + (d / maxD) * pw;
        var y = pad.t + ph - retrievability(d, s) * ph;
        pts.push(x.toFixed(1) + "," + y.toFixed(1));
        if (deckAvgS && Math.abs(deckAvgS - s) > 0.3) {
          var ya = pad.t + ph - retrievability(d, deckAvgS) * ph;
          avgPts.push(x.toFixed(1) + "," + ya.toFixed(1));
        }
      }
      var targetY = pad.t + ph - appState.targetRetention * ph;
      var area = "M " + pad.l + "," + (pad.t + ph) + " L " + pts.join(" L ") + " L " + (pad.l + pw) + "," + (pad.t + ph) + " Z";
      var avgLine = avgPts.length ? '<path d="M ' + avgPts.join(" L ") + '" fill="none" stroke="var(--indigo)" stroke-opacity="0.5" stroke-width="1.6" stroke-dasharray="4 3" />' : "";
      var out = '<line x1="' + pad.l + '" y1="' + (pad.t + ph) + '" x2="' + (pad.l + pw) + '" y2="' + (pad.t + ph) + '" stroke="var(--border-strong)" stroke-width="1" />' +
        '<line x1="' + pad.l + '" y1="' + pad.t + '" x2="' + pad.l + '" y2="' + (pad.t + ph) + '" stroke="var(--border-strong)" stroke-width="1" />' +
        '<line x1="' + pad.l + '" y1="' + targetY.toFixed(1) + '" x2="' + (pad.l + pw) + '" y2="' + targetY.toFixed(1) + '" stroke="var(--vermilion)" stroke-width="1.1" stroke-dasharray="4 3" />' +
        '<text x="' + (pad.l - 5) + '" y="' + (pad.t + 4) + '" text-anchor="end" font-family="var(--mono)" font-size="9" fill="var(--ink-faint)">100%</text>' +
        '<text x="' + (pad.l - 5) + '" y="' + (targetY + 3).toFixed(1) + '" text-anchor="end" font-family="var(--mono)" font-size="9" fill="var(--vermilion)">' + Math.round(appState.targetRetention * 100) + '%</text>' +
        '<text x="' + (pad.l - 5) + '" y="' + (pad.t + ph) + '" text-anchor="end" font-family="var(--mono)" font-size="9" fill="var(--ink-faint)">0%</text>' +
        '<path d="' + area + '" fill="var(--sage)" fill-opacity="0.14" />' +
        avgLine +
        '<path d="M ' + pts.join(" L ") + '" fill="none" stroke="var(--sage)" stroke-width="2.4" stroke-linecap="round" />' +
        '<text x="' + pad.l + '" y="' + (h - 6) + '" font-family="var(--mono)" font-size="9" fill="var(--ink-faint)">0d</text>' +
        '<text x="' + (pad.l + pw / 2) + '" y="' + (h - 6) + '" text-anchor="middle" font-family="var(--mono)" font-size="9" fill="var(--ink-faint)">' + Math.round(maxD / 2) + 'd</text>' +
        '<text x="' + (pad.l + pw) + '" y="' + (h - 6) + '" text-anchor="end" font-family="var(--mono)" font-size="9" fill="var(--ink-faint)">' + maxD + 'd</text>';
      svgEl.innerHTML = out;
    }

    function renderReviewPanel() {
      var queue = getFilteredQueue();
      var currentCard = queue.find(function(c) { return c.id === appState.currentCardId; }) || queue[0] || null;
      appState.currentCardId = currentCard ? currentCard.id : null;

      // Render active node filter pill if present
      var pillsEl = document.getElementById("queue-pills");
      var oldNodePill = document.getElementById("active-node-pill");
      if (oldNodePill) oldNodePill.remove();
      if (appState.nodeFilter) {
        var nObj = DECK.graph.nodes.find(function(n) { return n.id === appState.nodeFilter; });
        var btn = document.createElement("button");
        btn.type = "button";
        btn.id = "active-node-pill";
        btn.className = "pill node-pill";
        btn.textContent = "Note: " + (nObj ? nObj.label : "Filtered") + " ×";
        btn.addEventListener("click", function() {
          appState.nodeFilter = "";
          appState.currentCardId = null;
          appState.revealed = false;
          renderReviewPanel();
        });
        pillsEl.appendChild(btn);
      }

      document.querySelectorAll("#queue-pills [data-qmode]").forEach(function(b) {
        b.classList.toggle("active", b.getAttribute("data-qmode") === appState.queueMode);
      });

      var stage = document.getElementById("study-stage");
      var dock = document.getElementById("action-dock");
      document.getElementById("btn-undo").disabled = appState.undoStack.length === 0;
      document.getElementById("session-progress-label").textContent = appState.sessionReviewed + " reviewed this session";

      if (!currentCard) {
        stage.innerHTML = '<div class="study-card" style="cursor:default; align-items:center; text-align:center;">' +
          '<div class="card-body-area">' +
          '<p style="font-family:var(--serif); font-size:2rem; margin:0; color:var(--sage);">All caught up for this filter.</p>' +
          '<p class="note-ref" style="margin:6px 0 0;">No cards due right now. Switch to All Cards to practice ahead, or inspect your Knowledge Graph.</p>' +
          '</div>' +
          '<div style="display:flex; gap:8px;">' +
          '<button type="button" class="primary" id="btn-show-all">Browse All Cards</button>' +
          '<button type="button" id="btn-goto-graph">Open Knowledge Graph</button>' +
          '</div></div>';
        dock.innerHTML = "";
        var ba = document.getElementById("btn-show-all");
        if (ba) ba.addEventListener("click", function() { appState.queueMode = "all"; renderReviewPanel(); });
        var bg = document.getElementById("btn-goto-graph");
        if (bg) bg.addEventListener("click", function() { switchTab("graph"); });
      } else {
        var st = getState(currentCard.id);
        var typeLabel = currentCard.type === "qa" ? "Q&A" : currentCard.type === "cloze" ? "Cloze" : "Concept";
        var tagsHtml = currentCard.tags.slice(0, 4).map(function(t) { return "#" + esc(t); }).join(" ");
        var ansHtml = appState.revealed
          ? '<div class="answer-block">' + renderRichText(currentCard.answer, currentCard, true) + '</div>'
          : '<div class="note-ref" style="opacity:0.75;">Click card or press Space to reveal answer</div>';

        stage.innerHTML = '<div class="study-card" id="active-card" data-type="' + esc(currentCard.type) + '">' +
          '<div class="study-card-meta">' +
            '<div class="meta-badges">' +
              '<span class="badge ' + esc(currentCard.type) + '">' + typeLabel + '</span>' +
              '<span class="badge">' + esc(currentCard.track) + '</span>' +
              (st.kind === "new" ? '<span class="badge new">New</span>' : "") +
            '</div>' +
            '<span class="note-ref">' + esc(currentCard.noteTitle) + ' · L' + currentCard.line + '</span>' +
          '</div>' +
          '<div class="card-body-area">' +
            '<p class="prompt-text">' + renderRichText(currentCard.prompt, currentCard, false) + '</p>' +
            ansHtml +
          '</div>' +
          '<div class="card-footer-tags">' +
            '<span>' + tagsHtml + '</span>' +
            '<span>reps ' + st.reps + ' · lapses ' + st.lapses + '</span>' +
          '</div>' +
        '</div>';

        var cardEl = document.getElementById("active-card");
        cardEl.addEventListener("click", function(ev) {
          if (ev.target.closest(".wikilink-inline")) return;
          if (!appState.revealed) {
            appState.revealed = true;
            renderReviewPanel();
          }
        });
        cardEl.querySelectorAll(".wikilink-inline").forEach(function(btn) {
          btn.addEventListener("click", function(ev) {
            ev.stopPropagation();
            var label = btn.getAttribute("data-jump-label") || "";
            var targetNode = DECK.graph.nodes.find(function(n) { return n.label.toLowerCase() === label.toLowerCase(); });
            if (targetNode) {
              appState.selectedNodeId = targetNode.id;
              switchTab("graph");
            }
          });
        });

        if (!appState.revealed) {
          dock.innerHTML = '<button type="button" class="reveal-btn" id="btn-reveal">Reveal Answer (Space)</button>';
          document.getElementById("btn-reveal").addEventListener("click", function() {
            appState.revealed = true;
            renderReviewPanel();
          });
        } else {
          var now = Date.now();
          var btns = [1, 2, 3, 4].map(function(r) {
            var p = scheduleCard(st, r, now, appState.targetRetention);
            return '<button type="button" class="rate-btn" data-rating="' + r + '">' +
              '<span class="r-name">' + p.label + '</span>' +
              '<span class="r-iv">' + esc(p.intervalLabel) + '</span>' +
              '<span class="r-key">key ' + r + '</span></button>';
          }).join("");
          dock.innerHTML = '<div class="rating-grid">' + btns + '</div>';
          dock.querySelectorAll(".rate-btn").forEach(function(b) {
            b.addEventListener("click", function() {
              rateCurrentCard(Number(b.getAttribute("data-rating")));
            });
          });
        }
      }

      // Sidebar telemetry
      var liveStats = computeLiveStats();
      if (currentCard) {
        var cs = getState(currentCard.id);
        var cr = cardRet(currentCard.id, Date.now());
        document.getElementById("side-state-kind").textContent = cs.kind.toUpperCase();
        document.getElementById("side-dsr").innerHTML =
          '<div class="dsr-tile"><div class="d-k">Diff (D)</div><div class="d-v">' + (cs.difficulty > 0 ? cs.difficulty.toFixed(1) : "—") + '</div></div>' +
          '<div class="dsr-tile"><div class="d-k">Stab (S)</div><div class="d-v">' + (cs.stability > 0 ? cs.stability.toFixed(1) + "d" : "—") + '</div></div>' +
          '<div class="dsr-tile"><div class="d-k">Ret (R)</div><div class="d-v" style="color:var(--sage)">' + (cs.stability > 0 ? Math.round(cr * 100) + "%" : "New") + '</div></div>';
        document.getElementById("side-curve-caption").textContent = "S = " + (cs.stability > 0 ? cs.stability.toFixed(1) : liveStats.avgS.toFixed(1) || "7.5") + "d";
        renderCurveSvg(document.getElementById("mini-curve-svg"), cs.stability > 0 ? cs.stability : liveStats.avgS, 320, 128, liveStats.avgS);
      } else {
        document.getElementById("side-state-kind").textContent = "DECK";
        document.getElementById("side-dsr").innerHTML =
          '<div class="dsr-tile"><div class="d-k">Diff (D)</div><div class="d-v">' + liveStats.avgD.toFixed(1) + '</div></div>' +
          '<div class="dsr-tile"><div class="d-k">Stab (S)</div><div class="d-v">' + liveStats.avgS.toFixed(1) + 'd</div></div>' +
          '<div class="dsr-tile"><div class="d-k">Ret (R)</div><div class="d-v" style="color:var(--sage)">' + Math.round(liveStats.avgR * 100) + '%</div></div>';
        document.getElementById("side-curve-caption").textContent = "avg S = " + liveStats.avgS.toFixed(1) + "d";
        renderCurveSvg(document.getElementById("mini-curve-svg"), liveStats.avgS, 320, 128, 0);
      }

      // Upcoming queue mini list
      document.getElementById("queue-count-label").textContent = queue.length + " cards";
      var qList = queue.slice(0, 6).map(function(c) {
        var cur = currentCard && c.id === currentCard.id ? " current" : "";
        return '<div class="queue-item' + cur + '" data-card-id="' + esc(c.id) + '">' +
          '<span class="queue-item-title">' + esc(c.prompt.slice(0, 52)) + '</span>' +
          '<span class="badge ' + esc(c.type) + '">' + c.type + '</span></div>';
      }).join("");
      document.getElementById("queue-mini-list").innerHTML = qList || '<span class="note-ref">Queue empty.</span>';
      document.querySelectorAll("#queue-mini-list .queue-item").forEach(function(el) {
        el.addEventListener("click", function() {
          appState.currentCardId = el.getAttribute("data-card-id");
          appState.revealed = false;
          renderReviewPanel();
        });
      });
    }

    function rateCurrentCard(rating) {
      if (!appState.currentCardId) return;
      var cardId = appState.currentCardId;
      var prevState = Object.assign({}, getState(cardId));
      var now = Date.now();
      var preview = scheduleCard(prevState, rating, now, appState.targetRetention);
      var logEntry = {
        id: "rev-" + now + "-" + Math.random().toString(36).slice(2, 7),
        cardId: cardId,
        rating: rating,
        reviewedAtMs: now,
        elapsedDays: prevState.lastReviewMs ? Number(((now - prevState.lastReviewMs) / MS_PER_DAY).toFixed(2)) : 0,
        scheduledDays: preview.state.scheduledDays,
        stabilityBefore: prevState.stability,
        stabilityAfter: preview.state.stability,
        difficultyAfter: preview.state.difficulty,
        retrievability: preview.retrievability
      };
      appState.undoStack.push({ cardId: cardId, prevState: prevState, logId: logEntry.id });
      appState.cardStates[cardId] = preview.state;
      appState.reviewLog.push(logEntry);
      appState.sessionReviewed += 1;
      appState.revealed = false;
      appState.currentCardId = null;
      savePersisted();
      renderKpis();
      renderReviewPanel();
      toast(preview.label + " → next review in " + preview.intervalLabel);
    }

    function undoLastReview() {
      var last = appState.undoStack.pop();
      if (!last) return;
      appState.cardStates[last.cardId] = last.prevState;
      appState.reviewLog = appState.reviewLog.filter(function(r) { return r.id !== last.logId; });
      appState.sessionReviewed = Math.max(0, appState.sessionReviewed - 1);
      appState.currentCardId = last.cardId;
      appState.revealed = true;
      savePersisted();
      renderKpis();
      renderReviewPanel();
      toast("Undid last rating");
    }

    // --- Force-Directed Knowledge Graph ---
    var graphPos = {};
    var graphPan = { x: 0, y: 0, scale: 1 };
    var hoveredNodeId = null;
    var graphInitDone = false;

    function initForceLayout() {
      if (graphInitDone) return;
      graphInitDone = true;
      var W = 820, H = 390;
      var nodes = DECK.graph.nodes;
      var edges = DECK.graph.edges;
      var byTrack = {};
      tracks.forEach(function(t, i) { byTrack[t] = i; });
      var trackCount = Math.max(1, tracks.length);

      nodes.forEach(function(n, idx) {
        var tIdx = byTrack[n.track] !== undefined ? byTrack[n.track] : trackCount;
        var angleBase = (tIdx / trackCount) * Math.PI * 2 - Math.PI * 0.72;
        var cx = W / 2 + Math.cos(angleBase) * (n.kind === "missing" ? 270 : 215);
        var cy = H / 2 + Math.sin(angleBase) * (n.kind === "missing" ? 110 : 92);
        var jitterA = idx * 2.3999632;
        var jitterR = 44 + (idx % 3) * 28;
        graphPos[n.id] = {
          x: clamp(cx + Math.cos(jitterA) * jitterR, 76, W - 76),
          y: clamp(cy + Math.sin(jitterA) * jitterR * 0.8, 42, H - 48),
          vx: 0,
          vy: 0
        };
      });

      // Run 200 deterministic force ticks with label-aware elliptical separation
      for (var iter = 0; iter < 200; iter++) {
        var alpha = 0.28 * (1 - iter / 220);
        for (var i = 0; i < nodes.length; i++) {
          var a = graphPos[nodes[i].id];
          for (var j = i + 1; j < nodes.length; j++) {
            var b = graphPos[nodes[j].id];
            var dx = a.x - b.x;
            var dy = a.y - b.y;
            // Mildly stretch vertical delta so horizontal labels don't collide
            var ady = dy * 1.45;
            var dist2 = dx * dx + ady * ady + 40;
            var dist = Math.sqrt(dist2);
            var rep = 10500 / dist2;
            var fx = (dx / dist) * rep;
            var fy = (ady / dist) * rep * 0.72;
            // Hard label-box cushion
            if (Math.abs(dx) < 118 && Math.abs(dy) < 52) {
              var pushX = dx === 0 ? 1 : dx / Math.abs(dx);
              var pushY = dy === 0 ? 1 : dy / Math.abs(dy);
              fx += pushX * 2.2;
              fy += pushY * 2.6;
            }
            a.vx += fx; a.vy += fy;
            b.vx -= fx; b.vy -= fy;
          }
        }
        edges.forEach(function(e) {
          var s = graphPos[e.source];
          var t = graphPos[e.target];
          if (!s || !t) return;
          var dx = t.x - s.x;
          var dy = t.y - s.y;
          var dist = Math.sqrt(dx * dx + dy * dy) || 1;
          var ideal = 128;
          var spring = (dist - ideal) * 0.032;
          var fx = (dx / dist) * spring;
          var fy = (dy / dist) * spring;
          s.vx += fx; s.vy += fy;
          t.vx -= fx; t.vy -= fy;
        });
        nodes.forEach(function(n) {
          var p = graphPos[n.id];
          p.vx += (W / 2 - p.x) * 0.008;
          p.vy += (H / 2 - p.y) * 0.015;
          p.x = clamp(p.x + p.vx * alpha, 78, W - 78);
          p.y = clamp(p.y + p.vy * alpha, 40, H - 52);
          p.vx *= 0.6;
          p.vy *= 0.6;
        });
      }
    }

    function renderGraph() {
      initForceLayout();
      var svg = document.getElementById("graph-svg");
      var legend = document.getElementById("graph-legend");
      legend.innerHTML = tracks.map(function(t) {
        return '<span><span class="legend-dot" style="background:' + trackColor(t) + '"></span>' + esc(t) + '</span>';
      }).join("") + '<span><span class="legend-dot" style="border:1.5px dashed var(--vermilion); background:transparent"></span>Missing</span>';

      var focusId = hoveredNodeId || appState.selectedNodeId;
      var activeNeighbors = {};
      if (focusId) {
        activeNeighbors[focusId] = true;
        DECK.graph.edges.forEach(function(e) {
          if (e.source === focusId) activeNeighbors[e.target] = true;
          if (e.target === focusId) activeNeighbors[e.source] = true;
        });
      }

      var defs = '<defs><marker id="arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ink-faint)" /></marker></defs>';
      var transform = "translate(" + graphPan.x.toFixed(1) + "," + graphPan.y.toFixed(1) + ") scale(" + graphPan.scale.toFixed(2) + ")";

      var edgeEls = DECK.graph.edges.map(function(e) {
        var a = graphPos[e.source];
        var b = graphPos[e.target];
        if (!a || !b) return "";
        var tgtNode = DECK.graph.nodes.find(function(n) { return n.id === e.target; });
        var rT = tgtNode ? 11 + tgtNode.centrality * 11 : 14;
        var dx = b.x - a.x, dy = b.y - a.y;
        var d = Math.sqrt(dx * dx + dy * dy) || 1;
        var ex = b.x - (dx / d) * (rT + 4);
        var ey = b.y - (dy / d) * (rT + 4);
        var connected = focusId && (e.source === focusId || e.target === focusId);
        var dim = focusId && !connected ? " dimmed" : "";
        var stroke = connected ? "var(--vermilion)" : "var(--ink-faint)";
        var sw = connected ? 2.2 : 1.25;
        return '<line class="graph-edge' + dim + '" x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) + '" x2="' + ex.toFixed(1) + '" y2="' + ey.toFixed(1) + '" stroke="' + stroke + '" stroke-opacity="' + (connected ? 0.92 : 0.45) + '" stroke-width="' + sw + '" marker-end="url(#arrow)" />';
      }).join("");

      var nodeEls = DECK.graph.nodes.map(function(n) {
        var p = graphPos[n.id];
        if (!p) return "";
        var r = n.kind === "missing" ? 10 : 11 + n.centrality * 11;
        var isSel = appState.selectedNodeId === n.id;
        var dim = focusId && !activeNeighbors[n.id] ? " dimmed" : "";
        var fill = n.kind === "missing" ? "var(--surface)" : trackColor(n.track);
        var stroke = isSel ? "var(--ink)" : (n.kind === "missing" ? "var(--vermilion)" : "var(--surface)");
        var dash = n.kind === "missing" ? ' stroke-dasharray="3 2"' : "";
        var orphanRing = n.isOrphan ? '<circle cx="0" cy="0" r="' + (r + 5).toFixed(1) + '" fill="none" stroke="var(--amber)" stroke-width="1.5" stroke-dasharray="4 3" />' : "";
        var shortLabel = n.label.length > 20 ? n.label.slice(0, 19) + "…" : n.label;
        return '<g class="graph-node' + dim + '" data-node-id="' + esc(n.id) + '" transform="translate(' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + ')">' +
          orphanRing +
          '<circle cx="0" cy="0" r="' + r.toFixed(1) + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + (isSel ? 3 : 2) + '"' + dash + ' />' +
          '<text x="0" y="' + (r + 13).toFixed(1) + '" text-anchor="middle" font-family="var(--mono)" font-size="9.5" font-weight="' + (isSel ? 600 : 500) + '" fill="var(--ink)">' + esc(shortLabel) + '</text>' +
          '</g>';
      }).join("");

      svg.innerHTML = defs + '<g id="graph-viewport" transform="' + transform + '">' + edgeEls + nodeEls + '</g>';

      svg.querySelectorAll(".graph-node").forEach(function(g) {
        var nid = g.getAttribute("data-node-id");
        g.addEventListener("mouseenter", function() {
          if (hoveredNodeId !== nid) { hoveredNodeId = nid; renderGraph(); }
        });
        g.addEventListener("mouseleave", function() {
          if (hoveredNodeId === nid) { hoveredNodeId = null; renderGraph(); }
        });
        g.addEventListener("click", function(ev) {
          ev.stopPropagation();
          appState.selectedNodeId = nid;
          renderGraph();
          renderInspector();
        });
        g.addEventListener("mousedown", function(ev) {
          ev.stopPropagation();
          var startX = ev.clientX, startY = ev.clientY;
          var origX = graphPos[nid].x, origY = graphPos[nid].y;
          function onMove(mEv) {
            var rect = svg.getBoundingClientRect();
            var sx = (820 / Math.max(1, rect.width)) / graphPan.scale;
            var sy = (390 / Math.max(1, rect.height)) / graphPan.scale;
            graphPos[nid].x = clamp(origX + (mEv.clientX - startX) * sx, 44, 776);
            graphPos[nid].y = clamp(origY + (mEv.clientY - startY) * sy, 30, 358);
            renderGraph();
          }
          function onUp() {
            window.removeEventListener("mousemove", onMove);
            window.removeEventListener("mouseup", onUp);
          }
          window.addEventListener("mousemove", onMove);
          window.addEventListener("mouseup", onUp);
        });
      });

      renderInspector();
    }

    function renderInspector() {
      var box = document.getElementById("node-inspector");
      var node = DECK.graph.nodes.find(function(n) { return n.id === appState.selectedNodeId; }) || DECK.graph.nodes[0];
      if (!node) {
        box.innerHTML = '<span class="note-ref">No nodes available.</span>';
        return;
      }
      var incoming = DECK.graph.edges.filter(function(e) { return e.target === node.id; })
        .map(function(e) { return DECK.graph.nodes.find(function(n) { return n.id === e.source; }); }).filter(Boolean);
      var outgoing = DECK.graph.edges.filter(function(e) { return e.source === node.id; })
        .map(function(e) { return DECK.graph.nodes.find(function(n) { return n.id === e.target; }); }).filter(Boolean);

      var noteCards = DECK.cards.filter(function(c) { return c.noteId === node.id; });
      var masteryPct = Math.round((node.mastery || 0) * 100);
      var flags = [];
      if (node.kind === "missing") flags.push('<span class="badge cloze">Unresolved Link</span>');
      if (node.isOrphan) flags.push('<span class="badge new">Orphan Note</span>');
      if (node.isPrerequisite) flags.push('<span class="badge heading">Prerequisite Hub</span>');

      var chipHtml = function(list) {
        if (!list.length) return '<span class="note-ref">None</span>';
        return list.map(function(n) {
          return '<button type="button" class="link-chip' + (n.kind === "missing" ? " missing" : "") + '" data-select-node="' + esc(n.id) + '">' + esc(n.label) + '</button>';
        }).join("");
      };

      box.innerHTML =
        '<div class="section-eyebrow"><span>Node Inspector</span><span>' + esc(node.track) + '</span></div>' +
        '<h2 style="font-family:var(--serif); font-size:1.75rem; line-height:1.15; margin:0;">' + esc(node.label) + '</h2>' +
        (flags.length ? '<div style="display:flex; gap:6px; flex-wrap:wrap;">' + flags.join("") + '</div>' : "") +
        '<div class="dsr-grid">' +
          '<div class="dsr-tile"><div class="d-k">Cards</div><div class="d-v">' + noteCards.length + '</div></div>' +
          '<div class="dsr-tile"><div class="d-k">In / Out</div><div class="d-v">' + node.inDegree + '/' + node.outDegree + '</div></div>' +
          '<div class="dsr-tile"><div class="d-k">Central.</div><div class="d-v">' + Math.round(node.centrality * 100) + '</div></div>' +
        '</div>' +
        '<div><div class="section-eyebrow"><span>Mastery Score</span><span>' + masteryPct + '%</span></div><div class="meter-bar"><div class="meter-fill" style="width:' + masteryPct + '%"></div></div></div>' +
        '<div><div class="section-eyebrow"><span>Incoming Backlinks (' + incoming.length + ')</span></div><div class="link-chips">' + chipHtml(incoming) + '</div></div>' +
        '<div><div class="section-eyebrow"><span>Outgoing Wikilinks (' + outgoing.length + ')</span></div><div class="link-chips">' + chipHtml(outgoing) + '</div></div>' +
        (noteCards.length > 0 ? '<button type="button" class="primary" id="btn-study-node" style="margin-top:auto;">Study ' + noteCards.length + ' Card' + (noteCards.length === 1 ? "" : "s") + ' →</button>' : '<span class="note-ref" style="margin-top:auto;">Create this Markdown note to resolve the link.</span>');

      box.querySelectorAll("[data-select-node]").forEach(function(b) {
        b.addEventListener("click", function() {
          appState.selectedNodeId = b.getAttribute("data-select-node");
          renderGraph();
        });
      });
      var sn = document.getElementById("btn-study-node");
      if (sn) {
        sn.addEventListener("click", function() {
          appState.nodeFilter = node.id;
          appState.queueMode = "all";
          appState.currentCardId = null;
          appState.revealed = false;
          switchTab("review");
        });
      }
    }

    // --- Heatmap (90d / 365d) ---
    function renderHeatmap(svgId, summaryId, days) {
      var svg = document.getElementById(svgId);
      var byDate = {};
      appState.reviewLog.forEach(function(r) {
        var d = formatUtcDate(r.reviewedAtMs);
        if (!byDate[d]) byDate[d] = { count: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
        byDate[d].count += 1;
        byDate[d][r.rating] += 1;
      });

      var weeks = Math.ceil(days / 7);
      var cell = days > 120 ? 18 : 16;
      var gap = days > 120 ? 4 : 4;
      var padL = 32, padT = 18;
      var width = padL + weeks * (cell + gap) + 6;
      var height = padT + 7 * (cell + gap) + 4;
      svg.setAttribute("viewBox", "0 0 " + width + " " + height);
      svg.style.width = days > 120 ? "100%" : width + "px";
      svg.style.maxWidth = "100%";
      svg.style.height = "auto";

      var maxCount = 4;
      Object.keys(byDate).forEach(function(k) {
        if (byDate[k].count > maxCount) maxCount = byDate[k].count;
      });

      var today = startOfUtcDay(Date.now());
      var months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
      var cells = [];
      var labels = [];
      var lastMonth = -1;
      var totalInRange = 0;
      var activeDays = 0;

      for (var col = 0; col < weeks; col++) {
        var firstDayMs = today - ((weeks - 1 - col) * 7 + 6) * MS_PER_DAY;
        var mo = new Date(firstDayMs).getUTCMonth();
        if (mo !== lastMonth && col < weeks - 1) {
          labels.push('<text x="' + (padL + col * (cell + gap)) + '" y="12" font-family="var(--mono)" font-size="9" fill="var(--ink-faint)">' + months[mo] + '</text>');
          lastMonth = mo;
        }
        for (var row = 0; row < 7; row++) {
          var back = (weeks - 1 - col) * 7 + (6 - row);
          var ms = today - back * MS_PER_DAY;
          var ds = formatUtcDate(ms);
          var entry = byDate[ds] || { count: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
          if (back < days) {
            totalInRange += entry.count;
            if (entry.count > 0) activeDays += 1;
          }
          var level = 0;
          if (entry.count > 0) {
            var ratio = entry.count / maxCount;
            level = ratio > 0.72 ? 4 : ratio > 0.45 ? 3 : ratio > 0.2 ? 2 : 1;
          }
          var tip = ds + " · " + entry.count + " review" + (entry.count === 1 ? "" : "s") +
            (entry.count > 0 ? " (Again " + entry[1] + ", Hard " + entry[2] + ", Good " + entry[3] + ", Easy " + entry[4] + ")" : "");
          cells.push('<rect class="heatmap-cell" x="' + (padL + col * (cell + gap)) + '" y="' + (padT + row * (cell + gap)) +
            '" width="' + cell + '" height="' + cell + '" rx="2.5" fill="var(--heat-' + level + ')" data-tip="' + esc(tip) + '" />');
        }
      }
      var dow = ["","Mon","","Wed","","Fri",""].map(function(l, i) {
        return l ? '<text x="2" y="' + (padT + i * (cell + gap) + cell - 2) + '" font-family="var(--mono)" font-size="8.5" fill="var(--ink-faint)">' + l + '</text>' : "";
      }).join("");

      svg.innerHTML = dow + labels.join("") + cells.join("");
      document.getElementById(summaryId).textContent = totalInRange + " reviews across " + activeDays + " active days in the last " + days + " days";

      svg.querySelectorAll(".heatmap-cell").forEach(function(rect) {
        rect.addEventListener("mousemove", function(ev) { showTooltip(rect.getAttribute("data-tip"), ev.clientX, ev.clientY); });
        rect.addEventListener("mouseleave", hideTooltip);
      });
    }

    // --- Analytics Panel ---
    function renderAnalytics() {
      renderHeatmap("heatmap-analytics-svg", "hm-analytics-summary", appState.hmAnalyticsRange);
      var stats = computeLiveStats();
      var slider = document.getElementById("sim-retention-slider");
      var reqR = Number(slider.value) / 100;
      appState.targetRetention = reqR;
      document.getElementById("sim-ret-val").textContent = slider.value + "%";
      document.getElementById("analytics-curve-label").textContent = "deck avg S = " + (stats.avgS || 7.5).toFixed(1) + "d";
      renderCurveSvg(document.getElementById("analytics-curve-svg"), stats.avgS || 7.5, 540, 210, 0);

      // Compute retention tradeoff simulation
      var baseIvFactor = Math.pow(0.9, 1 / FSRS_DECAY) - 1;
      var newIvFactor = Math.pow(reqR, 1 / FSRS_DECAY) - 1;
      var mult = newIvFactor > 0 ? baseIvFactor / newIvFactor : 1;
      var steadySum = 0;
      for (var i = 0; i < 12; i++) {
        steadySum += Math.pow(1 + newIvFactor * ((i + 0.5) / 12), FSRS_DECAY);
      }
      var steadyR = steadySum / 12;
      var baseDaily = Math.max(1, DECK.forecast30d.reduce(function(a, d) { return a + d.dueCount; }, 0) / 30);
      var estDaily = baseDaily * mult;

      document.getElementById("sim-results").innerHTML =
        '<div class="sim-stat"><span class="kpi-label">Est. Daily Load</span><div class="kpi-val" style="font-size:1.5rem">' + estDaily.toFixed(1) + '</div><span class="kpi-sub">reviews / day</span></div>' +
        '<div class="sim-stat"><span class="kpi-label">Steady Recall</span><div class="kpi-val sage" style="font-size:1.5rem">' + Math.round(steadyR * 100) + '%</div><span class="kpi-sub">mean R(t)</span></div>' +
        '<div class="sim-stat"><span class="kpi-label">Load vs 90%</span><div class="kpi-val" style="font-size:1.5rem">' + mult.toFixed(2) + '×</div><span class="kpi-sub">interval shift</span></div>';

      // 30-day live forecast bar chart
      var now = startOfUtcDay(Date.now());
      var buckets = new Array(30).fill(0);
      DECK.cards.forEach(function(c) {
        var off = Math.floor((startOfUtcDay(getState(c.id).dueMs) - now) / MS_PER_DAY);
        if (off <= 0) buckets[0] += 1;
        else if (off < 30) buckets[off] += 1;
      });
      var maxB = Math.max(4, Math.max.apply(null, buckets));
      var fSvg = document.getElementById("forecast-svg");
      var pad = { l: 28, r: 12, t: 14, b: 24 };
      var bw = (540 - pad.l - pad.r) / 30;
      var ph = 210 - pad.t - pad.b;
      var bars = buckets.map(function(cnt, idx) {
        var bh = (cnt / maxB) * ph;
        var x = pad.l + idx * bw + 1.5;
        var y = pad.t + ph - bh;
        var ds = formatUtcDate(now + idx * MS_PER_DAY);
        var fill = idx === 0 ? "var(--vermilion)" : "var(--sage)";
        return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(3, bw - 3).toFixed(1) + '" height="' + Math.max(1, bh).toFixed(1) + '" rx="2" fill="' + fill + '" data-tip="' + ds + ': ' + cnt + ' due" />';
      }).join("");
      fSvg.innerHTML =
        '<line x1="' + pad.l + '" y1="' + (pad.t + ph) + '" x2="' + (540 - pad.r) + '" y2="' + (pad.t + ph) + '" stroke="var(--border-strong)" />' +
        '<text x="' + (pad.l - 4) + '" y="' + (pad.t + 8) + '" text-anchor="end" font-family="var(--mono)" font-size="9" fill="var(--ink-faint)">' + maxB + '</text>' +
        '<text x="' + (pad.l - 4) + '" y="' + (pad.t + ph) + '" text-anchor="end" font-family="var(--mono)" font-size="9" fill="var(--ink-faint)">0</text>' +
        bars +
        '<text x="' + pad.l + '" y="204" font-family="var(--mono)" font-size="9" fill="var(--ink-faint)">Today</text>' +
        '<text x="270" y="204" text-anchor="middle" font-family="var(--mono)" font-size="9" fill="var(--ink-faint)">+15d</text>' +
        '<text x="528" y="204" text-anchor="end" font-family="var(--mono)" font-size="9" fill="var(--ink-faint)">+30d</text>';
      fSvg.querySelectorAll("rect[data-tip]").forEach(function(r) {
        r.addEventListener("mousemove", function(ev) { showTooltip(r.getAttribute("data-tip"), ev.clientX, ev.clientY); });
        r.addEventListener("mouseleave", hideTooltip);
      });
      document.getElementById("forecast-summary").textContent = buckets.reduce(function(a, b) { return a + b; }, 0) + " total due";

      // Rating distribution bars
      var tot = Math.max(1, stats.totalReviews);
      document.getElementById("rating-total-label").textContent = stats.totalReviews + " logged";
      var distHtml = [
        [1, "Again", "var(--vermilion)"],
        [2, "Hard", "var(--amber)"],
        [3, "Good", "var(--sage)"],
        [4, "Easy", "var(--indigo)"]
      ].map(function(row) {
        var c = stats.ratings[row[0]] || 0;
        var pct = Math.round((c / tot) * 100);
        return '<div style="display:grid; grid-template-columns:54px 1fr 68px; align-items:center; gap:8px; margin-bottom:6px; font-family:var(--mono); font-size:0.72rem;">' +
          '<span>' + row[1] + '</span>' +
          '<div class="meter-bar"><div class="meter-fill" style="width:' + pct + '%; background:' + row[2] + '"></div></div>' +
          '<span style="text-align:right; color:var(--ink-muted)">' + c + ' (' + pct + '%)</span></div>';
      }).join("");
      document.getElementById("rating-dist-bars").innerHTML = distHtml;
    }

    // --- Browse & Lint ---
    function renderBrowseAndLint() {
      var q = (document.getElementById("browse-search").value || "").trim().toLowerCase();
      var tf = document.getElementById("browse-type").value;
      var filtered = DECK.cards.filter(function(c) {
        if (appState.trackFilter && c.track !== appState.trackFilter) return false;
        if (tf && c.type !== tf) return false;
        if (!q) return true;
        return (c.prompt + " " + c.answer + " " + c.noteTitle + " " + c.tags.join(" ")).toLowerCase().indexOf(q) !== -1;
      });
      document.getElementById("browse-count").textContent = filtered.length + " cards";
      var now = Date.now();
      document.getElementById("browse-tbody").innerHTML = filtered.map(function(c) {
        var st = getState(c.id);
        var cr = st.stability > 0 ? Math.round(cardRet(c.id, now) * 100) + "%" : "New";
        var dueDays = (st.dueMs - now) / MS_PER_DAY;
        var dueStr = dueDays <= 0 ? '<span style="color:var(--vermilion); font-weight:600">Due</span>' : formatInterval(dueDays);
        return '<tr class="clickable-row" data-jump-card="' + esc(c.id) + '">' +
          '<td><span class="badge ' + esc(c.type) + '">' + esc(c.type) + '</span></td>' +
          '<td><div style="font-weight:500">' + esc(c.prompt.slice(0, 95)) + '</div><div class="note-ref">' + esc(c.noteTitle) + ' · ' + esc(c.track) + '</div></td>' +
          '<td style="font-family:var(--mono); font-size:0.72rem; white-space:nowrap">' + (st.stability > 0 ? st.stability.toFixed(1) + "d / " + st.difficulty.toFixed(1) + " / " + cr : "— / — / New") + '</td>' +
          '<td style="font-family:var(--mono); font-size:0.72rem; white-space:nowrap">' + dueStr + '</td></tr>';
      }).join("") || '<tr><td colspan="4" class="note-ref">No cards match your filter.</td></tr>';

      document.querySelectorAll("#browse-tbody [data-jump-card]").forEach(function(tr) {
        tr.addEventListener("click", function() {
          appState.currentCardId = tr.getAttribute("data-jump-card");
          appState.queueMode = "all";
          appState.nodeFilter = "";
          appState.revealed = false;
          switchTab("review");
        });
      });

      document.getElementById("lint-summary-label").textContent =
        DECK.stats.lintCounts.error + " err · " + DECK.stats.lintCounts.warn + " warn · " + DECK.stats.lintCounts.info + " info";
      document.getElementById("lint-list").innerHTML = DECK.lint.length
        ? DECK.lint.map(function(issue) {
            return '<div class="lint-item ' + esc(issue.severity) + '">' +
              '<div class="lint-item-head"><span>' + esc(issue.severity.toUpperCase()) + " · " + esc(issue.rule) + '</span><span>' + esc(issue.filePath) + (issue.line ? ":" + issue.line : "") + '</span></div>' +
              '<div style="font-size:0.86rem">' + esc(issue.message) + '</div></div>';
          }).join("")
        : '<div class="note-ref">Deck health check passed with zero issues.</div>';
    }

    // --- Export helpers ---
    function downloadFile(filename, content, mime) {
      var blob = new Blob([content], { type: mime });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
    }

    function exportJson() {
      var payload = {
        exportedAt: new Date().toISOString(),
        deckTitle: DECK.title,
        targetRetention: appState.targetRetention,
        cardStates: appState.cardStates,
        reviewLog: appState.reviewLog
      };
      downloadFile("fsrsdeck-backup.json", JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
      toast("Downloaded JSON backup");
    }

    function exportAnkiTsv() {
      var rows = [
        "#separator:tab",
        "#html:true",
        "#deck:" + DECK.title.replace(/[\\r\\n\\t]+/g, " "),
        "#tags column:4"
      ];
      DECK.cards.forEach(function(c) {
        var f = esc(c.prompt).replace(/\\r?\\n/g, "<br>").replace(/\\t/g, "    ");
        var b = esc(c.answer).replace(/\\r?\\n/g, "<br>").replace(/\\t/g, "    ");
        if (c.type === "cloze" && c.cloze) {
          b += "<br><small>Cloze: <b>" + esc(c.cloze.answer) + "</b></small>";
        }
        var meta = esc(c.track + " · " + c.noteTitle).replace(/\\t/g, "    ");
        var tags = ["fsrsdeck::" + c.type].concat(c.tags.map(function(t) { return t.replace(/\\s+/g, "_"); })).join(" ");
        rows.push(f + "\\t" + b + "\\t" + meta + "\\t" + tags);
      });
      downloadFile("fsrsdeck-anki.tsv", rows.join("\\n") + "\\n", "text/tab-separated-values;charset=utf-8");
      toast("Downloaded Anki TSV");
    }

    // --- Tooltip ---
    function showTooltip(text, x, y) {
      var tip = document.getElementById("tooltip");
      tip.textContent = text;
      tip.style.left = Math.min(window.innerWidth - 270, x + 12) + "px";
      tip.style.top = Math.max(8, y - 34) + "px";
      tip.classList.add("visible");
    }
    function hideTooltip() {
      document.getElementById("tooltip").classList.remove("visible");
    }

    // --- Navigation & Events ---
    function switchTab(name) {
      appState.activeTab = name;
      document.querySelectorAll(".tab-btn").forEach(function(b) {
        b.classList.toggle("active", b.getAttribute("data-tab") === name);
      });
      document.querySelectorAll(".panel").forEach(function(p) {
        p.classList.toggle("active", p.id === "panel-" + name);
      });
      if (name === "review") renderReviewPanel();
      if (name === "graph") {
        renderGraph();
        renderHeatmap("heatmap-graph-svg", "hm-graph-summary", appState.hmGraphRange);
      }
      if (name === "analytics") renderAnalytics();
      if (name === "browse") renderBrowseAndLint();
    }

    function applyTheme() {
      document.documentElement.setAttribute("data-theme", appState.theme);
      document.getElementById("btn-theme").textContent = appState.theme === "dark" ? "Light Mode" : "Dark Mode";
    }

    // Boot
    loadPersisted();
    applyTheme();

    var trackSel = document.getElementById("track-filter");
    tracks.forEach(function(t) {
      var opt = document.createElement("option");
      opt.value = t;
      opt.textContent = t;
      trackSel.appendChild(opt);
    });
    trackSel.addEventListener("change", function() {
      appState.trackFilter = trackSel.value;
      appState.currentCardId = null;
      appState.revealed = false;
      renderReviewPanel();
      if (appState.activeTab === "browse") renderBrowseAndLint();
    });

    document.querySelectorAll(".tab-btn").forEach(function(btn) {
      btn.addEventListener("click", function() { switchTab(btn.getAttribute("data-tab")); });
    });

    document.querySelectorAll("#queue-pills [data-qmode]").forEach(function(btn) {
      btn.addEventListener("click", function() {
        appState.queueMode = btn.getAttribute("data-qmode");
        appState.currentCardId = null;
        appState.revealed = false;
        renderReviewPanel();
      });
    });

    document.querySelectorAll("[data-hmrange]").forEach(function(btn) {
      btn.addEventListener("click", function() {
        var target = btn.getAttribute("data-hmtarget");
        var range = Number(btn.getAttribute("data-hmrange"));
        document.querySelectorAll('[data-hmtarget="' + target + '"]').forEach(function(b) {
          b.classList.toggle("active", Number(b.getAttribute("data-hmrange")) === range);
        });
        if (target === "graph") {
          appState.hmGraphRange = range;
          renderHeatmap("heatmap-graph-svg", "hm-graph-summary", range);
        } else {
          appState.hmAnalyticsRange = range;
          renderHeatmap("heatmap-analytics-svg", "hm-analytics-summary", range);
        }
      });
    });

    document.getElementById("btn-undo").addEventListener("click", undoLastReview);
    document.getElementById("btn-theme").addEventListener("click", function() {
      appState.theme = appState.theme === "dark" ? "light" : "dark";
      applyTheme();
      savePersisted();
    });
    document.getElementById("btn-export-json").addEventListener("click", exportJson);
    document.getElementById("btn-lint-json").addEventListener("click", exportJson);
    document.getElementById("btn-export-anki").addEventListener("click", exportAnkiTsv);
    document.getElementById("btn-lint-anki").addEventListener("click", exportAnkiTsv);
    document.getElementById("btn-reset").addEventListener("click", function() {
      localStorage.removeItem(STORAGE_KEY);
      appState.reviewLog = DECK.reviewLog ? DECK.reviewLog.slice() : [];
      appState.undoStack = [];
      appState.sessionReviewed = 0;
      appState.revealed = false;
      seedCardStates();
      renderKpis();
      switchTab(appState.activeTab);
      toast("Progress reset to snapshot defaults");
    });

    document.getElementById("btn-zoom-in").addEventListener("click", function() {
      graphPan.scale = clamp(graphPan.scale * 1.18, 0.55, 2.4);
      renderGraph();
    });
    document.getElementById("btn-zoom-out").addEventListener("click", function() {
      graphPan.scale = clamp(graphPan.scale / 1.18, 0.55, 2.4);
      renderGraph();
    });
    document.getElementById("btn-zoom-reset").addEventListener("click", function() {
      graphPan = { x: 0, y: 0, scale: 1 };
      renderGraph();
    });

    // Graph background pan
    (function() {
      var svg = document.getElementById("graph-svg");
      svg.addEventListener("mousedown", function(ev) {
        if (ev.target.closest(".graph-node")) return;
        var sx = ev.clientX, sy = ev.clientY;
        var ox = graphPan.x, oy = graphPan.y;
        function onMove(mEv) {
          var rect = svg.getBoundingClientRect();
          graphPan.x = ox + (mEv.clientX - sx) * (820 / Math.max(1, rect.width));
          graphPan.y = oy + (mEv.clientY - sy) * (390 / Math.max(1, rect.height));
          var vp = document.getElementById("graph-viewport");
          if (vp) vp.setAttribute("transform", "translate(" + graphPan.x.toFixed(1) + "," + graphPan.y.toFixed(1) + ") scale(" + graphPan.scale.toFixed(2) + ")");
        }
        function onUp() {
          window.removeEventListener("mousemove", onMove);
          window.removeEventListener("mouseup", onUp);
        }
        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
      });
    })();

    document.getElementById("sim-retention-slider").value = String(Math.round(appState.targetRetention * 100));
    document.getElementById("sim-retention-slider").addEventListener("input", function() {
      renderAnalytics();
      renderKpis();
      savePersisted();
    });

    document.getElementById("browse-search").addEventListener("input", renderBrowseAndLint);
    document.getElementById("browse-type").addEventListener("change", renderBrowseAndLint);

    // Keyboard shortcuts for fast review
    window.addEventListener("keydown", function(ev) {
      if (ev.target && (ev.target.tagName === "INPUT" || ev.target.tagName === "TEXTAREA" || ev.target.tagName === "SELECT")) return;
      if (appState.activeTab !== "review") return;
      if (ev.code === "Space") {
        ev.preventDefault();
        if (appState.currentCardId && !appState.revealed) {
          appState.revealed = true;
          renderReviewPanel();
        }
      } else if (ev.key === "u" || ev.key === "U") {
        undoLastReview();
      } else if (appState.revealed && (ev.key === "1" || ev.key === "2" || ev.key === "3" || ev.key === "4")) {
        rateCurrentCard(Number(ev.key));
      }
    });

    renderKpis();
    renderReviewPanel();
  })();
  </script>
</body>
</html>
`;
}
