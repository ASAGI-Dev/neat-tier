import { useState } from "react";
import { TEXT_CARD_COLORS } from "../constants/presets";
import type { TierCard } from "../types/tier";
import { cn } from "../utils/cn";
import { ModalShell } from "./ModalShell";

interface EditCardModalProps {
  card: TierCard | null;
  onClose: () => void;
  onSave: (cardId: string, patch: { label: string; accentColor?: string }) => void;
}

function EditCardForm({
  card,
  onClose,
  onSave,
}: {
  card: TierCard;
  onClose: () => void;
  onSave: (cardId: string, patch: { label: string; accentColor?: string }) => void;
}) {
  const [label, setLabel] = useState(card.label);
  const [accentColor, setAccentColor] = useState<string>(card.accentColor ?? TEXT_CARD_COLORS[0]);

  const handleSubmit = () => {
    onSave(card.id, {
      label: label.trim(),
      accentColor: card.kind === "text" ? accentColor : undefined,
    });
    onClose();
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-studio-muted">
          {card.kind === "text" ? "Card Text" : "Caption (optional)"}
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
          placeholder={card.kind === "text" ? "Enter text..." : "Add a caption..."}
          className="h-10 w-full rounded-xl border border-studio-border-strong bg-studio-elevated px-3 text-sm font-medium text-studio-text outline-none focus:border-studio-accent"
        />
      </div>

      {card.kind === "text" && (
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
      title={card?.kind === "text" ? "Edit Text Card" : "Edit Image Caption"}
      subtitle="Captions appear neatly on cards when captions are enabled and help you filter the pool."
      maxWidthClass="max-w-md"
    >
      {card && <EditCardForm key={card.id} card={card} onClose={onClose} onSave={onSave} />}
    </ModalShell>
  );
}
