import type { TierRow } from "../types/tier";
import { distributeRankedToTiers, shuffleArray } from "./playEngines";

export const INITIAL_ELO = 1000;
export const ELO_K_FACTOR = 32;

export type EloDistributionMode = "elo-bands" | "bell" | "even";

export interface EloEntry {
  cardId: string;
  rating: number;
  wins: number;
  losses: number;
  ties: number;
  matches: number;
  streak: number;
  bestStreak: number;
  lastDelta: number;
}

export interface EloLastMatch {
  leftId: string;
  rightId: string;
  choice: "left" | "right" | "tie";
  leftDelta: number;
  rightDelta: number;
  isUpset: boolean;
  winnerExpectedPct: number;
}

export interface EloArenaState {
  entries: Record<string, EloEntry>;
  cardIds: string[];
  currentPair: [string, string] | null;
  totalMatches: number;
  lastMatch: EloLastMatch | null;
}

export function expectedWinProbability(ratingA: number, ratingB: number): number {
  return 1 / (1 + 10 ** ((ratingB - ratingA) / 400));
}

export function getSortedLeaderboard(state: EloArenaState): EloEntry[] {
  return Object.values(state.entries).sort(
    (a, b) =>
      b.rating - a.rating ||
      b.wins - a.wins ||
      a.losses - b.losses ||
      a.cardId.localeCompare(b.cardId),
  );
}

/**
 * Swiss-style matchmaking: prioritizes least-played cards first so every card calibrates fast,
 * pairing close ratings 75% of the time and wildcards 25% of the time so upsets can happen!
 */
export function pickNextEloPair(
  entries: Record<string, EloEntry>,
  cardIds: string[],
  previousPair: [string, string] | null,
): [string, string] | null {
  if (cardIds.length < 2) return null;
  if (cardIds.length === 2) return [cardIds[0], cardIds[1]];

  const list = shuffleArray(cardIds).map((id) => entries[id]);
  list.sort((a, b) => a.matches - b.matches);

  // Pick card A from the least-played tier
  const minMatches = list[0].matches;
  const leastPlayed = list.filter((e) => e.matches <= minMatches + 1);
  const first = leastPlayed[Math.floor(Math.random() * leastPlayed.length)];

  // Candidate opponents (avoid repeating exact previous pair if possible)
  const prevSet = previousPair ? new Set(previousPair) : null;
  let candidates = list.filter((e) => e.cardId !== first.cardId);
  if (prevSet && candidates.length > 1) {
    const nonRepeat = candidates.filter(
      (e) => !(prevSet.has(first.cardId) && prevSet.has(e.cardId)),
    );
    if (nonRepeat.length > 0) candidates = nonRepeat;
  }

  // 75% Swiss close-rating opponent, 25% wildcard opponent for exciting upsets
  let second: EloEntry;
  if (Math.random() < 0.75) {
    candidates.sort(
      (a, b) =>
        Math.abs(a.rating - first.rating) - Math.abs(b.rating - first.rating) ||
        a.matches - b.matches,
    );
    const topBand = candidates.slice(0, Math.min(3, candidates.length));
    second = topBand[Math.floor(Math.random() * topBand.length)];
  } else {
    second = candidates[Math.floor(Math.random() * candidates.length)];
  }

  return Math.random() < 0.5 ? [first.cardId, second.cardId] : [second.cardId, first.cardId];
}

export function createEloArena(cardIds: string[]): EloArenaState {
  const unique = Array.from(new Set(cardIds));
  const entries: Record<string, EloEntry> = {};
  for (const id of unique) {
    entries[id] = {
      cardId: id,
      rating: INITIAL_ELO,
      wins: 0,
      losses: 0,
      ties: 0,
      matches: 0,
      streak: 0,
      bestStreak: 0,
      lastDelta: 0,
    };
  }
  return {
    entries,
    cardIds: unique,
    currentPair: pickNextEloPair(entries, unique, null),
    totalMatches: 0,
    lastMatch: null,
  };
}

