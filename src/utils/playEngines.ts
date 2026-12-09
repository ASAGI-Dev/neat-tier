import type { TierRow } from "../types/tier";

export type DistributionCurve = "bell" | "even" | "strict";

export interface DuelPair {
  leftId: string;
  rightId: string;
  leftTieCount: number;
  rightTieCount: number;
}

/**
 * Immutable bottom-up Merge Sort state machine where the user is the comparator.
 * Each run is a sorted list of equivalence groups (string[]), allowing ties cleanly.
 */
export interface DuelState {
  /** Remaining sorted runs for the current pass */
  runs: string[][][];
  /** Completed merged runs accumulated for the next pass */
  nextRuns: string[][][];
  /** Currently active left run being merged */
  leftRun: string[][] | null;
  /** Currently active right run being merged */
  rightRun: string[][] | null;
  leftIdx: number;
  rightIdx: number;
  /** Partially built merged run for the current pair */
  merged: string[][];
  passNumber: number;
  comparisonsDone: number;
  totalItems: number;
  done: boolean;
  /** Final ordered groups (best -> worst) when done === true */
  rankedGroups: string[][];
}

export function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Tight theoretical worst-case comparison bound for bottom-up merge sort on N items.
 */
export function estimateDuelComparisons(n: number): number {
  if (n <= 1) return 0;
  let total = 0;
  let runSizes = Array.from({ length: n }, () => 1);
  while (runSizes.length > 1) {
    const next: number[] = [];
    for (let i = 0; i < runSizes.length; i += 2) {
      if (i + 1 < runSizes.length) {
        const a = runSizes[i];
        const b = runSizes[i + 1];
        total += a + b - 1;
        next.push(a + b);
      } else {
        next.push(runSizes[i]);
      }
    }
    runSizes = next;
  }
  return total;
}

function estimateRemainingWorstCase(state: DuelState): number {
  if (state.done) return 0;
  let remaining = 0;
  const currentPassSizes: number[] = state.nextRuns.map((r) => r.length);

  if (state.leftRun && state.rightRun) {
    const leftRem = state.leftRun.length - state.leftIdx;
    const rightRem = state.rightRun.length - state.rightIdx;
    if (leftRem > 0 && rightRem > 0) {
      remaining += leftRem + rightRem - 1;
    }
    currentPassSizes.push(state.merged.length + leftRem + rightRem);
  }

  for (let i = 0; i < state.runs.length; i += 2) {
    if (i + 1 < state.runs.length) {
      const a = state.runs[i].length;
      const b = state.runs[i + 1].length;
      remaining += a + b - 1;
      currentPassSizes.push(a + b);
    } else {
      currentPassSizes.push(state.runs[i].length);
    }
  }

  let sizes = currentPassSizes;
  while (sizes.length > 1) {
    const next: number[] = [];
    for (let i = 0; i < sizes.length; i += 2) {
      if (i + 1 < sizes.length) {
        remaining += sizes[i] + sizes[i + 1] - 1;
        next.push(sizes[i] + sizes[i + 1]);
      } else {
        next.push(sizes[i]);
      }
    }
    sizes = next;
  }

  return remaining;
}

/**
 * Advances the state machine until either a comparison is needed or sorting is complete.
 */
function advanceDuelState(draft: DuelState): DuelState {
  let { runs, nextRuns, leftRun, rightRun, leftIdx, rightIdx, merged, passNumber } = draft;
  const { comparisonsDone, totalItems } = draft;

  while (true) {
    // If we have an active merge pair
    if (leftRun && rightRun) {
      if (leftIdx < leftRun.length && rightIdx < rightRun.length) {
        return {
          runs,
          nextRuns,
          leftRun,
          rightRun,
          leftIdx,
          rightIdx,
          merged,
          passNumber,
          comparisonsDone,
          totalItems,
          done: false,
          rankedGroups: [],
        };
      }

      // One side exhausted: flush remaining tail into merged
      const finishedMerged = [
        ...merged,
        ...leftRun.slice(leftIdx),
        ...rightRun.slice(rightIdx),
      ];
      nextRuns = [...nextRuns, finishedMerged];
      leftRun = null;
      rightRun = null;
      leftIdx = 0;
      rightIdx = 0;
      merged = [];
    }

    // Pop next pair of runs from current pass
    if (runs.length >= 2) {
      leftRun = runs[0];
      rightRun = runs[1];
      runs = runs.slice(2);
      leftIdx = 0;
      rightIdx = 0;
      merged = [];
      continue;
    }

    // Carry odd leftover run into next pass
    if (runs.length === 1) {
      nextRuns = [...nextRuns, runs[0]];
      runs = [];
    }

    // End of pass: check if completely sorted
    if (nextRuns.length <= 1) {
      return {
        runs: [],
        nextRuns: [],
        leftRun: null,
        rightRun: null,
        leftIdx: 0,
        rightIdx: 0,
        merged: [],
        passNumber,
        comparisonsDone,
        totalItems,
        done: true,
        rankedGroups: nextRuns[0] ?? [],
      };
    }

    // Begin next merge pass
    runs = nextRuns;
    nextRuns = [];
    passNumber += 1;
  }
}

