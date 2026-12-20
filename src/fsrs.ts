import type {
  CardState,
  Flashcard,
  ForecastDay,
  ForgettingCurvePoint,
  FsrsConfig,
  Rating,
  RetentionSimulation,
  SchedulePreview,
} from "./types.js";

export const MS_PER_MINUTE = 60 * 1000;
export const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * FSRS-5 power-law forgetting curve parameters.
 * With DECAY = -0.5, FACTOR = 0.9^(1/-0.5) - 1 = 19/81, so R(S, S) === 0.9 exactly.
 */
export const FSRS_DECAY = -0.5;
export const FSRS_FACTOR = Math.pow(0.9, 1 / FSRS_DECAY) - 1;

/**
 * Default FSRS-5 19-parameter weight vector (Jarrett Ye / open-spaced-repetition).
 */
export const DEFAULT_FSRS_WEIGHTS: readonly number[] = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575,
  0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655,
  0.6621,
];

export const DEFAULT_FSRS_CONFIG: FsrsConfig = {
  requestRetention: 0.9,
  maximumInterval: 36500,
  weights: DEFAULT_FSRS_WEIGHTS,
};

export const RATING_LABELS: Record<Rating, "Again" | "Hard" | "Good" | "Easy"> = {
  1: "Again",
  2: "Hard",
  3: "Good",
  4: "Easy",
};

const MIN_STABILITY = 0.1;
const MIN_DIFFICULTY = 1;
const MAX_DIFFICULTY = 10;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function w(weights: readonly number[], index: number): number {
  return weights[index] ?? DEFAULT_FSRS_WEIGHTS[index] ?? 0;
}

export function normalizeConfig(partial?: Partial<FsrsConfig>): FsrsConfig {
  const weights =
    partial?.weights && partial.weights.length >= 19
      ? partial.weights
      : DEFAULT_FSRS_WEIGHTS;
  const requestRetention = clamp(
    partial?.requestRetention ?? DEFAULT_FSRS_CONFIG.requestRetention,
    0.7,
    0.98
  );
  const maximumInterval = Math.max(
    1,
    Math.round(partial?.maximumInterval ?? DEFAULT_FSRS_CONFIG.maximumInterval)
  );
  return { requestRetention, maximumInterval, weights };
}

export function createNewCardState(nowMs: number): CardState {
  return {
    kind: "new",
    stability: 0,
    difficulty: 0,
    reps: 0,
    lapses: 0,
    lastReviewMs: null,
    dueMs: nowMs,
    scheduledDays: 0,
  };
}

/**
 * Retrievability R(t, S) in [0, 1] after t elapsed days for stability S (days).
 */
export function retrievability(elapsedDays: number, stability: number): number {
  if (stability <= 0) return 0;
  const t = Math.max(0, elapsedDays);
  return clamp(Math.pow(1 + (FSRS_FACTOR * t) / stability, FSRS_DECAY), 0, 1);
}

/**
 * Exact interval (in days, unrounded) at which retrievability drops to requestRetention.
 */
export function intervalFromStability(
  stability: number,
  requestRetention: number = DEFAULT_FSRS_CONFIG.requestRetention,
  maximumInterval: number = DEFAULT_FSRS_CONFIG.maximumInterval
): number {
  if (stability <= 0) return 0;
  const r = clamp(requestRetention, 0.5, 0.995);
  const raw = (stability / FSRS_FACTOR) * (Math.pow(r, 1 / FSRS_DECAY) - 1);
  return clamp(raw, MIN_STABILITY, maximumInterval);
}

export function initialStability(rating: Rating, weights: readonly number[] = DEFAULT_FSRS_WEIGHTS): number {
  return Math.max(w(weights, rating - 1), MIN_STABILITY);
}

export function initialDifficulty(rating: Rating, weights: readonly number[] = DEFAULT_FSRS_WEIGHTS): number {
  const d0 = w(weights, 4) - Math.exp(w(weights, 5) * (rating - 1)) + 1;
  return clamp(d0, MIN_DIFFICULTY, MAX_DIFFICULTY);
}

