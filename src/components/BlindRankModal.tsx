import {
  Download,
  Eye,
  Lock,
  PartyPopper,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { TierProject } from "../types/tier";
import { cn } from "../utils/cn";
import { getReadableTextColor } from "../utils/color";
import { shuffleArray } from "../utils/playEngines";
import { playSfx } from "../utils/sfx";
import { ModalShell } from "./ModalShell";
import { SpotlightCardFace } from "./SpotlightCardFace";

interface BlindRankModalProps {
  open: boolean;
  onClose: () => void;
  project: TierProject;
  onResetBoard: () => void;
  onPlaceCardInRow: (cardId: string, rowId: string) => void;
  onOpenExport: () => void;
}

type BlindScope = "pool" | "all";

function BlindRankSession({
  project,
  onClose,
  onResetBoard,
  onPlaceCardInRow,
  onOpenExport,
}: {
  project: TierProject;
  onClose: () => void;
  onResetBoard: () => void;
  onPlaceCardInRow: (cardId: string, rowId: string) => void;
  onOpenExport: () => void;
}) {
  const poolIds = project.poolCardIds;
  const allCardIds = useMemo(() => Object.keys(project.cards), [project.cards]);

  const [scope, setScope] = useState<BlindScope>(() => (poolIds.length > 0 ? "pool" : "all"));
  const [strictOnePerRow, setStrictOnePerRow] = useState(false);
  const [phase, setPhase] = useState<"setup" | "playing" | "complete">("setup");
  const [deck, setDeck] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [lockedRowIds, setLockedRowIds] = useState<string[]>([]);

  const selectedIds = scope === "pool" ? poolIds : allCardIds;
  const canUseStrictMode = selectedIds.length > 0 && selectedIds.length <= project.rows.length;

  const startBlindDeck = () => {
    if (selectedIds.length === 0) return;
    if (scope === "all") {
      onResetBoard();
    }
    const shuffled = shuffleArray(selectedIds);
    setDeck(shuffled);
    setCurrentIndex(0);
    setIsRevealed(false);
    setLockedRowIds([]);
    setPhase("playing");
    playSfx("pop");
  };

  const currentCardId = deck[currentIndex] ?? null;
  const currentCard = currentCardId ? project.cards[currentCardId] : null;

  const handleReveal = useCallback(() => {
    if (phase !== "playing" || isRevealed) return;
    setIsRevealed(true);
    playSfx("pick");
  }, [phase, isRevealed]);

  const handlePickRow = useCallback(
    (rowId: string) => {
      if (phase !== "playing" || !isRevealed || !currentCardId) return;
      if (strictOnePerRow && lockedRowIds.includes(rowId)) return;

      onPlaceCardInRow(currentCardId, rowId);
      playSfx("drop");

      if (strictOnePerRow) {
        setLockedRowIds((prev) => [...prev, rowId]);
      }

      if (currentIndex + 1 >= deck.length) {
        setPhase("complete");
        playSfx("success");
      } else {
        setIsRevealed(false);
        setCurrentIndex((i) => i + 1);
      }
    },
    [
      phase,
      isRevealed,
      currentCardId,
      strictOnePerRow,
      lockedRowIds,
      onPlaceCardInRow,
      currentIndex,
      deck.length,
    ],
  );

  // Keyboard support: Space/Enter reveals, 1-9 or row letter locks tier
  useEffect(() => {
    if (phase !== "playing") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isRevealed) {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          handleReveal();
        }
        return;
      }

      if (/^[1-9]$/.test(e.key)) {
        const row = project.rows[Number(e.key) - 1];
        if (row) {
          e.preventDefault();
          handlePickRow(row.id);
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const lower = e.key.toLowerCase();
        const match =
          project.rows.find((r) => r.label.trim().toLowerCase() === lower) ??
          project.rows.find((r) => r.label.trim().toLowerCase().startsWith(lower));
        if (match) {
          e.preventDefault();
          handlePickRow(match.id);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, isRevealed, handleReveal, handlePickRow, project.rows]);

  // --- SETUP ---
  if (phase === "setup") {
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-studio-border bg-studio-elevated/55 p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-studio-accent-soft text-studio-accent">
              <Shuffle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-studio-text">Mystery Flip Deck</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-studio-muted">
                Cards are shuffled face-down and dealt one at a time. Flip a card, lock it into a
                tier row without knowing what comes next, and live with the chaos!
              </p>
            </div>
          </div>
        </div>

        <div>
          <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-studio-muted">
            Deck Source
          </label>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={poolIds.length === 0}
              onClick={() => setScope("pool")}
              className={cn(
                "flex flex-col gap-1 rounded-xl border p-3.5 text-left transition disabled:opacity-40",
                scope === "pool"
                  ? "border-studio-accent bg-studio-accent-soft"
                  : "border-studio-border bg-studio-elevated/50 hover:border-studio-border-strong",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-studio-text">Unranked Pool</span>
                <span className="rounded-full bg-studio-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-studio-muted">
                  {poolIds.length} cards
                </span>
              </div>
              <span className="text-[11px] text-studio-muted">
                Deal only cards currently sitting in the pool.
              </span>
            </button>

            <button
              type="button"
              disabled={allCardIds.length === 0}
              onClick={() => setScope("all")}
              className={cn(
                "flex flex-col gap-1 rounded-xl border p-3.5 text-left transition disabled:opacity-40",
                scope === "all"
                  ? "border-studio-accent bg-studio-accent-soft"
                  : "border-studio-border bg-studio-elevated/50 hover:border-studio-border-strong",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-studio-text">Full Board Reset</span>
                <span className="rounded-full bg-studio-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-studio-muted">
                  {allCardIds.length} cards
                </span>
              </div>
              <span className="text-[11px] text-studio-muted">
                Shuffle every card back into a fresh face-down mystery deck.
              </span>
            </button>
          </div>
        </div>

        {/* Optional Strict 1-per-row Challenge */}
        <label
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border border-studio-border bg-studio-elevated/45 px-3.5 py-2.5",
            canUseStrictMode ? "cursor-pointer" : "opacity-50",
          )}
        >
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-studio-text">
              <Lock className="h-3.5 w-3.5 text-studio-accent" />
              Strict Slots (1 card per row)
            </div>
            <p className="text-[11px] text-studio-muted">
              {canUseStrictMode
                ? "Classic viral Blind Rank rule: each tier row can only be picked once."
                : `Requires ${project.rows.length} or fewer cards in the deck to lock 1 per row.`}
            </p>
          </div>
          <input
            type="checkbox"
            disabled={!canUseStrictMode}
            checked={canUseStrictMode && strictOnePerRow}
            onChange={(e) => setStrictOnePerRow(e.target.checked)}
            className="h-4 w-4 accent-indigo-500"
          />
        </label>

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
            disabled={selectedIds.length === 0}
            onClick={startBlindDeck}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-studio-accent px-5 text-xs font-bold text-white shadow-sm transition hover:opacity-90 disabled:opacity-40"
          >
            <Shuffle className="h-4 w-4" />
            Shuffle &amp; Deal ({selectedIds.length})
          </button>
        </div>
      </div>
    );
  }

  // --- COMPLETE ---
  if (phase === "complete") {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center py-6 text-center"
      >
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-studio-accent-soft text-studio-accent">
          <PartyPopper className="h-7 w-7" />
        </div>
        <h3 className="text-lg font-extrabold tracking-tight text-studio-text">
          Blind Deck Complete!
        </h3>
        <p className="mt-1 max-w-sm text-xs text-studio-muted">
          All {deck.length} mystery cards have been locked into your board. Ready to inspect the
          aftermath or export a crisp PNG?
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-studio-border-strong bg-studio-elevated px-4 py-2.5 text-xs font-semibold text-studio-text hover:bg-studio-surface"
          >
            Back to Board
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenExport();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-studio-accent px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-90"
          >
            <Download className="h-3.5 w-3.5" />
            Export 2× PNG
          </button>
        </div>
      </motion.div>
    );
  }

  // --- ACTIVE MYSTERY DECK STAGE ---
  const remaining = deck.length - currentIndex;

  return (
    <div className="space-y-5">
      {/* Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-studio-accent-soft px-2.5 py-0.5 font-mono text-[11px] font-bold text-studio-accent">
            <Sparkles className="h-3 w-3" />
            Card {currentIndex + 1} of {deck.length}
          </span>
          <span className="text-studio-muted">{remaining} left in mystery deck</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-studio-elevated">
          <motion.div
            className="h-full rounded-full bg-studio-accent"
            animate={{ width: `${Math.round(((currentIndex + (isRevealed ? 0.5 : 0)) / deck.length) * 100)}%` }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
          />
        </div>
      </div>

      {/* 3D Flip Spotlight Card */}
      <div className="flex flex-col items-center justify-center pt-2 pb-7">
        <AnimatePresence mode="wait">
          {currentCard && (
            <motion.div
              key={currentCard.id}
              initial={{ opacity: 0, y: 18, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -24, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
              style={{ perspective: 1000 }}
              className="relative w-[220px]"
            >
              {/* Subtle deck stack layers behind card */}
              {remaining > 2 && (
                <div className="pointer-events-none absolute inset-0 translate-y-2.5 scale-[0.94] rounded-2xl border border-studio-border bg-studio-elevated/60" />
              )}
              {remaining > 1 && (
                <div className="pointer-events-none absolute inset-0 translate-y-1.5 scale-[0.97] rounded-2xl border border-studio-border bg-studio-elevated/80" />
              )}

              <motion.div
                onClick={() => {
                  if (!isRevealed) handleReveal();
                }}
                animate={{ rotateY: isRevealed ? 180 : 0 }}
                transition={{ type: "spring", stiffness: 280, damping: 24 }}
                style={{ transformStyle: "preserve-3d" }}
                className={cn(
                  "relative w-full",
                  !isRevealed && "cursor-pointer",
                )}
              >
                {/* Face-Down Card Back */}
                <div
                  style={{ backfaceVisibility: "hidden" }}
                  className="flex aspect-square w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-studio-accent/50 bg-gradient-to-br from-studio-surface via-studio-elevated to-studio-surface p-5 text-center shadow-xl transition hover:border-studio-accent"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-studio-accent-soft text-studio-accent ring-1 ring-studio-accent/30">
                    <Eye className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold tracking-tight text-studio-text">
                      Mystery Card #{currentIndex + 1}
                    </p>
                    <p className="mt-1 text-[11px] text-studio-muted">
                      Click or press{" "}
                      <kbd className="rounded border border-studio-border-strong bg-studio-surface px-1.5 py-0.5 font-mono text-[10px] text-studio-text">
                        Space
                      </kbd>{" "}
                      to reveal
                    </p>
                  </div>
                </div>

                {/* Face-Up Revealed Card */}
                <div
                  style={{
                    backfaceVisibility: "hidden",
                    transform: "rotateY(180deg)",
                  }}
                  className="absolute inset-0 flex items-start justify-center"
                >
                  <SpotlightCardFace card={currentCard} settings={project.settings} />
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Tier Row Lock-In Strip */}
      <div className="space-y-2 border-t border-studio-border pt-4">
        <p className="text-center text-xs font-semibold text-studio-muted">
          {isRevealed
            ? "Lock this card into a tier row (or press 1–9 / tier letter):"
            : "Flip the card first to see what you’re ranking!"}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {project.rows.map((row, idx) => {
            const isLocked = strictOnePerRow && lockedRowIds.includes(row.id);
            const disabled = !isRevealed || isLocked;
            return (
              <motion.button
                key={row.id}
                type="button"
                disabled={disabled}
                whileHover={!disabled ? { y: -2, scale: 1.04 } : undefined}
                whileTap={!disabled ? { scale: 0.96 } : undefined}
                onClick={() => handlePickRow(row.id)}
                style={{
                  backgroundColor: disabled ? undefined : row.color,
                  color: disabled ? undefined : getReadableTextColor(row.color),
                }}
                className={cn(
                  "flex min-w-[68px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold shadow-xs transition",
                  disabled
                    ? "border-studio-border bg-studio-elevated/60 text-studio-muted opacity-45"
                    : "border-black/10 hover:brightness-105",
                )}
              >
                <span className="font-mono text-[10px] opacity-70">{idx + 1}</span>
                <span>{row.label}</span>
                {isLocked ? (
                  <Lock className="h-3 w-3 opacity-80" />
                ) : (
                  <span className="rounded bg-black/15 px-1.5 py-0.5 font-mono text-[10px]">
                    {row.cardIds.length}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function BlindRankModal({
  open,
  onClose,
  project,
  onResetBoard,
  onPlaceCardInRow,
  onOpenExport,
}: BlindRankModalProps) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Blind Ranking — Mystery Deck"
      subtitle="Flip one card at a time and lock its tier before seeing what’s next."
      maxWidthClass="max-w-xl"
    >
      {open && (
        <BlindRankSession
          key={project.id}
          project={project}
          onClose={onClose}
          onResetBoard={onResetBoard}
          onPlaceCardInRow={onPlaceCardInRow}
          onOpenExport={onOpenExport}
        />
      )}
    </ModalShell>
  );
}
