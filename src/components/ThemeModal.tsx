import { GRADIENT_PRESETS } from "../constants/presets";
import type {
  BoardBackgroundType,
  BoardSettings,
  CardAspectRatio,
  CardSize,
  CardStyle,
  ThemeMode,
} from "../types/tier";
import { cn } from "../utils/cn";
import { ModalShell } from "./ModalShell";

interface ThemeModalProps {
  open: boolean;
  onClose: () => void;
  settings: BoardSettings;
  onUpdate: (patch: Partial<BoardSettings>) => void;
}

export function ThemeModal({ open, onClose, settings, onUpdate }: ThemeModalProps) {
  const themeModes: Array<{ id: ThemeMode; label: string; preview: string }> = [
    { id: "dark", label: "Studio Dark", preview: "bg-[#0b0c10] border-white/15" },
    { id: "light", label: "Studio Light", preview: "bg-[#f5f6f8] border-slate-300" },
    { id: "midnight", label: "Midnight Ink", preview: "bg-[#080d1a] border-sky-400/30" },
    { id: "playful", label: "Tactile Pop", preview: "bg-[#fff7ed] border-rose-500 border-2" },
  ];

  const bgTypes: Array<{ id: BoardBackgroundType; label: string }> = [
    { id: "solid", label: "Solid" },
    { id: "dots", label: "Dot Grid" },
    { id: "grid", label: "Line Grid" },
    { id: "gradient", label: "Gradient" },
    { id: "custom", label: "Custom" },
  ];

  const cardSizes: Array<{ id: CardSize; label: string }> = [
    { id: "sm", label: "Compact" },
    { id: "md", label: "Standard" },
    { id: "lg", label: "Large" },
  ];

  const cardStyles: Array<{ id: CardStyle; label: string }> = [
    { id: "rounded", label: "Rounded" },
    { id: "framed", label: "Framed" },
    { id: "sharp", label: "Sharp" },
  ];

  const aspectRatios: Array<{ id: CardAspectRatio; label: string }> = [
    { id: "square", label: "Square (1:1)" },
    { id: "portrait", label: "Portrait (3:4)" },
    { id: "wide", label: "Wide (16:10)" },
  ];

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Studio Theme & Styling"
      subtitle="Customize the board surface, background texture, and card appearance — reflected in PNG exports too."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        {/* Theme Mode */}
        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-studio-muted">
            Theme Mode
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {themeModes.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onUpdate({ themeMode: m.id })}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition",
                  settings.themeMode === m.id
                    ? "border-studio-accent bg-studio-accent-soft text-studio-text"
                    : "border-studio-border bg-studio-elevated/60 text-studio-muted hover:border-studio-border-strong hover:text-studio-text",
                )}
              >
                <span className={cn("h-4 w-4 shrink-0 rounded-full border", m.preview)} />
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Board Background */}
        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-studio-muted">
            Board Background
          </label>
          <div className="flex flex-wrap gap-1.5">
            {bgTypes.map((bg) => (
              <button
                key={bg.id}
                type="button"
                onClick={() => onUpdate({ backgroundType: bg.id })}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-semibold transition",
                  settings.backgroundType === bg.id
                    ? "border-studio-accent bg-studio-accent-soft text-studio-accent"
                    : "border-studio-border bg-studio-elevated text-studio-muted hover:text-studio-text",
                )}
              >
                {bg.label}
              </button>
            ))}
          </div>

          {settings.backgroundType === "gradient" && (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {GRADIENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onUpdate({ gradientPresetId: preset.id })}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border p-2 text-left text-xs font-medium transition",
                    settings.gradientPresetId === preset.id
                      ? "border-studio-accent ring-1 ring-studio-accent"
                      : "border-studio-border hover:border-studio-border-strong",
                  )}
                >
                  <span
                    className="h-6 w-6 shrink-0 rounded-md border border-white/15"
                    style={{ background: preset.css }}
                  />
                  <span className="truncate">{preset.name}</span>
                </button>
              ))}
            </div>
          )}

          {settings.backgroundType === "custom" && (
            <div className="mt-3 flex items-center gap-3 rounded-xl border border-studio-border bg-studio-elevated/60 px-3.5 py-2.5">
              <span className="text-xs font-medium text-studio-muted">Custom background hex</span>
              <label className="ml-auto flex items-center gap-2 rounded-lg border border-studio-border-strong bg-studio-surface px-2.5 py-1 font-mono text-xs">
                <input
                  type="color"
                  value={settings.customBgColor}
                  onChange={(e) => onUpdate({ customBgColor: e.target.value })}
                  className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
                />
                {settings.customBgColor.toUpperCase()}
              </label>
            </div>
          )}
        </div>

        {/* Card Size & Style */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-studio-muted">
              Card Size
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {cardSizes.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onUpdate({ cardSize: s.id })}
                  className={cn(
                    "rounded-lg border py-1.5 text-xs font-semibold transition",
                    settings.cardSize === s.id
                      ? "border-studio-accent bg-studio-accent-soft text-studio-accent"
                      : "border-studio-border bg-studio-elevated text-studio-muted hover:text-studio-text",
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-studio-muted">
              Card Corner Style
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {cardStyles.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onUpdate({ cardStyle: s.id })}
                  className={cn(
                    "rounded-lg border py-1.5 text-xs font-semibold transition",
                    settings.cardStyle === s.id
                      ? "border-studio-accent bg-studio-accent-soft text-studio-accent"
                      : "border-studio-border bg-studio-elevated text-studio-muted hover:text-studio-text",
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Aspect Ratio */}
        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-studio-muted">
            Card Aspect Ratio
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {aspectRatios.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onUpdate({ aspectRatio: r.id })}
                className={cn(
                  "rounded-lg border py-2 text-xs font-semibold transition",
                  settings.aspectRatio === r.id
                    ? "border-studio-accent bg-studio-accent-soft text-studio-accent"
                    : "border-studio-border bg-studio-elevated text-studio-muted hover:text-studio-text",
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* Toggles */}
        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-studio-border bg-studio-elevated/50 px-3.5 py-2.5">
            <span className="text-xs font-semibold text-studio-text">Show card captions</span>
            <input
              type="checkbox"
              checked={settings.showCaptions}
              onChange={(e) => onUpdate({ showCaptions: e.target.checked })}
              className="h-4 w-4 accent-indigo-500"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-studio-border bg-studio-elevated/50 px-3.5 py-2.5">
            <span className="text-xs font-semibold text-studio-text">Show board header</span>
            <input
              type="checkbox"
              checked={settings.showBoardTitle}
              onChange={(e) => onUpdate({ showBoardTitle: e.target.checked })}
              className="h-4 w-4 accent-indigo-500"
            />
          </label>
        </div>
      </div>
    </ModalShell>
  );
}
