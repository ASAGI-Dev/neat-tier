import {
  ArrowLeft,
  Check,
  Crown,
  Equal,
  Flame,
  RotateCcw,
  Trophy,
  Undo2,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TierProject } from "../types/tier";
import { cn } from "../utils/cn";
import { getReadableTextColor } from "../utils/color";
import {
  createEloArena,
  distributeEloToTiers,
  type EloArenaState,
  type EloDistributionMode,
  getEloConfidence,
  getSortedLeaderboard,
  resolveEloMatch,
} from "../utils/eloEngine";
import { playSfx } from "../utils/sfx";
import { ModalShell } from "./ModalShell";
import { SpotlightCardFace } from "./SpotlightCardFace";

interface EloArenaModalProps {
  open: boolean;
  onClose: () => void;
  project: TierProject;
  onApplyDistribution: (distribution: Record<string, string[]>, replaceRows: boolean) => void;
}

type ArenaScope = "pool" | "all";
type PickAnim = "left" | "right" | "tie" | null;

function EloSession({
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

  const [scope, setScope] = useState<ArenaScope>(() => (poolCount >= 2 ? "pool" : "all"));
  const [phase, setPhase] = useState<"setup" | "arena" | "preview">("setup");
  const [arena, setArena] = useState<EloArenaState | null>(null);
  const [history, setHistory] = useState<EloArenaState[]>([]);
  const [pickAnim, setPickAnim] = useState<PickAnim>(null);
  const [distMode, setDistMode] = useState<EloDistributionMode>("elo-bands");

  const animTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    };
  }, []);

  const scopedIds = scope === "pool" ? project.poolCardIds : allCardIds;

  const startArena = () => {
    if (scopedIds.length < 2) return;
    playSfx("pop");
    setArena(createEloArena(scopedIds));
    setHistory([]);
    setPickAnim(null);
    setPhase("arena");
  };

  const handlePick = useCallback(
    (choice: "left" | "right" | "tie") => {
      if (!arena || !arena.currentPair || pickAnim !== null) return;
      setPickAnim(choice);
      playSfx(choice === "tie" ? "click" : "pop");

      animTimerRef.current = window.setTimeout(() => {
        setHistory((prev) => [...prev.slice(-29), arena]);
        const next = resolveEloMatch(arena, choice);
        setArena(next);
        setPickAnim(null);
        if (next.lastMatch?.isUpset) {
          playSfx("success");
        }
      }, 155);
    },
    [arena, pickAnim],
  );

  const handleUndo = useCallback(() => {
    if (history.length === 0 || pickAnim !== null) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setArena(prev);
    playSfx("click");
  }, [history, pickAnim]);

  useEffect(() => {
    if (phase !== "arena" || !arena) return;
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
  }, [phase, arena, handlePick, handleUndo]);

  const leaderboard = useMemo(() => (arena ? getSortedLeaderboard(arena) : []), [arena]);
  const previewDistribution = useMemo(
    () => (arena ? distributeEloToTiers(arena, project.rows, distMode) : {}),
    [arena, project.rows, distMode],
  );

  const getCardName = (id: string) => {
    const c = project.cards[id];
    if (!c) return "Card";
    return c.cardTitle?.trim() || c.label?.trim() || "Image Card";
  };

  // --- SETUP STAGE ---
  if (phase === "setup" || !arena) {
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-studio-border bg-studio-elevated/55 p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-studio-text">
                Endless Elo Arena (Live Rating Ladder)
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-studio-muted">
                Every card starts at <span className="font-mono text-studio-text">1000 Elo</span>.
                Beating a higher-rated favorite triggers an{" "}
                <strong className="text-amber-400">UPSET</strong> for massive points! Duel as long
                as you want, watch the live leaderboard shift, and click{" "}
                <strong>Apply Ratings to Board</strong> whenever you’re happy with the standings.
              </p>
            </div>
          </div>
        </div>

        <div>
          <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-studio-muted">
            Choose Arena Roster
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
                Calibrate unranked pool cards on a live Elo ladder.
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
                Throw every card into an endless Swiss-matched Elo arena.
              </span>
            </button>
          </div>
        </div>

        {allCount < 2 ? (
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs font-medium text-amber-400">
            Add at least 2 cards to enter the Endless Elo Arena!
          </p>
        ) : (
          <div className="flex items-center justify-between border-t border-studio-border pt-4">
            <span className="text-xs text-studio-muted">
              <strong className="text-studio-text">{scopedIds.length} contenders</strong> · K-factor{" "}
              <span className="font-mono text-studio-text">32</span> · Swiss matchmaking
            </span>
            <button
              type="button"
              disabled={scopedIds.length < 2}
              onClick={startArena}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-studio-accent px-5 text-xs font-bold text-white shadow-sm transition hover:opacity-90 disabled:opacity-40"
            >
              <Zap className="h-4 w-4" />
              Enter Arena
            </button>
          </div>
        )}
      </div>
    );
  }

  // --- APPLY & PREVIEW STAGE ---
  if (phase === "preview") {
    const modes: Array<{ id: EloDistributionMode; label: string; desc: string }> = [
      { id: "elo-bands", label: "Elo Score Bands", desc: "Natural rating gaps" },
      { id: "bell", label: "Bell Curve", desc: "Exclusive S & D" },
      { id: "even", label: "Even Split", desc: "Balanced rows" },
    ];

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-white shadow-xs">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-studio-text">
                Apply Elo Standings ({arena.totalMatches} Matches Played)
              </h3>
              <p className="text-xs text-studio-muted">
                Top rating:{" "}
                <strong className="text-studio-text">
                  {leaderboard[0] ? `${getCardName(leaderboard[0].cardId)} (${leaderboard[0].rating} Elo)` : "—"}
                </strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPhase("arena")}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-studio-border-strong bg-studio-surface px-3 text-xs font-semibold text-studio-text hover:border-studio-accent"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Keep Dueling
          </button>
        </div>

        <div>
          <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-studio-muted">
            Tier Mapping Strategy
          </label>
          <div className="grid grid-cols-3 gap-2">
            {modes.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setDistMode(m.id);
                  playSfx("click");
                }}
                className={cn(
                  "flex flex-col rounded-xl border px-3 py-2 text-left transition",
                  distMode === m.id
                    ? "border-studio-accent bg-studio-accent-soft text-studio-text"
                    : "border-studio-border bg-studio-elevated/50 text-studio-muted hover:text-studio-text",
                )}
              >
                <span className="text-xs font-bold">{m.label}</span>
                <span className="text-[10px] opacity-80">{m.desc}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-60 space-y-1.5 overflow-y-auto rounded-xl border border-studio-border bg-studio-canvas/70 p-2.5">
          {project.rows.map((row) => {
            const ids = previewDistribution[row.id] ?? [];
            return (
              <div
                key={row.id}
                className="flex items-stretch overflow-hidden rounded-lg border border-studio-border bg-studio-surface"
              >
                <div
                  className="flex w-14 shrink-0 items-center justify-center px-1.5 py-1.5 text-xs font-extrabold"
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
                    ids.map((id) => (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1 rounded-md border border-studio-border bg-studio-elevated px-2 py-0.5 text-[11px] font-semibold text-studio-text"
                      >
                        <span>{getCardName(id)}</span>
                        <span className="font-mono text-[10px] text-studio-muted">
                          {arena.entries[id]?.rating}
                        </span>
                      </span>
                    ))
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
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyDistribution(previewDistribution, scope === "all");
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-studio-accent px-5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-90"
          >
            <Check className="h-4 w-4" />
            Apply Elo Ranking to Board
          </button>
        </div>
      </div>
    );
  }

  // --- LIVE ENDLESS ARENA STAGE ---
  const confidence = getEloConfidence(arena);
  const leftId = arena.currentPair?.[0];
  const rightId = arena.currentPair?.[1];
  const leftCard = leftId ? project.cards[leftId] : null;
  const rightCard = rightId ? project.cards[rightId] : null;
  const leftEntry = leftId ? arena.entries[leftId] : null;
  const rightEntry = rightId ? arena.entries[rightId] : null;
  const matchKey = `${arena.totalMatches}-${leftId}-${rightId}`;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_256px]">
      {/* Left: Endless 1v1 Arena */}
      <div className="flex flex-col justify-between space-y-4">
        {/* Header Status + Confidence Bar */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-400">
                <Zap className="h-3 w-3" />
                Match #{arena.totalMatches + 1}
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-bold",
                  confidence.label === "High Confidence"
                    ? "bg-emerald-500/15 text-emerald-400"
                    : confidence.label === "Settling"
                      ? "bg-studio-accent-soft text-studio-accent"
                      : "bg-studio-elevated text-studio-muted",
                )}
              >
                {confidence.label} ({confidence.progressPct}%)
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={history.length === 0 || pickAnim !== null}
                onClick={handleUndo}
                className="inline-flex items-center gap-1 rounded-lg border border-studio-border bg-studio-elevated px-2 py-1 text-xs font-semibold text-studio-text hover:border-studio-border-strong disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>
              <button
                type="button"
                onClick={() => setPhase("setup")}
                title="Reset arena ratings"
                className="inline-flex items-center gap-1 rounded-lg border border-studio-border bg-studio-elevated px-2 py-1 text-xs font-semibold text-studio-muted hover:text-studio-text"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-studio-elevated">
            <motion.div
              className={cn(
                "h-full rounded-full",
                confidence.label === "High Confidence" ? "bg-emerald-400" : "bg-amber-400",
              )}
              animate={{ width: `${Math.max(4, confidence.progressPct)}%` }}
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
            />
          </div>
        </div>

        {/* Last Match / Upset Callout Strip */}
        <div className="min-h-[34px]">
          <AnimatePresence mode="wait">
            {arena.lastMatch ? (
              <motion.div
                key={arena.totalMatches}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-[11px]",
                  arena.lastMatch.isUpset
                    ? "border-amber-400/50 bg-amber-500/15 text-amber-300"
                    : "border-studio-border bg-studio-elevated/60 text-studio-muted",
                )}
              >
                {arena.lastMatch.choice === "tie" ? (
                  <span>
                    Draw between <strong>{getCardName(arena.lastMatch.leftId)}</strong> &amp;{" "}
                    <strong>{getCardName(arena.lastMatch.rightId)}</strong>
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    {arena.lastMatch.isUpset && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-black text-black">
                        <Flame className="h-3 w-3" />
                        UPSET!
                      </span>
                    )}
                    <span>
                      <strong className="text-studio-text">
                        {getCardName(
                          arena.lastMatch.choice === "left"
                            ? arena.lastMatch.leftId
                            : arena.lastMatch.rightId,
                        )}
                      </strong>{" "}
                      gained{" "}
                      <strong className="font-mono text-emerald-400">
                        +
                        {Math.abs(
                          arena.lastMatch.choice === "left"
                            ? arena.lastMatch.leftDelta
                            : arena.lastMatch.rightDelta,
                        )}{" "}
                        Elo
                      </strong>{" "}
                      ({arena.lastMatch.winnerExpectedPct}% odds)
                    </span>
                  </span>
                )}
              </motion.div>
            ) : (
              <div className="flex items-center rounded-xl border border-studio-border/60 bg-studio-elevated/30 px-3 py-1.5 text-[11px] text-studio-muted">
                Pick winners endlessly — underdogs gain more Elo when beating higher-rated cards!
              </div>
            )}
          </AnimatePresence>
        </div>

        {/* 1v1 Contenders */}
        <div className="py-1">
          <AnimatePresence mode="wait">
            {leftCard && rightCard && leftEntry && rightEntry && (
              <motion.div
                key={matchKey}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 460, damping: 32 }}
                className="grid grid-cols-[1fr_auto_1fr] items-center gap-3"
              >
                {/* Left Card */}
                <motion.button
                  type="button"
                  disabled={pickAnim !== null}
                  onClick={() => handlePick("left")}
                  whileHover={pickAnim === null ? { y: -4, scale: 1.02 } : undefined}
                  whileTap={pickAnim === null ? { scale: 0.98 } : undefined}
                  animate={
                    pickAnim === "left"
                      ? { scale: 1.06, y: -5 }
                      : pickAnim === "right"
                        ? { scale: 0.92, rotate: -3, opacity: 0.45 }
                        : { scale: 1, rotate: 0, opacity: 1 }
                  }
                  className={cn(
                    "group mx-auto flex w-full max-w-[200px] flex-col items-center rounded-2xl p-1.5 outline-none transition",
                    pickAnim === "left"
                      ? "ring-2 ring-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.35)]"
                      : "hover:ring-2 hover:ring-studio-accent/70",
                  )}
                >
                  <div className="mb-1.5 flex w-full items-center justify-between px-1 font-mono text-[10px]">
                    <span className="rounded bg-studio-elevated px-1.5 py-0.5 font-bold text-studio-text">
                      {leftEntry.rating} Elo
                    </span>
                    {leftEntry.streak >= 2 && (
                      <span className="inline-flex items-center gap-0.5 font-bold text-amber-400">
                        <Flame className="h-3 w-3" />
                        {leftEntry.streak}
                      </span>
                    )}
                  </div>
                  <SpotlightCardFace card={leftCard} settings={project.settings} />
                  <span className="mt-1.5 text-[11px] font-semibold text-studio-muted group-hover:text-studio-accent">
                    ← Pick Left
                  </span>
                </motion.button>

                {/* Center VS + Tie */}
                <div className="flex flex-col items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full border border-studio-border-strong bg-studio-elevated text-[11px] font-black text-amber-400">
                    VS
                  </div>
                  <button
                    type="button"
                    disabled={pickAnim !== null}
                    onClick={() => handlePick("tie")}
                    className="inline-flex items-center gap-1 rounded-lg border border-studio-border bg-studio-elevated px-2.5 py-1 text-[11px] font-semibold text-studio-muted hover:text-studio-text"
                  >
                    <Equal className="h-3 w-3" />
                    Tie
                  </button>
                </div>

                {/* Right Card */}
                <motion.button
                  type="button"
                  disabled={pickAnim !== null}
                  onClick={() => handlePick("right")}
                  whileHover={pickAnim === null ? { y: -4, scale: 1.02 } : undefined}
                  whileTap={pickAnim === null ? { scale: 0.98 } : undefined}
                  animate={
                    pickAnim === "right"
                      ? { scale: 1.06, y: -5 }
                      : pickAnim === "left"
                        ? { scale: 0.92, rotate: 3, opacity: 0.45 }
                        : { scale: 1, rotate: 0, opacity: 1 }
                  }
                  className={cn(
                    "group mx-auto flex w-full max-w-[200px] flex-col items-center rounded-2xl p-1.5 outline-none transition",
                    pickAnim === "right"
                      ? "ring-2 ring-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.35)]"
                      : "hover:ring-2 hover:ring-studio-accent/70",
                  )}
                >
                  <div className="mb-1.5 flex w-full items-center justify-between px-1 font-mono text-[10px]">
                    <span className="rounded bg-studio-elevated px-1.5 py-0.5 font-bold text-studio-text">
                      {rightEntry.rating} Elo
                    </span>
                    {rightEntry.streak >= 2 && (
                      <span className="inline-flex items-center gap-0.5 font-bold text-amber-400">
                        <Flame className="h-3 w-3" />
                        {rightEntry.streak}
                      </span>
                    )}
                  </div>
                  <SpotlightCardFace card={rightCard} settings={project.settings} />
                  <span className="mt-1.5 text-[11px] font-semibold text-studio-muted group-hover:text-studio-accent">
                    Pick Right →
                  </span>
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Finish Anytime CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-studio-border pt-3">
          <span className="text-[11px] text-studio-muted">
            Stop anytime — your ratings are ready whenever you are.
          </span>
          <button
            type="button"
            disabled={arena.totalMatches === 0}
            onClick={() => {
              playSfx("click");
              setPhase("preview");
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-studio-accent px-4 text-xs font-bold text-white shadow-sm transition hover:opacity-90 disabled:opacity-40"
          >
            <Trophy className="h-3.5 w-3.5" />
            Finish &amp; Apply to Board
          </button>
        </div>
      </div>

      {/* Right: Live Elo Leaderboard */}
      <div className="flex max-h-[430px] flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-canvas/75">
        <div className="flex items-center justify-between border-b border-studio-border px-3 py-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-studio-text">
            <Crown className="h-3.5 w-3.5 text-amber-400" />
            Live Ladder
          </span>
          <span className="font-mono text-[10px] text-studio-muted">{leaderboard.length} cards</span>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto p-2">
          {leaderboard.map((entry, idx) => (
            <motion.div
              key={entry.cardId}
              layout
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className={cn(
                "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs",
                idx === 0
                  ? "border-amber-400/35 bg-amber-500/10"
                  : "border-studio-border bg-studio-surface/90",
              )}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="w-5 shrink-0 font-mono text-[10px] font-extrabold text-studio-muted">
                  #{idx + 1}
                </span>
                <span className="truncate text-[11px] font-semibold text-studio-text">
                  {getCardName(entry.cardId)}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px]">
                {entry.lastDelta !== 0 && (
                  <span
                    className={cn(
                      "font-bold",
                      entry.lastDelta > 0 ? "text-emerald-400" : "text-rose-400",
                    )}
                  >
                    {entry.lastDelta > 0 ? `+${entry.lastDelta}` : entry.lastDelta}
                  </span>
                )}
                <span className="rounded bg-studio-elevated px-1.5 py-0.5 font-bold text-studio-text">
                  {entry.rating}
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function EloArenaModal({
  open,
  onClose,
  project,
  onApplyDistribution,
}: EloArenaModalProps) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Endless Elo Arena"
      subtitle="Live Swiss-matched Elo ladder — duel as long as you want and apply standings anytime."
      maxWidthClass="max-w-4xl"
    >
      {open && (
        <EloSession
          key={project.id}
          project={project}
          onClose={onClose}
          onApplyDistribution={onApplyDistribution}
        />
      )}
    </ModalShell>
  );
}
