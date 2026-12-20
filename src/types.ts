export type Rating = 1 | 2 | 3 | 4; // 1=Again, 2=Hard, 3=Good, 4=Easy

export type CardStateKind = "new" | "learning" | "review" | "relearning";

export type CardType = "qa" | "heading" | "cloze";

export interface FsrsConfig {
  requestRetention: number;
  maximumInterval: number;
  weights: readonly number[];
}

export interface CardState {
  kind: CardStateKind;
  stability: number; // in days
  difficulty: number; // in [1, 10]
  reps: number;
  lapses: number;
  lastReviewMs: number | null;
  dueMs: number;
  scheduledDays: number;
}

export interface SchedulePreview {
  rating: Rating;
  label: "Again" | "Hard" | "Good" | "Easy";
  state: CardState;
  intervalDays: number;
  intervalLabel: string;
  dueMs: number;
  retrievability: number;
}

export interface ClozeMeta {
  index: number;
  answer: string;
  hint?: string;
  syntax: "anki" | "highlight";
}

export interface Flashcard {
  id: string;
  noteId: string;
  noteTitle: string;
  filePath: string;
  track: string;
  type: CardType;
  prompt: string;
  answer: string;
  cloze?: ClozeMeta;
  tags: string[];
  wikilinks: string[];
  state: CardState;
  line: number;
}

export interface NoteRecord {
  id: string;
  title: string;
  filePath: string;
  track: string;
  tags: string[];
  wikilinks: string[];
  cardIds: string[];
  wordCount: number;
  rawContent?: string;
}

export interface ReviewLogEntry {
  id: string;
  cardId: string;
  rating: Rating;
  reviewedAtMs: number;
  elapsedDays: number;
  scheduledDays: number;
  stabilityBefore: number;
  stabilityAfter: number;
  difficultyAfter: number;
  retrievability: number;
}

export interface GraphNode {
  id: string;
  label: string;
  noteId?: string;
  track: string;
  kind: "note" | "missing";
  tags: string[];
  cardCount: number;
  dueCount: number;
  mastery: number; // 0..1 average retrievability or stability score
  inDegree: number;
  outDegree: number;
  degree: number;
  centrality: number; // PageRank-style score, normalized 0..1
  hubScore: number; // normalized degree centrality 0..1
  clusterId: number;
  isOrphan: boolean;
  isPrerequisite: boolean;
}

export interface GraphEdge {
  source: string;
  target: string;
  weight: number;
  kind: "wikilink";
  reciprocal: boolean;
}

export interface GraphCluster {
  id: number;
  label: string;
  track: string;
  nodeIds: string[];
  size: number;
}

export interface KnowledgeGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  clusters: GraphCluster[];
  orphanNodeIds: string[];
  missingNodeIds: string[];
  prerequisites: string[];
  cycleCount: number;
  hubRanking: string[];
}

export type LintSeverity = "error" | "warn" | "info";

export type LintRule =
  | "too-long-answer"
  | "missing-backlink"
  | "unresolved-link"
  | "duplicate-card"
  | "unbalanced-cloze"
  | "orphan-note";

export interface LintIssue {
  id: string;
  rule: LintRule;
  severity: LintSeverity;
  message: string;
  filePath: string;
  noteTitle: string;
  cardId?: string;
  line?: number;
}

export interface ForgettingCurvePoint {
  day: number;
  retrievability: number;
}

export interface ForecastDay {
  dayOffset: number;
  date: string; // YYYY-MM-DD
  dueCount: number;
  cumulativeDue: number;
  projectedRetention: number;
}

export interface RetentionSimulation {
  targetRetention: number;
  avgReviewsPerDay: number;
  projectedAvgRetrievability: number;
  steadyStateRetention: number;
  workloadMultiplier: number;
  workloadByDay: ForecastDay[];
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  count: number;
  again: number;
  hard: number;
  good: number;
  easy: number;
}

export interface DeckStats {
  totalNotes: number;
  totalCards: number;
  newCount: number;
  learningCount: number;
  reviewCount: number;
  relearningCount: number;
  dueTodayCount: number;
  masteredCount: number;
  avgStability: number;
  avgDifficulty: number;
  avgRetrievability: number;
  retentionRate30d: number;
  streakDays: number;
  totalReviews: number;
  reviewsToday: number;
  cardsByType: { qa: number; heading: number; cloze: number };
  ratingCounts: { again: number; hard: number; good: number; easy: number };
  lintCounts: { error: number; warn: number; info: number };
}

export interface StudyDeck {
  title: string;
  sourceDir: string;
  generatedAtMs: number;
  isDemo: boolean;
  config: FsrsConfig;
  notes: NoteRecord[];
  cards: Flashcard[];
  reviewLog: ReviewLogEntry[];
  dailyActivity: DailyActivity[];
  graph: KnowledgeGraph;
  lint: LintIssue[];
  stats: DeckStats;
  forecast30d: ForecastDay[];
  forgettingCurve: ForgettingCurvePoint[];
  retentionSimulations: RetentionSimulation[];
}
