import { move } from "@dnd-kit/helpers";
import { DragDropProvider, DragOverlay } from "@dnd-kit/react";
import { AlertTriangle, CheckCircle2, Loader2, PaintBucket, Plus, Sparkles, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  type ChangeEvent,
  lazy,
  type PointerEvent as ReactPointerEvent,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BlindRankModal } from "./components/BlindRankModal";
import { CardPool } from "./components/CardPool";
import { CompassBoard } from "./components/CompassBoard";
import { DockDropZonesOverlay } from "./components/DockDropZonesOverlay";
import { DuelModeModal } from "./components/DuelModeModal";
import { EditCardModal } from "./components/EditCardModal";
import { EloArenaModal } from "./components/EloArenaModal";
import { ExportModal } from "./components/ExportModal";
import { HelpModal } from "./components/HelpModal";
import { ProjectsModal } from "./components/ProjectsModal";
import { ThemeModal } from "./components/ThemeModal";
import { TierCardView } from "./components/TierCardItem";
import { TierRowItem } from "./components/TierRowItem";
import { TopBar } from "./components/TopBar";
import {
  COMPASS_CONTAINER_ID,
  createId,
  DEFAULT_COMPASS_LABELS,
  GRADIENT_PRESETS,
  POOL_CONTAINER_ID,
} from "./constants/presets";
import {
  getMeta,
  loadAllProjects,
  loadProjectById,
  requestPersistentStorage,
  resetDbConnection,
  saveProjectToDb,
  setMeta,
} from "./storage/db";
import { ingestImageFile } from "./storage/imageCache";
import { exportProjectToBackupJson, importProjectFromBackupJson } from "./storage/jsonBackup";
import { subscribeToSyncChannel } from "./storage/syncChannel";
import { useAppDispatch, useAppSelector, useAppStore } from "./store/hooks";
import { flushPendingPersistence } from "./store/persistenceMiddleware";
import {
  selectActiveProject,
  selectAllProjectsSorted,
  selectCanRedo,
  selectCanUndo,
  selectPoolDock,
  selectSaveError,
  selectSaveStatus,
  selectSearchQuery,
  selectSelectedCardId,
  selectSfxMuted,
} from "./store/selectors";
import {
  addCards,
  addRow,
  applyContainerOrder,
  applyRankedDistribution,
  clearCompassBoard,
  clearRow,
  commitPreDragSnapshot,
  createProject,
  deleteProject,
  duplicateProject,
  hydrateFromDb,
  importProject,
  moveCardToPool,
  moveRow,
  projectTiersToCompass,
  quickRankCard,
  redo,
  removeCard,
  removeCompassPosition,
  removeProjectFromTab,
  removeRow,
  renameProject,
  reorderRows,
  resetAllCardsToPool,
  setCompassPosition,
  setPoolDock,
  setSaveState,
  setSearchQuery,
  setSelectedCardId,
  switchProject,
  syncProjectFromTab,
  toggleCardTag,
  toggleSfxMuted,
  undo,
  updateCard,
  updateCompassLabels,
  updateRow,
  updateSettings,
} from "./store/tierSlice";
import type { PoolDockPosition, ProjectSnapshot, TierCard, TierProject } from "./types/tier";
import { cn } from "./utils/cn";
import { getReadableTextColor } from "./utils/color";
import { computeHoveredDock } from "./utils/dockGeometry";
import { downloadBlob } from "./utils/exportPng";
import { playSfx, setSfxMuted } from "./utils/sfx";
import { collectProjectTags } from "./utils/traitAnalytics";

const TasteLabModal = lazy(() => import("./components/TasteLabModal"));

function buildContainerMap(project: TierProject): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const row of project.rows) {
    map[row.id] = [...row.cardIds];
  }
  map[POOL_CONTAINER_ID] = [...project.poolCardIds];
  return map;
}

function containersEqual(a: Record<string, string[]>, b: Record<string, string[]>): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    const arrA = a[key];
    const arrB = b[key];
    if (!arrB || arrA.length !== arrB.length) return false;
    for (let i = 0; i < arrA.length; i++) {
      if (arrA[i] !== arrB[i]) return false;
    }
  }
  return true;
}

function captureSnapshot(project: TierProject): ProjectSnapshot {
  const cards: Record<string, TierCard> = {};
  for (const [id, c] of Object.entries(project.cards)) {
    cards[id] = {
      ...c,
      tags: c.tags ? [...c.tags] : undefined,
      stamps: c.stamps ? c.stamps.map((s) => ({ ...s })) : undefined,
    };
  }
  const compassPositions: NonNullable<ProjectSnapshot["compassPositions"]> = {};
  if (project.compassPositions) {
    for (const [id, pos] of Object.entries(project.compassPositions)) {
      compassPositions[id] = { x: pos.x, y: pos.y };
    }
  }
  return {
    rows: project.rows.map((r) => ({ ...r, cardIds: [...r.cardIds] })),
    poolCardIds: [...project.poolCardIds],
    cards,
    compassPositions,
  };
}

