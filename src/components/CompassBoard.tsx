import { useDroppable } from "@dnd-kit/react";
import { Compass, Eraser, Sparkles } from "lucide-react";
import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useRef,
  useState,
} from "react";
import {
  COMPASS_AXIS_PRESETS,
  COMPASS_CONTAINER_ID,
  DEFAULT_COMPASS_LABELS,
} from "../constants/presets";
import type {
  BoardSettings,
  CompassAxisLabels,
  CompassPosition,
  TierCard,
} from "../types/tier";
import { cn } from "../utils/cn";
import { TierCardView } from "./TierCardItem";

interface CompassBoardProps {
  planeRef: RefObject<HTMLDivElement | null>;
  cardsById: Record<string, TierCard>;
  positions: Record<string, CompassPosition>;
  labels: CompassAxisLabels;
  settings: BoardSettings;
  hasRankedTiers: boolean;
  selectedCardId: string | null;
  paintTag: string | null;
  onMoveCard: (cardId: string, x: number, y: number) => void;
  onRemoveFromCompass: (cardId: string) => void;
  onSelectCard: (cardId: string) => void;
  onEditCard: (card: TierCard) => void;
  onDeleteCard: (cardId: string) => void;
  onUpdateLabels: (patch: Partial<CompassAxisLabels>) => void;
  onProjectFromTiers: () => void;
  onClearCompass: () => void;
  onPlaceSelectedAt: (x: number, y: number) => void;
}

