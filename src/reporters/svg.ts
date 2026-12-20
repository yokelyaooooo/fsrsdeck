import { formatUtcDate, MS_PER_DAY, startOfUtcDay } from "../fsrs.js";
import type { StudyDeck } from "../types.js";

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function truncate(value: string, maxLen: number): string {
  if (value.length <= maxLen) return value;
  return `${value.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

const TRACK_COLORS = ["#2f6f5e", "#d94832", "#2e4a7d", "#b8761a", "#6b4f7d"];

export function renderHeroSvg(deck: StudyDeck): string {
  const width = 1200;
  const height = 630;
  const { stats, graph, forgettingCurve, dailyActivity } = deck;

  // Build track color map
  const tracks = [...new Set(graph.nodes.filter((n) => n.kind === "note").map((n) => n.track))];
  const colorForTrack = (track: string): string => {
    const idx = tracks.indexOf(track);
    return TRACK_COLORS[(idx >= 0 ? idx : 0) % TRACK_COLORS.length] ?? "#2f6f5e";
  };

  // --- Forgetting Curve plot (right-top card: x=680..1136, y=148..324) ---
  const fcX = 706;
  const fcY = 186;
  const fcW = 408;
  const fcH = 112;
  const maxDay = Math.max(1, forgettingCurve[forgettingCurve.length - 1]?.day ?? 30);
  const fcCoords = forgettingCurve.map((pt) => {
    const x = fcX + (pt.day / maxDay) * fcW;
    const y = fcY + fcH - Math.max(0, Math.min(1, pt.retrievability)) * fcH;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const fcLine = fcCoords.length > 0 ? `M ${fcCoords.join(" L ")}` : "";
  const fcArea =
    fcCoords.length > 0
      ? `M ${fcX},${(fcY + fcH).toFixed(1)} L ${fcCoords.join(" L ")} L ${(fcX + fcW).toFixed(1)},${(fcY + fcH).toFixed(1)} Z`
      : "";
  const targetY = fcY + fcH - deck.config.requestRetention * fcH;

  // --- Mini Directed Knowledge Graph (right-bottom-left: cx=800, cy=468) ---
  const noteNodes = graph.nodes.filter((n) => n.kind === "note").slice(0, 12);
  const graphIds = new Set(noteNodes.map((n) => n.id));
  const nodePos = new Map<string, { x: number; y: number }>();
  const gCx = 812;
  const gCy = 492;
  noteNodes.forEach((n, i) => {
    const angle = (i / Math.max(1, noteNodes.length)) * Math.PI * 2 - Math.PI / 2;
    const ring = n.centrality > 0.72 ? 38 : i % 2 === 0 ? 72 : 90;
    nodePos.set(n.id, {
      x: gCx + Math.cos(angle) * ring * 1.15,
      y: gCy + Math.sin(angle) * ring * 0.62,
    });
  });

  const graphEdgesSvg = graph.edges
    .filter((e) => graphIds.has(e.source) && graphIds.has(e.target))
    .slice(0, 26)
    .map((e) => {
      const a = nodePos.get(e.source);
      const b = nodePos.get(e.target);
      if (!a || !b) return "";
      return `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="#8d8678" stroke-opacity="0.42" stroke-width="1.4" />`;
    })
    .join("\n        ");

  const graphNodesSvg = noteNodes
    .map((n) => {
      const p = nodePos.get(n.id);
      if (!p) return "";
      const r = 6 + n.centrality * 6.5;
      const fill = colorForTrack(n.track);
      return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" stroke="#fffdf8" stroke-width="2" />`;
    })
    .join("\n        ");

  // --- Mini 91-day Heatmap Strip (13 cols × 7 rows) inside right-bottom-right ---
  const hmX = 958;
  const hmY = 418;
  const cell = 10;
  const gap = 3;
  const dayMap = new Map(dailyActivity.map((d) => [d.date, d.count]));
  const todayDay = startOfUtcDay(deck.generatedAtMs);
  const maxActivity = Math.max(4, ...dailyActivity.map((d) => d.count));
  const heatCells: string[] = [];
  for (let col = 0; col < 13; col++) {
    for (let row = 0; row < 7; row++) {
      const daysBack = (12 - col) * 7 + (6 - row);
      const dateStr = formatUtcDate(todayDay - daysBack * MS_PER_DAY);
      const count = dayMap.get(dateStr) ?? 0;
      let fill = "#ebe5d8";
      if (count > 0) {
        const ratio = count / maxActivity;
        if (ratio > 0.72) fill = "#1e5143";
        else if (ratio > 0.45) fill = "#2f6f5e";
        else if (ratio > 0.22) fill = "#679c8c";
        else fill = "#a9c7bc";
      }
      const x = hmX + col * (cell + gap);
      const y = hmY + row * (cell + gap);
      heatCells.push(
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${fill}" />`
      );
    }
  }

  const retentionPct = `${Math.round(stats.retentionRate30d * 100)}%`;
  const titleText = xmlEscape(truncate(deck.title, 34));
  const subtitleText = deck.isDemo
    ? "Distributed Systems · Machine Learning · Rust Memory"
    : `${stats.totalNotes} Markdown notes · ${graph.edges.length} directed wikilinks`;

  const trackPills = tracks
    .slice(0, 3)
    .map((t, i) => {
      const px = 68 + i * 184;
      const color = colorForTrack(t);
      return `<g transform="translate(${px}, 548)">
        <rect x="0" y="0" width="172" height="30" rx="15" fill="#fffdf8" stroke="#d8d0c0" stroke-width="1" />
        <circle cx="16" cy="15" r="4.5" fill="${color}" />
        <text x="29" y="19.5" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11.5" fill="#2e2c28">${xmlEscape(truncate(t, 19))}</text>
      </g>`;
    })
    .join("\n    ");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="fsrsdeck summary card for ${titleText}">
  <defs>
    <pattern id="paperDots" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="0.9" fill="#cfc6b4" fill-opacity="0.45" />
    </pattern>
    <linearGradient id="curveFill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#2f6f5e" stop-opacity="0.28" />
      <stop offset="100%" stop-color="#2f6f5e" stop-opacity="0.02" />
    </linearGradient>
    <filter id="cardShadow" x="-4%" y="-6%" width="108%" height="116%">
      <feDropShadow dx="0" dy="8" stdDeviation="12" flood-color="#181b20" flood-opacity="0.07" />
    </filter>
  </defs>

  <!-- Archival Parchment Backdrop -->
  <rect width="${width}" height="${height}" fill="#f8f5ee" />
  <rect width="${width}" height="${height}" fill="url(#paperDots)" />

  <!-- Editorial Outer Frame -->
  <rect x="24" y="24" width="1152" height="582" rx="14" fill="none" stroke="#d5cdbd" stroke-width="1.5" />
  <rect x="30" y="30" width="1140" height="570" rx="10" fill="none" stroke="#e4ddd0" stroke-width="1" />

  <!-- Top Editorial Accent Bar -->
  <rect x="68" y="64" width="44" height="4" rx="2" fill="#d94832" />
  <text x="124" y="70" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="13" font-weight="600" letter-spacing="1.8" fill="#6b6459">FSRS-5 · ZERO-SERVER OFFLINE STUDIO</text>
  <text x="1132" y="70" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="12.5" fill="#81796c">fsrsdeck v0.1.0</text>
  <line x1="68" y1="90" x2="1132" y2="90" stroke="#ddd5c6" stroke-width="1" />

  <!-- Left Column: Brand & Headline -->
  <text x="68" y="168" font-family="'Instrument Serif', 'Newsreader', 'Iowan Old Style', Georgia, serif" font-size="68" font-weight="600" fill="#181b20" letter-spacing="-1">fsrsdeck</text>
  <text x="68" y="216" font-family="'Newsreader', Georgia, serif" font-size="23" fill="#4f4a42">${titleText}</text>
  <text x="68" y="246" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="13" fill="#736c60">${xmlEscape(truncate(subtitleText, 54))}</text>

  <!-- Left Column: Editorial Tagline -->
  <rect x="68" y="274" width="548" height="72" rx="10" fill="#fffdf8" stroke="#dfd7c8" stroke-width="1" filter="url(#cardShadow)" />
  <rect x="68" y="274" width="5" height="72" rx="2" fill="#2f6f5e" />
  <text x="90" y="303" font-family="'Newsreader', Georgia, serif" font-size="17" fill="#1f2329">Turn Markdown study notes into scheduled flashcards,</text>
  <text x="90" y="328" font-family="'Newsreader', Georgia, serif" font-size="17" fill="#4e4941">a directed knowledge graph, cloze quizzes &amp; heatmaps.</text>

  <!-- Left Column: 4 KPI Tiles -->
  <g transform="translate(68, 378)">
    <rect x="0" y="0" width="128" height="106" rx="10" fill="#fffdf8" stroke="#ddd5c6" stroke-width="1" filter="url(#cardShadow)" />
    <text x="16" y="28" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" letter-spacing="0.8" fill="#6f685c">CARDS</text>
    <text x="16" y="70" font-family="'Instrument Serif', Georgia, serif" font-size="42" fill="#181b20">${stats.totalCards}</text>
    <text x="16" y="92" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" fill="#2f6f5e">${stats.dueTodayCount} due today</text>
  </g>
  <g transform="translate(208, 378)">
    <rect x="0" y="0" width="128" height="106" rx="10" fill="#fffdf8" stroke="#ddd5c6" stroke-width="1" filter="url(#cardShadow)" />
    <text x="16" y="28" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" letter-spacing="0.8" fill="#6f685c">RETENTION</text>
    <text x="16" y="70" font-family="'Instrument Serif', Georgia, serif" font-size="42" fill="#2f6f5e">${retentionPct}</text>
    <text x="16" y="92" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" fill="#716a5e">30d empirical</text>
  </g>
  <g transform="translate(348, 378)">
    <rect x="0" y="0" width="128" height="106" rx="10" fill="#fffdf8" stroke="#ddd5c6" stroke-width="1" filter="url(#cardShadow)" />
    <text x="16" y="28" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" letter-spacing="0.8" fill="#6f685c">STABILITY</text>
    <text x="16" y="70" font-family="'Instrument Serif', Georgia, serif" font-size="42" fill="#181b20">${stats.avgStability.toFixed(1)}<tspan font-size="18" fill="#716a5e">d</tspan></text>
    <text x="16" y="92" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" fill="#716a5e">D avg ${stats.avgDifficulty.toFixed(1)}</text>
  </g>
  <g transform="translate(488, 378)">
    <rect x="0" y="0" width="128" height="106" rx="10" fill="#fffdf8" stroke="#ddd5c6" stroke-width="1" filter="url(#cardShadow)" />
    <text x="16" y="28" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" letter-spacing="0.8" fill="#6f685c">STREAK</text>
    <text x="16" y="70" font-family="'Instrument Serif', Georgia, serif" font-size="42" fill="#d94832">${stats.streakDays}<tspan font-size="18" fill="#716a5e">d</tspan></text>
    <text x="16" y="92" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" fill="#716a5e">${stats.totalReviews} reviews</text>
  </g>

  <!-- Track Legend Pills -->
  ${trackPills}

  <!-- Right Column Top: FSRS Forgetting Curve Panel -->
  <rect x="680" y="128" width="454" height="202" rx="12" fill="#fffdf8" stroke="#ddd5c6" stroke-width="1.2" filter="url(#cardShadow)" />
  <text x="706" y="158" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11.5" font-weight="600" letter-spacing="1" fill="#5e574c">FORGETTING CURVE · R(t, S)</text>
  <text x="1114" y="158" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11.5" fill="#2f6f5e">S = ${Math.max(0.5, stats.avgStability || 7.5).toFixed(1)}d · target ${Math.round(deck.config.requestRetention * 100)}%</text>
  <line x1="${fcX}" y1="${fcY + fcH}" x2="${fcX + fcW}" y2="${fcY + fcH}" stroke="#d9d1c2" stroke-width="1" />
  <line x1="${fcX}" y1="${fcY}" x2="${fcX}" y2="${fcY + fcH}" stroke="#d9d1c2" stroke-width="1" />
  <line x1="${fcX}" y1="${targetY.toFixed(1)}" x2="${fcX + fcW}" y2="${targetY.toFixed(1)}" stroke="#d94832" stroke-width="1.1" stroke-dasharray="5 4" />
  <text x="${fcX + fcW - 2}" y="${(targetY - 6).toFixed(1)}" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10" fill="#d94832">${Math.round(deck.config.requestRetention * 100)}% threshold</text>
  <path d="${fcArea}" fill="url(#curveFill)" />
  <path d="${fcLine}" fill="none" stroke="#2f6f5e" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
  <text x="${fcX}" y="${fcY + fcH + 19}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10" fill="#7c7569">0d</text>
  <text x="${fcX + fcW / 2}" y="${fcY + fcH + 19}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10" fill="#7c7569">${Math.round(maxDay / 2)}d</text>
  <text x="${fcX + fcW}" y="${fcY + fcH + 19}" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10" fill="#7c7569">${maxDay}d</text>

  <!-- Right Column Bottom: Graph & Mini Heatmap Panel -->
  <rect x="680" y="348" width="454" height="230" rx="12" fill="#fffdf8" stroke="#ddd5c6" stroke-width="1.2" filter="url(#cardShadow)" />
  <text x="706" y="378" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11.5" font-weight="600" letter-spacing="1" fill="#5e574c">KNOWLEDGE GRAPH</text>
  <text x="706" y="401" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10.5" fill="#7b7468">${stats.totalNotes} notes · ${graph.edges.length} links</text>
  <g>
    ${graphEdgesSvg}
    ${graphNodesSvg}
  </g>
  <line x1="944" y1="366" x2="944" y2="558" stroke="#e3dbcd" stroke-width="1" />
  <text x="958" y="378" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11.5" font-weight="600" letter-spacing="1" fill="#5e574c">91D HEATMAP</text>
  <text x="958" y="401" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10.5" fill="#7b7468">${stats.totalReviews} logged reviews</text>
  <g>
    ${heatCells.join("\n    ")}
  </g>
  <text x="958" y="534" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10" fill="#7b7468">Less</text>
  <rect x="990" y="525" width="9" height="9" rx="2" fill="#ebe5d8" />
  <rect x="1002" y="525" width="9" height="9" rx="2" fill="#a9c7bc" />
  <rect x="1014" y="525" width="9" height="9" rx="2" fill="#679c8c" />
  <rect x="1026" y="525" width="9" height="9" rx="2" fill="#2f6f5e" />
  <rect x="1038" y="525" width="9" height="9" rx="2" fill="#1e5143" />
  <text x="1054" y="534" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10" fill="#7b7468">More</text>
  <text x="958" y="558" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10" fill="#2f6f5e">Offline · Local-first</text>
</svg>
`;
}

export function renderBadgeSvg(deck: StudyDeck): string {
  const label = "fsrsdeck";
  const retPct = Math.round(deck.stats.retentionRate30d * 100);
  const value = `${deck.stats.totalCards} cards · ${retPct}% R`;
  const leftW = 74;
  const rightW = Math.max(108, Math.round(value.length * 7.2 + 20));
  const totalW = leftW + rightW;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="24" viewBox="0 0 ${totalW} 24" role="img" aria-label="${label}: ${xmlEscape(value)}">
  <rect width="${totalW}" height="24" rx="5" fill="#181b20" />
  <rect x="${leftW}" width="${rightW}" height="24" rx="5" fill="#2f6f5e" />
  <rect x="${leftW}" width="6" height="24" fill="#2f6f5e" />
  <circle cx="13" cy="12" r="3.5" fill="#d94832" />
  <text x="22" y="15.5" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" font-weight="600" fill="#f8f5ee">${label}</text>
  <text x="${leftW + rightW / 2}" y="15.5" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" font-weight="600" fill="#fffdf8">${xmlEscape(value)}</text>
</svg>
`;
}
