import { useImageUrl } from "../storage/imageCache";
import type { BoardSettings, TierCard } from "../types/tier";
import { cn } from "../utils/cn";
import { getReadableTextColor, hexWithAlpha } from "../utils/color";

interface SpotlightCardFaceProps {
  card: TierCard;
  settings: BoardSettings;
  className?: string;
}

/**
 * Large presentation card used inside Play Modes (Duel Mode & Blind Ranking).
 * Preserves image fit, captions, blog-style titles, and text card gradients cleanly.
 */
export function SpotlightCardFace({ card, settings, className }: SpotlightCardFaceProps) {
  const imageUrl = useImageUrl(card.imageId);
  const accent = card.accentColor || "#6366F1";
  const hasBlogTitle = card.kind === "image" && Boolean(card.cardTitle?.trim());
  const displayName = card.cardTitle?.trim() || card.label?.trim() || "Untitled Card";

  return (
    <div
      className={cn(
        "relative flex w-full flex-col overflow-visible rounded-2xl border border-studio-border-strong bg-studio-surface shadow-lg",
        className,
      )}
    >
      <div className="flex w-full flex-col overflow-hidden rounded-[15px]">
        {card.kind === "image" ? (
          <>
            <div className="relative aspect-square w-full overflow-hidden bg-studio-elevated">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={displayName}
                  draggable={false}
                  className={cn(
                    "h-full w-full select-none pointer-events-none",
                    settings.imageFit === "contain" ? "object-contain p-2" : "object-cover",
                  )}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-studio-muted">
                  Loading…
                </div>
              )}

              {settings.showCaptions && card.label.trim() && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 pt-7 pb-2 text-center">
                  <p className="truncate text-xs font-semibold text-white drop-shadow-xs">
                    {card.label}
                  </p>
                </div>
              )}
            </div>

            {hasBlogTitle && (
              <div
                className={cn(
                  "w-full border-t border-studio-border px-3 py-2 text-center",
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
                <p className="line-clamp-2 break-words text-sm font-bold leading-snug tracking-tight">
                  {card.cardTitle}
                </p>
              </div>
            )}
          </>
        ) : (
          <div
            className="flex aspect-square w-full items-center justify-center p-5 text-center"
            style={{
              background: `linear-gradient(135deg, ${hexWithAlpha(accent, 0.96)} 0%, ${hexWithAlpha(accent, 0.68)} 100%)`,
              color: getReadableTextColor(accent),
            }}
          >
            <span className="line-clamp-4 break-words text-lg font-extrabold leading-snug tracking-tight">
              {card.label || "Card"}
            </span>
          </div>
        )}
      </div>

      {/* Pop-Out Stamps Layer */}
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
                  ? "rounded-lg border-2 border-white/90 px-2 py-0.5 text-xs font-black tracking-wider uppercase shadow-lg"
                  : "text-3xl leading-none drop-shadow-[0_3px_6px_rgba(0,0,0,0.55)]",
              )}
            >
              {stamp.symbol}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
