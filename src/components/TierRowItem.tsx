import { useDroppable } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";
import {
  autoUpdate,
  FloatingFocusManager,
  FloatingPortal,
  flip,
  offset,
  shift,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
} from "@floating-ui/react";
import {
  ChevronDown,
  ChevronUp,
  Eraser,
  GripVertical,
  Palette,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TIER_COLOR_SWATCHES } from "../constants/presets";
import type { BoardSettings, TierCard, TierRow } from "../types/tier";
import { cn } from "../utils/cn";
import { getReadableTextColor, hexWithAlpha } from "../utils/color";
import { SortableTierCard } from "./TierCardItem";

interface TierRowItemProps {
  row: TierRow;
  rowIndex: number;
  totalRows: number;
  cardsById: Record<string, TierCard>;
  settings: BoardSettings;
  selectedCardId: string | null;
  paintTag: string | null;
  onSelectCard: (cardId: string) => void;
  onEditCard: (card: TierCard) => void;
  onReturnCardToPool: (cardId: string) => void;
  onDeleteCard: (cardId: string) => void;
  onUpdateRow: (rowId: string, patch: { label?: string; color?: string }) => void;
  onMoveRow: (rowId: string, direction: "up" | "down") => void;
  onClearRow: (rowId: string) => void;
  onRemoveRow: (rowId: string) => void;
  onAddRowBelow: (afterRowId: string) => void;
  onQuickDropSelected?: (rowId: string) => void;
}

