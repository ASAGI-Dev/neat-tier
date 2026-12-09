import { GripHorizontal, PanelBottom, PanelLeft, PanelRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { PoolDockPosition } from "../types/tier";
import { cn } from "../utils/cn";

interface DockDropZonesOverlayProps {
  active: boolean;
  currentDock: PoolDockPosition;
  hoveredDock: PoolDockPosition | null;
  pointer: { x: number; y: number } | null;
}

export function DockDropZonesOverlay({
  active,
  currentDock,
  hoveredDock,
  pointer,
}: DockDropZonesOverlayProps) {
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-[56px] bottom-0 z-40 p-4"
        >
          {/* Subtle dim backdrop so skeleton dropzones pop clearly */}
          <div className="absolute inset-0 bg-black/25 backdrop-blur-[1.5px]" />

          {/* Left Sidebar Skeleton Zone */}
          <motion.div
            initial={{ x: -24, opacity: 0 }}
            animate={{
              x: 0,
              opacity: 1,
              scale: hoveredDock === "left" ? 1.015 : 1,
            }}
            exit={{ x: -24, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className={cn(
              "absolute top-4 bottom-4 left-4 flex w-56 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-5 text-center transition-colors xl:w-68",
              hoveredDock === "left"
                ? "border-studio-accent bg-studio-accent/20 text-studio-text shadow-[0_0_32px_var(--nt-accent-soft)]"
                : "border-studio-border-strong bg-studio-surface/75 text-studio-muted",
            )}
          >
            <div
              className={cn(
                "flex h-11 w-11 items-center justify-center rounded-xl border",
                hoveredDock === "left"
                  ? "border-studio-accent bg-studio-accent text-white"
                  : "border-studio-border bg-studio-elevated text-studio-muted",
              )}
            >
              <PanelLeft className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-extrabold tracking-tight text-studio-text">
                Dock Left Sidebar
              </p>
              <p className="mt-0.5 text-[11px] text-studio-muted">
                {currentDock === "left" ? "Current position" : "Sticky pool on left"}
              </p>
            </div>
            {/* Mini skeleton wireframe */}
            <div className="mt-1 grid h-14 w-28 grid-cols-[1fr_2fr] gap-1.5 rounded-lg border border-studio-border bg-studio-canvas/70 p-1.5">
              <div
                className={cn(
                  "rounded",
                  hoveredDock === "left" ? "bg-studio-accent" : "bg-studio-accent/45",
                )}
              />
              <div className="flex flex-col gap-1">
                <div className="h-2.5 rounded bg-studio-elevated" />
                <div className="h-2.5 rounded bg-studio-elevated" />
                <div className="h-2.5 rounded bg-studio-elevated" />
              </div>
            </div>
          </motion.div>

          {/* Right Sidebar Skeleton Zone */}
          <motion.div
            initial={{ x: 24, opacity: 0 }}
            animate={{
              x: 0,
              opacity: 1,
              scale: hoveredDock === "right" ? 1.015 : 1,
            }}
            exit={{ x: 24, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className={cn(
              "absolute top-4 right-4 bottom-4 flex w-56 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-5 text-center transition-colors xl:w-68",
              hoveredDock === "right"
                ? "border-studio-accent bg-studio-accent/20 text-studio-text shadow-[0_0_32px_var(--nt-accent-soft)]"
                : "border-studio-border-strong bg-studio-surface/75 text-studio-muted",
            )}
          >
            <div
              className={cn(
                "flex h-11 w-11 items-center justify-center rounded-xl border",
                hoveredDock === "right"
                  ? "border-studio-accent bg-studio-accent text-white"
                  : "border-studio-border bg-studio-elevated text-studio-muted",
              )}
            >
              <PanelRight className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-extrabold tracking-tight text-studio-text">
                Dock Right Sidebar
              </p>
              <p className="mt-0.5 text-[11px] text-studio-muted">
                {currentDock === "right" ? "Current position" : "Sticky pool on right"}
              </p>
            </div>
            {/* Mini skeleton wireframe */}
            <div className="mt-1 grid h-14 w-28 grid-cols-[2fr_1fr] gap-1.5 rounded-lg border border-studio-border bg-studio-canvas/70 p-1.5">
              <div className="flex flex-col gap-1">
                <div className="h-2.5 rounded bg-studio-elevated" />
                <div className="h-2.5 rounded bg-studio-elevated" />
                <div className="h-2.5 rounded bg-studio-elevated" />
              </div>
              <div
                className={cn(
                  "rounded",
                  hoveredDock === "right" ? "bg-studio-accent" : "bg-studio-accent/45",
                )}
              />
            </div>
          </motion.div>

          {/* Bottom Dock Skeleton Zone */}
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{
              y: 0,
              opacity: 1,
              scale: hoveredDock === "bottom" ? 1.015 : 1,
            }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className={cn(
              "absolute right-64 bottom-4 left-64 flex h-32 flex-row items-center justify-center gap-4 rounded-2xl border-2 border-dashed px-6 text-left transition-colors xl:right-76 xl:left-76",
              hoveredDock === "bottom"
                ? "border-studio-accent bg-studio-accent/20 text-studio-text shadow-[0_0_32px_var(--nt-accent-soft)]"
                : "border-studio-border-strong bg-studio-surface/75 text-studio-muted",
            )}
          >
            <div
              className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border",
                hoveredDock === "bottom"
                  ? "border-studio-accent bg-studio-accent text-white"
                  : "border-studio-border bg-studio-elevated text-studio-muted",
              )}
            >
              <PanelBottom className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-extrabold tracking-tight text-studio-text">
                Dock Bottom Tray
              </p>
              <p className="mt-0.5 text-[11px] text-studio-muted">
                {currentDock === "bottom"
                  ? "Current default position"
                  : "Restore full-width pool below tiers"}
              </p>
            </div>
            {/* Mini skeleton wireframe */}
            <div className="ml-2 hidden h-14 w-24 flex-col gap-1.5 rounded-lg border border-studio-border bg-studio-canvas/70 p-1.5 xl:flex">
              <div className="flex flex-1 flex-col gap-1">
                <div className="h-2 rounded bg-studio-elevated" />
                <div className="h-2 rounded bg-studio-elevated" />
              </div>
              <div
                className={cn(
                  "h-4 rounded",
                  hoveredDock === "bottom" ? "bg-studio-accent" : "bg-studio-accent/45",
                )}
              />
            </div>
          </motion.div>

          {/* Floating Drag Ghost Pill following Pointer */}
          {pointer && (
            <div
              style={{
                transform: `translate3d(${pointer.x + 14}px, ${pointer.y - 18}px, 0)`,
              }}
              className="fixed top-0 left-0 z-50 flex items-center gap-2 rounded-xl border border-studio-accent bg-studio-surface/95 px-3 py-2 text-xs font-bold text-studio-text shadow-2xl backdrop-blur-md"
            >
              <GripHorizontal className="h-3.5 w-3.5 text-studio-accent" />
              <span>
                {hoveredDock
                  ? `Drop to dock ${hoveredDock === "left" ? "Left" : hoveredDock === "right" ? "Right" : "Bottom"}`
                  : "Drag to Left, Right, or Bottom edge"}
              </span>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
