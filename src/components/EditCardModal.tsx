import { useState } from "react";
import { TEXT_CARD_COLORS } from "../constants/presets";
import type { TierCard } from "../types/tier";
import { cn } from "../utils/cn";
import { ModalShell } from "./ModalShell";

interface EditCardModalProps {
  card: TierCard | null;
  onClose: () => void;
  onSave: (
    cardId: string,
    patch: { label: string; cardTitle?: string; accentColor?: string },
  ) => void;
}

function EditCardForm({
  card,
  onClose,
  onSave,
}: {
  card: TierCard;
  onClose: () => void;
  onSave: (
    cardId: string,
    patch: { label: string; cardTitle?: string; accentColor?: string },
  ) => void;
}) {
  const [label, setLabel] = useState(card.label);
  const [cardTitle, setCardTitle] = useState(card.cardTitle ?? "");
  const [accentColor, setAccentColor] = useState<string>(
    card.kind === "text" ? (card.accentColor ?? TEXT_CARD_COLORS[0]) : (card.accentColor ?? ""),
  );

  const handleSubmit = () => {
    onSave(card.id, {
      label: label.trim(),
      cardTitle: card.kind === "image" ? cardTitle.trim() : undefined,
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
              Card Title <span className="font-normal text-studio-muted">(below image, blog-card style)</span>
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
              Overlay Caption <span className="font-normal text-studio-muted">(inside image banner)</span>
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

      <div className="flex justify-end gap-2 pt-2">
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

export function EditCardModal({ card, onClose, onSave }: EditCardModalProps) {
  return (
    <ModalShell
      open={Boolean(card)}
      onClose={onClose}
      title={card?.kind === "text" ? "Edit Text Card" : "Edit Image Card"}
      subtitle={
        card?.kind === "text"
          ? "Customize card text and accent color."
          : "Add an external blog-style title below the image, an overlay caption inside it, or both."
      }
      maxWidthClass="max-w-md"
    >
      {card && <EditCardForm key={card.id} card={card} onClose={onClose} onSave={onSave} />}
    </ModalShell>
  );
}
