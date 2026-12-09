import { Plus, Tag, X } from "lucide-react";
import { useState } from "react";
import { TEXT_CARD_COLORS } from "../constants/presets";
import type { TierCard } from "../types/tier";
import { cn } from "../utils/cn";
import { ModalShell } from "./ModalShell";

interface EditCardModalProps {
  card: TierCard | null;
  existingTags: string[];
  onClose: () => void;
  onSave: (
    cardId: string,
    patch: { label: string; cardTitle?: string; tags: string[]; accentColor?: string },
  ) => void;
}

function EditCardForm({
  card,
  existingTags,
  onClose,
  onSave,
}: {
  card: TierCard;
  existingTags: string[];
  onClose: () => void;
  onSave: (
    cardId: string,
    patch: { label: string; cardTitle?: string; tags: string[]; accentColor?: string },
  ) => void;
}) {
  const [label, setLabel] = useState(card.label);
  const [cardTitle, setCardTitle] = useState(card.cardTitle ?? "");
  const [tags, setTags] = useState<string[]>(card.tags ?? []);
  const [tagInput, setTagInput] = useState("");
  const [accentColor, setAccentColor] = useState<string>(
    card.kind === "text" ? (card.accentColor ?? TEXT_CARD_COLORS[0]) : (card.accentColor ?? ""),
  );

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
      accentColor: card.kind === "text" ? accentColor : accentColor || "",
    });
    onClose();
  };

  return (
    <div className="space-y-4">
      {card.kind === "image" ? (
        <>
          {/* Blog-Card Style External Title */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-studio-text">
              Card Title{" "}
              <span className="font-normal text-studio-muted">(below image, blog-card style)</span>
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
              Only expands the card container when filled; leave empty to keep the compact image box.
            </p>
          </div>

          {/* Optional Footer Color when Card Title is set */}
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

          {/* Existing Overlay Caption inside Image Banner */}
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

      {/* Traits / Tags Editor (used for filtering & Taste DNA Analytics Lab) */}
      <div className="rounded-xl border border-studio-border bg-studio-elevated/45 p-3">
        <div className="mb-2 flex items-center justify-between">
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-studio-text">
            <Tag className="h-3.5 w-3.5 text-studio-accent" />
            Traits / Tags
          </label>
          <span className="font-mono text-[10px] text-studio-muted">{tags.length}/8</span>
        </div>

        {/* Active Tag Chips */}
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

        {/* Add Trait Input */}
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

        {/* 1-Click Reuse Chips from Other Cards */}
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

      <div className="flex justify-end gap-2 pt-1">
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

export function EditCardModal({ card, existingTags, onClose, onSave }: EditCardModalProps) {
  return (
    <ModalShell
      open={Boolean(card)}
      onClose={onClose}
      title={card?.kind === "text" ? "Edit Text Card" : "Edit Image Card"}
      subtitle={
        card?.kind === "text"
          ? "Customize card text, accent color, and traits for Taste DNA Lab."
          : "Add a blog-style title below the image, overlay caption inside it, and traits."
      }
      maxWidthClass="max-w-md"
    >
      {card && (
        <EditCardForm
          key={card.id}
          card={card}
          existingTags={existingTags}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </ModalShell>
  );
}