export default function App() {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const project = useAppSelector(selectActiveProject);
  const allProjects = useAppSelector(selectAllProjectsSorted);
  const canUndo = useAppSelector(selectCanUndo);
  const canRedo = useAppSelector(selectCanRedo);
  const sfxMuted = useAppSelector(selectSfxMuted);
  const poolDock = useAppSelector(selectPoolDock);
  const saveStatus = useAppSelector(selectSaveStatus);
  const saveError = useAppSelector(selectSaveError);
  const selectedCardId = useAppSelector(selectSelectedCardId);
  const searchQuery = useAppSelector(selectSearchQuery);

  const [projectsOpen, setProjectsOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [duelOpen, setDuelOpen] = useState(false);
  const [eloOpen, setEloOpen] = useState(false);
  const [blindOpen, setBlindOpen] = useState(false);
  const [tasteLabOpen, setTasteLabOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<TierCard | null>(null);
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>(null);
  const [paintTag, setPaintTag] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Drag-to-Dock state for relocating the Card Pool panel (Left / Right / Bottom)
  const [dockDrag, setDockDrag] = useState<{
    active: boolean;
    hovered: PoolDockPosition | null;
    pointer: { x: number; y: number } | null;
  }>({ active: false, hovered: null, pointer: null });

  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const compassPlaneRef = useRef<HTMLDivElement | null>(null);
  const lastDragPointRef = useRef<{ x: number; y: number } | null>(null);

  // Refs for smooth DnD without stale closures or undo spam
  const projectRef = useRef(project);
  useEffect(() => {
    projectRef.current = project;
  }, [project]);
  const liveContainersRef = useRef<Record<string, string[]>>({});
  const preDragContainersRef = useRef<Record<string, string[]> | null>(null);
  const preDragSnapshotRef = useRef<ProjectSnapshot | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Hydrate projects + preferences from IndexedDB on boot (with auto-retry & persistent storage)
  const hydrateStorage = useCallback(async () => {
    try {
      void requestPersistentStorage();
      const [savedProjects, savedActiveId, savedMuted, savedDock] = await Promise.all([
        loadAllProjects(),
        getMeta<string>("activeProjectId"),
        getMeta<boolean>("sfxMuted"),
        getMeta<PoolDockPosition>("poolDock"),
      ]);

      if (savedProjects.length === 0) {
        const seed = projectRef.current;
        await saveProjectToDb(seed);
        await setMeta("activeProjectId", seed.id);
      }

      dispatch(
        hydrateFromDb({
          projects: savedProjects,
          activeProjectId: savedActiveId,
          sfxMuted: savedMuted,
          poolDock: savedDock,
        }),
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not open IndexedDB storage";
      dispatch(setSaveState({ status: "error", error: msg }));
    }
  }, [dispatch]);

  useEffect(() => {
    void hydrateStorage();
  }, [hydrateStorage]);

  // Flush any pending IndexedDB writes immediately when leaving/hiding the tab
  useEffect(() => {
    const flushNow = () => {
      void flushPendingPersistence(store.getState, dispatch);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushNow();
      }
    };
    window.addEventListener("pagehide", flushNow);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", flushNow);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [store, dispatch]);

  // Keep multiple open NeatTier tabs in sync so an older tab never overwrites newer IndexedDB data
  useEffect(() => {
    return subscribeToSyncChannel((msg) => {
      if (msg.type === "project-deleted") {
        dispatch(removeProjectFromTab(msg.projectId));
        return;
      }
      if (msg.type === "project-saved") {
        const local = store.getState().tier.projects[msg.projectId];
        if (!local || msg.updatedAt > local.updatedAt) {
          void loadProjectById(msg.projectId).then((fresh) => {
            if (fresh) {
              dispatch(syncProjectFromTab(fresh));
            }
          });
        }
      }
    });
  }, [store, dispatch]);

  // Sync SFX mute state to audio utility
  useEffect(() => {
    setSfxMuted(sfxMuted);
  }, [sfxMuted]);

  // Sync theme classes on <html>
  useEffect(() => {
    if (!project) return;
    const root = document.documentElement;
    const mode = project.settings.themeMode;
    root.classList.toggle("dark", mode === "dark" || mode === "midnight");
    root.classList.toggle("theme-midnight", mode === "midnight");
    root.classList.toggle("theme-playful", mode === "playful");
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute(
        "content",
        mode === "light"
          ? "#f5f6f8"
          : mode === "playful"
            ? "#fff7ed"
            : mode === "midnight"
              ? "#080d1a"
              : "#0b0c10",
      );
    }
  }, [project]);

  // Upload helper for file picker, drag-drop, and clipboard paste
  const handleIngestImages = useCallback(
    async (files: Array<File | Blob>, sourceLabel?: string) => {
      const valid = files.filter((f) => f.type.startsWith("image/"));
      if (valid.length === 0) return;
      setIsUploading(true);
      try {
        const ingested = await Promise.all(
          valid.map((file, idx) =>
            ingestImageFile(file, sourceLabel ? `${sourceLabel} ${idx + 1}` : "Image"),
          ),
        );
        const now = Date.now();
        const newCards: TierCard[] = ingested.map((item, idx) => ({
          id: createId("card"),
          kind: "image",
          label: item.label,
          imageId: item.imageId,
          createdAt: now + idx,
        }));
        dispatch(addCards({ cards: newCards }));
        playSfx("pop");
        showToast(
          newCards.length === 1
            ? "Added 1 image to pool"
            : `Added ${newCards.length} images to pool`,
        );
      } catch {
        showToast("Failed to import one or more images");
      } finally {
        setIsUploading(false);
      }
    },
    [dispatch, showToast],
  );

  // Global Ctrl+V clipboard image paste
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) imageFiles.push(file);
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        void handleIngestImages(imageFiles, "Pasted");
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleIngestImages]);

  // Global keyboard shortcuts (Undo/Redo + Quick-Rank selected card)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      // Undo / Redo
      if ((e.ctrlKey || e.metaKey) && !isEditingInput) {
        const key = e.key.toLowerCase();
        if (key === "z" && !e.shiftKey) {
          e.preventDefault();
          dispatch(undo());
          playSfx("click");
          return;
        }
        if ((key === "z" && e.shiftKey) || key === "y") {
          e.preventDefault();
          dispatch(redo());
          playSfx("click");
          return;
        }
      }

      if (e.key === "?" && !isEditingInput && !duelOpen && !eloOpen && !blindOpen && !tasteLabOpen) {
        e.preventDefault();
        setHelpOpen((v) => !v);
        return;
      }

      if (e.key === "Escape" && paintTag) {
        setPaintTag(null);
        return;
      }

      if (
        isEditingInput ||
        duelOpen ||
        eloOpen ||
        blindOpen ||
        tasteLabOpen ||
        helpOpen ||
        !selectedCardId ||
        !project
      ) {
        return;
      }

      if (e.key === "Escape") {
        dispatch(setSelectedCardId(null));
        return;
      }

      if (e.key === "Backspace" || e.key === "0") {
        e.preventDefault();
        if (project.settings.viewMode === "compass") {
          dispatch(removeCompassPosition(selectedCardId));
        } else {
          dispatch(moveCardToPool(selectedCardId));
        }
        playSfx("drop");
        return;
      }

      if (e.key === "Delete") {
        e.preventDefault();
        dispatch(removeCard(selectedCardId));
        playSfx("delete");
        return;
      }

      if (project.settings.viewMode === "compass") return;

      // Numeric quick rank 1..9
      if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        const targetRow = project.rows[idx];
        if (targetRow) {
          e.preventDefault();
          dispatch(quickRankCard({ cardId: selectedCardId, targetRowId: targetRow.id }));
          playSfx("pop");
          showToast(`Moved to ${targetRow.label} tier`);
        }
        return;
      }

      // Letter quick rank matching row label (e.g., S, A, B, C, D)
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const lower = e.key.toLowerCase();
        const exactRow = project.rows.find((r) => r.label.trim().toLowerCase() === lower);
        const prefixRow =
          exactRow ?? project.rows.find((r) => r.label.trim().toLowerCase().startsWith(lower));
        if (prefixRow) {
          e.preventDefault();
          dispatch(quickRankCard({ cardId: selectedCardId, targetRowId: prefixRow.id }));
          playSfx("pop");
          showToast(`Moved to ${prefixRow.label} tier`);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    dispatch,
    project,
    selectedCardId,
    showToast,
    duelOpen,
    eloOpen,
    blindOpen,
    tasteLabOpen,
    helpOpen,
    paintTag,
  ]);

  // Reset local tag filter & paint mode whenever switching projects
  const clearLocalTagTools = useCallback(() => {
    setActiveTagFilter(null);
    setPaintTag(null);
  }, []);

  // JSON Backup export & import
  const handleExportJson = useCallback(async () => {
    if (!project) return;
    try {
      const json = await exportProjectToBackupJson(project);
      const blob = new Blob([json], { type: "application/json" });
      const slug =
        project.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "neattier";
      downloadBlob(blob, `${slug}.neattier.json`);
      playSfx("success");
      showToast("Exported .json backup");
    } catch {
      showToast("Failed to export backup");
    }
  }, [project, showToast]);

  const handleImportJsonFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const imported = await importProjectFromBackupJson(text);
      dispatch(importProject(imported));
      clearLocalTagTools();
      playSfx("success");
      showToast(`Imported “${imported.title}”`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Invalid backup JSON file");
    }
  };

  const handleChangeDock = useCallback(
    (nextDock: PoolDockPosition) => {
      if (nextDock === poolDock) return;
      dispatch(setPoolDock(nextDock));
      playSfx("drop");
      showToast(
        nextDock === "bottom"
          ? "Card Pool docked to Bottom"
          : nextDock === "left"
            ? "Card Pool docked to Left Sidebar"
            : "Card Pool docked to Right Sidebar",
      );
    },
    [dispatch, poolDock, showToast],
  );

  const handleStartDockDrag = useCallback(
    (startEvent: ReactPointerEvent<HTMLElement>) => {
      if (startEvent.button !== 0) return;
      startEvent.preventDefault();
      startEvent.stopPropagation();

      const startX = startEvent.clientX;
      const startY = startEvent.clientY;
      let started = false;
      let latestHovered: PoolDockPosition | null = null;

      const onMove = (e: PointerEvent) => {
        if (!started) {
          if (Math.hypot(e.clientX - startX, e.clientY - startY) < 6) return;
          started = true;
          playSfx("pick");
        }
        latestHovered = computeHoveredDock(
          e.clientX,
          e.clientY,
          window.innerWidth,
          window.innerHeight,
        );
        setDockDrag({
          active: true,
          hovered: latestHovered,
          pointer: { x: e.clientX, y: e.clientY },
        });
      };

      const cleanup = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("keydown", onEsc);
        setDockDrag({ active: false, hovered: null, pointer: null });
      };

      const onUp = () => {
        const target = latestHovered;
        cleanup();
        if (started && target) {
          handleChangeDock(target);
        }
      };

      const onCancel = () => {
        cleanup();
      };

      const onEsc = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          cleanup();
        }
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("keydown", onEsc);
    },
    [handleChangeDock],
  );

  const allProjectTags = useMemo(() => (project ? collectProjectTags(project) : []), [project]);

  // Auto-clear stale tag filter if that tag doesn't exist in the active project
  const effectiveTagFilter = useMemo(() => {
    if (!activeTagFilter) return null;
    const exists = allProjectTags.some(
      (t) => t.toLowerCase() === activeTagFilter.toLowerCase(),
    );
    return exists ? activeTagFilter : null;
  }, [activeTagFilter, allProjectTags]);

  const handleCardInteract = useCallback(
    (cardId: string) => {
      if (paintTag) {
        dispatch(toggleCardTag({ cardId, tag: paintTag }));
        playSfx("pop");
        return;
      }
      dispatch(setSelectedCardId(selectedCardId === cardId ? null : cardId));
      playSfx("click");
    },
    [dispatch, paintTag, selectedCardId],
  );

  // Board surface background styling
  const boardBg = useMemo(() => {
    if (!project) return { className: "", style: undefined };
    const { backgroundType, customBgColor, gradientPresetId } = project.settings;
    if (backgroundType === "dots") {
      return { className: "nt-bg-dots bg-studio-canvas", style: undefined };
    }
    if (backgroundType === "grid") {
      return { className: "nt-bg-grid bg-studio-canvas", style: undefined };
    }
    if (backgroundType === "gradient") {
      const preset =
        GRADIENT_PRESETS.find((g) => g.id === gradientPresetId) ?? GRADIENT_PRESETS[0];
      return { className: "", style: { background: preset.css } };
    }
    if (backgroundType === "custom") {
      return { className: "", style: { backgroundColor: customBgColor } };
    }
    return { className: "bg-studio-canvas", style: undefined };
  }, [project]);

  if (!project) return null;

  const viewMode = project.settings.viewMode ?? "tiers";
  const compassPositions = project.compassPositions ?? {};
  const compassLabels = project.compassLabels ?? DEFAULT_COMPASS_LABELS;
  const selectedCard = selectedCardId ? project.cards[selectedCardId] : null;
  const totalCardCount = Object.keys(project.cards).length;
  const rankedCardCount = totalCardCount - project.poolCardIds.length;
  const placedCompassCount = Object.keys(compassPositions).filter((id) =>
    Boolean(project.cards[id]),
  ).length;
  const displayedPoolCardIds =
    viewMode === "compass"
      ? Object.keys(project.cards).filter((id) => !compassPositions[id])
      : project.poolCardIds;

  return (
    <div
      className={cn("min-h-screen text-studio-text transition-colors duration-200", boardBg.className)}
      style={boardBg.style}
      onClick={() => {
        if (selectedCardId) dispatch(setSelectedCardId(null));
      }}
    >
      <input
        ref={jsonInputRef}
        type="file"
        accept="application/json,.json"
        onChange={(e) => void handleImportJsonFile(e)}
        className="hidden"
      />

      <TopBar
        project={project}
        projectCount={allProjects.length}
        canUndo={canUndo}
        canRedo={canRedo}
        sfxMuted={sfxMuted}
        onRename={(title) => dispatch(renameProject({ title }))}
        onOpenProjects={() => {
          playSfx("click");
          setProjectsOpen(true);
        }}
        onOpenTheme={() => {
          playSfx("click");
          setThemeOpen(true);
        }}
        onOpenExport={() => {
          playSfx("click");
          setExportOpen(true);
        }}
        onOpenDuel={() => {
          playSfx("click");
          setDuelOpen(true);
        }}
        onOpenElo={() => {
          playSfx("click");
          setEloOpen(true);
        }}
        onOpenBlind={() => {
          playSfx("click");
          setBlindOpen(true);
        }}
        onOpenTasteLab={() => {
          playSfx("click");
          setTasteLabOpen(true);
        }}
        onOpenHelp={() => {
          playSfx("click");
          setHelpOpen(true);
        }}
        onChangeViewMode={(mode) => {
          if (mode === viewMode) return;
          dispatch(updateSettings({ viewMode: mode }));
          playSfx("click");
        }}
        onUndo={() => {
          dispatch(undo());
          playSfx("click");
        }}
        onRedo={() => {
          dispatch(redo());
          playSfx("click");
        }}
        onToggleSfx={() => {
          const nextMuted = !sfxMuted;
          dispatch(toggleSfxMuted());
          setSfxMuted(nextMuted);
          if (!nextMuted) playSfx("pop");
        }}
        onToggleQuickTheme={() => {
          playSfx("click");
          dispatch(
            updateSettings({
              themeMode:
                project.settings.themeMode === "light" || project.settings.themeMode === "playful"
                  ? "dark"
                  : "light",
            }),
          );
        }}
        onResetBoard={() => {
          if (viewMode === "compass") {
            dispatch(clearCompassBoard());
            playSfx("delete");
            showToast("Cleared all cards from 2D Compass");
          } else {
            dispatch(resetAllCardsToPool());
            playSfx("delete");
            showToast("Returned all cards to pool");
          }
        }}
        onExportJson={() => void handleExportJson()}
        onImportJsonClick={() => jsonInputRef.current?.click()}
      />

      <main
        className={cn(
          "mx-auto flex flex-col gap-5 px-4 pt-5 pb-16 transition-[max-width] duration-200 sm:px-6",
          poolDock === "bottom" ? "max-w-7xl" : "max-w-[1520px]",
        )}
      >
        {/* Optional Board Title Header */}
        {project.settings.showBoardTitle && (
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-2xl font-extrabold tracking-tight text-studio-text sm:text-3xl">
                {project.title}
              </h1>
              <input
                type="text"
                value={project.description}
                maxLength={120}
                onChange={(e) =>
                  dispatch(renameProject({ title: project.title, description: e.target.value }))
                }
                placeholder="Add an optional subtitle or rules note..."
                className="mt-1 w-full max-w-xl bg-transparent text-xs font-medium text-studio-muted placeholder:text-studio-muted/50 outline-none focus:text-studio-text"
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-studio-muted">
              <span className="rounded-full border border-studio-border bg-studio-surface/80 px-2.5 py-1 font-mono text-[11px]">
                {viewMode === "compass"
                  ? `${placedCompassCount}/${totalCardCount} placed`
                  : `${rankedCardCount}/${totalCardCount} ranked`}
              </span>
            </div>
          </div>
        )}

        {/* Storage Error Recovery Banner (never fails silently!) */}
        {saveStatus === "error" && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>
                <strong>Local IndexedDB save issue:</strong> {saveError || "Connection interrupted"}
                . Export a <code>.json</code> backup to be safe, or retry reconnecting.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                resetDbConnection();
                const isHydrated = store.getState().tier.hydrated;
                if (!isHydrated) {
                  void hydrateStorage();
                } else {
                  void flushPendingPersistence(store.getState, dispatch, true);
                }
              }}
              className="rounded-lg bg-rose-500 px-3 py-1 text-[11px] font-bold text-white hover:brightness-105"
            >
              Retry Save
            </button>
          </div>
        )}

        {/* Tag Painter Banner when stamping traits across cards */}
        <AnimatePresence>
          {paintTag && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.14 }}
              onClick={(e) => e.stopPropagation()}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3.5 py-2 text-xs backdrop-blur-xs"
            >
              <div className="flex flex-wrap items-center gap-2">
                <PaintBucket className="h-3.5 w-3.5 text-emerald-400" />
                <span className="font-bold text-studio-text">
                  Tag Painter: #{paintTag}
                </span>
                <span className="text-studio-muted">
                  Click any card on the board or pool to toggle{" "}
                  <strong className="text-studio-text">#{paintTag}</strong> · Press{" "}
                  <kbd className="rounded border border-studio-border-strong bg-studio-surface px-1.5 py-0.5 font-mono text-[10px] text-studio-text">
                    Esc
                  </kbd>{" "}
                  when done
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPaintTag(null)}
                className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white hover:brightness-105"
              >
                Done Painting
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quick-Rank Keyboard Banner when a card is selected */}
        <AnimatePresence>
          {selectedCard && !paintTag && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.14 }}
              onClick={(e) => e.stopPropagation()}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-studio-accent/40 bg-studio-accent-soft px-3.5 py-2 text-xs backdrop-blur-xs"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-studio-accent" />
                <span className="font-semibold text-studio-text">
                  {viewMode === "compass" ? "Quick-Place" : "Quick-Rank"}: “
                  {selectedCard.cardTitle || selectedCard.label || "Image Card"}”
                </span>
                <span className="text-studio-muted">
                  {viewMode === "compass" ? (
                    <>
                      Click anywhere on the 2D Compass plane to place it ·{" "}
                      <kbd className="rounded border border-studio-border-strong bg-studio-surface px-1.5 py-0.5 font-mono text-[10px] text-studio-text">
                        Backspace
                      </kbd>{" "}
                      to unplace
                    </>
                  ) : (
                    <>
                      Click any tier row or press{" "}
                      <kbd className="rounded border border-studio-border-strong bg-studio-surface px-1.5 py-0.5 font-mono text-[10px] text-studio-text">
                        1–{Math.min(9, project.rows.length)}
                      </kbd>{" "}
                      / tier letter ·{" "}
                      <kbd className="rounded border border-studio-border-strong bg-studio-surface px-1.5 py-0.5 font-mono text-[10px] text-studio-text">
                        Backspace
                      </kbd>{" "}
                      to pool
                    </>
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => dispatch(setSelectedCardId(null))}
                className="flex h-6 w-6 items-center justify-center rounded-md text-studio-muted hover:bg-studio-surface hover:text-studio-text"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main DragDrop Studio Workspace */}
        <DragDropProvider
          onBeforeDragStart={(event) => {
            if (paintTag) event.preventDefault();
          }}
          onDragStart={(event) => {
            const source = event.operation.source;
            if (!source) return;
            playSfx("pick");
            if (source.type === "card") {
              lastDragPointRef.current =
                event.operation.shape?.current?.center ?? event.operation.position.current ?? null;
              const snapshot = captureSnapshot(projectRef.current);
              const containers = buildContainerMap(projectRef.current);
              preDragSnapshotRef.current = snapshot;
              preDragContainersRef.current = containers;
              liveContainersRef.current = containers;
            }
          }}
          onDragMove={(event) => {
            const source = event.operation.source;
            if (!source || source.type !== "card") return;
            const livePoint =
              event.operation.shape?.current?.center ?? event.operation.position.current;
            if (livePoint) {
              lastDragPointRef.current = { x: livePoint.x, y: livePoint.y };
            }
          }}
          onDragOver={(event) => {
            const source = event.operation.source;
            if (!source || source.type !== "card") return;
            if ((projectRef.current.settings.viewMode ?? "tiers") === "compass") return;
            const current = liveContainersRef.current;
            const next = move(current, event);
            if (!containersEqual(current, next)) {
              liveContainersRef.current = next;
              dispatch(applyContainerOrder(next));
            }
          }}
          onDragEnd={(event) => {
            const { source, target, canceled } = event.operation;
            if (!source) return;

            if (source.type === "row") {
              if (!canceled && target) {
                const srcRowId = String(source.id).replace(/^row-sort:/, "");
                const tgtRowId = String(target.id).replace(/^row-sort:/, "");
                const rows = projectRef.current.rows;
                const fromIndex = rows.findIndex((r) => r.id === srcRowId);
                const toIndex = rows.findIndex((r) => r.id === tgtRowId);
                if (fromIndex !== -1 && toIndex !== -1 && fromIndex !== toIndex) {
                  dispatch(reorderRows({ fromIndex, toIndex }));
                  playSfx("drop");
                }
              }
              return;
            }

            if (source.type === "card") {
              if ((projectRef.current.settings.viewMode ?? "tiers") === "compass") {
                const planeEl = compassPlaneRef.current;
                const nativeEvt = event.nativeEvent;
                const nativePointer =
                  nativeEvt && "clientX" in nativeEvt && typeof nativeEvt.clientX === "number"
                    ? {
                        x: nativeEvt.clientX,
                        y: (nativeEvt as PointerEvent).clientY,
                      }
                    : null;
                // Prefer dragged card center from dnd-kit, falling back to exact release pointer
                const dropPoint =
                  event.operation.shape?.current?.center ??
                  nativePointer ??
                  event.operation.position.current ??
                  lastDragPointRef.current;

                if (!canceled && planeEl && dropPoint) {
                  const rect = planeEl.getBoundingClientRect();
                  const isInsidePlane =
                    dropPoint.x >= rect.left &&
                    dropPoint.x <= rect.right &&
                    dropPoint.y >= rect.top &&
                    dropPoint.y <= rect.bottom;
                  const droppedOnCompass =
                    (target && String(target.id) === COMPASS_CONTAINER_ID) || isInsidePlane;

                  if (droppedOnCompass && rect.width > 0 && rect.height > 0) {
                    const x = (dropPoint.x - rect.left) / rect.width;
                    const y = (dropPoint.y - rect.top) / rect.height;
                    dispatch(setCompassPosition({ cardId: String(source.id), x, y }));
                    playSfx("drop");
                  }
                }
                lastDragPointRef.current = null;
                preDragContainersRef.current = null;
                preDragSnapshotRef.current = null;
                return;
              }

              if (canceled && preDragContainersRef.current) {
                dispatch(applyContainerOrder(preDragContainersRef.current));
              } else {
                const current = liveContainersRef.current;
                const finalContainers = move(current, event);
                if (!containersEqual(current, finalContainers)) {
                  liveContainersRef.current = finalContainers;
                  dispatch(applyContainerOrder(finalContainers));
                }
                if (
                  preDragContainersRef.current &&
                  preDragSnapshotRef.current &&
                  !containersEqual(preDragContainersRef.current, finalContainers)
                ) {
                  dispatch(commitPreDragSnapshot(preDragSnapshotRef.current));
                  playSfx("drop");
                }
              }
              preDragContainersRef.current = null;
              preDragSnapshotRef.current = null;
            }
          }}
        >
          <div
            className={cn(
              "grid gap-5",
              poolDock === "left"
                ? "grid-cols-1 lg:grid-cols-[356px_minmax(0,1fr)] lg:items-start"
                : poolDock === "right"
                  ? "grid-cols-1 lg:grid-cols-[minmax(0,1fr)_356px] lg:items-start"
                  : "grid-cols-1",
            )}
          >
            {/* Primary Board: Classic 1D Tier Rows OR 2D Alignment Compass */}
            {viewMode === "compass" ? (
              <div className={cn("min-w-0", poolDock === "left" && "lg:order-2")}>
                <CompassBoard
                  planeRef={compassPlaneRef}
                  cardsById={project.cards}
                  positions={compassPositions}
                  labels={compassLabels}
                  settings={project.settings}
                  hasRankedTiers={rankedCardCount > 0}
                  selectedCardId={selectedCardId}
                  paintTag={paintTag}
                  onMoveCard={(cardId, x, y) => {
                    dispatch(setCompassPosition({ cardId, x, y }));
                    playSfx("drop");
                  }}
                  onRemoveFromCompass={(cardId) => {
                    dispatch(removeCompassPosition(cardId));
                    playSfx("drop");
                  }}
                  onSelectCard={handleCardInteract}
                  onEditCard={(card) => setEditingCard(card)}
                  onDeleteCard={(cardId) => {
                    dispatch(removeCard(cardId));
                    playSfx("delete");
                  }}
                  onUpdateLabels={(patch) => {
                    dispatch(updateCompassLabels(patch));
                  }}
                  onProjectFromTiers={() => {
                    dispatch(projectTiersToCompass());
                    playSfx("pop");
                    showToast("Projected S–D tier cards onto 2D Compass");
                  }}
                  onClearCompass={() => {
                    dispatch(clearCompassBoard());
                    playSfx("delete");
                    showToast("Cleared 2D Compass plane");
                  }}
                  onPlaceSelectedAt={(x, y) => {
                    if (!selectedCardId) return;
                    dispatch(setCompassPosition({ cardId: selectedCardId, x, y }));
                    dispatch(setSelectedCardId(null));
                    playSfx("drop");
                  }}
                />
              </div>
            ) : (
              <section
                aria-label="Tier rows board"
                className={cn(
                  "flex min-w-0 flex-col gap-2 rounded-2xl border border-studio-border bg-studio-surface/65 p-2.5 shadow-sm backdrop-blur-xs",
                  poolDock === "left" && "lg:order-2",
                )}
              >
                {project.rows.map((row, idx) => (
                  <TierRowItem
                    key={row.id}
                    row={row}
                    rowIndex={idx}
                    totalRows={project.rows.length}
                    cardsById={project.cards}
                    settings={project.settings}
                    selectedCardId={selectedCardId}
                    paintTag={paintTag}
                    onSelectCard={handleCardInteract}
                    onEditCard={(card) => setEditingCard(card)}
                    onReturnCardToPool={(cardId) => {
                      dispatch(moveCardToPool(cardId));
                      playSfx("drop");
                    }}
                    onDeleteCard={(cardId) => {
                      dispatch(removeCard(cardId));
                      playSfx("delete");
                    }}
                    onUpdateRow={(rowId, patch) => {
                      dispatch(updateRow({ rowId, ...patch }));
                      playSfx("click");
                    }}
                    onMoveRow={(rowId, direction) => {
                      dispatch(moveRow({ rowId, direction }));
                      playSfx("click");
                    }}
                    onClearRow={(rowId) => {
                      dispatch(clearRow(rowId));
                      playSfx("delete");
                      showToast("Returned row cards to pool");
                    }}
                    onRemoveRow={(rowId) => {
                      dispatch(removeRow(rowId));
                      playSfx("delete");
                    }}
                    onAddRowBelow={(afterRowId) => {
                      dispatch(addRow({ afterRowId }));
                      playSfx("pop");
                    }}
                    onQuickDropSelected={(rowId) => {
                      if (!selectedCardId) return;
                      dispatch(quickRankCard({ cardId: selectedCardId, targetRowId: rowId }));
                      playSfx("pop");
                    }}
                  />
                ))}

                <button
                  type="button"
                  onClick={() => {
                    dispatch(addRow());
                    playSfx("pop");
                  }}
                  className="mt-1 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-studio-border-strong bg-studio-elevated/35 text-xs font-semibold text-studio-muted transition hover:border-studio-accent hover:bg-studio-accent-soft hover:text-studio-accent"
                >
                  <Plus className="h-4 w-4" />
                  Add Tier Row
                </button>
              </section>
            )}

            {/* Dockable Card Pool */}
            <div className={cn("min-w-0", poolDock === "left" && "lg:order-1")}>
              <CardPool
                poolCardIds={displayedPoolCardIds}
                cardsById={project.cards}
                settings={project.settings}
                searchQuery={searchQuery}
                selectedCardId={selectedCardId}
                allProjectTags={allProjectTags}
                activeTagFilter={effectiveTagFilter}
                paintTag={paintTag}
                isUploading={isUploading}
                dock={poolDock}
                isDockDragging={dockDrag.active}
                onChangeDock={handleChangeDock}
                onStartDockDrag={handleStartDockDrag}
                onSearchChange={(q) => dispatch(setSearchQuery(q))}
                onTagFilterChange={(tag) => {
                  setActiveTagFilter(tag);
                  playSfx("click");
                }}
                onPaintTagChange={(tag) => {
                  setPaintTag(tag);
                  if (tag) {
                    dispatch(setSelectedCardId(null));
                    playSfx("pop");
                  } else {
                    playSfx("click");
                  }
                }}
                onUploadFiles={(files) => void handleIngestImages(files)}
                onAddTextCard={(label, accentColor) => {
                  dispatch(
                    addCards({
                      cards: [
                        {
                          id: createId("card"),
                          kind: "text",
                          label,
                          accentColor,
                          createdAt: Date.now(),
                        },
                      ],
                    }),
                  );
                  playSfx("pop");
                }}
                onUpdateSettings={(patch) => {
                  dispatch(updateSettings(patch));
                  playSfx("click");
                }}
                onSelectCard={handleCardInteract}
                onEditCard={(card) => setEditingCard(card)}
                onDeleteCard={(cardId) => {
                  dispatch(removeCard(cardId));
                  playSfx("delete");
                }}
              />
            </div>
          </div>

          {/* Tactile Drag Overlay */}
          <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}>
            {(source) => {
              if (source.type === "card") {
                const card = project.cards[String(source.id)];
                if (!card) return null;
                return <TierCardView card={card} settings={project.settings} isOverlay />;
              }
              if (source.type === "row") {
                const rowId = String(source.id).replace(/^row-sort:/, "");
                const row = project.rows.find((r) => r.id === rowId);
                if (!row) return null;
                return (
                  <div className="flex items-center gap-3 rounded-xl border border-studio-accent bg-studio-surface px-4 py-2.5 shadow-2xl">
                    <span
                      className="flex h-8 min-w-10 items-center justify-center rounded-lg px-2 text-sm font-extrabold"
                      style={{
                        backgroundColor: row.color,
                        color: getReadableTextColor(row.color),
                      }}
                    >
                      {row.label}
                    </span>
                    <span className="text-xs font-semibold text-studio-text">
                      Moving tier row ({row.cardIds.length} cards)
                    </span>
                  </div>
                );
              }
              return null;
            }}
          </DragOverlay>
        </DragDropProvider>

        {/* Minimal Footer */}
        <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-studio-border pt-4 text-[11px] text-studio-muted">
          <span>
            <strong className="font-semibold text-studio-text">NeatTier</strong> · Open-source,
            ad-free, 100% client-side by ASAGI-Dev
          </span>
          <span className="inline-flex items-center gap-1.5">
            {saveStatus === "saving" ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin text-amber-400" />
                <span>Saving to IndexedDB…</span>
              </>
            ) : saveStatus === "error" ? (
              <>
                <AlertTriangle className="h-3 w-3 text-rose-400" />
                <span className="text-rose-400">Save error — check storage or export JSON</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                <span>Auto-saved locally in IndexedDB · Zero backend uploads</span>
              </>
            )}
          </span>
        </footer>
      </main>

      {/* Modals */}
      <ProjectsModal
        open={projectsOpen}
        onClose={() => setProjectsOpen(false)}
        projects={allProjects}
        activeProjectId={project.id}
        onSwitch={(id) => {
          dispatch(switchProject(id));
          clearLocalTagTools();
          playSfx("click");
        }}
        onCreate={(templateId, title) => {
          dispatch(createProject({ templateId, title }));
          clearLocalTagTools();
          playSfx("pop");
          showToast(`Created “${title}”`);
        }}
        onDuplicate={(id) => {
          dispatch(duplicateProject(id));
          clearLocalTagTools();
          playSfx("pop");
          showToast("Duplicated project");
        }}
        onDelete={(id) => {
          dispatch(deleteProject(id));
          clearLocalTagTools();
          playSfx("delete");
          showToast("Deleted project");
        }}
        onImportJson={() => jsonInputRef.current?.click()}
      />

      <ThemeModal
        open={themeOpen}
        onClose={() => setThemeOpen(false)}
        settings={project.settings}
        onUpdate={(patch) => {
          dispatch(updateSettings(patch));
          playSfx("click");
        }}
      />

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        project={project}
        onExportJson={() => void handleExportJson()}
      />

      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />

      <EditCardModal
        card={editingCard}
        settings={project.settings}
        existingTags={allProjectTags}
        onClose={() => setEditingCard(null)}
        onSave={(cardId, patch) => {
          dispatch(updateCard({ cardId, ...patch }));
          playSfx("click");
        }}
      />

      {tasteLabOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs">
              <div className="flex items-center gap-2.5 rounded-2xl border border-studio-border-strong bg-studio-surface px-5 py-3.5 text-xs font-semibold text-studio-text shadow-2xl">
                <Loader2 className="h-4 w-4 animate-spin text-studio-accent" />
                Loading Taste DNA Lab (ECharts)…
              </div>
            </div>
          }
        >
          <TasteLabModal
            open={tasteLabOpen}
            onClose={() => setTasteLabOpen(false)}
            project={project}
            onStartTagPainter={(suggestedTag) => {
              setPaintTag(suggestedTag);
              dispatch(setSelectedCardId(null));
              playSfx("pop");
              showToast(`Tag Painter active: click cards to stamp #${suggestedTag}`);
            }}
          />
        </Suspense>
      )}

      <DuelModeModal
        open={duelOpen}
        onClose={() => setDuelOpen(false)}
        project={project}
        onApplyDistribution={(distribution, replaceRows) => {
          dispatch(applyRankedDistribution({ distribution, replaceRows }));
          playSfx("success");
          showToast("Applied Duel Mode ranking to board!");
        }}
      />

      <EloArenaModal
        open={eloOpen}
        onClose={() => setEloOpen(false)}
        project={project}
        onApplyDistribution={(distribution, replaceRows) => {
          dispatch(applyRankedDistribution({ distribution, replaceRows }));
          if (viewMode === "compass") {
            dispatch(updateSettings({ viewMode: "tiers" }));
          }
          playSfx("success");
          showToast("Applied Endless Elo standings to board!");
        }}
      />

      <BlindRankModal
        open={blindOpen}
        onClose={() => setBlindOpen(false)}
        project={project}
        onResetBoard={() => dispatch(resetAllCardsToPool())}
        onPlaceCardInRow={(cardId, targetRowId) =>
          dispatch(quickRankCard({ cardId, targetRowId }))
        }
        onOpenExport={() => setExportOpen(true)}
      />

      {/* Drag-to-Dock Skeleton Dropzones Overlay */}
      <DockDropZonesOverlay
        active={dockDrag.active}
        currentDock={poolDock}
        hoveredDock={dockDrag.hovered}
        pointer={dockDrag.pointer}
      />

      {/* Floating Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className="fixed right-5 bottom-5 z-50 rounded-xl border border-studio-border-strong bg-studio-surface/95 px-4 py-2.5 text-xs font-semibold text-studio-text shadow-2xl backdrop-blur-md"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
