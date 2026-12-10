import {
  Compass,
  FlaskConical,
  Keyboard,
  LayoutPanelLeft,
  Lightbulb,
  PaintBucket,
  Swords,
  Zap,
} from "lucide-react";
import { ModalShell } from "./ModalShell";

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS: Array<{ keys: string[]; action: string }> = [
  { keys: ["Ctrl", "V"], action: "Paste image(s) from clipboard straight into Card Pool" },
  { keys: ["1–9", "or S–D"], action: "Quick-Rank the selected card directly into a tier row" },
  { keys: ["Backspace"], action: "Return selected card back to pool (or unplace on 2D Compass)" },
  { keys: ["Delete"], action: "Delete the selected card" },
  { keys: ["Ctrl", "Z"], action: "Undo last board, row, tag, or compass action (40-step history)" },
  { keys: ["Ctrl", "Shift", "Z"], action: "Redo undone action (Ctrl+Y also works)" },
  { keys: ["←", "→", "Space"], action: "Pick Left / Right / Tie in Duel Mode & Endless Elo Arena" },
  { keys: ["Space"], action: "Flip the mystery card in 3D during Blind Ranking" },
  { keys: ["Esc"], action: "Deselect card, close modal, or exit Tag Painter mode" },
  { keys: ["?"], action: "Toggle this Shortcuts & Studio Guide" },
];

export function HelpModal({ open, onClose }: HelpModalProps) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Shortcuts & Studio Guide"
      subtitle="Quick tips to get the smoothest experience out of NeatTier."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        {/* Quick Studio Tips */}
        <div>
          <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-studio-muted">
            <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
            Hidden Gems &amp; Workflow Tips
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-studio-border bg-studio-elevated/45 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-studio-text">
                <LayoutPanelLeft className="h-3.5 w-3.5 text-studio-accent" />
                Dockable Card Pool
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-studio-muted">
                Grab the grip handle on the Card Pool header (or use the 3-icon dock switcher) to
                pin it as a sticky <strong>Left</strong> or <strong>Right</strong> sidebar on
                desktop—no more scrolling back and forth!
              </p>
            </div>

            <div className="rounded-xl border border-studio-border bg-studio-elevated/45 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-studio-text">
                <PaintBucket className="h-3.5 w-3.5 text-emerald-400" />
                1-Click Tag Painter
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-studio-muted">
                Open <strong>Traits</strong> in the Card Pool, enter a trait like{" "}
                <span className="font-mono text-studio-text">#Chaos</span>, and click{" "}
                <strong>Paint</strong> to stamp it across multiple cards—then explore{" "}
                <strong>Play → Taste DNA Lab</strong>.
              </p>
            </div>

            <div className="rounded-xl border border-studio-border bg-studio-elevated/45 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-studio-text">
                <Compass className="h-3.5 w-3.5 text-studio-accent" />
                2D Alignment Compass
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-studio-muted">
                Toggle <strong>Tiers | 2D</strong> in the top bar anytime without losing your tier
                rows. Click any of the 4 edge pills to customize axes, or hit{" "}
                <strong>Project from Tiers</strong>.
              </p>
            </div>

            <div className="rounded-xl border border-studio-border bg-studio-elevated/45 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-studio-text">
                <Swords className="h-3.5 w-3.5 text-amber-400" />
                Interactive Lab Modes
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-studio-muted">
                Open <strong>Play</strong> for{" "}
                <span className="inline-flex items-center gap-0.5 font-semibold text-studio-text">
                  Duel Mode
                </span>{" "}
                (with live{" "}
                <span className="inline-flex items-center gap-0.5 font-semibold text-studio-text">
                  <FlaskConical className="h-3 w-3 text-studio-accent" />
                  Merge-Sort Lab
                </span>
                ),{" "}
                <span className="inline-flex items-center gap-0.5 font-semibold text-studio-text">
                  <Zap className="h-3 w-3 text-amber-400" />
                  Endless Elo Arena
                </span>
                , and 3D <strong>Blind Ranking</strong>.
              </p>
            </div>
          </div>
        </div>

        {/* Keyboard Shortcuts Table */}
        <div>
          <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-studio-muted">
            <Keyboard className="h-3.5 w-3.5 text-studio-accent" />
            Keyboard Shortcuts
          </h3>
          <div className="divide-y divide-studio-border rounded-xl border border-studio-border bg-studio-elevated/35">
            {SHORTCUTS.map((row) => (
              <div
                key={row.action}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs"
              >
                <span className="text-studio-text">{row.action}</span>
                <div className="flex items-center gap-1">
                  {row.keys.map((k) => (
                    <kbd
                      key={k}
                      className="rounded-md border border-studio-border-strong bg-studio-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-studio-text shadow-2xs"
                    >
                      {k}
                    </kbd>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-studio-border pt-3 text-[11px] text-studio-muted">
          <span>100% client-side · Auto-saved in IndexedDB · Zero ads or tracking</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-studio-accent px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            Got it
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
