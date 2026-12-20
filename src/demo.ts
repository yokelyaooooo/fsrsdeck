import { assembleStudyDeck } from "./deck.js";
import { MS_PER_DAY, scheduleCard, startOfUtcDay } from "./fsrs.js";
import { parseStudyNotes, type SourceNoteInput } from "./parser.js";
import type { FsrsConfig, Rating, ReviewLogEntry, StudyDeck } from "./types.js";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEMO_NOTES: readonly SourceNoteInput[] = [
  {
    filePath: "distributed-systems/raft-consensus.md",
    track: "Distributed Systems",
    content: `---
title: Raft Consensus
tags: [distributed, consensus, fault-tolerance]
---

# Raft Consensus

Raft splits consensus into leader election, log replication, and safety so engineers can reason about [[Replicated State Machines]] under crash-stop failures.

In Raft, a candidate wins an election only after collecting votes from a {{c1::strict majority (quorum)::N/2 + 1}} of servers in the current term.

A leader commits a log entry from the current term once it is durably replicated on ==a majority of cluster nodes== before replying to the client.

Q: What are the three server states in Raft?
A: Follower, Candidate, and Leader. Every server starts as a follower and transitions to candidate when its randomized election timeout expires without receiving heartbeats.

Q: Why does Raft randomize election timeouts between e.g. 150ms and 300ms?
A: To break symmetry and prevent repeated split votes so one candidate times out first and secures a quorum in [[Logical Clocks]] or term-ordered epochs.

## Log Matching Property
If two logs contain an entry with the same index and term, then the logs are guaranteed identical in every entry up through that index.

Related: [[Vector Clocks]], [[CAP Theorem]], [[Jepsen Verification]]
`,
  },
  {
    filePath: "distributed-systems/cap-theorem.md",
    track: "Distributed Systems",
    content: `---
title: CAP Theorem
tags: [distributed, theory, consistency]
---

# CAP Theorem

Under a network partition, a distributed data store must choose between {{c1::linearizable consistency::C}} and {{c2::total availability::A}} for every non-failing node.

Because physical networks drop packets unpredictably, ==partition tolerance== is never optional in real multi-datacenter systems.

Q: What does the PACELC theorem add to CAP?
A: It observes that even when there is no partition (E = else), systems still trade off Latency (L) against Consistency (C) on normal replication paths.

Q: Why does a quorum system like Raft sacrifice availability during a minority partition?
A: The minority side cannot reach a majority quorum and therefore rejects writes rather than diverging from the [[Replicated State Machines]] history maintained by the majority.

Related: [[Raft Consensus]], [[Consistent Hashing]]
`,
  },
  {
    filePath: "distributed-systems/replicated-state-machines.md",
    track: "Distributed Systems",
    content: `---
title: Replicated State Machines
tags: [distributed, consensus, storage]
---

# Replicated State Machines

If deterministic replicas start from the same snapshot and execute the same ordered log, they converge to identical state even after crashes.

The core abstraction separates the consensus log (e.g. [[Raft Consensus]]) from the ==deterministic state machine== that applies committed commands sequentially.

Q: Why must commands in a replicated state machine be deterministic?
A: Non-deterministic inputs such as local wall-clock time or unseeded randomness cause replicas to silently diverge after applying identical log entries.

## Snapshot Compaction
When the replicated log grows too large, each node writes a point-in-time snapshot of its state machine and discards earlier log entries while preserving the last included index and term.

See also: [[CAP Theorem]], [[Consistent Hashing]]
`,
  },
  {
    filePath: "distributed-systems/consistent-hashing.md",
    track: "Distributed Systems",
    content: `---
title: Consistent Hashing
tags: [distributed, sharding, storage]
---

# Consistent Hashing

Consistent hashing maps both keys and nodes onto a circular hash ring so adding or removing a node only remaps approximately {{c1::K / N keys::amortized fraction}} on average.

Production clusters assign multiple ==virtual nodes== per physical server to smooth load variance and match heterogeneous machine capacities.

Q: Why does naive modulo hashing break down when scaling caches?
A: Changing N in \`hash(key) % N\` invalidates almost every key mapping simultaneously, causing a thundering herd cache miss across the backing database.

Related: [[CAP Theorem]], [[Vector Clocks]]
`,
  },
  {
    filePath: "distributed-systems/vector-clocks.md",
    track: "Distributed Systems",
    content: `---
title: Vector Clocks
tags: [distributed, time, concurrency]
---

# Vector Clocks

Vector clocks extend [[Logical Clocks]] by storing a map from node ID to counter, enabling exact detection of whether two events are causally ordered or {{c1::concurrent}}.

Event A happens before event B iff every element of A's vector is <= B's and ==at least one element is strictly smaller==.

Q: What happens when two vector clocks are incomparable (neither dominates the other)?
A: The updates occurred concurrently without causal ordering, so the system must preserve sibling values or apply a conflict-resolution rule such as CRDT merge.

Related: [[Raft Consensus]], [[Logical Clocks]]
`,
  },
  {
    filePath: "distributed-systems/logical-clocks.md",
    track: "Distributed Systems",
    content: `---
title: Logical Clocks
tags: [distributed, time, theory]
---

# Logical Clocks

Lamport timestamps assign monotonically increasing integers so that if A happens before B, then {{c1::L(A) < L(B)::necessary condition}}, though the converse does not hold.

Q: Why can you not infer causality solely from comparing two Lamport timestamps?
A: A larger timestamp might belong to a causally unrelated event; Lamport clocks give a partial-order embedding rather than the exact happens-before relation captured by [[Vector Clocks]].

## Clock Drift Reality
Physical quartz oscillators drift tens of microseconds per second, and NTP jumps can move wall clocks backward, making physical timestamps unsafe for distributed ordering without uncertainty bounds.

Related: [[Raft Consensus]]
`,
  },
  {
    filePath: "machine-learning/transformer-attention.md",
    track: "Machine Learning",
    content: `---
title: Transformer Attention
tags: [ml, transformers, deep-learning]
---

# Transformer Attention

Scaled dot-product attention computes \`softmax(QK^T / sqrt(d_k)) V\`, dividing by {{c1::sqrt(d_k)::dimension scaling}} to keep dot products out of the saturated softmax region.

Multi-head attention projects queries, keys, and values into separate subspaces so the model can attend to ==distinct syntactic and semantic positions== simultaneously.

Q: Why does a causal decoder mask future key positions before softmax?
A: Setting upper-triangular logits to negative infinity forces attention weights on future tokens to zero, preventing label leakage during autoregressive training with [[Backpropagation]].

Q: What is the time and memory complexity of naive self-attention over sequence length T?
A: Quadratic, O(T^2 * d) compute and O(T^2) attention matrix memory, which FlashAttention mitigates through IO-aware tiling in SRAM rather than materializing the full matrix in HBM.

Related: [[Backpropagation]], [[Layer Normalization]], [[KV Cache]]
`,
  },
  {
    filePath: "machine-learning/kv-cache.md",
    track: "Machine Learning",
    content: `---
title: KV Cache
tags: [ml, transformers, inference]
---

# KV Cache

During autoregressive decoding, the KV cache stores previously computed key and value tensors so each new token only attends against cached history instead of recomputing the entire prefix.

Caching shifts decode complexity from quadratic to {{c1::linear per step::memory-bound}}, trading compute for ==GPU HBM bandwidth and capacity==.

Q: How does Grouped-Query Attention (GQA) shrink KV cache size?
A: Multiple query heads share a single key/value head group, reducing cache memory linearly by the group ratio while retaining most quality of full multi-head [[Transformer Attention]].

Related: [[Transformer Attention]], [[Layer Normalization]]
`,
  },
  {
    filePath: "machine-learning/backpropagation.md",
    track: "Machine Learning",
    content: `---
title: Backpropagation
tags: [ml, optimization, calculus]
---

# Backpropagation

Backpropagation applies reverse-mode automatic differentiation using the {{c1::chain rule}} to compute loss gradients with respect to every parameter in a single backward sweep.

Q: Why do very deep unnormalized networks suffer vanishing or exploding gradients?
A: Repeated multiplication by Jacobian matrices whose singular values stay below or above 1 causes upstream gradients to decay exponentially or blow up during traversal, motivating residual connections and [[Layer Normalization]].

## Gradient Checkpointing
By discarding selected intermediate activations during the forward pass and recomputing them on demand during the backward pass, gradient checkpointing reduces peak activation memory from linear in depth to roughly square-root in depth at the cost of about one extra forward pass. This tradeoff lets large language models and vision backbones fit longer contexts or larger micro-batches inside fixed accelerator memory without changing the mathematical gradients or optimization trajectory at all.

Related: [[Transformer Attention]]
`,
  },
  {
    filePath: "machine-learning/layer-normalization.md",
    track: "Machine Learning",
    content: `---
title: Layer Normalization
tags: [ml, transformers, optimization]
---

# Layer Normalization

Unlike BatchNorm, LayerNorm normalizes across the {{c1::feature dimension of each token}} independently, so statistics never depend on batch size or sequence padding.

Modern LLMs frequently use ==RMSNorm==, dropping mean-centering and bias parameters to cut memory traffic while preserving scale invariance.

Q: Why do most modern transformers prefer Pre-LN over Post-LN residual blocks?
A: Pre-LN keeps an unimpeded identity skip path from input to output, stabilizing [[Backpropagation]] gradients so training succeeds with minimal warmup.

Related: [[Transformer Attention]], [[KV Cache]]
`,
  },
  {
    filePath: "rust-memory/ownership-borrowing.md",
    track: "Rust Memory",
    content: `---
title: Ownership and Borrowing
tags: [rust, memory, safety]
---

# Ownership and Borrowing

Rust enforces memory safety at compile time through three ownership rules: every value has one owner, moving transfers ownership, and dropping runs when {{c1::the owner leaves scope}}.

The borrow checker enforces ==aliasing XOR mutability==: at any point, a value may have either any number of shared \`&T\` references or a single exclusive \`&mut T\` reference.

Q: How does exclusive borrowing eliminate data races at compile time?
A: Because a mutable reference cannot alias any other readable or writable handle, two threads cannot concurrently access the same location with at least one write unless coordinated via interior mutability primitives like [[Smart Pointers]].

Related: [[Lifetimes]], [[Smart Pointers]], [[Drop and RAII]]
`,
  },
  {
    filePath: "rust-memory/lifetimes.md",
    track: "Rust Memory",
    content: `---
title: Lifetimes
tags: [rust, memory, types]
---

# Lifetimes

Lifetime annotations tell the compiler how the validity spans of borrowed references relate so no reference can outlive its referent and become a {{c1::dangling pointer}}.

Q: When can lifetime elision infer output reference lifetimes without explicit annotations?
A: When there is exactly one input lifetime, or when one of the inputs is \`&self\` or \`&mut self\`, the compiler assigns that lifetime to every elided output reference.

## Non-Lexical Lifetimes (NLL)
Under NLL, a borrow ends at the last point the reference is actually used rather than at the closing curly brace of its lexical block, unlocking ergonomic patterns under [[Ownership and Borrowing]].

Related: [[Ownership and Borrowing]], [[Drop and RAII]]
`,
  },
  {
    filePath: "rust-memory/smart-pointers.md",
    track: "Rust Memory",
    content: `---
title: Smart Pointers
tags: [rust, memory, concurrency]
---

# Smart Pointers

\`Rc<T>\` enables single-threaded shared ownership via non-atomic reference counting, whereas {{c1::Arc<T>::atomic refcount}} makes shared ownership safe across threads.

Pair \`Arc<T>\` with \`Mutex<T>\` or \`RwLock<T>\` for ==synchronized interior mutability== when multiple tasks share writable state.

Q: Why does a reference cycle of \`Rc<RefCell<T>>\` leak memory despite Rust safety guarantees?
A: Neither node's strong count reaches zero, so [[Drop and RAII]] never fires; breaking back-edges with \`Weak<T>\` prevents cycles while keeping memory safety intact.

Related: [[Ownership and Borrowing]], [[Drop and RAII]]
`,
  },
  {
    filePath: "rust-memory/drop-raii.md",
    track: "Rust Memory",
    content: `---
title: Drop and RAII
tags: [rust, memory, systems]
---

# Drop and RAII

Resource Acquisition Is Initialization ties heap memory, file descriptors, and lock guards to stack lifetime so cleanup runs deterministically via the {{c1::Drop trait}} when a value goes out of scope.

Q: Why are fields inside a Rust struct dropped in declaration order instead of reverse order?
A: Rust specifies top-to-bottom struct field drop order while local variables on the stack drop in reverse (LIFO) declaration order, giving predictable cleanup for [[Ownership and Borrowing]] wrappers.

Related: [[Smart Pointers]], [[Lifetimes]]
`,
  },
  {
    filePath: "general/memory-hierarchy-note.md",
    track: "Rust Memory",
    content: `---
title: CPU Cache Locality
tags: [systems, performance, memory]
---

# CPU Cache Locality

Sequential iteration over contiguous arrays exploits ==hardware prefetching and 64-byte cache lines==, outperforming pointer-chasing linked lists by an order of magnitude on modern CPUs.

Q: Roughly how many times slower is a main DRAM access than an L1 cache hit?
A: Around 100x to 200x slower (roughly 0.5-1 ns for L1 hit versus 60-100 ns for DRAM), which is why contiguous buffers minimize stall cycles.
`,
  },
];