export function resolveEloMatch(
  state: EloArenaState,
  choice: "left" | "right" | "tie",
): EloArenaState {
  if (!state.currentPair) return state;
  const [leftId, rightId] = state.currentPair;
  const left = state.entries[leftId];
  const right = state.entries[rightId];
  if (!left || !right) return state;

  const expectedLeft = expectedWinProbability(left.rating, right.rating);
  const expectedRight = 1 - expectedLeft;

  const scoreLeft = choice === "left" ? 1 : choice === "right" ? 0 : 0.5;
  const scoreRight = 1 - scoreLeft;

  const leftDelta = Math.round(ELO_K_FACTOR * (scoreLeft - expectedLeft));
  const rightDelta = Math.round(ELO_K_FACTOR * (scoreRight - expectedRight));

  const nextLeft: EloEntry = {
    ...left,
    rating: Math.max(100, left.rating + leftDelta),
    wins: left.wins + (choice === "left" ? 1 : 0),
    losses: left.losses + (choice === "right" ? 1 : 0),
    ties: left.ties + (choice === "tie" ? 1 : 0),
    matches: left.matches + 1,
    streak: choice === "left" ? left.streak + 1 : 0,
    bestStreak: choice === "left" ? Math.max(left.bestStreak, left.streak + 1) : left.bestStreak,
    lastDelta: leftDelta,
  };

  const nextRight: EloEntry = {
    ...right,
    rating: Math.max(100, right.rating + rightDelta),
    wins: right.wins + (choice === "right" ? 1 : 0),
    losses: right.losses + (choice === "left" ? 1 : 0),
    ties: right.ties + (choice === "tie" ? 1 : 0),
    matches: right.matches + 1,
    streak: choice === "right" ? right.streak + 1 : 0,
    bestStreak: choice === "right" ? Math.max(right.bestStreak, right.streak + 1) : right.bestStreak,
    lastDelta: rightDelta,
  };

  // Clear lastDelta on untouched cards so leaderboard highlights only the just-played cards
  const nextEntries: Record<string, EloEntry> = {};
  for (const [id, entry] of Object.entries(state.entries)) {
    if (id === leftId) nextEntries[id] = nextLeft;
    else if (id === rightId) nextEntries[id] = nextRight;
    else nextEntries[id] = entry.lastDelta === 0 ? entry : { ...entry, lastDelta: 0 };
  }

  const isUpset =
    (choice === "left" && right.rating - left.rating >= 18) ||
    (choice === "right" && left.rating - right.rating >= 18);

  const winnerExpectedPct =
    choice === "left"
      ? Math.round(expectedLeft * 100)
      : choice === "right"
        ? Math.round(expectedRight * 100)
        : 50;

  return {
    entries: nextEntries,
    cardIds: state.cardIds,
    currentPair: pickNextEloPair(nextEntries, state.cardIds, state.currentPair),
    totalMatches: state.totalMatches + 1,
    lastMatch: {
      leftId,
      rightId,
      choice,
      leftDelta,
      rightDelta,
      isUpset,
      winnerExpectedPct,
    },
  };
}

export function getEloConfidence(state: EloArenaState): {
  label: "Warmup" | "Settling" | "High Confidence";
  progressPct: number;
  targetMatches: number;
} {
  const n = Math.max(2, state.cardIds.length);
  const targetMatches = Math.max(6, Math.round(n * 2));
  const ratio = state.totalMatches / targetMatches;
  const progressPct = Math.min(100, Math.round(ratio * 100));
  if (ratio < 0.45) return { label: "Warmup", progressPct, targetMatches };
  if (ratio < 0.95) return { label: "Settling", progressPct, targetMatches };
  return { label: "High Confidence", progressPct, targetMatches };
}

/**
 * Distributes Elo-rated cards across tier rows either by natural Elo score bands
 * (gaps in rating dictate tier membership!) or by Bell Curve / Even Split.
 */
export function distributeEloToTiers(
  state: EloArenaState,
  rows: TierRow[],
  mode: EloDistributionMode,
): Record<string, string[]> {
  const sorted = getSortedLeaderboard(state);
  const rankedIds = sorted.map((e) => e.cardId);

  if (mode !== "elo-bands" || rows.length <= 1 || sorted.length === 0) {
    return distributeRankedToTiers(rankedIds, rows, mode === "even" ? "even" : "bell");
  }

  const result: Record<string, string[]> = {};
  for (const row of rows) result[row.id] = [];

  const maxRating = sorted[0].rating;
  const minRating = sorted[sorted.length - 1].rating;
  const spread = maxRating - minRating;

  if (spread < 8) {
    return distributeRankedToTiers(rankedIds, rows, "bell");
  }

  for (const entry of sorted) {
    const normalized = (maxRating - entry.rating) / spread; // 0 = top, 1 = bottom
    const rowIdx = Math.min(rows.length - 1, Math.floor(normalized * rows.length));
    result[rows[rowIdx].id].push(entry.cardId);
  }

  return result;
}
