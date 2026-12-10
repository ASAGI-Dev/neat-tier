import { Plus, RotateCcw, Sticker, Tag, Trash2, X } from "lucide-react";
import { type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, useRef, useState } from "react";
import {
  CARD_STAMP_PRESETS,
  createId,
  type StampPreset,
  TEXT_CARD_COLORS,
} from "../constants/presets";
import { useImageUrl } from "../storage/imageCache";
import type { BoardSettings, CardStamp, TierCard } from "../types/tier";
import { cn } from "../utils/cn";
import { getReadableTextColor, hexWithAlpha } from "../utils/color";
import { ModalShell } from "./ModalShell";

interface EditCardModalProps {
  card: TierCard | null;
  settings: BoardSettings;
  existingTags: string[];
  onClose: () => void;
  onSave: (
    cardId: string,
    patch: {
      label: string;
      cardTitle?: string;
      tags: string[];
      stamps: CardStamp[];
      accentColor?: string;
    },
  ) => void;
}

function EditCardForm({
  card,
  settings,
  existingTags,
  onClose,
  onSave,
}: {
  card: TierCard;
  settings: BoardSettings;
  existingTags: string[];
  onClose: () => void;
  onSave: (
    cardId: string,
    patch: {
      label: string;
      cardTitle?: string;
      tags: string[];
      stamps: CardStamp[];
      accentColor?: string;
    },
  ) => void;
}) {
  const imageUrl = useImageUrl(card.imageId);
  const [tab, setTab] = useState<"details" | "stamps">("details");
  const [label, setLabel] = useState(card.label);
  const [cardTitle, setCardTitle] = useState(card.cardTitle ?? "");
  const [tags, setTags] = useState<string[]>(card.tags ?? []);
  const [tagInput, setTagInput] = useState("");
  const [stamps, setStamps] = useState<CardStamp[]>(() =>
    card.stamps ? card.stamps.map((s) => ({ ...s })) : [],
  );
  const [activePreset, setActivePreset] = useState<StampPreset>(CARD_STAMP_PRESETS[0]);
  const [customSymbol, setCustomSymbol] = useState("");
  const [selectedStampId, setSelectedStampId] = useState<string | null>(
    () => card.stamps?.[0]?.id ?? null,
  );
  const [accentColor, setAccentColor] = useState<string>(
    card.kind === "text" ? (card.accentColor ?? TEXT_CARD_COLORS[0]) : (card.accentColor ?? ""),
  );

  const previewCardRef = useRef<HTMLDivElement | null>(null);

  const addTag = (raw: string) => {
    const clean = raw.trim().replace(/\s+/g, " ").slice(0, 24);
    if (!clean) return;
    if (tags.length >= 8) return;
    if (tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setTagInput("");
      return;
    }
    setTags((prev) => [...prev, clean]);
    setTagInput("");
  };

  const removeTag = (target: string) => {
    setTags((prev) => prev.filter((t) => t.toLowerCase() !== target.toLowerCase()));
  };

  const suggestions = existingTags.filter(
    (t) => !tags.some((active) => active.toLowerCase() === t.toLowerCase()),
  );

  const handlePlaceStampAtClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (stamps.length >= 5) return;
    const cardEl = previewCardRef.current;
    if (!cardEl) return;
    const rect = cardEl.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const x = Math.min(1.12, Math.max(-0.12, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1.12, Math.max(-0.12, (e.clientY - rect.top) / rect.height));
    const customTrimmed = customSymbol.trim().slice(0, 6);

    const nextStamp: CardStamp = {
      id: createId("st"),
      symbol: customTrimmed || activePreset.symbol,
      x,
      y,
      rotation: activePreset.defaultRotation,
      bgColor: customTrimmed ? undefined : activePreset.bgColor,
    };

    setStamps((prev) => [...prev, nextStamp]);
    setSelectedStampId(nextStamp.id);
  };

  const handleDragStamp = (e: ReactPointerEvent<HTMLButtonElement>, stampId: string) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedStampId(stampId);

    const cardEl = previewCardRef.current;
    if (!cardEl) return;

    const onMove = (ev: PointerEvent) => {
      const rect = cardEl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const x = Math.min(1.14, Math.max(-0.14, (ev.clientX - rect.left) / rect.width));
      const y = Math.min(1.14, Math.max(-0.14, (ev.clientY - rect.top) / rect.height));
      setStamps((prev) => prev.map((s) => (s.id === stampId ? { ...s, x, y } : s)));
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const handleRemoveStamp = (stampId: string) => {
    setStamps((prev) => prev.filter((s) => s.id !== stampId));
    if (selectedStampId === stampId) setSelectedStampId(null);
  };

  const selectedStamp = stamps.find((s) => s.id === selectedStampId) ?? null;

  const handleSubmit = () => {
    const finalTags = tagInput.trim()
      ? [
          ...tags,
          ...tagInput
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        ]
      : tags;

    onSave(card.id, {
      label: label.trim(),
      cardTitle: card.kind === "image" ? cardTitle.trim() : undefined,
      tags: finalTags,
      stamps,
      accentColor: card.kind === "text" ? accentColor : accentColor || "",
    });
    onClose();
  };

  const previewAccent = accentColor || "#6366F1";

  return (
    <div className="space-y-4">
      {/* Compact Tab Bar */}
      <div className="flex items-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated p-1">
        <button
          type="button"
          onClick={() => setTab("details")}
          className={cn(
            "flex-1 rounded-lg py-1.5 text-xs font-bold transition",
            tab === "details"
              ? "bg-studio-surface text-studio-text shadow-xs"
              : "text-studio-muted hover:text-studio-text",
          )}
        >
          Details &amp; Traits
        </button>
        <button
          type="button"
          onClick={() => setTab("stamps")}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition",
            tab === "stamps"
              ? "bg-studio-surface text-studio-accent shadow-xs"
              : "text-studio-muted hover:text-studio-text",
          )}
        >
          <Sticker className="h-3.5 w-3.5" />
          Stamps &amp; Stickers
          {stamps.length > 0 && (
            <span className="rounded-full bg-studio-accent-soft px-1.5 py-0.5 font-mono text-[10px] text-studio-accent">
              {stamps.length}
            </span>
          )}
        </button>
      </div>

      {tab === "details" ? (
        <>
          {card.kind === "image" ? (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-studio-text">
                  Card Title{" "}
                  <span className="font-normal text-studio-muted">
                    (below image, blog-card style)
                  </span>
                </label>
                <input
                  type="text"
                  value={cardTitle}
                  maxLength={60}
                  autoFocus
                  onChange={(e) => setCardTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSubmit();
                  }}
                  placeholder="e.g. Elden Ring — leave blank for image-only"
                  className="h-10 w-full rounded-xl border border-studio-border-strong bg-studio-elevated px-3 text-sm font-medium text-studio-text outline-none focus:border-studio-accent"
                />
                <p className="mt-1 text-[11px] text-studio-muted">
                  Only expands the card container when filled; leave empty to keep the compact
                  image box.
                </p>
              </div>

              {cardTitle.trim().length > 0 && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-studio-muted">
                    Title Footer Style
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAccentColor("")}
                      className={cn(
                        "h-7 rounded-lg border px-2.5 text-[11px] font-semibold transition",
                        !accentColor
                          ? "border-studio-accent bg-studio-accent-soft text-studio-accent"
                          : "border-studio-border bg-studio-elevated text-studio-muted hover:text-studio-text",
                      )}
                    >
                      Surface
                    </button>
                    {TEXT_CARD_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setAccentColor(color)}
                        className={cn(
                          "h-7 w-7 rounded-lg border transition-transform hover:scale-110",
                          accentColor === color
                            ? "border-white ring-2 ring-studio-accent"
                            : "border-black/20",
                        )}
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-studio-text">
                  Overlay Caption{" "}
                  <span className="font-normal text-studio-muted">(inside image banner)</span>
                </label>
                <input
                  type="text"
                  value={label}
                  maxLength={60}
                  onChange={(e) => setLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSubmit();
                  }}
                  placeholder="Optional subtle overlay caption..."
                  className="h-10 w-full rounded-xl border border-studio-border-strong bg-studio-elevated px-3 text-sm font-medium text-studio-text outline-none focus:border-studio-accent"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-studio-muted">
                  Card Text
                </label>
                <input
                  type="text"
                  value={label}
                  maxLength={60}
                  autoFocus
                  onChange={(e) => setLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSubmit();
                  }}
                  placeholder="Enter text..."
                  className="h-10 w-full rounded-xl border border-studio-border-strong bg-studio-elevated px-3 text-sm font-medium text-studio-text outline-none focus:border-studio-accent"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-studio-muted">
                  Card Color
                </label>
                <div className="flex flex-wrap gap-2">
                  {TEXT_CARD_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setAccentColor(color)}
                      className={cn(
                        "h-7 w-7 rounded-lg border transition-transform hover:scale-110",
                        accentColor === color
                          ? "border-white ring-2 ring-studio-accent"
                          : "border-black/20",
                      )}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Traits / Tags Editor */}
          <div className="rounded-xl border border-studio-border bg-studio-elevated/45 p-3">
            <div className="mb-2 flex items-center justify-between">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-studio-text">
                <Tag className="h-3.5 w-3.5 text-studio-accent" />
                Traits / Tags
              </label>
              <span className="font-mono text-[10px] text-studio-muted">{tags.length}/8</span>
            </div>

            {tags.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 rounded-full border border-studio-accent/40 bg-studio-accent-soft px-2 py-0.5 text-[11px] font-semibold text-studio-text"
                  >
                    <span>#{t}</span>
                    <button
                      type="button"
                      onClick={() => removeTag(t)}
                      aria-label={`Remove trait ${t}`}
                      className="text-studio-muted hover:text-rose-400"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex gap-1.5">
              <input
                type="text"
                value={tagInput}
                maxLength={24}
                disabled={tags.length >= 8}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.includes(",")) {
                    val.split(",").forEach((part) => addTag(part));
                  } else {
                    setTagInput(val);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (tagInput.trim()) {
                      addTag(tagInput);
                    } else {
                      handleSubmit();
                    }
                  }
                }}
                placeholder="e.g. Kind, Chaos, Cozy (Enter to add)"
                className="h-8 flex-1 rounded-lg border border-studio-border-strong bg-studio-surface px-2.5 text-xs text-studio-text outline-none focus:border-studio-accent disabled:opacity-50"
              />
              <button
                type="button"
                disabled={!tagInput.trim() || tags.length >= 8}
                onClick={() => addTag(tagInput)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-studio-border-strong bg-studio-surface px-2.5 text-xs font-semibold text-studio-text transition hover:border-studio-accent disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>

            {suggestions.length > 0 && tags.length < 8 && (
              <div className="mt-2.5 border-t border-studio-border pt-2">
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-studio-muted">
                  Quick add existing traits
                </span>
                <div className="flex flex-wrap gap-1">
                  {suggestions.slice(0, 12).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => addTag(s)}
                      className="rounded-full border border-studio-border bg-studio-surface px-2 py-0.5 text-[10px] font-semibold text-studio-muted transition hover:border-studio-accent hover:text-studio-text"
                    >
                      + {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        /* --- INTERACTIVE POP-OUT STAMPS & STICKERS STUDIO --- */
        <div className="space-y-3.5">
          {/* Interactive Unclipped Card Placement Stage */}
          <div className="flex flex-col items-center rounded-xl border border-dashed border-studio-border-strong bg-studio-canvas/75 px-4 pt-3 pb-4">
            <div className="mb-2 flex w-full items-center justify-between text-[11px] text-studio-muted">
              <span>Click anywhere on or along the card edges to stamp · drag to move</span>
              <span className="font-mono font-semibold text-studio-text">{stamps.length}/5</span>
            </div>

            {/* Generous padding so popped-out stamps are clearly visible */}
            <div
              onClick={handlePlaceStampAtClick}
              className="relative flex cursor-crosshair items-center justify-center p-7 select-none"
            >
              <div
                ref={previewCardRef}
                className="relative w-[136px] rounded-xl ring-1 ring-studio-border-strong shadow-lg"
              >
                {/* Clipped inner card */}
                <div className="flex w-full flex-col overflow-hidden rounded-xl">
                  {card.kind === "image" ? (
                    <>
                      <div className="relative h-[136px] w-full bg-studio-elevated">
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={cardTitle || label || "Card preview"}
                            draggable={false}
                            className={cn(
                              "h-full w-full pointer-events-none",
                              settings.imageFit === "contain"
                                ? "object-contain p-1"
                                : "object-cover",
                            )}
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs text-studio-muted">
                            Image
                          </div>
                        )}
                        {settings.showCaptions && label.trim() && (
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2 pt-4 pb-1 text-center">
                            <p className="truncate text-[10px] font-semibold text-white">{label}</p>
                          </div>
                        )}
                      </div>
                      {cardTitle.trim() && (
                        <div
                          className="border-t border-studio-border px-2 py-1.5 text-center"
                          style={
                            accentColor
                              ? {
                                  backgroundColor: accentColor,
                                  color: getReadableTextColor(accentColor),
                                }
                              : undefined
                          }
                        >
                          <p className="truncate text-xs font-bold">{cardTitle}</p>
                        </div>
                      )}
                    </>
                  ) : (
                    <div
                      className="flex h-[136px] w-full items-center justify-center p-3 text-center"
                      style={{
                        background: `linear-gradient(135deg, ${hexWithAlpha(previewAccent, 0.95)} 0%, ${hexWithAlpha(previewAccent, 0.68)} 100%)`,
                        color: getReadableTextColor(previewAccent),
                      }}
                    >
                      <span className="line-clamp-3 text-sm font-bold">{label || "Card"}</span>
                    </div>
                  )}
                </div>

                {/* Interactive Draggable Pop-Out Stamps */}
                <div className="pointer-events-none absolute inset-0 z-20 overflow-visible">
                  {stamps.map((stamp) => {
                    const isSelected = stamp.id === selectedStampId;
                    return (
                      <button
                        key={stamp.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedStampId(stamp.id);
                        }}
                        onPointerDown={(e) => handleDragStamp(e, stamp.id)}
                        style={{
                          left: `${stamp.x * 100}%`,
                          top: `${stamp.y * 100}%`,
                          transform: `translate(-50%, -50%) rotate(${stamp.rotation}deg)`,
                          backgroundColor: stamp.bgColor,
                          color: stamp.bgColor ? getReadableTextColor(stamp.bgColor) : undefined,
                        }}
                        title="Drag to move stamp"
                        className={cn(
                          "pointer-events-auto absolute cursor-grab active:cursor-grabbing whitespace-nowrap transition-shadow",
                          stamp.bgColor
                            ? "rounded-md border-[1.5px] border-white/90 px-2 py-0.5 text-[10px] font-black tracking-wider uppercase shadow-md"
                            : "text-2xl leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.55)]",
                          isSelected && "ring-2 ring-studio-accent ring-offset-2 ring-offset-black/40 rounded-lg",
                        )}
                      >
                        {stamp.symbol}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Preset Sticker Palette + Custom Input */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-studio-muted">
                Pick Sticker or Badge
              </span>
              {stamps.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setStamps([]);
                    setSelectedStampId(null);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-studio-muted hover:text-rose-400"
                >
                  <RotateCcw className="h-3 w-3" />
                  Clear all
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CARD_STAMP_PRESETS.map((preset) => {
                const isPicked = !customSymbol.trim() && activePreset.symbol === preset.symbol;
                return (
                  <button
                    key={preset.symbol}
                    type="button"
                    onClick={() => {
                      setActivePreset(preset);
                      setCustomSymbol("");
                    }}
                    title={preset.name}
                    className={cn(
                      "inline-flex h-8 items-center justify-center rounded-lg border px-2 text-xs font-bold transition",
                      isPicked
                        ? "border-studio-accent bg-studio-accent-soft ring-1 ring-studio-accent"
                        : "border-studio-border bg-studio-elevated hover:border-studio-border-strong",
                    )}
                  >
                    {preset.bgColor ? (
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-black uppercase"
                        style={{
                          backgroundColor: preset.bgColor,
                          color: getReadableTextColor(preset.bgColor),
                        }}
                      >
                        {preset.symbol}
                      </span>
                    ) : (
                      <span className="text-base leading-none">{preset.symbol}</span>
                    )}
                  </button>
                );
              })}

              <input
                type="text"
                value={customSymbol}
                maxLength={6}
                onChange={(e) => setCustomSymbol(e.target.value)}
                placeholder="Custom..."
                aria-label="Custom sticker or emoji"
                className="h-8 w-24 rounded-lg border border-studio-border-strong bg-studio-surface px-2 text-xs font-semibold text-studio-text outline-none focus:border-studio-accent"
              />
            </div>
          </div>

          {/* Selected Stamp Tilt & Delete Controls */}
          {selectedStamp && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-studio-border bg-studio-elevated/55 px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-studio-text">Selected: {selectedStamp.symbol}</span>
                <span className="font-mono text-[10px] text-studio-muted">
                  Tilt {selectedStamp.rotation}°
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={-28}
                  max={28}
                  step={2}
                  value={selectedStamp.rotation}
                  onChange={(e) => {
                    const rot = Number(e.target.value);
                    setStamps((prev) =>
                      prev.map((s) => (s.id === selectedStamp.id ? { ...s, rotation: rot } : s)),
                    );
                  }}
                  aria-label="Stamp rotation"
                  className="w-24 accent-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveStamp(selectedStamp.id)}
                  title="Remove selected stamp"
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 text-[11px] font-semibold text-rose-400 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex justify-end gap-2 border-t border-studio-border pt-3">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-studio-border px-3.5 py-2 text-xs font-semibold text-studio-muted hover:text-studio-text"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          className="rounded-lg bg-studio-accent px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
        >
          Save Changes
        </button>
      </div>
    </div>
  );
}

export function EditCardModal({
  card,
  settings,
  existingTags,
  onClose,
  onSave,
}: EditCardModalProps) {
  return (
    <ModalShell
      open={Boolean(card)}
      onClose={onClose}
      title={card?.kind === "text" ? "Edit Text Card" : "Edit Image Card"}
      subtitle="Customize text, traits, and pop-out stickers anywhere on the card."
      maxWidthClass="max-w-lg"
    >
      {card && (
        <EditCardForm
          key={card.id}
          card={card}
          settings={settings}
          existingTags={existingTags}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </ModalShell>
  );
}
