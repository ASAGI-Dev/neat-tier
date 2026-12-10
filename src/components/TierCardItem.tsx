import { useSortable } from "@dnd-kit/react/sortable";
import { Pencil, RotateCcw, Trash2 } from "lucide-react";
import type { MouseEvent } from "react";
import { POOL_CONTAINER_ID } from "../constants/presets";
import { useImageUrl } from "../storage/imageCache";
import type { BoardSettings, TierCard } from "../types/tier";
import { cn } from "../utils/cn";
import { getReadableTextColor, hexWithAlpha } from "../utils/color";

function getCardWidthClass(
  aspect: BoardSettings["aspectRatio"],
  size: BoardSettings["cardSize"],
): string {
  if (aspect === "portrait") {
    if (size === "sm") return "w-[68px]";
    if (size === "lg") return "w-[98px]";
    return "w-[82px]";
  }
  if (aspect === "wide") {
    if (size === "sm") return "w-[114px]";
    if (size === "lg") return "w-[168px]";
    return "w-[140px]";
  }
  if (size === "sm") return "w-[78px]";
  if (size === "lg") return "w-[118px]";
  return "w-[96px]";
}

function getCardMediaHeightClass(
  aspect: BoardSettings["aspectRatio"],
  size: BoardSettings["cardSize"],
): string {
  if (aspect === "portrait") {
    if (size === "sm") return "h-[96px]";
    if (size === "lg") return "h-[140px]";
    return "h-[116px]";
  }
  if (aspect === "wide") {
    if (size === "sm") return "h-[70px]";
    if (size === "lg") return "h-[102px]";
    return "h-[86px]";
  }
  if (size === "sm") return "h-[78px]";
  if (size === "lg") return "h-[118px]";
  return "h-[96px]";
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
  paintTag?: string | null;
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
  paintTag = null,
  onSelect,
  onEdit,
  onReturnToPool,
  onDelete,
}: TierCardViewProps) {
  const imageUrl = useImageUrl(card.imageId);
  const widthClass = getCardWidthClass(settings.aspectRatio, settings.cardSize);
  const mediaHeightClass = getCardMediaHeightClass(settings.aspectRatio, settings.cardSize);
  const radiusClass = getCardRadiusClass(settings.cardStyle);

  const hasBlogTitle = card.kind === "image" && Boolean(card.cardTitle?.trim());
  const accent = card.accentColor || "#6366F1";
  const textInk = getReadableTextColor(accent);
  const accessibleName = card.cardTitle?.trim() || card.label?.trim() || "Tier card";
  const tagCount = card.tags?.length ?? 0;
  const hasPaintedTag =
    Boolean(paintTag) &&
    Boolean(card.tags?.some((t) => t.toLowerCase() === paintTag!.toLowerCase()));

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
      aria-label={`Card: ${accessibleName}`}
      aria-pressed={isSelected}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect?.();
        }
      }}
      className={cn(
        "nt-card group relative flex h-fit shrink-0 flex-col select-none overflow-visible transition-all duration-150 outline-none",
        widthClass,
        radiusClass,
        settings.cardStyle === "framed"
          ? "ring-2 ring-studio-border-strong shadow-sm"
          : "ring-1 ring-studio-border",
        isOverlay &&
          "scale-105 shadow-2xl ring-2 ring-studio-accent cursor-grabbing z-50",
        !isOverlay &&
          (paintTag
            ? "cursor-crosshair hover:ring-2 hover:ring-emerald-400"
            : "cursor-grab active:cursor-grabbing hover:ring-studio-accent/70"),
        isDragging && "opacity-25 scale-95 ring-dashed",
        hasPaintedTag &&
          !isOverlay &&
          "ring-2 ring-emerald-400 shadow-[0_0_0_3px_rgba(52,211,153,0.22)]",
        isSelected &&
          !paintTag &&
          !isOverlay &&
          "ring-2 ring-studio-accent shadow-[0_0_0_3px_var(--nt-accent-soft)]",
      )}
    >
      {/* Clipped inner surface (keeps rounded corners crisp while outer wrapper lets stamps pop out!) */}
      <div className={cn("flex w-full flex-col overflow-hidden", radiusClass)}>
        {card.kind === "image" ? (
          <>
            {/* Hero Image Banner */}
            <div className={cn("relative w-full shrink-0 bg-studio-elevated", mediaHeightClass)}>
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={accessibleName}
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

              {/* Existing Overlay Caption (remains available inside image banner) */}
              {settings.showCaptions && card.label.trim() && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-1.5 pt-4 pb-1 text-center">
                  <p className="truncate text-[10px] font-semibold leading-tight text-white drop-shadow-xs">
                    {card.label}
                  </p>
                </div>
              )}
            </div>

            {/* Optional Blog-Card Style Title Footer (only renders when cardTitle has text) */}
            {hasBlogTitle && (
              <div
                className={cn(
                  "w-full border-t border-studio-border px-1.5 py-1.5 text-center",
                  !card.accentColor && "bg-studio-surface text-studio-text",
                )}
                style={
                  card.accentColor
                    ? {
                        backgroundColor: card.accentColor,
                        color: getReadableTextColor(card.accentColor),
                      }
                    : undefined
                }
              >
                <p className="line-clamp-2 break-words text-[11px] font-bold leading-tight tracking-tight">
                  {card.cardTitle}
                </p>
              </div>
            )}
          </>
        ) : (
          <div
            className={cn("flex w-full items-center justify-center p-2 text-center", mediaHeightClass)}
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
      </div>

      {/* Pop-Out Stamps & Stickers Layer (unclipped so stickers protrude over card borders!) */}
      {card.stamps && card.stamps.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-20 overflow-visible">
          {card.stamps.map((stamp) => (
            <span
              key={stamp.id}
              style={{
                left: `${stamp.x * 100}%`,
                top: `${stamp.y * 100}%`,
                transform: `translate(-50%, -50%) rotate(${stamp.rotation}deg)`,
                backgroundColor: stamp.bgColor,
                color: stamp.bgColor ? getReadableTextColor(stamp.bgColor) : undefined,
              }}
              className={cn(
                "absolute select-none whitespace-nowrap",
                stamp.bgColor
                  ? "rounded-md border-[1.5px] border-white/90 px-1.5 py-0.5 text-[9px] font-black tracking-wider uppercase shadow-[0_3px_8px_rgba(0,0,0,0.45)]"
                  : "text-xl leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.55)]",
              )}
            >
              {stamp.symbol}
            </span>
          ))}
        </div>
      )}

      {/* Subtle trait badge (top-left, shows painted stamp or compact tag count) */}
      {!isOverlay && !isDragging && (hasPaintedTag || tagCount > 0) && (
        <div
          title={card.tags?.map((t) => `#${t}`).join(" · ")}
          className={cn(
            "pointer-events-none absolute top-1 left-1 z-10 max-w-[68%] truncate rounded-md px-1.5 py-0.5 text-[9px] font-bold leading-none backdrop-blur-xs",
            hasPaintedTag
              ? "bg-emerald-500 text-white shadow-xs"
              : "bg-black/60 text-white/90 opacity-75 transition-opacity group-hover:opacity-100",
          )}
        >
          {hasPaintedTag ? `#${paintTag}` : `#${card.tags![0]}${tagCount > 1 ? ` +${tagCount - 1}` : ""}`}
        </div>
      )}

      {!isOverlay && !isDragging && (
        <div className="absolute top-1 right-1 z-30 flex items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
          {onEdit && (
            <button
              type="button"
              title="Edit card text & style"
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
  paintTag?: string | null;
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
  paintTag = null,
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
        paintTag={paintTag}
        onSelect={() => onSelect(card.id)}
        onEdit={() => onEdit(card)}
        onReturnToPool={() => onReturnToPool(card.id)}
        onDelete={() => onDelete(card.id)}
      />
    </div>
  );
}