export function nextDifficulty(
  currentD: number,
  rating: Rating,
  weights: readonly number[] = DEFAULT_FSRS_WEIGHTS
): number {
  const deltaD = -w(weights, 6) * (rating - 3);
  const damped = currentD + (deltaD * (10 - currentD)) / 9;
  const d0Easy = initialDifficulty(4, weights);
  const meanReverted = w(weights, 7) * d0Easy + (1 - w(weights, 7)) * damped;
  return clamp(meanReverted, MIN_DIFFICULTY, MAX_DIFFICULTY);
}

function shortTermStability(
  stability: number,
  rating: Rating,
  weights: readonly number[]
): number {
  const mult = Math.exp(w(weights, 17) * (rating - 3 + w(weights, 18)));
  return Math.max(MIN_STABILITY, stability * mult);
}

function nextRecallStability(
  difficulty: number,
  stability: number,
  currentR: number,
  rating: Rating,
  weights: readonly number[]
): number {
  const hardPenalty = rating === 2 ? w(weights, 15) : 1;
  const easyBonus = rating === 4 ? w(weights, 16) : 1;
  const growth =
    Math.exp(w(weights, 8)) *
      (11 - difficulty) *
      Math.pow(stability, -w(weights, 9)) *
      (Math.exp(w(weights, 10) * (1 - currentR)) - 1) *
      hardPenalty *
      easyBonus +
    1;
  return Math.max(MIN_STABILITY, stability * growth);
}

function nextForgetStability(
  difficulty: number,
  stability: number,
  currentR: number,
  weights: readonly number[]
): number {
  const forgotten =
    w(weights, 11) *
    Math.pow(difficulty, -w(weights, 12)) *
    (Math.pow(stability + 1, w(weights, 13)) - 1) *
    Math.exp(w(weights, 14) * (1 - currentR));
  return clamp(forgotten, MIN_STABILITY, Math.max(MIN_STABILITY, stability));
}

function roundIntervalDays(rawDays: number, maximumInterval: number): number {
  return clamp(Math.round(rawDays), 1, maximumInterval);
}

export function formatInterval(days: number): string {
  if (days <= 0) return "now";
  if (days < 1 / 24) {
    const mins = Math.max(1, Math.round(days * 24 * 60));
    return `${mins}m`;
  }
  if (days < 1) {
    const hours = Math.max(1, Math.round(days * 24));
    return `${hours}h`;
  }
  if (days < 30) {
    const d = Math.round(days);
    return `${d}d`;
  }
  if (days < 365) {
    const months = days / 30;
    return months < 10 ? `${months.toFixed(1).replace(/\.0$/, "")}mo` : `${Math.round(months)}mo`;
  }
  const years = days / 365;
  return `${years.toFixed(1).replace(/\.0$/, "")}y`;
}

