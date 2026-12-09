import {
  Check,
  Crown,
  Equal,
  FlaskConical,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
  Undo2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TierProject } from "../types/tier";
import { cn } from "../utils/cn";
import { getReadableTextColor } from "../utils/color";
import {
  createDuelState,
  distributeRankedToTiers,
  type DistributionCurve,
  type DuelState,
  estimateDuelComparisons,
  getCurrentDuelPair,
  getDuelProgress,
  resolveDuelPick,
} from "../utils/playEngines";
import { playSfx } from "../utils/sfx";
import { MergeSortVisualizer } from "./MergeSortVisualizer";
import { ModalShell } from "./ModalShell";
import { SpotlightCardFace } from "./SpotlightCardFace";

interface DuelModeModalProps {
  open: boolean;
  onClose: () => void;
  project: TierProject;
  onApplyDistribution: (distribution: Record<string, string[]>, replaceRows: boolean) => void;
}

type DuelScope = "pool" | "all";
type PickAnim = "left" | "right" | "tie" | null;

function DuelSession({
  project,
  onClose,
  onApplyDistribution,
}: {
  project: TierProject;
  onClose: () => void;
  onApplyDistribution: (distribution: Record<string, string[]>, replaceRows: boolean) => void;
}) {
  const poolCount = project.poolCardIds.length;
  const allCardIds = useMemo(() => Object.keys(project.cards), [project.cards]);
  const allCount = allCardIds.length;

  const [scope, setScope] = useState<DuelScope>(() => (poolCount >= 2 ? "pool" : "all"));
  const [phase, setPhase] = useState<"setup" | "duel">("setup");
  const [duelState, setDuelState] = useState<DuelState | null>(null);
  const [history, setHistory] = useState<DuelState[]>([]);
  const [pickAnim, setPickAnim] = useState<PickAnim>(null);
  const [curve, setCurve] = useState<DistributionCurve>("bell");
  const [showLab, setShowLab] = useState(false);

  const animTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    };
  }, []);

  const scopedIds = scope === "pool" ? project.poolCardIds : allCardIds;
  const estComparisons = estimateDuelComparisons(scopedIds.length);

  const startDuel = () => {
    if (scopedIds.length < 2) return;
    playSfx("pop");
    setDuelState(createDuelState(scopedIds));
    setHistory([]);
    setPickAnim(null);
    setPhase("duel");
  };

  const handlePick = useCallback(
    (choice: "left" | "right" | "tie") => {
      if (!duelState || duelState.done || pickAnim !== null) return;
      setPickAnim(choice);
      playSfx(choice === "tie" ? "click" : "pop");

      animTimerRef.current = window.setTimeout(() => {
        setHistory((prev) => [...prev, duelState]);
        const next = resolveDuelPick(duelState, choice);
        setDuelState(next);
        setPickAnim(null);
        if (next.done) {
          playSfx("success");
        }
      }, 175);
    },
    [duelState, pickAnim],
  );

  const handleUndo = useCallback(() => {
    if (history.length === 0 || pickAnim !== null) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setDuelState(prev);
    playSfx("click");
  }, [history, pickAnim]);

  // Keyboard shortcuts during active duels
  useEffect(() => {
    if (phase !== "duel" || !duelState || duelState.done) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") {
        e.preventDefault();
        handlePick("left");
      } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") {
        e.preventDefault();
        handlePick("right");
      } else if (e.key === "ArrowDown" || e.key === " ") {
        e.preventDefault();
        handlePick("tie");
      } else if (e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, duelState, handlePick, handleUndo]);

  const rankedIds = useMemo(
    () => (duelState?.done ? duelState.rankedGroups.flat() : []),
    [duelState],
  );

  const previewDistribution = useMemo(
    () => distributeRankedToTiers(rankedIds, project.rows, curve),
    [rankedIds, project.rows, curve],
  );

  // --- SETUP PHASE ---
  if (phase === "setup" || !duelState) {
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-studio-border bg-studio-elevated/55 p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-studio-accent-soft text-studio-accent">
              <Swords className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-studio-text">
                Merge-Sort Head-to-Head Ranker
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-studio-muted">
                Pick the winner of quick 1v1 matchups. NeatTier runs an interactive{" "}
                <span className="font-mono text-studio-text">O(N log N)</span> merge sort so you
                get an exact ranking in the fewest possible clicks, then maps it across your tier
                rows.
              </p>
            </div>
          </div>
        </div>

        <div>
          <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-studio-muted">
            Choose Cards to Duel
          </label>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={poolCount < 2}
              onClick={() => setScope("pool")}
              className={cn(
                "flex flex-col gap-1 rounded-xl border p-3.5 text-left transition disabled:opacity-40",
                scope === "pool"
                  ? "border-studio-accent bg-studio-accent-soft"
                  : "border-studio-border bg-studio-elevated/50 hover:border-studio-border-strong",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-studio-text">Unranked Pool Only</span>
                <span className="rounded-full bg-studio-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-studio-muted">
                  {poolCount} cards
                </span>
              </div>
              <span className="text-[11px] text-studio-muted">
                Rank only what’s left in the pool and append to your existing tiers.
              </span>
            </button>

            <button
              type="button"
              disabled={allCount < 2}
              onClick={() => setScope("all")}
              className={cn(
                "flex flex-col gap-1 rounded-xl border p-3.5 text-left transition disabled:opacity-40",
                scope === "all"
                  ? "border-studio-accent bg-studio-accent-soft"
                  : "border-studio-border bg-studio-elevated/50 hover:border-studio-border-strong",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-studio-text">All Cards on Board</span>
                <span className="rounded-full bg-studio-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-studio-muted">
                  {allCount} cards
                </span>
              </div>
              <span className="text-[11px] text-studio-muted">
                Fresh tournament across every card and rebuild all tier rows cleanly.
              </span>
            </button>
          </div>
        </div>

        {allCount < 2 ? (
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs font-medium text-amber-400">
            Add at least 2 cards to your project to start a Duel tournament!
          </p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-studio-border pt-4">
            <div className="text-xs text-studio-muted">
              <strong className="font-semibold text-studio-text">{scopedIds.length} cards</strong> ·
              max ~<span className="font-mono font-semibold text-studio-text">{estComparisons}</span>{" "}
              quick picks
            </div>
            <button
              type="button"
              disabled={scopedIds.length < 2}
              onClick={startDuel}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-studio-accent px-5 text-xs font-bold text-white shadow-sm transition hover:opacity-90 disabled:opacity-40"
            >
              <Swords className="h-4 w-4" />
              Start Duel
            </button>
          </div>
        )}
      </div>
    );
  }

  // --- RESULTS & TIER DISTRIBUTION PHASE ---
  if (duelState.done) {
    const curveOptions: Array<{ id: DistributionCurve; label: string; desc: string }> = [
      { id: "bell", label: "Bell Curve", desc: "Natural S/D scarcity" },
      { id: "even", label: "Even Split", desc: "Balanced rows" },
      { id: "strict", label: "Strict S", desc: "Elite top tier" },
    ];

    const topThree = rankedIds.slice(0, 3);

    return (
      <div className="space-y-5">
        {/* Celebration Banner */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-studio-accent/35 bg-studio-accent-soft p-4"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-studio-accent text-white shadow-xs">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-studio-text">
                Ranking Complete in {duelState.comparisonsDone} Duels!
              </h3>
              <p className="text-xs text-studio-muted">
                Choose a curve preset below to preview how your tiers look before applying.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setShowLab((v) => !v);
                playSfx("click");
              }}
              aria-pressed={showLab}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition",
                showLab
                  ? "border-studio-accent bg-studio-accent text-white"
                  : "border-studio-border bg-studio-surface text-studio-text hover:border-studio-border-strong",
              )}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Lab
            </button>
            <button
              type="button"
              onClick={() => setPhase("setup")}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-2.5 text-xs font-semibold text-studio-text hover:border-studio-border-strong"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Rematch
            </button>
          </div>
        </motion.div>

        <AnimatePresence>
          {showLab && <MergeSortVisualizer duelState={duelState} cardsById={project.cards} />}
        </AnimatePresence>

        {/* Top 3 Podium Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-studio-muted">
            <Crown className="h-3.5 w-3.5 text-amber-400" />
            Top Picks:
          </span>
          {topThree.map((id, i) => {
            const card = project.cards[id];
            if (!card) return null;
            const title = card.cardTitle?.trim() || card.label?.trim() || "Image Card";
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1.5 rounded-full border border-studio-border bg-studio-elevated px-2.5 py-1 text-xs font-semibold text-studio-text"
              >
                <span className="font-mono text-[10px] font-extrabold text-studio-accent">
                  #{i + 1}
                </span>
                <span className="max-w-[120px] truncate">{title}</span>
              </span>
            );
          })}
        </div>

        {/* Distribution Curve Selector */}
        <div>
          <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-studio-muted">
            Tier Distribution Curve
          </label>
          <div className="grid grid-cols-3 gap-2">
            {curveOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setCurve(opt.id);
                  playSfx("click");
                }}
                className={cn(
                  "flex flex-col rounded-xl border px-3 py-2 text-left transition",
                  curve === opt.id
                    ? "border-studio-accent bg-studio-accent-soft text-studio-text"
                    : "border-studio-border bg-studio-elevated/50 text-studio-muted hover:text-studio-text",
                )}
              >
                <span className="text-xs font-bold">{opt.label}</span>
                <span className="text-[10px] opacity-80">{opt.desc}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Live Miniature Tier Preview */}
        <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-studio-border bg-studio-canvas/70 p-2.5">
          {project.rows.map((row) => {
            const ids = previewDistribution[row.id] ?? [];
            return (
              <div
                key={row.id}
                className="flex items-stretch overflow-hidden rounded-lg border border-studio-border bg-studio-surface"
              >
                <div
                  className="flex w-14 shrink-0 items-center justify-center px-1.5 py-1.5 text-center text-xs font-extrabold"
                  style={{
                    backgroundColor: row.color,
                    color: getReadableTextColor(row.color),
                  }}
                >
                  <span className="truncate">{row.label}</span>
                </div>
                <div className="flex flex-1 flex-wrap items-center gap-1.5 px-2.5 py-1.5">
                  {ids.length === 0 ? (
                    <span className="text-[11px] text-studio-muted/50">Empty</span>
                  ) : (
                    ids.map((cardId) => {
                      const card = project.cards[cardId];
                      if (!card) return null;
                      const text = card.cardTitle?.trim() || card.label?.trim() || "Image";
                      return (
                        <span
                          key={cardId}
                          className="rounded-md border border-studio-border bg-studio-elevated px-2 py-0.5 text-[11px] font-semibold text-studio-text"
                        >
                          {text}
                        </span>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-studio-border pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-studio-border px-4 py-2 text-xs font-semibold text-studio-muted hover:text-studio-text"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyDistribution(previewDistribution, scope === "all");
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-studio-accent px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-90"
          >
            <Check className="h-4 w-4" />
            Apply Ranking to Board
          </button>
        </div>
      </div>
    );
  }

  // --- ACTIVE 1V1 DUEL ARENA ---
  const pair = getCurrentDuelPair(duelState);
  const progress = getDuelProgress(duelState);
  const leftCard = pair ? project.cards[pair.leftId] : null;
  const rightCard = pair ? project.cards[pair.rightId] : null;
  const pairKey = pair ? `${duelState.comparisonsDone}-${pair.leftId}-${pair.rightId}` : "done";

  return (
    <div className="space-y-4">
      {/* Progress & Controls */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-studio-accent-soft px-2.5 py-0.5 font-mono text-[11px] font-bold text-studio-accent">
              <Sparkles className="h-3 w-3" />
              Duel #{progress.done + 1}
            </span>
            <span className="text-studio-muted">
              {progress.percent}% complete (~{progress.estimatedTotal} max)
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setShowLab((v) => !v);
                playSfx("click");
              }}
              aria-pressed={showLab}
              title="Toggle live Merge Sort algorithm visualizer"
              className={cn(
                "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition",
                showLab
                  ? "border-studio-accent bg-studio-accent-soft text-studio-accent"
                  : "border-studio-border bg-studio-elevated text-studio-muted hover:border-studio-border-strong hover:text-studio-text",
              )}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Lab: Merge Sort</span>
            </button>
            <button
              type="button"
              disabled={history.length === 0 || pickAnim !== null}
              onClick={handleUndo}
              className="inline-flex items-center gap-1 rounded-lg border border-studio-border bg-studio-elevated px-2.5 py-1 text-xs font-semibold text-studio-text transition hover:border-studio-border-strong disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo
            </button>
          </div>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-studio-elevated">
          <motion.div
            className="h-full rounded-full bg-studio-accent"
            animate={{ width: `${Math.max(4, progress.percent)}%` }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
          />
        </div>
      </div>

      {/* Collapsible Live Merge-Sort Visualizer */}
      <AnimatePresence>
        {showLab && <MergeSortVisualizer duelState={duelState} cardsById={project.cards} />}
      </AnimatePresence>

      {/* Contenders Arena */}
      <div className="relative py-2">
        <AnimatePresence mode="wait">
          {leftCard && rightCard && pair && (
            <motion.div
              key={pairKey}
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 460, damping: 32 }}
              className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-5"
            >
              {/* Left Contender */}
              <motion.button
                type="button"
                disabled={pickAnim !== null}
                onClick={() => handlePick("left")}
                whileHover={pickAnim === null ? { y: -4, scale: 1.02 } : undefined}
                whileTap={pickAnim === null ? { scale: 0.98 } : undefined}
                animate={
                  pickAnim === "left"
                    ? { scale: 1.06, y: -6 }
                    : pickAnim === "right"
                      ? { scale: 0.92, rotate: -3, opacity: 0.45 }
                      : { scale: 1, rotate: 0, opacity: 1 }
                }
                transition={{ type: "spring", stiffness: 480, damping: 26 }}
                className={cn(
                  "group relative mx-auto flex w-full max-w-[230px] flex-col items-center rounded-2xl p-1.5 text-left outline-none transition",
                  pickAnim === "left"
                    ? "ring-2 ring-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.35)]"
                    : "hover:ring-2 hover:ring-studio-accent/70 focus-visible:ring-2 focus-visible:ring-studio-accent",
                )}
              >
                <SpotlightCardFace card={leftCard} settings={project.settings} />
                <div className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-studio-muted group-hover:text-studio-accent">
                  <kbd className="rounded border border-studio-border-strong bg-studio-elevated px-1.5 py-0.5 font-mono text-[10px]">
                    ←
                  </kbd>
                  <span>Pick Left</span>
                  {pair.leftTieCount > 1 && (
                    <span className="rounded-full bg-studio-elevated px-1.5 py-0.5 text-[10px]">
                      +{pair.leftTieCount - 1} tied
                    </span>
                  )}
                </div>
              </motion.button>

              {/* Center VS + Tie */}
              <div className="flex flex-col items-center gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-studio-border-strong bg-studio-elevated text-xs font-black tracking-wider text-studio-accent shadow-sm">
                  VS
                </div>
                <button
                  type="button"
                  disabled={pickAnim !== null}
                  onClick={() => handlePick("tie")}
                  title="Mark as tie (Space or Down arrow)"
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition",
                    pickAnim === "tie"
                      ? "border-studio-accent bg-studio-accent text-white"
                      : "border-studio-border bg-studio-elevated text-studio-muted hover:border-studio-border-strong hover:text-studio-text",
                  )}
                >
                  <Equal className="h-3 w-3" />
                  Tie
                </button>
              </div>

              {/* Right Contender */}
              <motion.button
                type="button"
                disabled={pickAnim !== null}
                onClick={() => handlePick("right")}
                whileHover={pickAnim === null ? { y: -4, scale: 1.02 } : undefined}
                whileTap={pickAnim === null ? { scale: 0.98 } : undefined}
                animate={
                  pickAnim === "right"
                    ? { scale: 1.06, y: -6 }
                    : pickAnim === "left"
                      ? { scale: 0.92, rotate: 3, opacity: 0.45 }
                      : { scale: 1, rotate: 0, opacity: 1 }
                }
                transition={{ type: "spring", stiffness: 480, damping: 26 }}
                className={cn(
                  "group relative mx-auto flex w-full max-w-[230px] flex-col items-center rounded-2xl p-1.5 text-left outline-none transition",
                  pickAnim === "right"
                    ? "ring-2 ring-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.35)]"
                    : "hover:ring-2 hover:ring-studio-accent/70 focus-visible:ring-2 focus-visible:ring-studio-accent",
                )}
              >
                <SpotlightCardFace card={rightCard} settings={project.settings} />
                <div className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-studio-muted group-hover:text-studio-accent">
                  <span>Pick Right</span>
                  <kbd className="rounded border border-studio-border-strong bg-studio-elevated px-1.5 py-0.5 font-mono text-[10px]">
                    →
                  </kbd>
                  {pair.rightTieCount > 1 && (
                    <span className="rounded-full bg-studio-elevated px-1.5 py-0.5 text-[10px]">
                      +{pair.rightTieCount - 1} tied
                    </span>
                  )}
                </div>
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Keyboard Hints */}
      <div className="flex flex-wrap items-center justify-center gap-3 border-t border-studio-border pt-3 text-[11px] text-studio-muted">
        <span>
          <kbd className="rounded border border-studio-border-strong bg-studio-elevated px-1.5 py-0.5 font-mono text-[10px]">
            ←
          </kbd>{" "}
          /{" "}
          <kbd className="rounded border border-studio-border-strong bg-studio-elevated px-1.5 py-0.5 font-mono text-[10px]">
            →
          </kbd>{" "}
          Pick Winner
        </span>
        <span>
          <kbd className="rounded border border-studio-border-strong bg-studio-elevated px-1.5 py-0.5 font-mono text-[10px]">
            Space
          </kbd>{" "}
          Tie
        </span>
        <span>
          <kbd className="rounded border border-studio-border-strong bg-studio-elevated px-1.5 py-0.5 font-mono text-[10px]">
            Z
          </kbd>{" "}
          Undo
        </span>
      </div>
    </div>
  );
}

export function DuelModeModal({
  open,
  onClose,
  project,
  onApplyDistribution,
}: DuelModeModalProps) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Duel Mode — Auto-Ranker"
      subtitle="Head-to-head 1v1 comparisons powered by Merge Sort."
      maxWidthClass="max-w-2xl"
    >
      {open && (
        <DuelSession
          key={project.id}
          project={project}
          onClose={onClose}
          onApplyDistribution={onApplyDistribution}
        />
      )}
    </ModalShell>
  );
}
