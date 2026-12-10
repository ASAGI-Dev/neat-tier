import {
  autoUpdate,
  FloatingPortal,
  flip,
  offset,
  shift,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
} from "@floating-ui/react";
import {
  ChevronDown,
  CircleHelp,
  Compass,
  Download,
  FlaskConical,
  FolderKanban,
  Gamepad2,
  Moon,
  Paintbrush,
  Redo2,
  RotateCcw,
  Rows3,
  Shuffle,
  Sun,
  Swords,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { useState } from "react";
import type { BoardViewMode, TierProject } from "../types/tier";
import { cn } from "../utils/cn";

interface TopBarProps {
  project: TierProject;
  projectCount: number;
  canUndo: boolean;
  canRedo: boolean;
  sfxMuted: boolean;
  onRename: (title: string) => void;
  onOpenProjects: () => void;
  onOpenTheme: () => void;
  onOpenExport: () => void;
  onOpenDuel: () => void;
  onOpenElo: () => void;
  onOpenBlind: () => void;
  onOpenTasteLab: () => void;
  onOpenHelp: () => void;
  onChangeViewMode: (mode: BoardViewMode) => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleSfx: () => void;
  onToggleQuickTheme: () => void;
  onResetBoard: () => void;
  onExportJson: () => void;
  onImportJsonClick: () => void;
}

export function TopBar({
  project,
  projectCount,
  canUndo,
  canRedo,
  sfxMuted,
  onRename,
  onOpenProjects,
  onOpenTheme,
  onOpenExport,
  onOpenDuel,
  onOpenElo,
  onOpenBlind,
  onOpenTasteLab,
  onOpenHelp,
  onChangeViewMode,
  onUndo,
  onRedo,
  onToggleSfx,
  onToggleQuickTheme,
  onResetBoard,
  onExportJson,
  onImportJsonClick,
}: TopBarProps) {
  const [titleDraft, setTitleDraft] = useState<string | null>(null);
  const [playMenuOpen, setPlayMenuOpen] = useState(false);

  const { refs, floatingStyles, context } = useFloating({
    open: playMenuOpen,
    onOpenChange: setPlayMenuOpen,
    placement: "bottom-end",
    whileElementsMounted: autoUpdate,
    middleware: [offset(8), flip({ padding: 12 }), shift({ padding: 12 })],
  });

  const dismiss = useDismiss(context);
  const role = useRole(context, { role: "menu" });
  const { getReferenceProps, getFloatingProps } = useInteractions([dismiss, role]);

  const commitTitle = () => {
    if (titleDraft === null) return;
    const clean = titleDraft.trim() || "Untitled Tier List";
    setTitleDraft(null);
    if (clean !== project.title) {
      onRename(clean);
    }
  };

  const viewMode: BoardViewMode = project.settings.viewMode ?? "tiers";
  const hasRankedCards =
    viewMode === "compass"
      ? Object.keys(project.compassPositions ?? {}).length > 0
      : project.rows.some((r) => r.cardIds.length > 0);

  return (
    <header className="sticky top-0 z-30 border-b border-studio-border bg-studio-surface/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
        {/* Brand + Project Switcher + Inline Title */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex items-center gap-2">
            <img src="/favicon.svg" alt="NeatTier" className="h-7 w-7 rounded-lg shadow-xs" />
            <span className="hidden text-sm font-extrabold tracking-tight text-studio-text sm:inline">
              NeatTier
            </span>
          </div>

          <span className="text-studio-border-strong">/</span>

          <button
            type="button"
            onClick={onOpenProjects}
            title="Switch or create projects"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-2.5 text-xs font-semibold text-studio-text transition hover:border-studio-border-strong"
          >
            <FolderKanban className="h-3.5 w-3.5 text-studio-accent" />
            <span className="hidden md:inline">Projects</span>
            <span className="rounded bg-studio-surface px-1.5 py-0.5 font-mono text-[10px] text-studio-muted">
              {projectCount}
            </span>
          </button>

          <input
            type="text"
            value={titleDraft ?? project.title}
            maxLength={64}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.currentTarget.blur();
              }
              if (e.key === "Escape") {
                setTitleDraft(null);
                e.currentTarget.blur();
              }
            }}
            aria-label="Tier list title"
            className="h-8 min-w-[120px] max-w-[220px] rounded-lg border border-transparent bg-transparent px-2 text-sm font-bold text-studio-text outline-none transition hover:border-studio-border focus:border-studio-accent focus:bg-studio-elevated sm:max-w-[280px]"
          />
        </div>

        {/* Studio Action Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* 1D Tiers / 2D Compass View Toggle */}
          <div
            role="group"
            aria-label="Board view mode"
            className="flex items-center rounded-lg border border-studio-border bg-studio-elevated p-0.5"
          >
            <button
              type="button"
              onClick={() => onChangeViewMode("tiers")}
              aria-pressed={viewMode === "tiers"}
              title="Classic 1D Tier Rows"
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-semibold transition",
                viewMode === "tiers"
                  ? "bg-studio-surface text-studio-text shadow-xs"
                  : "text-studio-muted hover:text-studio-text",
              )}
            >
              <Rows3 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Tiers</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode("compass")}
              aria-pressed={viewMode === "compass"}
              title="2D Alignment Compass Matrix"
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-semibold transition",
                viewMode === "compass"
                  ? "bg-studio-surface text-studio-accent shadow-xs"
                  : "text-studio-muted hover:text-studio-text",
              )}
            >
              <Compass className="h-3.5 w-3.5" />
              <span className="hidden md:inline">2D</span>
            </button>
          </div>

          {/* Play Modes Menu (Duel Mode + Elo Arena + Blind Ranking + Taste Lab) */}
          <button
            ref={refs.setReference}
            {...getReferenceProps()}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPlayMenuOpen((v) => !v);
            }}
            title="Fun ranking modes: Duel Mode & Blind Ranking"
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition",
              playMenuOpen
                ? "border-studio-accent bg-studio-accent-soft text-studio-accent"
                : "border-studio-border bg-studio-elevated text-studio-text hover:border-studio-accent/60",
            )}
          >
            <Gamepad2 className="h-3.5 w-3.5 text-studio-accent" />
            <span>Play</span>
            <ChevronDown className="h-3 w-3 opacity-65" />
          </button>

          {playMenuOpen && (
            <FloatingPortal>
              <div
                ref={refs.setFloating}
                style={floatingStyles}
                {...getFloatingProps()}
                onClick={(e) => e.stopPropagation()}
                className="z-50 w-64 rounded-xl border border-studio-border-strong bg-studio-surface p-1.5 text-studio-text shadow-2xl"
              >
                <button
                  type="button"
                  onClick={() => {
                    setPlayMenuOpen(false);
                    onOpenDuel();
                  }}
                  className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-studio-elevated"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-studio-accent-soft text-studio-accent">
                    <Swords className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-studio-text">Duel Mode</div>
                    <div className="text-[11px] text-studio-muted">
                      1v1 Merge-Sort auto-ranker
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPlayMenuOpen(false);
                    onOpenElo();
                  }}
                  className="mt-0.5 flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-studio-elevated"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
                    <Zap className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-studio-text">Endless Elo Arena</div>
                    <div className="text-[11px] text-studio-muted">
                      Live Elo ladder, upsets &amp; streaks
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPlayMenuOpen(false);
                    onOpenBlind();
                  }}
                  className="mt-0.5 flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-studio-elevated"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
                    <Shuffle className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-studio-text">Blind Ranking</div>
                    <div className="text-[11px] text-studio-muted">
                      Mystery 3D flip-card deck
                    </div>
                  </div>
                </button>

                <div className="my-1.5 border-t border-studio-border" />

                <button
                  type="button"
                  onClick={() => {
                    setPlayMenuOpen(false);
                    onOpenTasteLab();
                  }}
                  className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-studio-elevated"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                    <FlaskConical className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-studio-text">Taste DNA Lab</div>
                    <div className="text-[11px] text-studio-muted">
                      ECharts trait radar, bars &amp; web
                    </div>
                  </div>
                </button>
              </div>
            </FloatingPortal>
          )}

          {/* Undo / Redo */}
          <div className="flex items-center rounded-lg border border-studio-border bg-studio-elevated p-0.5">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Undo (Ctrl+Z)"
              className="flex h-7 w-7 items-center justify-center rounded-md text-studio-text transition hover:bg-studio-surface disabled:opacity-30"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="Redo (Ctrl+Shift+Z)"
              className="flex h-7 w-7 items-center justify-center rounded-md text-studio-text transition hover:bg-studio-surface disabled:opacity-30"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Reset ranked cards to pool */}
          <button
            type="button"
            disabled={!hasRankedCards}
            onClick={onResetBoard}
            title="Reset all ranked cards back to pool"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-2.5 text-xs font-medium text-studio-text transition hover:border-studio-border-strong disabled:opacity-35"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Reset</span>
          </button>

          {/* Theme & Appearance */}
          <button
            type="button"
            onClick={onOpenTheme}
            title="Customize board theme & card styling"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-2.5 text-xs font-medium text-studio-text transition hover:border-studio-border-strong"
          >
            <Paintbrush className="h-3.5 w-3.5 text-studio-accent" />
            <span className="hidden lg:inline">Style</span>
          </button>

          {/* Quick Light/Dark Toggle */}
          <button
            type="button"
            onClick={onToggleQuickTheme}
            title="Toggle Dark / Light mode"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-studio-text transition hover:border-studio-border-strong"
          >
            {project.settings.themeMode === "light" ||
            project.settings.themeMode === "playful" ? (
              <Moon className="h-3.5 w-3.5" />
            ) : (
              <Sun className="h-3.5 w-3.5" />
            )}
          </button>

          {/* SFX Mute Toggle */}
          <button
            type="button"
            onClick={onToggleSfx}
            title={sfxMuted ? "Unmute UI SFX" : "Mute UI SFX"}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-lg border transition",
              sfxMuted
                ? "border-studio-border bg-studio-elevated text-studio-muted"
                : "border-studio-border bg-studio-elevated text-studio-text hover:border-studio-border-strong",
            )}
          >
            {sfxMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          {/* Shortcuts & Studio Guide */}
          <button
            type="button"
            onClick={onOpenHelp}
            title="Shortcuts & Studio Guide (?)"
            aria-label="Open Shortcuts and Studio Guide"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-studio-muted transition hover:border-studio-border-strong hover:text-studio-text"
          >
            <CircleHelp className="h-3.5 w-3.5" />
          </button>

          {/* JSON Backup Import / Export */}
          <div className="hidden items-center rounded-lg border border-studio-border bg-studio-elevated p-0.5 sm:flex">
            <button
              type="button"
              onClick={onImportJsonClick}
              title="Import .json backup"
              className="flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-studio-text transition hover:bg-studio-surface"
            >
              <Upload className="h-3.5 w-3.5 text-studio-muted" />
              <span className="hidden xl:inline">Import</span>
            </button>
            <button
              type="button"
              onClick={onExportJson}
              title="Export .json backup"
              className="flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-studio-text transition hover:bg-studio-surface"
            >
              <Download className="h-3.5 w-3.5 text-studio-muted" />
              <span className="hidden xl:inline">JSON</span>
            </button>
          </div>

          {/* Primary Export PNG CTA */}
          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-studio-accent px-3 text-xs font-semibold text-white shadow-xs transition hover:opacity-90"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export PNG</span>
          </button>
        </div>
      </div>
    </header>
  );
}