export function scheduleCard(
  state: CardState,
  rating: Rating,
  nowMs: number,
  partialConfig?: Partial<FsrsConfig>
): SchedulePreview {
  const config = normalizeConfig(partialConfig);
  const weights = config.weights;
  const elapsedDays =
    state.lastReviewMs === null ? 0 : Math.max(0, (nowMs - state.lastReviewMs) / MS_PER_DAY);
  const currentR =
    state.stability > 0 ? retrievability(elapsedDays, state.stability) : 0;

  let nextS: number;
  let nextD: number;
  let nextKind: CardState["kind"];
  let intervalDays: number;
  let lapses = state.lapses;

  if (state.kind === "new" || state.stability <= 0) {
    nextS = initialStability(rating, weights);
    nextD = initialDifficulty(rating, weights);

    if (rating === 1) {
      nextKind = "learning";
      intervalDays = 10 / (24 * 60); // 10 minutes
    } else if (rating === 2) {
      nextKind = "learning";
      intervalDays = 0.5; // 12 hours
    } else if (rating === 3) {
      nextKind = "review";
      intervalDays = Math.max(1, Math.round(intervalFromStability(nextS, config.requestRetention, config.maximumInterval)));
    } else {
      nextKind = "review";
      intervalDays = Math.max(2, roundIntervalDays(intervalFromStability(nextS, config.requestRetention, config.maximumInterval), config.maximumInterval));
    }
  } else if (state.kind === "learning" || state.kind === "relearning") {
    nextD = nextDifficulty(state.difficulty, rating, weights);
    if (rating === 1) {
      nextS = Math.max(MIN_STABILITY, Math.min(state.stability, shortTermStability(state.stability, 1, weights)));
      nextKind = state.kind === "relearning" ? "relearning" : "learning";
      lapses += state.kind === "relearning" ? 1 : 0;
      intervalDays = 10 / (24 * 60);
    } else if (rating === 2) {
      nextS = shortTermStability(state.stability, 2, weights);
      nextKind = "learning";
      intervalDays = 0.5;
    } else if (rating === 3) {
      nextS = Math.max(state.stability, shortTermStability(state.stability, 3, weights));
      nextKind = "review";
      intervalDays = Math.max(1, roundIntervalDays(intervalFromStability(nextS, config.requestRetention, config.maximumInterval), config.maximumInterval));
    } else {
      nextS = Math.max(state.stability, shortTermStability(state.stability, 4, weights));
      nextKind = "review";
      const base = roundIntervalDays(intervalFromStability(nextS, config.requestRetention, config.maximumInterval), config.maximumInterval);
      intervalDays = Math.max(2, base);
    }
  } else {
    // Mature / review state
    nextD = nextDifficulty(state.difficulty, rating, weights);
    if (rating === 1) {
      nextS = nextForgetStability(state.difficulty, state.stability, currentR, weights);
      if (nextS >= state.stability) {
        nextS = Math.max(MIN_STABILITY, state.stability * 0.5);
      }
      nextKind = "relearning";
      lapses += 1;
      intervalDays = 10 / (24 * 60);
    } else {
      const candidate =
        elapsedDays < 1
          ? shortTermStability(state.stability, rating, weights)
          : nextRecallStability(state.difficulty, state.stability, currentR, rating, weights);
      nextS = rating >= 3 ? Math.max(state.stability * 1.01, candidate) : Math.max(MIN_STABILITY, candidate);
      nextKind = "review";
      const hardIv = roundIntervalDays(intervalFromStability(Math.min(nextS, nextRecallStability(state.difficulty, state.stability, currentR, 2, weights)), config.requestRetention, config.maximumInterval), config.maximumInterval);
      const goodIv = roundIntervalDays(intervalFromStability(nextRecallStability(state.difficulty, state.stability, currentR, 3, weights), config.requestRetention, config.maximumInterval), config.maximumInterval);
      if (rating === 2) {
        intervalDays = Math.max(1, Math.min(hardIv, Math.max(1, goodIv - 1)));
      } else if (rating === 3) {
        intervalDays = Math.max(2, Math.max(goodIv, hardIv + 1));
      } else {
        const easyIv = roundIntervalDays(intervalFromStability(nextS, config.requestRetention, config.maximumInterval), config.maximumInterval);
        intervalDays = Math.max(3, Math.max(easyIv, goodIv + 1));
      }
      intervalDays = clamp(intervalDays, 1, config.maximumInterval);
    }
  }

  const nextState: CardState = {
    kind: nextKind,
    stability: Number(nextS.toFixed(4)),
    difficulty: Number(nextD.toFixed(4)),
    reps: state.reps + 1,
    lapses,
    lastReviewMs: nowMs,
    dueMs: Math.round(nowMs + intervalDays * MS_PER_DAY),
    scheduledDays: intervalDays >= 1 ? Math.round(intervalDays) : Number(intervalDays.toFixed(4)),
  };

  return {
    rating,
    label: RATING_LABELS[rating],
    state: nextState,
    intervalDays,
    intervalLabel: formatInterval(intervalDays),
    dueMs: nextState.dueMs,
    retrievability: Number(currentR.toFixed(4)),
  };
}

