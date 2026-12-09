import { ArrowRight, Check, FlaskConical, GitMerge } from "lucide-react";
import { motion } from "motion/react";
import type { TierCard } from "../types/tier";
import { cn } from "../utils/cn";
import type { DuelState } from "../utils/playEngines";

interface MergeSortVisualizerProps {
  duelState: DuelState;
  cardsById: Record<string, TierCard>;
}

function getGroupLabel(group: string[], cardsById: Record<string, TierCard>): string {
  const first = cardsById[group[0]];
  const base = first?.cardTitle?.trim() || first?.label?.trim() || "Image";
  const short = base.length > 14 ? `${base.slice(0, 13)}…` : base;
  return group.length > 1 ? `${short} (+${group.length - 1})` : short;
}

export function MergeSortVisualizer({ duelState, cardsById }: MergeSortVisualizerProps) {
  const totalPasses = Math.max(1, Math.ceil(Math.log2(Math.max(2, duelState.totalItems))));
  const naiveAllPairs = Math.round((duelState.totalItems * (duelState.totalItems - 1)) / 2);
  const savedVsNaive = Math.max(0, naiveAllPairs - duelState.comparisonsDone);
  const savingsPct =
    naiveAllPairs > 0 ? Math.round((savedVsNaive / naiveAllPairs) * 100) : 0;

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2 }}
      className="overflow-hidden"
    >
      <div className="space-y-3 rounded-xl border border-studio-border-strong bg-studio-canvas/85 p-3.5 font-mono text-[11px]">
        {/* Lab Header & Complexity Metrics */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-studio-border pb-2">
          <div className="flex items-center gap-1.5 font-sans text-xs font-bold text-studio-text">
            <FlaskConical className="h-3.5 w-3.5 text-studio-accent" />
            <span>Bottom-Up Merge Sort Lab</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-studio-elevated px-2 py-0.5 text-[10px] font-semibold text-studio-text">
              Pass {Math.min(duelState.passNumber, totalPasses)}/{totalPasses}
            </span>
            <span className="rounded-md bg-studio-elevated px-2 py-0.5 text-[10px] text-studio-muted">
              Duels: <strong className="text-studio-text">{duelState.comparisonsDone}</strong>
            </span>
            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
              All-Pairs: {naiveAllPairs}
              {duelState.done && savedVsNaive > 0 ? ` (−${savingsPct}%)` : ""}
            </span>
          </div>
        </div>

        {/* Completed State: Final Sorted Sequence */}
        {duelState.done ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[10px] text-studio-muted">
              <span className="uppercase tracking-wider">Final Sorted Output Array (Best → Worst)</span>
              <span>
                Saved <strong className="text-emerald-400">{savedVsNaive}</strong> comparisons vs
                O(N²)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {duelState.rankedGroups.map((group, idx) => (
                <div key={group.join("-")} className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-md border border-studio-accent/35 bg-studio-accent-soft px-2 py-0.5 text-[10px] font-semibold text-studio-text">
                    <span className="text-studio-accent">#{idx + 1}</span>
                    {getGroupLabel(group, cardsById)}
                  </span>
                  {idx < duelState.rankedGroups.length - 1 && (
                    <ArrowRight className="h-3 w-3 text-studio-muted/50" />
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Active Two-Pointer Merge Operation */}
            {duelState.leftRun && duelState.rightRun && (
              <div className="space-y-2.5">
                <div className="grid gap-2 sm:grid-cols-2">
                  {/* Left Run with L pointer */}
                  <div className="rounded-lg border border-studio-border bg-studio-surface/90 p-2">
                    <div className="mb-1.5 flex items-center justify-between text-[10px] text-studio-muted">
                      <span className="font-bold text-indigo-400">LEFT RUN</span>
                      <span>
                        ptr L = {duelState.leftIdx}/{duelState.leftRun.length}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {duelState.leftRun.map((group, idx) => {
                        const isConsumed = idx < duelState.leftIdx;
                        const isActive = idx === duelState.leftIdx;
                        return (
                          <span
                            key={`L-${group.join("-")}`}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] transition",
                              isActive
                                ? "border-indigo-400 bg-indigo-500/20 font-bold text-studio-text ring-1 ring-indigo-400/50"
                                : isConsumed
                                  ? "border-studio-border/50 bg-studio-elevated/40 text-studio-muted/50 line-through"
                                  : "border-studio-border bg-studio-elevated text-studio-muted",
                            )}
                          >
                            {isActive && <span className="text-indigo-400">L→</span>}
                            {isConsumed && <Check className="h-2.5 w-2.5 text-emerald-400" />}
                            {getGroupLabel(group, cardsById)}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right Run with R pointer */}
                  <div className="rounded-lg border border-studio-border bg-studio-surface/90 p-2">
                    <div className="mb-1.5 flex items-center justify-between text-[10px] text-studio-muted">
                      <span className="font-bold text-rose-400">RIGHT RUN</span>
                      <span>
                        ptr R = {duelState.rightIdx}/{duelState.rightRun.length}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {duelState.rightRun.map((group, idx) => {
                        const isConsumed = idx < duelState.rightIdx;
                        const isActive = idx === duelState.rightIdx;
                        return (
                          <span
                            key={`R-${group.join("-")}`}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] transition",
                              isActive
                                ? "border-rose-400 bg-rose-500/20 font-bold text-studio-text ring-1 ring-rose-400/50"
                                : isConsumed
                                  ? "border-studio-border/50 bg-studio-elevated/40 text-studio-muted/50 line-through"
                                  : "border-studio-border bg-studio-elevated text-studio-muted",
                            )}
                          >
                            {isActive && <span className="text-rose-400">R→</span>}
                            {isConsumed && <Check className="h-2.5 w-2.5 text-emerald-400" />}
                            {getGroupLabel(group, cardsById)}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Live Merged Output Buffer */}
                <div className="rounded-lg border border-studio-border bg-studio-surface/80 p-2">
                  <div className="mb-1.5 flex items-center gap-1.5 text-[10px] text-studio-muted">
                    <GitMerge className="h-3 w-3 text-emerald-400" />
                    <span className="font-bold text-emerald-400">MERGED OUTPUT BUFFER</span>
                    <span className="ml-auto">{duelState.merged.length} sorted so far</span>
                  </div>
                  <div className="flex min-h-[22px] flex-wrap items-center gap-1">
                    {duelState.merged.length === 0 ? (
                      <span className="text-[10px] italic text-studio-muted/60">
                        Waiting for winner to push into merged run…
                      </span>
                    ) : (
                      duelState.merged.map((group) => (
                        <motion.span
                          key={`M-${group.join("-")}`}
                          initial={{ scale: 0.8, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="rounded-md border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-studio-text"
                        >
                          {getGroupLabel(group, cardsById)}
                        </motion.span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Queued & Completed Runs in Current Pass */}
            <div className="grid gap-2 border-t border-studio-border pt-2 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-[10px] uppercase tracking-wider text-studio-muted">
                  Queued This Pass ({duelState.runs.length} runs)
                </p>
                <div className="flex flex-wrap gap-1">
                  {duelState.runs.length === 0 ? (
                    <span className="text-[10px] text-studio-muted/50">None remaining</span>
                  ) : (
                    duelState.runs.map((run, rIdx) => (
                      <span
                        key={`Q-${rIdx}`}
                        className="rounded border border-studio-border bg-studio-elevated/70 px-1.5 py-0.5 text-[10px] text-studio-muted"
                      >
                        [{run.map((g) => getGroupLabel(g, cardsById)).join(", ")}]
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div>
                <p className="mb-1 text-[10px] uppercase tracking-wider text-studio-muted">
                  Ready For Next Pass ({duelState.nextRuns.length} runs)
                </p>
                <div className="flex flex-wrap gap-1">
                  {duelState.nextRuns.length === 0 ? (
                    <span className="text-[10px] text-studio-muted/50">None yet</span>
                  ) : (
                    duelState.nextRuns.map((run, rIdx) => (
                      <span
                        key={`N-${rIdx}`}
                        className="rounded border border-studio-accent/30 bg-studio-accent-soft px-1.5 py-0.5 text-[10px] text-studio-text"
                      >
                        [{run.map((g) => getGroupLabel(g, cardsById)).join(", ")}]
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}
