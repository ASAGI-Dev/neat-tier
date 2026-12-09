import type { TierProject, TierRow } from "../types/tier";

export interface TraitStat {
  tag: string;
  rankedCount: number;
  poolCount: number;
  totalCount: number;
  /** Raw tier score average: rows.length (top tier) down to 1 (bottom tier) */
  avgScore: number;
  /** Normalized 0..100 affinity score (top tier = 100%, bottom tier = 100/rows.length%) */
  affinityPct: number;
  /** Standard deviation across ranked tier placements */
  stdDev: number;
  /** Count of cards with this trait in each rowId */
  tierCounts: Record<string, number>;
  /** Tier row closest to this trait's average score (used for badge & graph node tint) */
  closestRow: TierRow | null;
}

export interface TraitEdge {
  source: string;
  target: string;
  weight: number;
  rankedWeight: number;
}

export interface TraitAnalyticsReport {
  traits: TraitStat[];
  rankedTraits: TraitStat[];
  /** Top 8 ranked traits by count & affinity for clean Radar Chart readability */
  topRadarTraits: TraitStat[];
  edges: TraitEdge[];
  totalCardCount: number;
  taggedCardCount: number;
  rankedTaggedCount: number;
  topAffinityTrait: TraitStat | null;
  mostFrequentTrait: TraitStat | null;
  strongestCombo: TraitEdge | null;
}

export function collectProjectTags(project: TierProject): string[] {
  const counts = new Map<string, { label: string; count: number }>();
  for (const card of Object.values(project.cards)) {
    if (!card.tags) continue;
    for (const raw of card.tags) {
      const key = raw.trim().toLowerCase();
      if (!key) continue;
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { label: raw.trim(), count: 1 });
      }
    }
  }
  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .map((entry) => entry.label);
}

export function computeTraitAnalytics(project: TierProject): TraitAnalyticsReport {
  const rowCount = Math.max(1, project.rows.length);
  const cardRowIndex = new Map<string, number>();

  project.rows.forEach((row, idx) => {
    for (const cardId of row.cardIds) {
      cardRowIndex.set(cardId, idx);
    }
  });

  const tagMap = new Map<
    string,
    {
      label: string;
      scores: number[];
      poolCount: number;
      tierCounts: Record<string, number>;
    }
  >();

  const edgeMap = new Map<
    string,
    { sourceKey: string; targetKey: string; weight: number; rankedWeight: number }
  >();

  let totalCardCount = 0;
  let taggedCardCount = 0;
  let rankedTaggedCount = 0;

  for (const card of Object.values(project.cards)) {
    totalCardCount += 1;
    const rawTags = card.tags?.filter((t) => t.trim().length > 0) ?? [];
    if (rawTags.length === 0) continue;

    taggedCardCount += 1;
    const rowIdx = cardRowIndex.get(card.id);
    const isRanked = rowIdx !== undefined;
    if (isRanked) rankedTaggedCount += 1;

    const score = isRanked ? rowCount - rowIdx : 0;
    const rowId = isRanked ? project.rows[rowIdx].id : null;

    // Deduplicate tags within a single card
    const cardTagKeys: string[] = [];
    for (const raw of rawTags) {
      const trimmed = raw.trim();
      const key = trimmed.toLowerCase();
      if (cardTagKeys.includes(key)) continue;
      cardTagKeys.push(key);

      let bucket = tagMap.get(key);
      if (!bucket) {
        const initCounts: Record<string, number> = {};
        for (const row of project.rows) initCounts[row.id] = 0;
        bucket = {
          label: trimmed,
          scores: [],
          poolCount: 0,
          tierCounts: initCounts,
        };
        tagMap.set(key, bucket);
      }

      if (isRanked && rowId) {
        bucket.scores.push(score);
        bucket.tierCounts[rowId] = (bucket.tierCounts[rowId] ?? 0) + 1;
      } else {
        bucket.poolCount += 1;
      }
    }

    // Build co-occurrence edges for every unordered pair on this card
    for (let i = 0; i < cardTagKeys.length; i++) {
      for (let j = i + 1; j < cardTagKeys.length; j++) {
        const [a, b] =
          cardTagKeys[i] < cardTagKeys[j]
            ? [cardTagKeys[i], cardTagKeys[j]]
            : [cardTagKeys[j], cardTagKeys[i]];
        const pairKey = `${a}||${b}`;
        const existing = edgeMap.get(pairKey);
        if (existing) {
          existing.weight += 1;
          if (isRanked) existing.rankedWeight += 1;
        } else {
          edgeMap.set(pairKey, {
            sourceKey: a,
            targetKey: b,
            weight: 1,
            rankedWeight: isRanked ? 1 : 0,
          });
        }
      }
    }
  }

  const traits: TraitStat[] = Array.from(tagMap.values()).map((bucket) => {
    const rankedCount = bucket.scores.length;
    const totalCount = rankedCount + bucket.poolCount;
    const avgScore =
      rankedCount > 0 ? bucket.scores.reduce((s, v) => s + v, 0) / rankedCount : 0;
    const affinityPct = rankedCount > 0 ? Math.round((avgScore / rowCount) * 100) : 0;

    let stdDev = 0;
    if (rankedCount > 1) {
      const variance =
        bucket.scores.reduce((acc, s) => acc + (s - avgScore) ** 2, 0) / rankedCount;
      stdDev = Math.sqrt(variance);
    }

    let closestRow: TierRow | null = null;
    if (rankedCount > 0 && project.rows.length > 0) {
      const closestIdx = Math.min(
        project.rows.length - 1,
        Math.max(0, Math.round(rowCount - avgScore)),
      );
      closestRow = project.rows[closestIdx];
    }

    return {
      tag: bucket.label,
      rankedCount,
      poolCount: bucket.poolCount,
      totalCount,
      avgScore,
      affinityPct,
      stdDev,
      tierCounts: bucket.tierCounts,
      closestRow,
    };
  });

  // Sort primarily by ranked average score (best traits first), then count
  traits.sort(
    (a, b) =>
      b.affinityPct - a.affinityPct ||
      b.rankedCount - a.rankedCount ||
      b.totalCount - a.totalCount ||
      a.tag.localeCompare(b.tag),
  );

  const rankedTraits = traits.filter((t) => t.rankedCount > 0);

  // Constrain Radar to Top 8 most-represented ranked traits (keeps polygon crisp & readable)
  const topRadarTraits = [...rankedTraits]
    .sort((a, b) => b.rankedCount - a.rankedCount || b.affinityPct - a.affinityPct)
    .slice(0, 8);

  const edges: TraitEdge[] = Array.from(edgeMap.values())
    .map((e) => ({
      source: tagMap.get(e.sourceKey)!.label,
      target: tagMap.get(e.targetKey)!.label,
      weight: e.weight,
      rankedWeight: e.rankedWeight,
    }))
    .sort((a, b) => b.weight - a.weight || b.rankedWeight - a.rankedWeight);

  const topAffinityTrait = rankedTraits[0] ?? null;
  const mostFrequentTrait =
    [...traits].sort((a, b) => b.totalCount - a.totalCount || b.affinityPct - a.affinityPct)[0] ??
    null;
  const strongestCombo = edges[0] ?? null;

  return {
    traits,
    rankedTraits,
    topRadarTraits,
    edges,
    totalCardCount,
    taggedCardCount,
    rankedTaggedCount,
    topAffinityTrait,
    mostFrequentTrait,
    strongestCombo,
  };
}
