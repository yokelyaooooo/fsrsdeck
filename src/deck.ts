import {
  buildForgettingCurve,
  compareRetentionTargets,
  computeCardRetrievability,
  forecastWorkload,
  formatUtcDate,
  MS_PER_DAY,
  normalizeConfig,
  startOfUtcDay,
} from "./fsrs.js";
import type { ParsedCorpus } from "./parser.js";
import type {
  DailyActivity,
  DeckStats,
  Flashcard,
  FsrsConfig,
  ReviewLogEntry,
  StudyDeck,
} from "./types.js";

export function buildDailyActivity(
  reviewLog: readonly ReviewLogEntry[]
): DailyActivity[] {
  const byDate = new Map<string, DailyActivity>();
  for (const entry of reviewLog) {
    const date = formatUtcDate(entry.reviewedAtMs);
    let bucket = byDate.get(date);
    if (!bucket) {
      bucket = { date, count: 0, again: 0, hard: 0, good: 0, easy: 0 };
      byDate.set(date, bucket);
    }
    bucket.count += 1;
    if (entry.rating === 1) bucket.again += 1;
    else if (entry.rating === 2) bucket.hard += 1;
    else if (entry.rating === 3) bucket.good += 1;
    else bucket.easy += 1;
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function computeStreakDays(dailyActivity: readonly DailyActivity[], nowMs: number): number {
  const activeDates = new Set(
    dailyActivity.filter((d) => d.count > 0).map((d) => d.date)
  );
  if (activeDates.size === 0) return 0;

  let cursor = startOfUtcDay(nowMs);
  if (!activeDates.has(formatUtcDate(cursor))) {
    cursor -= MS_PER_DAY;
    if (!activeDates.has(formatUtcDate(cursor))) return 0;
  }

  let streak = 0;
  while (activeDates.has(formatUtcDate(cursor))) {
    streak += 1;
    cursor -= MS_PER_DAY;
  }
  return streak;
}

export function computeDeckStats(
  cards: readonly Flashcard[],
  noteCount: number,
  reviewLog: readonly ReviewLogEntry[],
  dailyActivity: readonly DailyActivity[],
  lint: StudyDeck["lint"],
  nowMs: number
): DeckStats {
  let newCount = 0;
  let learningCount = 0;
  let reviewCount = 0;
  let relearningCount = 0;
  let dueTodayCount = 0;
  let masteredCount = 0;

  let stabSum = 0;
  let diffSum = 0;
  let retSum = 0;
  let activeCount = 0;

  const cardsByType = { qa: 0, heading: 0, cloze: 0 };
  const endOfToday = startOfUtcDay(nowMs) + MS_PER_DAY - 1;

  for (const card of cards) {
    cardsByType[card.type] += 1;
    if (card.state.kind === "new") newCount += 1;
    else if (card.state.kind === "learning") learningCount += 1;
    else if (card.state.kind === "review") reviewCount += 1;
    else relearningCount += 1;

    if (card.state.dueMs <= endOfToday) dueTodayCount += 1;
    if (card.state.kind === "review" && card.state.stability >= 14) masteredCount += 1;

    if (card.state.stability > 0) {
      stabSum += card.state.stability;
      diffSum += card.state.difficulty;
      retSum += computeCardRetrievability(card, nowMs);
      activeCount += 1;
    }
  }

  const cutoff30d = nowMs - 30 * MS_PER_DAY;
  const recentLogs = reviewLog.filter((r) => r.reviewedAtMs >= cutoff30d);
  const recentPasses = recentLogs.filter((r) => r.rating >= 2).length;
  const retentionRate30d =
    recentLogs.length > 0 ? recentPasses / recentLogs.length : activeCount > 0 ? retSum / activeCount : 0;

  const todayStr = formatUtcDate(nowMs);
  const reviewsToday = dailyActivity.find((d) => d.date === todayStr)?.count ?? 0;

  const ratingCounts = { again: 0, hard: 0, good: 0, easy: 0 };
  for (const entry of reviewLog) {
    if (entry.rating === 1) ratingCounts.again += 1;
    else if (entry.rating === 2) ratingCounts.hard += 1;
    else if (entry.rating === 3) ratingCounts.good += 1;
    else ratingCounts.easy += 1;
  }

  const lintCounts = { error: 0, warn: 0, info: 0 };
  for (const issue of lint) {
    lintCounts[issue.severity] += 1;
  }

  return {
    totalNotes: noteCount,
    totalCards: cards.length,
    newCount,
    learningCount,
    reviewCount,
    relearningCount,
    dueTodayCount,
    masteredCount,
    avgStability: activeCount > 0 ? Number((stabSum / activeCount).toFixed(2)) : 0,
    avgDifficulty: activeCount > 0 ? Number((diffSum / activeCount).toFixed(2)) : 0,
    avgRetrievability: activeCount > 0 ? Number((retSum / activeCount).toFixed(4)) : 0,
    retentionRate30d: Number(retentionRate30d.toFixed(4)),
    streakDays: computeStreakDays(dailyActivity, nowMs),
    totalReviews: reviewLog.length,
    reviewsToday,
    cardsByType,
    ratingCounts,
    lintCounts,
  };
}

export function assembleStudyDeck(params: {
  title: string;
  sourceDir: string;
  isDemo: boolean;
  corpus: ParsedCorpus;
  reviewLog?: ReviewLogEntry[];
  nowMs?: number;
  config?: Partial<FsrsConfig>;
}): StudyDeck {
  const nowMs = params.nowMs ?? Date.now();
  const config = normalizeConfig(params.config);
  const reviewLog = params.reviewLog ?? [];
  const dailyActivity = buildDailyActivity(reviewLog);

  const stats = computeDeckStats(
    params.corpus.cards,
    params.corpus.notes.length,
    reviewLog,
    dailyActivity,
    params.corpus.lint,
    nowMs
  );

  const curveStability = stats.avgStability > 0 ? stats.avgStability : 7.5;
  const maxCurveDays = Math.max(14, Math.min(90, Math.round(curveStability * 3.5)));
  const forgettingCurve = buildForgettingCurve(curveStability, maxCurveDays, 60);
  const forecast30d = forecastWorkload(params.corpus.cards, 30, nowMs, config);
  const retentionSimulations = compareRetentionTargets(
    params.corpus.cards,
    [0.8, 0.85, 0.9, 0.95],
    30,
    nowMs,
    config
  );

  return {
    title: params.title,
    sourceDir: params.sourceDir,
    generatedAtMs: nowMs,
    isDemo: params.isDemo,
    config,
    notes: params.corpus.notes,
    cards: params.corpus.cards,
    reviewLog,
    dailyActivity,
    graph: params.corpus.graph,
    lint: params.corpus.lint,
    stats,
    forecast30d,
    forgettingCurve,
    retentionSimulations,
  };
}