export function createDuelState(cardIds: string[]): DuelState {
  const shuffled = shuffleArray(cardIds);
  if (shuffled.length <= 1) {
    return {
      runs: [],
      nextRuns: [],
      leftRun: null,
      rightRun: null,
      leftIdx: 0,
      rightIdx: 0,
      merged: [],
      passNumber: 1,
      comparisonsDone: 0,
      totalItems: shuffled.length,
      done: true,
      rankedGroups: shuffled.length === 1 ? [[shuffled[0]]] : [],
    };
  }

  return advanceDuelState({
    runs: shuffled.map((id) => [[id]]),
    nextRuns: [],
    leftRun: null,
    rightRun: null,
    leftIdx: 0,
    rightIdx: 0,
    merged: [],
    passNumber: 1,
    comparisonsDone: 0,
    totalItems: shuffled.length,
    done: false,
    rankedGroups: [],
  });
}

export function getCurrentDuelPair(state: DuelState): DuelPair | null {
  if (state.done || !state.leftRun || !state.rightRun) return null;
  const leftGroup = state.leftRun[state.leftIdx];
  const rightGroup = state.rightRun[state.rightIdx];
  if (!leftGroup || !rightGroup) return null;
  return {
    leftId: leftGroup[0],
    rightId: rightGroup[0],
    leftTieCount: leftGroup.length,
    rightTieCount: rightGroup.length,
  };
}

export function resolveDuelPick(
  state: DuelState,
  choice: "left" | "right" | "tie",
): DuelState {
  if (state.done || !state.leftRun || !state.rightRun) return state;

  const leftGroup = state.leftRun[state.leftIdx];
  const rightGroup = state.rightRun[state.rightIdx];
  if (!leftGroup || !rightGroup) return state;

  let nextMerged = state.merged;
  let nextLeftIdx = state.leftIdx;
  let nextRightIdx = state.rightIdx;

  if (choice === "left") {
    nextMerged = [...state.merged, leftGroup];
    nextLeftIdx += 1;
  } else if (choice === "right") {
    nextMerged = [...state.merged, rightGroup];
    nextRightIdx += 1;
  } else {
    nextMerged = [...state.merged, [...leftGroup, ...rightGroup]];
    nextLeftIdx += 1;
    nextRightIdx += 1;
  }

  return advanceDuelState({
    ...state,
    merged: nextMerged,
    leftIdx: nextLeftIdx,
    rightIdx: nextRightIdx,
    comparisonsDone: state.comparisonsDone + 1,
  });
}

export function getDuelProgress(state: DuelState): {
  percent: number;
  done: number;
  estimatedTotal: number;
} {
  if (state.done) {
    return {
      percent: 100,
      done: state.comparisonsDone,
      estimatedTotal: Math.max(1, state.comparisonsDone),
    };
  }
  const rem = estimateRemainingWorstCase(state);
  const estTotal = Math.max(1, state.comparisonsDone + rem);
  const percent = Math.min(99, Math.round((state.comparisonsDone / estTotal) * 100));
  return {
    percent,
    done: state.comparisonsDone,
    estimatedTotal: estTotal,
  };
}

/**
 * Distributes a sorted list of card IDs (best -> worst) across the board's tier rows
 * using a selectable distribution curve.
 */
export function distributeRankedToTiers(
  rankedIds: string[],
  rows: TierRow[],
  curve: DistributionCurve,
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const row of rows) {
    result[row.id] = [];
  }
  const k = rows.length;
  const n = rankedIds.length;
  if (k === 0 || n === 0) return result;
  if (k === 1) {
    result[rows[0].id] = [...rankedIds];
    return result;
  }

  // Compute raw weights per tier row
  const weights: number[] = rows.map((_, i) => {
    if (curve === "even") return 1;
    if (curve === "strict") {
      // Exclusive top tiers (S/A small), wider lower-mid tiers
      const t = i / (k - 1);
      return 0.45 + 1.4 * Math.sin(t * Math.PI * 0.85 + 0.15);
    }
    // Natural Bell Curve centered on middle tiers
    const center = (k - 1) / 2;
    const sigma = Math.max(0.85, k / 3.2);
    const dist = (i - center) / sigma;
    return Math.exp(-0.5 * dist * dist);
  });

  const weightSum = weights.reduce((s, w) => s + w, 0);

  // Convert cumulative weights into exact integer cutoffs
  let assigned = 0;
  let cumulativeWeight = 0;
  for (let i = 0; i < k; i++) {
    cumulativeWeight += weights[i];
    const targetEnd =
      i === k - 1 ? n : Math.min(n, Math.round((cumulativeWeight / weightSum) * n));
    const slice = rankedIds.slice(assigned, Math.max(assigned, targetEnd));
    result[rows[i].id] = slice;
    assigned = Math.max(assigned, targetEnd);
  }

  // Ensure #1 card always lands in the top row if at least 1 card exists
  if (result[rows[0].id].length === 0 && n > 0) {
    const firstNonEmpty = rows.find((r) => result[r.id].length > 0);
    if (firstNonEmpty) {
      const topCard = result[firstNonEmpty.id].shift();
      if (topCard) result[rows[0].id].push(topCard);
    }
  }

  return result;
}