export function TierRowItem({
  row,
  rowIndex,
  totalRows,
  cardsById,
  settings,
  selectedCardId,
  paintTag,
  onSelectCard,
  onEditCard,
  onReturnCardToPool,
  onDeleteCard,
  onUpdateRow,
  onMoveRow,
  onClearRow,
  onRemoveRow,
  onAddRowBelow,
  onQuickDropSelected,
}: TierRowItemProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [draftLabel, setDraftLabel] = useState<string | null>(null);
  const labelInputRef = useRef<HTMLInputElement | null>(null);

  const { refs, floatingStyles, context, isPositioned } = useFloating({
    open: editorOpen,
    onOpenChange: (next) => {
      if (!next) setDraftLabel(null);
      setEditorOpen(next);
    },
    placement: "bottom-start",
    whileElementsMounted: autoUpdate,
    middleware: [offset(8), flip({ padding: 14 }), shift({ padding: 14 })],
  });

  useEffect(() => {
    if (editorOpen && isPositioned) {
      labelInputRef.current?.focus({ preventScroll: true });
    }
  }, [editorOpen, isPositioned]);

  const dismiss = useDismiss(context);
  const role = useRole(context, { role: "dialog" });
  const { getReferenceProps, getFloatingProps } = useInteractions([dismiss, role]);

  const {
    ref: sortableRowRef,
    handleRef: rowHandleRef,
    isDragging: isRowDragging,
  } = useSortable({
    id: `row-sort:${row.id}`,
    index: rowIndex,
    type: "row",
    accept: ["row"],
    data: {
      kind: "row",
      rowId: row.id,
    },
  });

  const { ref: dropTrackRef, isDropTarget } = useDroppable({
    id: row.id,
    type: "container",
    accept: ["card"],
    collisionPriority: 1,
    data: {
      kind: "container",
      containerId: row.id,
    },
  });

  const labelInk = getReadableTextColor(row.color);

  const commitLabel = () => {
    if (draftLabel === null) return;
    const trimmed = draftLabel.trim() || "?";
    setDraftLabel(null);
    if (trimmed !== row.label) {
      onUpdateRow(row.id, { label: trimmed });
    }
  };

  return (
    <div
      ref={sortableRowRef}
      className={cn(
        "group/row nt-row-surface relative flex min-h-[104px] items-stretch rounded-xl border border-studio-border bg-studio-surface/90 transition-all duration-150",
        isRowDragging && "opacity-40 ring-2 ring-studio-accent",
        isDropTarget && "border-studio-accent/60 shadow-sm",
      )}
    >
      {/* Left Tier Label Block */}
      <div
        ref={refs.setReference}
        {...getReferenceProps()}
        className="relative flex w-22 shrink-0 flex-col items-center justify-center rounded-l-[11px] px-2 py-2 sm:w-28 select-none"
        style={{ backgroundColor: row.color, color: labelInk }}
      >
        <button
          ref={rowHandleRef}
          type="button"
          title="Drag to reorder row"
          className="absolute top-1.5 left-1 flex h-6 w-5 items-center justify-center rounded opacity-45 transition hover:opacity-100 cursor-grab active:cursor-grabbing"
          style={{ color: labelInk }}
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setEditorOpen((v) => !v);
          }}
          title="Click to edit tier label & color"
          className="flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 text-center transition hover:bg-black/10"
        >
          <span
            className={cn(
              "font-extrabold leading-tight tracking-tight break-words max-w-full",
              row.label.length <= 2
                ? "text-2xl"
                : row.label.length <= 5
                  ? "text-lg"
                  : "text-sm",
            )}
          >
            {row.label}
          </span>
          <span className="text-[10px] font-semibold opacity-60">
            {row.cardIds.length > 0 ? `${row.cardIds.length}` : ""}
          </span>
        </button>

        {/* Portal-mounted Row Label & Color Popover (escapes all stacking contexts) */}
        {editorOpen && (
          <FloatingPortal>
            <FloatingFocusManager context={context} modal={false} initialFocus={-1}>
              <div
                ref={refs.setFloating}
                style={floatingStyles}
                {...getFloatingProps()}
                onClick={(e) => e.stopPropagation()}
                className="z-50 w-64 rounded-xl border border-studio-border-strong bg-studio-surface p-3.5 text-studio-text shadow-2xl outline-none"
              >
                <div className="mb-2.5">
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Tier Label
                  </label>
                  <input
                    ref={labelInputRef}
                    type="text"
                    value={draftLabel ?? row.label}
                    maxLength={24}
                    onChange={(e) => setDraftLabel(e.target.value)}
                    onBlur={commitLabel}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        commitLabel();
                        setEditorOpen(false);
                      }
                      if (e.key === "Escape") {
                        setDraftLabel(null);
                        setEditorOpen(false);
                      }
                    }}
                    className="w-full rounded-lg border border-studio-border-strong bg-studio-elevated px-2.5 py-1.5 text-sm font-semibold text-studio-text outline-none focus:border-studio-accent"
                  />
                </div>

                <div className="mb-3">
                  <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Color
                  </label>
                  <div className="grid grid-cols-6 gap-1.5">
                    {TIER_COLOR_SWATCHES.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        onClick={() => onUpdateRow(row.id, { color: swatch })}
                        className={cn(
                          "h-7 w-7 rounded-lg border transition-transform hover:scale-110",
                          row.color.toLowerCase() === swatch.toLowerCase()
                            ? "border-white ring-2 ring-studio-accent"
                            : "border-black/15",
                        )}
                        style={{ backgroundColor: swatch }}
                        title={swatch}
                      />
                    ))}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs text-studio-muted">Custom hex</span>
                    <label className="flex items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-2 py-1 text-xs font-mono">
                      <input
                        type="color"
                        value={row.color}
                        onChange={(e) => onUpdateRow(row.id, { color: e.target.value })}
                        className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                      />
                      {row.color.toUpperCase()}
                    </label>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-studio-border pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onAddRowBelow(row.id);
                      setEditorOpen(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-studio-text hover:bg-studio-elevated"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Row below
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      commitLabel();
                      setEditorOpen(false);
                    }}
                    className="rounded-lg bg-studio-accent px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90"
                  >
                    Done
                  </button>
                </div>
              </div>
            </FloatingFocusManager>
          </FloatingPortal>
        )}
      </div>

      {/* Cards Drop Track */}
      <div
        ref={dropTrackRef}
        onClick={() => {
          if (selectedCardId && onQuickDropSelected) {
            onQuickDropSelected(row.id);
          }
        }}
        style={{
          backgroundColor: isDropTarget ? hexWithAlpha(row.color, 0.1) : undefined,
        }}
        className={cn(
          "flex flex-1 flex-wrap content-start items-start gap-2 p-2.5 transition-colors duration-150",
          selectedCardId && "cursor-pointer",
        )}
      >
        {row.cardIds.length === 0 ? (
          <div className="pointer-events-none flex h-full min-h-[82px] w-full items-center justify-start px-2">
            <span className="text-xs font-medium text-studio-muted/50">
              {selectedCardId
                ? `Click here or press ${rowIndex + 1} to place selected card`
                : "Drop cards here"}
            </span>
          </div>
        ) : (
          row.cardIds.map((cardId, idx) => {
            const card = cardsById[cardId];
            if (!card) return null;
            return (
              <SortableTierCard
                key={card.id}
                card={card}
                index={idx}
                containerId={row.id}
                settings={settings}
                isSelected={selectedCardId === card.id}
                paintTag={paintTag}
                onSelect={onSelectCard}
                onEdit={onEditCard}
                onReturnToPool={onReturnCardToPool}
                onDelete={onDeleteCard}
              />
            );
          })
        )}
      </div>

      {/* Right Row Controls */}
      <div className="flex w-10 shrink-0 flex-col items-center justify-center gap-0.5 border-l border-studio-border px-1 py-1.5 text-studio-muted">
        <button
          type="button"
          disabled={rowIndex === 0}
          onClick={() => onMoveRow(row.id, "up")}
          title="Move row up"
          className="flex h-6 w-7 items-center justify-center rounded-md transition hover:bg-studio-elevated hover:text-studio-text disabled:opacity-25"
        >
          <ChevronUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={rowIndex === totalRows - 1}
          onClick={() => onMoveRow(row.id, "down")}
          title="Move row down"
          className="flex h-6 w-7 items-center justify-center rounded-md transition hover:bg-studio-elevated hover:text-studio-text disabled:opacity-25"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setEditorOpen((v) => !v);
          }}
          title="Edit label & color"
          className="flex h-6 w-7 items-center justify-center rounded-md transition hover:bg-studio-elevated hover:text-studio-text"
        >
          <Palette className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={row.cardIds.length === 0}
          onClick={() => onClearRow(row.id)}
          title="Clear row (return cards to pool)"
          className="flex h-6 w-7 items-center justify-center rounded-md transition hover:bg-studio-elevated hover:text-amber-400 disabled:opacity-25"
        >
          <Eraser className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={totalRows <= 1}
          onClick={() => onRemoveRow(row.id)}
          title="Remove row"
          className="flex h-6 w-7 items-center justify-center rounded-md transition hover:bg-rose-500/15 hover:text-rose-400 disabled:opacity-25"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
