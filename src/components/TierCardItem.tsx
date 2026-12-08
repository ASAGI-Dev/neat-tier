import { useSortable } from "@dnd-kit/react/sortable";
import { Pencil, RotateCcw, Trash2 } from "lucide-react";
import type { MouseEvent } from "react";
import { POOL_CONTAINER_ID } from "../constants/presets";
import { useImageUrl } from "../storage/imageCache";
import type { BoardSettings, TierCard } from "../types/tier";
import { cn } from "../utils/cn";
import { getReadableTextColor, hexWithAlpha } from "../utils/color";

function getCardSizeClasses(
  aspect: BoardSettings["aspectRatio"],
  size: BoardSettings["cardSize"],
): string {
  if (aspect === "portrait") {
    if (size === "sm") return "w-[64px] h-[94px]";
    if (size === "lg") return "w-[94px] h-[138px]";
    return "w-[78px] h-[114px]";
  }
  if (aspect === "wide") {
    if (size === "sm") return "w-[114px] h-[70px]";
    if (size === "lg") return "w-[168px] h-[102px]";
    return "w-[140px] h-[86px]";
  }
  if (size === "sm") return "w-[78px] h-[78px]";
  if (size === "lg") return "w-[118px] h-[118px]";
  return "w-[96px] h-[96px]";
}

function getCardRadiusClass(style: BoardSettings["cardStyle"]): string {
  if (style === "sharp") return "rounded-[3px]";
  if (style === "framed") return "rounded-xl";
  return "rounded-lg";
}

interface TierCardViewProps {
  card: TierCard;
  settings: BoardSettings;
  isSelected?: boolean;
  isOverlay?: boolean;
  isDragging?: boolean;
  inPool?: boolean;
  onSelect?: () => void;
  onEdit?: () => void;
  onReturnToPool?: () => void;
  onDelete?: () => void;
}

export function TierCardView({
  card,
  settings,
  isSelected = false,
  isOverlay = false,
  isDragging = false,
  inPool = false,
  onSelect,
  onEdit,
  onReturnToPool,
  onDelete,
}: TierCardViewProps) {
  const imageUrl = useImageUrl(card.imageId);
  const sizeClass = getCardSizeClasses(settings.aspectRatio, settings.cardSize);
  const radiusClass = getCardRadiusClass(settings.cardStyle);

  const accent = card.accentColor || "#6366F1";
  const textInk = getReadableTextColor(accent);

  const handleActionClick = (e: MouseEvent, fn?: () => void) => {
    e.stopPropagation();
    fn?.();
  };

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onSelect?.();
      }}
      role="button"
      tabIndex={0}
      aria-label={card.label ? `Card: ${card.label}` : "Tier card"}
      aria-pressed={isSelected}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect?.();
        }
      }}
      className={cn(
        "group relative shrink-0 select-none overflow-hidden transition-all duration-150 outline-none",
        sizeClass,
        radiusClass,
        settings.cardStyle === "framed"
          ? "ring-2 ring-studio-border-strong shadow-sm"
          : "ring-1 ring-studio-border",
        isOverlay &&
          "scale-105 shadow-2xl ring-2 ring-studio-accent cursor-grabbing z-50",
        !isOverlay && "cursor-grab active:cursor-grabbing hover:ring-studio-accent/70",
        isDragging && "opacity-25 scale-95 ring-dashed",
        isSelected &&
          !isOverlay &&
          "ring-2 ring-studio-accent shadow-[0_0_0_3px_var(--nt-accent-soft)]",
      )}
    >
      {card.kind === "image" ? (
        <div className="relative h-full w-full bg-studio-elevated">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={card.label || "Tier item"}
              draggable={false}
              className={cn(
                "h-full w-full pointer-events-none select-none",
                settings.imageFit === "contain" ? "object-contain p-1" : "object-cover",
              )}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[10px] font-medium text-studio-muted">
              Loading…
            </div>
          )}

          {settings.showCaptions && card.label.trim() && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-1.5 pt-4 pb-1 text-center">
              <p className="truncate text-[11px] font-semibold leading-tight text-white drop-shadow-xs">
                {card.label}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div
          className="flex h-full w-full items-center justify-center p-2 text-center"
          style={{
            background: `linear-gradient(135deg, ${hexWithAlpha(accent, 0.95)} 0%, ${hexWithAlpha(accent, 0.68)} 100%)`,
            color: textInk,
          }}
        >
          <span className="line-clamp-3 break-words text-xs font-bold leading-snug tracking-tight">
            {card.label || "Card"}
          </span>
        </div>
      )}

      {!isOverlay && !isDragging && (
        <div className="absolute top-1 right-1 flex items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
          {onEdit && (
            <button
              type="button"
              title="Edit caption / style"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => handleActionClick(e, onEdit)}
              className="flex h-5 w-5 items-center justify-center rounded-md bg-black/70 text-white/90 backdrop-blur-xs transition hover:bg-black hover:text-white"
            >
              <Pencil className="h-2.5 w-2.5" />
            </button>
          )}
          {!inPool && onReturnToPool && (
            <button
              type="button"
              title="Return to pool"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => handleActionClick(e, onReturnToPool)}
              className="flex h-5 w-5 items-center justify-center rounded-md bg-black/70 text-white/90 backdrop-blur-xs transition hover:bg-black hover:text-white"
            >
              <RotateCcw className="h-2.5 w-2.5" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              title="Delete card"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => handleActionClick(e, onDelete)}
              className="flex h-5 w-5 items-center justify-center rounded-md bg-black/70 text-rose-300 backdrop-blur-xs transition hover:bg-rose-600 hover:text-white"
            >
              <Trash2 className="h-2.5 w-2.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

interface SortableTierCardProps {
  card: TierCard;
  index: number;
  containerId: string;
  settings: BoardSettings;
  isSelected: boolean;
  onSelect: (cardId: string) => void;
  onEdit: (card: TierCard) => void;
  onReturnToPool: (cardId: string) => void;
  onDelete: (cardId: string) => void;
}

export function SortableTierCard({
  card,
  index,
  containerId,
  settings,
  isSelected,
  onSelect,
  onEdit,
  onReturnToPool,
  onDelete,
}: SortableTierCardProps) {
  const { ref, isDragging } = useSortable({
    id: card.id,
    index,
    group: containerId,
    type: "card",
    accept: ["card"],
    data: {
      kind: "card",
      cardId: card.id,
      containerId,
    },
  });

  return (
    <div ref={ref} className="touch-none">
      <TierCardView
        card={card}
        settings={settings}
        isSelected={isSelected}
        isDragging={isDragging}
        inPool={containerId === POOL_CONTAINER_ID}
        onSelect={() => onSelect(card.id)}
        onEdit={() => onEdit(card)}
        onReturnToPool={() => onReturnToPool(card.id)}
        onDelete={() => onDelete(card.id)}
      />
    </div>
  );
}