export function CompassBoard({
  planeRef,
  cardsById,
  positions,
  labels,
  settings,
  hasRankedTiers,
  selectedCardId,
  paintTag,
  onMoveCard,
  onRemoveFromCompass,
  onSelectCard,
  onEditCard,
  onDeleteCard,
  onUpdateLabels,
  onProjectFromTiers,
  onClearCompass,
  onPlaceSelectedAt,
}: CompassBoardProps) {
  const effectiveLabels = labels ?? DEFAULT_COMPASS_LABELS;

  // Live local drag state for smooth 60fps freeform repositioning without flooding undo
  const [dragging, setDragging] = useState<{
    cardId: string;
    x: number;
    y: number;
  } | null>(null);
  // Prevents the browser's synthetic post-drag click event from toggling card selection
  const suppressNextClickRef = useRef(false);

  const { ref: dropRef, isDropTarget } = useDroppable({
    id: COMPASS_CONTAINER_ID,
    type: "container",
    accept: ["card"],
    collisionPriority: 1,
    data: {
      kind: "container",
      containerId: COMPASS_CONTAINER_ID,
    },
  });

  const setCombinedPlaneRef = useCallback(
    (node: HTMLDivElement | null) => {
      planeRef.current = node;
      dropRef(node);
    },
    [planeRef, dropRef],
  );

  const placedEntries = Object.entries(positions).filter(([id]) => Boolean(cardsById[id]));

  const computeNormalizedPoint = (clientX: number, clientY: number) => {
    const rect = planeRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0.5, y: 0.5 };
    const x = Math.min(0.95, Math.max(0.05, (clientX - rect.left) / rect.width));
    const y = Math.min(0.94, Math.max(0.06, (clientY - rect.top) / rect.height));
    return { x, y };
  };

  const handlePlaneClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!selectedCardId || paintTag) return;
    if ((e.target as HTMLElement).closest("input, button")) return;
    e.stopPropagation();
    const { x, y } = computeNormalizedPoint(e.clientX, e.clientY);
    onPlaceSelectedAt(x, y);
  };

  const handleStartCardDrag = (
    e: ReactPointerEvent<HTMLDivElement>,
    cardId: string,
    initial: CompassPosition,
  ) => {
    if (paintTag || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;

    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;
    let latestPos = initial;

    const onMove = (ev: PointerEvent) => {
      if (!moved) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) return;
        moved = true;
      }
      latestPos = computeNormalizedPoint(ev.clientX, ev.clientY);
      setDragging({ cardId, x: latestPos.x, y: latestPos.y });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      setDragging(null);
      if (moved) {
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 0);
        onMoveCard(cardId, latestPos.x, latestPos.y);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  return (
    <section
      aria-label="2D Alignment Compass board"
      className="flex min-w-0 flex-col gap-3 rounded-2xl border border-studio-border bg-studio-surface/65 p-3 shadow-sm backdrop-blur-xs"
    >
      {/* Compass Presets & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-studio-border pb-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 pr-1 text-xs font-bold text-studio-text">
            <Compass className="h-3.5 w-3.5 text-studio-accent" />
            2D Compass
          </span>
          {COMPASS_AXIS_PRESETS.map((preset) => {
            const isActive =
              effectiveLabels.top === preset.labels.top &&
              effectiveLabels.bottom === preset.labels.bottom &&
              effectiveLabels.left === preset.labels.left &&
              effectiveLabels.right === preset.labels.right;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onUpdateLabels(preset.labels)}
                className={cn(
                  "rounded-lg border px-2 py-1 text-[11px] font-semibold transition",
                  isActive
                    ? "border-studio-accent bg-studio-accent-soft text-studio-accent"
                    : "border-studio-border bg-studio-elevated text-studio-muted hover:text-studio-text",
                )}
              >
                {preset.name}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!hasRankedTiers}
            onClick={onProjectFromTiers}
            title="Auto-place your ranked S–D tier cards onto the 2D compass"
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-studio-border bg-studio-elevated px-2.5 text-[11px] font-semibold text-studio-text transition hover:border-studio-accent disabled:opacity-40"
          >
            <Sparkles className="h-3 w-3 text-studio-accent" />
            Project from Tiers
          </button>
          <button
            type="button"
            disabled={placedEntries.length === 0}
            onClick={onClearCompass}
            title="Clear all cards from the 2D compass plane"
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-studio-border bg-studio-elevated px-2.5 text-[11px] font-semibold text-studio-muted transition hover:border-rose-400/50 hover:text-rose-400 disabled:opacity-35"
          >
            <Eraser className="h-3 w-3" />
            Clear
          </button>
        </div>
      </div>

      {/* 2D Coordinate Plane */}
      <div
        ref={setCombinedPlaneRef}
        onClick={handlePlaneClick}
        className={cn(
          "relative min-h-[540px] w-full overflow-hidden rounded-xl border border-studio-border-strong bg-studio-canvas/80 select-none transition-all sm:min-h-[600px]",
          isDropTarget && "border-studio-accent ring-2 ring-studio-accent/35",
          selectedCardId && !paintTag && "cursor-crosshair",
        )}
      >
        {/* Subtle 4-Quadrant Tint Backdrop */}
        <div className="pointer-events-none absolute inset-0 grid grid-cols-2 grid-rows-2">
          <div className="bg-rose-500/[0.045]" />
          <div className="bg-amber-500/[0.045]" />
          <div className="bg-emerald-500/[0.045]" />
          <div className="bg-sky-500/[0.045]" />
        </div>

        {/* Quarter Sub-Grid Lines */}
        <div className="pointer-events-none absolute inset-y-0 left-1/4 border-l border-dashed border-studio-border/60" />
        <div className="pointer-events-none absolute inset-y-0 left-3/4 border-l border-dashed border-studio-border/60" />
        <div className="pointer-events-none absolute inset-x-0 top-1/4 border-t border-dashed border-studio-border/60" />
        <div className="pointer-events-none absolute inset-x-0 top-3/4 border-t border-dashed border-studio-border/60" />

        {/* Primary Center Crosshair Axes */}
        <div className="pointer-events-none absolute inset-y-6 left-1/2 w-[1.5px] -translate-x-1/2 bg-studio-border-strong" />
        <div className="pointer-events-none absolute inset-x-6 top-1/2 h-[1.5px] -translate-y-1/2 bg-studio-border-strong" />

        {/* Origin Dot */}
        <div className="pointer-events-none absolute top-1/2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-studio-border-strong bg-studio-surface" />

        {/* 4 Inline-Editable Axis Labels */}
        <input
          type="text"
          value={effectiveLabels.top}
          maxLength={24}
          aria-label="Top axis label"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onUpdateLabels({ top: e.target.value })}
          className="absolute top-3 left-1/2 z-10 w-36 -translate-x-1/2 rounded-full border border-studio-border-strong bg-studio-surface/90 px-3 py-1 text-center text-xs font-extrabold tracking-tight text-studio-text shadow-xs backdrop-blur-xs outline-none focus:border-studio-accent"
        />

        <input
          type="text"
          value={effectiveLabels.bottom}
          maxLength={24}
          aria-label="Bottom axis label"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onUpdateLabels({ bottom: e.target.value })}
          className="absolute bottom-3 left-1/2 z-10 w-36 -translate-x-1/2 rounded-full border border-studio-border-strong bg-studio-surface/90 px-3 py-1 text-center text-xs font-extrabold tracking-tight text-studio-text shadow-xs backdrop-blur-xs outline-none focus:border-studio-accent"
        />

        <input
          type="text"
          value={effectiveLabels.left}
          maxLength={24}
          aria-label="Left axis label"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onUpdateLabels({ left: e.target.value })}
          className="absolute top-1/2 left-3 z-10 w-28 -translate-y-1/2 rounded-full border border-studio-border-strong bg-studio-surface/90 px-2.5 py-1 text-center text-xs font-extrabold tracking-tight text-studio-text shadow-xs backdrop-blur-xs outline-none focus:border-studio-accent sm:w-32"
        />

        <input
          type="text"
          value={effectiveLabels.right}
          maxLength={24}
          aria-label="Right axis label"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onUpdateLabels({ right: e.target.value })}
          className="absolute top-1/2 right-3 z-10 w-28 -translate-y-1/2 rounded-full border border-studio-border-strong bg-studio-surface/90 px-2.5 py-1 text-center text-xs font-extrabold tracking-tight text-studio-text shadow-xs backdrop-blur-xs outline-none focus:border-studio-accent sm:w-32"
        />

        {/* Empty Guidance Hint */}
        {placedEntries.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <div className="rounded-2xl border border-studio-border bg-studio-surface/85 px-5 py-3.5 shadow-sm backdrop-blur-xs">
              <p className="text-xs font-bold text-studio-text">
                {selectedCardId
                  ? "Click anywhere on the compass to place the selected card"
                  : "Drag cards from the pool onto the 2D plane, or click Project from Tiers"}
              </p>
              <p className="mt-1 text-[11px] text-studio-muted">
                Click any of the 4 edge pills to customize your axes · Export PNG works in 2D too!
              </p>
            </div>
          </div>
        )}

        {/* Placed Freeform Cards */}
        {placedEntries.map(([cardId, pos]) => {
          const card = cardsById[cardId];
          if (!card) return null;
          const isBeingDragged = dragging?.cardId === cardId;
          const renderX = isBeingDragged ? dragging.x : pos.x;
          const renderY = isBeingDragged ? dragging.y : pos.y;

          return (
            <div
              key={cardId}
              onPointerDown={(e) => handleStartCardDrag(e, cardId, pos)}
              style={{
                left: `${renderX * 100}%`,
                top: `${renderY * 100}%`,
              }}
              className={cn(
                "absolute -translate-x-1/2 -translate-y-1/2 touch-none",
                isBeingDragged ? "z-30 scale-105" : "z-20 hover:z-30",
              )}
            >
              <TierCardView
                card={card}
                settings={settings}
                isSelected={selectedCardId === cardId}
                isOverlay={isBeingDragged}
                inPool={false}
                paintTag={paintTag}
                onSelect={() => {
                  if (suppressNextClickRef.current) {
                    suppressNextClickRef.current = false;
                    return;
                  }
                  onSelectCard(cardId);
                }}
                onEdit={() => onEditCard(card)}
                onReturnToPool={() => onRemoveFromCompass(cardId)}
                onDelete={() => onDeleteCard(cardId)}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