export function previewRatings(
  state: CardState,
  nowMs: number,
  partialConfig?: Partial<FsrsConfig>
): Record<Rating, SchedulePreview> {
  return {
    1: scheduleCard(state, 1, nowMs, partialConfig),
    2: scheduleCard(state, 2, nowMs, partialConfig),
    3: scheduleCard(state, 3, nowMs, partialConfig),
    4: scheduleCard(state, 4, nowMs, partialConfig),
  };
}

export function formatUtcDate(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function startOfUtcDay(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function buildForgettingCurve(
  stability: number,
  maxDays: number = 30,
  steps: number = 60
): ForgettingCurvePoint[] {
  const safeS = Math.max(0.5, stability);
  const safeMax = Math.max(1, maxDays);
  const safeSteps = Math.max(4, steps);
  const points: ForgettingCurvePoint[] = [];
  for (let i = 0; i <= safeSteps; i++) {
    const day = (safeMax * i) / safeSteps;
    points.push({
      day: Number(day.toFixed(2)),
      retrievability: Number(retrievability(day, safeS).toFixed(4)),
    });
  }
  return points;
}

export function forecastWorkload(
  cards: readonly Flashcard[],
  daysAhead: number,
  nowMs: number,
  partialConfig?: Partial<FsrsConfig>
): ForecastDay[] {
  const config = normalizeConfig(partialConfig);
  const day0 = startOfUtcDay(nowMs);
  const dueBuckets = new Array<number>(daysAhead).fill(0);

  for (const card of cards) {
    const dueDay = startOfUtcDay(card.state.dueMs);
    const offset = Math.floor((dueDay - day0) / MS_PER_DAY);
    if (offset <= 0) {
      dueBuckets[0] = (dueBuckets[0] ?? 0) + 1;
    } else if (offset < daysAhead) {
      dueBuckets[offset] = (dueBuckets[offset] ?? 0) + 1;
    }
  }

  let cumulative = 0;
  const result: ForecastDay[] = [];
  for (let i = 0; i < daysAhead; i++) {
    const dueCount = dueBuckets[i] ?? 0;
    cumulative += dueCount;
    const probeMs = day0 + i * MS_PER_DAY + 12 * 60 * 60 * 1000;
    let rSum = 0;
    let rCount = 0;
    for (const card of cards) {
      if (card.state.stability > 0 && card.state.lastReviewMs !== null) {
        const elapsed = Math.max(0, (probeMs - card.state.lastReviewMs) / MS_PER_DAY);
        rSum += retrievability(elapsed, card.state.stability);
        rCount += 1;
      }
    }
    const projectedRetention = rCount > 0 ? rSum / rCount : config.requestRetention;
    result.push({
      dayOffset: i,
      date: formatUtcDate(day0 + i * MS_PER_DAY),
      dueCount,
      cumulativeDue: cumulative,
      projectedRetention: Number(projectedRetention.toFixed(4)),
    });
  }
  return result;
}

/**
 * Simulates expected review load and steady-state retrievability over a horizon
 * at a chosen target retention rate using the FSRS-5 interval scaling law.
 */
export function simulateRetention(
  cards: readonly Flashcard[],
  targetRetention: number,
  horizonDays: number = 30,
  nowMs: number = Date.now(),
  partialConfig?: Partial<FsrsConfig>
): RetentionSimulation {
  const baseConfig = normalizeConfig(partialConfig);
  const r = clamp(targetRetention, 0.7, 0.98);
  const simConfig: FsrsConfig = { ...baseConfig, requestRetention: r };
  const day0 = startOfUtcDay(nowMs);
  const dueBuckets = new Array<number>(horizonDays).fill(0);

  const avgRForTarget = (target: number): number => {
    // Expected mean retrievability over a uniform interval [0, I] when ending at target R:
    // closed-form approximation from power-law decay.
    const samples = 12;
    const ivFactor = Math.pow(target, 1 / FSRS_DECAY) - 1;
    let sum = 0;
    for (let i = 0; i < samples; i++) {
      const frac = (i + 0.5) / samples;
      sum += Math.pow(1 + ivFactor * frac, FSRS_DECAY);
    }
    return sum / samples;
  };

  // Scale existing intervals relative to baseline target retention to model workload shift
  const baseScale = Math.pow(baseConfig.requestRetention, 1 / FSRS_DECAY) - 1;
  const targetScale = Math.pow(r, 1 / FSRS_DECAY) - 1;
  const workloadMultiplier = targetScale > 0 ? baseScale / targetScale : 1;

  for (const card of cards) {
    let simState: CardState = { ...card.state };
    if (simState.stability <= 0 || simState.lastReviewMs === null) {
      // Stagger new cards evenly over the first week so simulation isn't an artificial spike
      const firstDay = Math.min(horizonDays - 1, Math.floor((Math.max(0, card.line) % 7)));
      dueBuckets[firstDay] = (dueBuckets[firstDay] ?? 0) + 1;
      simState = scheduleCard(simState, 3, day0 + firstDay * MS_PER_DAY, simConfig).state;
    } else {
      const rescaledInterval = intervalFromStability(simState.stability, r, simConfig.maximumInterval);
      simState.dueMs = simState.lastReviewMs + rescaledInterval * MS_PER_DAY;
    }

    let guard = 0;
    while (guard < 40) {
      guard += 1;
      const offset = Math.floor((startOfUtcDay(simState.dueMs) - day0) / MS_PER_DAY);
      if (offset >= horizonDays) break;
      const bucket = Math.max(0, offset);
      dueBuckets[bucket] = (dueBuckets[bucket] ?? 0) + 1;
      const reviewTime = day0 + bucket * MS_PER_DAY;
      simState = scheduleCard(simState, 3, reviewTime, simConfig).state;
      // Avoid infinite loops if somehow dueMs doesn't advance
      if (simState.dueMs <= reviewTime) {
        simState.dueMs = reviewTime + MS_PER_DAY;
      }
    }
  }

  let cumulative = 0;
  let totalDue = 0;
  const steadyState = avgRForTarget(r);
  const workloadByDay: ForecastDay[] = [];
  for (let i = 0; i < horizonDays; i++) {
    const dueCount = dueBuckets[i] ?? 0;
    totalDue += dueCount;
    cumulative += dueCount;
    workloadByDay.push({
      dayOffset: i,
      date: formatUtcDate(day0 + i * MS_PER_DAY),
      dueCount,
      cumulativeDue: cumulative,
      projectedRetention: Number(steadyState.toFixed(4)),
    });
  }

  return {
    targetRetention: Number(r.toFixed(2)),
    avgReviewsPerDay: Number((totalDue / Math.max(1, horizonDays)).toFixed(2)),
    projectedAvgRetrievability: Number(steadyState.toFixed(4)),
    steadyStateRetention: Number(steadyState.toFixed(4)),
    workloadMultiplier: Number(workloadMultiplier.toFixed(2)),
    workloadByDay,
  };
}

export function compareRetentionTargets(
  cards: readonly Flashcard[],
  targets: readonly number[] = [0.8, 0.85, 0.9, 0.95],
  horizonDays: number = 30,
  nowMs: number = Date.now(),
  partialConfig?: Partial<FsrsConfig>
): RetentionSimulation[] {
  return targets.map((t) => simulateRetention(cards, t, horizonDays, nowMs, partialConfig));
}

export function computeCardRetrievability(card: Flashcard, nowMs: number): number {
  if (card.state.stability <= 0 || card.state.lastReviewMs === null) return 0;
  const elapsed = Math.max(0, (nowMs - card.state.lastReviewMs) / MS_PER_DAY);
  return retrievability(elapsed, card.state.stability);
}