export function createDemoDeck(
  nowMs: number = Date.now(),
  config?: Partial<FsrsConfig>
): StudyDeck {
  const corpus = parseStudyNotes(DEMO_NOTES, nowMs);
  const rng = mulberry32(20261220);
  const day0 = startOfUtcDay(nowMs);
  const reviewLog: ReviewLogEntry[] = [];
  let logSeq = 1;

  // Simulate realistic historical study activity across 120 days with strong 30-day streak
  corpus.cards.forEach((card, idx) => {
    // Keep ~18% of cards fresh/new for the live review queue
    if (idx % 6 === 5) {
      card.state.dueMs = nowMs - Math.floor(rng() * 3) * MS_PER_DAY;
      return;
    }

    const startDaysAgo = 14 + Math.floor(rng() * 34);
    let cursorMs = day0 - startDaysAgo * MS_PER_DAY + (9 + Math.floor(rng() * 11)) * 3600_000;
    let state = { ...card.state, dueMs: cursorMs };

    const maxSteps = 2 + Math.floor(rng() * 3); // 2-4 reviews for crisp ~12-28d avg stability
    let step = 0;
    while (cursorMs < nowMs - 4 * 3600_000 && step < maxSteps) {
      step += 1;
      const roll = rng();
      let rating: Rating;
      if (state.kind === "new") {
        rating = roll < 0.1 ? 1 : roll < 0.34 ? 2 : roll < 0.88 ? 3 : 4;
      } else if (roll < 0.12) {
        rating = 1;
      } else if (roll < 0.34) {
        rating = 2;
      } else if (roll < 0.88) {
        rating = 3;
      } else {
        rating = 4;
      }

      const elapsedDays =
        state.lastReviewMs === null
          ? 0
          : Math.max(0, (cursorMs - state.lastReviewMs) / MS_PER_DAY);
      const beforeS = state.stability;
      const preview = scheduleCard(state, rating, cursorMs, config);

      reviewLog.push({
        id: `rev-demo-${logSeq++}`,
        cardId: card.id,
        rating,
        reviewedAtMs: Math.round(cursorMs),
        elapsedDays: Number(elapsedDays.toFixed(2)),
        scheduledDays: preview.state.scheduledDays,
        stabilityBefore: beforeS,
        stabilityAfter: preview.state.stability,
        difficultyAfter: preview.state.difficulty,
        retrievability: preview.retrievability,
      });

      state = preview.state;
      // Add subtle jitter around scheduled due date
      const jitterDays = rating === 1 ? 0.4 + rng() * 0.5 : -0.5 + rng() * 1.4;
      cursorMs = Math.max(
        cursorMs + 0.5 * MS_PER_DAY,
        preview.dueMs + jitterDays * MS_PER_DAY
      );
    }

    // Spread due dates naturally across today and the next 16 days for a vivid forecast chart
    if (idx % 4 === 0) {
      state.dueMs = nowMs - Math.floor(rng() * 18) * 3600_000;
    } else {
      const spreadDays = 1 + Math.floor(rng() * 15);
      state.dueMs = day0 + spreadDays * MS_PER_DAY + (10 + Math.floor(rng() * 6)) * 3600_000;
    }
    card.state = state;
  });

  // Populate realistic 120-day activity trail so 90d/365d heatmaps look rich and natural
  for (let d = 115; d >= 0; d--) {
    if (d > 24 && rng() < 0.34) continue; // occasional rest days before current streak
    const targetDayMs = day0 - d * MS_PER_DAY + (19 + Math.floor(rng() * 3)) * 3600_000;
    const hasToday = reviewLog.some(
      (r) => startOfUtcDay(r.reviewedAtMs) === day0 - d * MS_PER_DAY
    );
    const wave = Math.sin(d * 0.35) > 0.25 ? 2 : 0;
    const extraCount = d > 24
      ? 1 + Math.floor(rng() * 4) + (rng() < 0.2 ? 3 : 0)
      : hasToday
        ? (rng() < 0.65 ? 2 + wave : 1)
        : 2 + Math.floor(rng() * 4) + wave;
    for (let e = 0; e < extraCount; e++) {
      const card = corpus.cards[(d * 5 + e * 3) % corpus.cards.length]!;
      const roll = rng();
      const rating: Rating = roll < 0.08 ? 1 : roll < 0.26 ? 2 : roll < 0.84 ? 3 : 4;
      reviewLog.push({
        id: `rev-demo-${logSeq++}`,
        cardId: card.id,
        rating,
        reviewedAtMs: Math.round(targetDayMs - e * 420_000),
        elapsedDays: Math.max(1, Number((card.state.scheduledDays * 0.92).toFixed(2))),
        scheduledDays: Math.max(1, card.state.scheduledDays || 1),
        stabilityBefore: card.state.stability || 1,
        stabilityAfter: card.state.stability || 3.1,
        difficultyAfter: card.state.difficulty || 5.2,
        retrievability: Number((0.86 + rng() * 0.12).toFixed(4)),
      });
    }
  }

  // Re-sort log chronologically
  reviewLog.sort((a, b) => a.reviewedAtMs - b.reviewedAtMs);

  // Recompute graph node mastery scores using the simulated FSRS card states
  const cardsByNote = new Map<string, typeof corpus.cards>();
  for (const c of corpus.cards) {
    const bucket = cardsByNote.get(c.noteId) ?? [];
    bucket.push(c);
    cardsByNote.set(c.noteId, bucket);
  }
  for (const node of corpus.graph.nodes) {
    if (node.kind !== "note") continue;
    const noteCards = cardsByNote.get(node.id) ?? [];
    node.dueCount = noteCards.filter((c) => c.state.dueMs <= day0 + MS_PER_DAY - 1).length;
    const vals = noteCards.map((c) =>
      c.state.stability > 0 ? Math.min(1, Math.log10(c.state.stability + 1) / Math.log10(45)) : 0
    );
    node.mastery = vals.length > 0 ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(3)) : 0;
  }

  return assembleStudyDeck({
    title: "CS Systems & ML Study Atlas",
    sourceDir: "demo://distributed-ml-rust",
    isDemo: true,
    corpus,
    reviewLog,
    nowMs,
    config,
  });
}
