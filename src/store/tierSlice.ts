import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import {
  createId,
  createProjectFromTemplate,
  DEFAULT_COMPASS_LABELS,
  POOL_CONTAINER_ID,
  TIER_COLOR_SWATCHES,
} from "../constants/presets";
import type {
  BoardSettings,
  CardStamp,
  CompassAxisLabels,
  CompassPosition,
  PoolDockPosition,
  ProjectSnapshot,
  TierCard,
  TierProject,
  TierRow,
} from "../types/tier";

const MAX_HISTORY = 40;

export type SaveStatus = "loading" | "saving" | "saved" | "error";

export interface TierState {
  projects: Record<string, TierProject>;
  activeProjectId: string;
  hydrated: boolean;
  saveStatus: SaveStatus;
  saveError: string | null;
  lastSavedAt: number | null;
  sfxMuted: boolean;
  poolDock: PoolDockPosition;
  selectedCardId: string | null;
  searchQuery: string;
  history: Record<string, { past: ProjectSnapshot[]; future: ProjectSnapshot[] }>;
}

function makeSnapshot(project: TierProject): ProjectSnapshot {
  const cards: Record<string, TierCard> = {};
  for (const [id, c] of Object.entries(project.cards)) {
    cards[id] = {
      ...c,
      tags: c.tags ? [...c.tags] : undefined,
      stamps: c.stamps ? c.stamps.map((s) => ({ ...s })) : undefined,
    };
  }
  const compassPositions: Record<string, CompassPosition> = {};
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

function normalizeStamps(raw: CardStamp[] | undefined): CardStamp[] | undefined {
  if (!raw || raw.length === 0) return undefined;
  const clean: CardStamp[] = [];
  for (const s of raw) {
    const symbol = s.symbol.trim().slice(0, 8);
    if (!symbol) continue;
    clean.push({
      id: s.id || createId("st"),
      symbol,
      x: Math.min(1.14, Math.max(-0.14, s.x)),
      y: Math.min(1.14, Math.max(-0.14, s.y)),
      rotation: Math.min(28, Math.max(-28, Math.round(s.rotation))),
      bgColor: s.bgColor || undefined,
    });
    if (clean.length >= 5) break;
  }
  return clean.length > 0 ? clean : undefined;
}

function normalizeTags(raw: string[] | undefined): string[] | undefined {
  if (!raw || raw.length === 0) return undefined;
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of raw) {
    const trimmed = item.trim().replace(/\s+/g, " ").slice(0, 24);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push(trimmed);
    if (clean.length >= 8) break;
  }
  return clean.length > 0 ? clean : undefined;
}

function pushUndoSnapshot(state: TierState, project: TierProject, explicit?: ProjectSnapshot) {
  const bucket = state.history[project.id] ?? { past: [], future: [] };
  bucket.past.push(explicit ?? makeSnapshot(project));
  if (bucket.past.length > MAX_HISTORY) {
    bucket.past.shift();
  }
  bucket.future = [];
  state.history[project.id] = bucket;
}

function touchProject(project: TierProject) {
  project.updatedAt = Date.now();
}

const initialProject = createProjectFromTemplate("classic-sd", "My Tier List", true);

const initialState: TierState = {
  projects: { [initialProject.id]: initialProject },
  activeProjectId: initialProject.id,
  hydrated: false,
  saveStatus: "loading",
  saveError: null,
  lastSavedAt: null,
  sfxMuted: false,
  poolDock: "bottom",
  selectedCardId: null,
  searchQuery: "",
  history: {},
};

const tierSlice = createSlice({
  name: "tier",
  initialState,
  reducers: {
    hydrateFromDb(
      state,
      action: PayloadAction<{
        projects: TierProject[];
        activeProjectId?: string;
        sfxMuted?: boolean;
        poolDock?: PoolDockPosition;
      }>,
    ) {
      const { projects, activeProjectId, sfxMuted, poolDock } = action.payload;
      if (projects.length > 0) {
        const map: Record<string, TierProject> = {};
        for (const proj of projects) {
          map[proj.id] = proj;
        }
        state.projects = map;
        state.activeProjectId =
          activeProjectId && map[activeProjectId] ? activeProjectId : projects[0].id;
      }
      if (typeof sfxMuted === "boolean") {
        state.sfxMuted = sfxMuted;
      }
      if (poolDock === "bottom" || poolDock === "left" || poolDock === "right") {
        state.poolDock = poolDock;
      }
      state.hydrated = true;
      state.saveStatus = "saved";
      state.saveError = null;
      state.lastSavedAt = Date.now();
    },

    setSaveState(
      state,
      action: PayloadAction<{
        status: SaveStatus;
        error?: string | null;
        lastSavedAt?: number | null;
      }>,
    ) {
      state.saveStatus = action.payload.status;
      if (action.payload.error !== undefined) {
        state.saveError = action.payload.error;
      }
      if (action.payload.lastSavedAt !== undefined) {
        state.lastSavedAt = action.payload.lastSavedAt;
      }
    },

    /**
     * Merges a newer project version saved by another browser tab so stale tabs
     * never overwrite recent edits.
     */
    syncProjectFromTab(state, action: PayloadAction<TierProject>) {
      const incoming = action.payload;
      const existing = state.projects[incoming.id];
      if (!existing || incoming.updatedAt > existing.updatedAt) {
        state.projects[incoming.id] = incoming;
      }
    },

    removeProjectFromTab(state, action: PayloadAction<string>) {
      const targetId = action.payload;
      if (!state.projects[targetId]) return;
      delete state.projects[targetId];
      delete state.history[targetId];
      const remaining = Object.values(state.projects).sort((a, b) => b.updatedAt - a.updatedAt);
      if (remaining.length === 0) {
        const fresh = createProjectFromTemplate("classic-sd", "My Tier List", false);
        state.projects[fresh.id] = fresh;
        state.activeProjectId = fresh.id;
      } else if (state.activeProjectId === targetId) {
        state.activeProjectId = remaining[0].id;
      }
    },

    createProject(
      state,
      action: PayloadAction<{ templateId: string; title: string; seedDemoCards?: boolean }>,
    ) {
      const proj = createProjectFromTemplate(
        action.payload.templateId,
        action.payload.title.trim() || "Untitled Tier List",
        action.payload.seedDemoCards ?? false,
      );
      state.projects[proj.id] = proj;
      state.activeProjectId = proj.id;
      state.selectedCardId = null;
      state.searchQuery = "";
    },

    switchProject(state, action: PayloadAction<string>) {
      if (state.projects[action.payload]) {
        state.activeProjectId = action.payload;
        state.selectedCardId = null;
        state.searchQuery = "";
      }
    },

    duplicateProject(state, action: PayloadAction<string>) {
      const source = state.projects[action.payload];
      if (!source) return;
      const now = Date.now();
      const snapshot = makeSnapshot(source);
      const clone: TierProject = {
        ...snapshot,
        id: createId("proj"),
        title: `${source.title} (Copy)`,
        description: source.description,
        compassLabels: { ...(source.compassLabels ?? DEFAULT_COMPASS_LABELS) },
        settings: { ...source.settings },
        createdAt: now,
        updatedAt: now,
      };
      state.projects[clone.id] = clone;
      state.activeProjectId = clone.id;
      state.selectedCardId = null;
    },

    deleteProject(state, action: PayloadAction<string>) {
      const targetId = action.payload;
      if (!state.projects[targetId]) return;
      delete state.projects[targetId];
      delete state.history[targetId];

      const remaining = Object.values(state.projects).sort((a, b) => b.updatedAt - a.updatedAt);
      if (remaining.length === 0) {
        const fresh = createProjectFromTemplate("classic-sd", "My Tier List", false);
        state.projects[fresh.id] = fresh;
        state.activeProjectId = fresh.id;
      } else if (state.activeProjectId === targetId) {
        state.activeProjectId = remaining[0].id;
      }
      state.selectedCardId = null;
    },

    importProject(state, action: PayloadAction<TierProject>) {
      const proj = action.payload;
      state.projects[proj.id] = proj;
      state.activeProjectId = proj.id;
      state.selectedCardId = null;
      state.searchQuery = "";
    },

    renameProject(state, action: PayloadAction<{ title: string; description?: string }>) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      project.title = action.payload.title;
      if (action.payload.description !== undefined) {
        project.description = action.payload.description;
      }
      touchProject(project);
    },

    updateSettings(state, action: PayloadAction<Partial<BoardSettings>>) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      project.settings = { ...project.settings, ...action.payload };
      touchProject(project);
    },

    // --- Row Actions ---
    addRow(state, action: PayloadAction<{ label?: string; color?: string; afterRowId?: string } | undefined>) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      pushUndoSnapshot(state, project);
      const nextColor =
        action.payload?.color ??
        TIER_COLOR_SWATCHES[project.rows.length % TIER_COLOR_SWATCHES.length];
      const defaultLabels = ["S", "A", "B", "C", "D", "E", "F", "G"];
      const nextLabel =
        action.payload?.label ??
        defaultLabels[project.rows.length] ??
        `T${project.rows.length + 1}`;
      const newRow: TierRow = {
        id: createId("row"),
        label: nextLabel,
        color: nextColor,
        cardIds: [],
      };
      if (action.payload?.afterRowId) {
        const idx = project.rows.findIndex((r) => r.id === action.payload?.afterRowId);
        if (idx !== -1) {
          project.rows.splice(idx + 1, 0, newRow);
        } else {
          project.rows.push(newRow);
        }
      } else {
        project.rows.push(newRow);
      }
      touchProject(project);
    },

    updateRow(state, action: PayloadAction<{ rowId: string; label?: string; color?: string }>) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      const row = project.rows.find((r) => r.id === action.payload.rowId);
      if (!row) return;
      pushUndoSnapshot(state, project);
      if (action.payload.label !== undefined) row.label = action.payload.label;
      if (action.payload.color !== undefined) row.color = action.payload.color;
      touchProject(project);
    },

    removeRow(state, action: PayloadAction<string>) {
      const project = state.projects[state.activeProjectId];
      if (!project || project.rows.length <= 1) return;
      const idx = project.rows.findIndex((r) => r.id === action.payload);
      if (idx === -1) return;
      pushUndoSnapshot(state, project);
      const [removed] = project.rows.splice(idx, 1);
      if (removed.cardIds.length > 0) {
        project.poolCardIds.push(...removed.cardIds);
      }
      touchProject(project);
    },

    moveRow(state, action: PayloadAction<{ rowId: string; direction: "up" | "down" }>) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      const idx = project.rows.findIndex((r) => r.id === action.payload.rowId);
      if (idx === -1) return;
      const targetIdx = action.payload.direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= project.rows.length) return;
      pushUndoSnapshot(state, project);
      const [moved] = project.rows.splice(idx, 1);
      project.rows.splice(targetIdx, 0, moved);
      touchProject(project);
    },

    reorderRows(state, action: PayloadAction<{ fromIndex: number; toIndex: number }>) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      const { fromIndex, toIndex } = action.payload;
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= project.rows.length ||
        toIndex >= project.rows.length
      ) {
        return;
      }
      pushUndoSnapshot(state, project);
      const [moved] = project.rows.splice(fromIndex, 1);
      project.rows.splice(toIndex, 0, moved);
      touchProject(project);
    },

    clearRow(state, action: PayloadAction<string>) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      const row = project.rows.find((r) => r.id === action.payload);
      if (!row || row.cardIds.length === 0) return;
      pushUndoSnapshot(state, project);
      project.poolCardIds.push(...row.cardIds);
      row.cardIds = [];
      touchProject(project);
    },

    resetAllCardsToPool(state) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      const hasAny = project.rows.some((r) => r.cardIds.length > 0);
      if (!hasAny) return;
      pushUndoSnapshot(state, project);
      for (const row of project.rows) {
        if (row.cardIds.length > 0) {
          project.poolCardIds.push(...row.cardIds);
          row.cardIds = [];
        }
      }
      touchProject(project);
    },

    // --- Card Actions ---
    addCards(state, action: PayloadAction<{ cards: TierCard[]; targetRowId?: string }>) {
      const project = state.projects[state.activeProjectId];
      if (!project || action.payload.cards.length === 0) return;
      pushUndoSnapshot(state, project);
      const targetRow = action.payload.targetRowId
        ? project.rows.find((r) => r.id === action.payload.targetRowId)
        : undefined;
      for (const card of action.payload.cards) {
        project.cards[card.id] = card;
        if (targetRow) {
          targetRow.cardIds.push(card.id);
        } else {
          project.poolCardIds.push(card.id);
        }
      }
      touchProject(project);
    },

    updateCard(
      state,
      action: PayloadAction<{
        cardId: string;
        label?: string;
        cardTitle?: string;
        tags?: string[];
        stamps?: CardStamp[];
        accentColor?: string;
      }>,
    ) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      const card = project.cards[action.payload.cardId];
      if (!card) return;
      pushUndoSnapshot(state, project);
      if (action.payload.label !== undefined) card.label = action.payload.label;
      if (action.payload.cardTitle !== undefined) {
        card.cardTitle = action.payload.cardTitle || undefined;
      }
      if (action.payload.tags !== undefined) {
        card.tags = normalizeTags(action.payload.tags);
      }
      if (action.payload.stamps !== undefined) {
        card.stamps = normalizeStamps(action.payload.stamps);
      }
      if (action.payload.accentColor !== undefined) {
        card.accentColor = action.payload.accentColor || undefined;
      }
      touchProject(project);
    },

    toggleCardTag(state, action: PayloadAction<{ cardId: string; tag: string }>) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      const card = project.cards[action.payload.cardId];
      const cleanTag = action.payload.tag.trim().replace(/\s+/g, " ").slice(0, 24);
      if (!card || !cleanTag) return;

      pushUndoSnapshot(state, project);
      const current = card.tags ?? [];
      const lower = cleanTag.toLowerCase();
      const exists = current.some((t) => t.toLowerCase() === lower);
      const next = exists
        ? current.filter((t) => t.toLowerCase() !== lower)
        : [...current, cleanTag];
      card.tags = normalizeTags(next);
      touchProject(project);
    },

    removeCard(state, action: PayloadAction<string>) {
      const project = state.projects[state.activeProjectId];
      if (!project || !project.cards[action.payload]) return;
      pushUndoSnapshot(state, project);
      const cardId = action.payload;
      delete project.cards[cardId];
      if (project.compassPositions) {
        delete project.compassPositions[cardId];
      }
      project.poolCardIds = project.poolCardIds.filter((id) => id !== cardId);
      for (const row of project.rows) {
        row.cardIds = row.cardIds.filter((id) => id !== cardId);
      }
      if (state.selectedCardId === cardId) {
        state.selectedCardId = null;
      }
      touchProject(project);
    },

    quickRankCard(state, action: PayloadAction<{ cardId: string; targetRowId: string }>) {
      const project = state.projects[state.activeProjectId];
      if (!project || !project.cards[action.payload.cardId]) return;
      const { cardId, targetRowId } = action.payload;
      const targetRow = project.rows.find((r) => r.id === targetRowId);
      if (!targetRow) return;
      if (targetRow.cardIds.includes(cardId)) return;

      pushUndoSnapshot(state, project);
      project.poolCardIds = project.poolCardIds.filter((id) => id !== cardId);
      for (const row of project.rows) {
        row.cardIds = row.cardIds.filter((id) => id !== cardId);
      }
      targetRow.cardIds.push(cardId);
      touchProject(project);
    },

    moveCardToPool(state, action: PayloadAction<string>) {
      const project = state.projects[state.activeProjectId];
      if (!project || !project.cards[action.payload]) return;
      const cardId = action.payload;
      if (project.poolCardIds.includes(cardId)) return;

      pushUndoSnapshot(state, project);
      for (const row of project.rows) {
        row.cardIds = row.cardIds.filter((id) => id !== cardId);
      }
      project.poolCardIds.push(cardId);
      touchProject(project);
    },

    /**
     * Atomically applies a Duel Mode auto-ranking distribution across tier rows,
     * creating a single clean Undo step.
     */
    applyRankedDistribution(
      state,
      action: PayloadAction<{
        distribution: Record<string, string[]>;
        replaceRows: boolean;
      }>,
    ) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      const { distribution, replaceRows } = action.payload;
      const placedIds = new Set<string>();
      for (const ids of Object.values(distribution)) {
        for (const id of ids) {
          if (project.cards[id]) placedIds.add(id);
        }
      }
      if (placedIds.size === 0) return;

      pushUndoSnapshot(state, project);

      // Remove newly distributed cards from pool and all rows first
      project.poolCardIds = project.poolCardIds.filter((id) => !placedIds.has(id));
      for (const row of project.rows) {
        if (replaceRows) {
          row.cardIds = [];
        } else {
          row.cardIds = row.cardIds.filter((id) => !placedIds.has(id));
        }
      }

      // Append distributed cards into their target rows
      for (const row of project.rows) {
        const assigned = distribution[row.id];
        if (assigned && assigned.length > 0) {
          for (const cardId of assigned) {
            if (project.cards[cardId]) {
              row.cardIds.push(cardId);
            }
          }
        }
      }

      state.selectedCardId = null;
      touchProject(project);
    },

    // --- 2D Alignment Compass Actions ---
    setCompassPosition(
      state,
      action: PayloadAction<{ cardId: string; x: number; y: number }>,
    ) {
      const project = state.projects[state.activeProjectId];
      if (!project || !project.cards[action.payload.cardId]) return;
      pushUndoSnapshot(state, project);
      if (!project.compassPositions) project.compassPositions = {};
      const clampedX = Math.min(0.95, Math.max(0.05, action.payload.x));
      const clampedY = Math.min(0.94, Math.max(0.06, action.payload.y));
      project.compassPositions[action.payload.cardId] = { x: clampedX, y: clampedY };
      touchProject(project);
    },

    removeCompassPosition(state, action: PayloadAction<string>) {
      const project = state.projects[state.activeProjectId];
      if (!project?.compassPositions?.[action.payload]) return;
      pushUndoSnapshot(state, project);
      delete project.compassPositions[action.payload];
      touchProject(project);
    },

    clearCompassBoard(state) {
      const project = state.projects[state.activeProjectId];
      if (!project?.compassPositions || Object.keys(project.compassPositions).length === 0) return;
      pushUndoSnapshot(state, project);
      project.compassPositions = {};
      touchProject(project);
    },

    updateCompassLabels(state, action: PayloadAction<Partial<CompassAxisLabels>>) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      project.compassLabels = {
        ...(project.compassLabels ?? DEFAULT_COMPASS_LABELS),
        ...action.payload,
      };
      touchProject(project);
    },

    /**
     * Projects ranked S..D tier cards onto the 2D Compass Y-axis cleanly
     * (top tier near y=0.14, bottom tier near y=0.86, spread horizontally).
     */
    projectTiersToCompass(state) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      const rankedRows = project.rows.filter((r) => r.cardIds.length > 0);
      if (rankedRows.length === 0) return;

      pushUndoSnapshot(state, project);
      const nextPositions: Record<string, CompassPosition> = {};
      const totalRows = Math.max(1, project.rows.length);

      project.rows.forEach((row, rIdx) => {
        const count = row.cardIds.length;
        if (count === 0) return;
        const y = totalRows === 1 ? 0.5 : 0.14 + (rIdx / (totalRows - 1)) * 0.72;
        row.cardIds.forEach((cardId, cIdx) => {
          const x = count === 1 ? 0.5 : 0.16 + (cIdx / (count - 1)) * 0.68;
          nextPositions[cardId] = { x, y };
        });
      });

      project.compassPositions = nextPositions;
      touchProject(project);
    },

    /**
     * Live update from @dnd-kit/helpers `move()` without flooding undo history.
     */
    applyContainerOrder(state, action: PayloadAction<Record<string, string[]>>) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      const containers = action.payload;
      for (const row of project.rows) {
        if (containers[row.id]) {
          row.cardIds = containers[row.id];
        }
      }
      if (containers[POOL_CONTAINER_ID]) {
        project.poolCardIds = containers[POOL_CONTAINER_ID];
      }
      touchProject(project);
    },

    commitPreDragSnapshot(state, action: PayloadAction<ProjectSnapshot>) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      pushUndoSnapshot(state, project, action.payload);
    },

    undo(state) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      const bucket = state.history[project.id];
      if (!bucket || bucket.past.length === 0) return;
      const previous = bucket.past.pop()!;
      bucket.future.push(makeSnapshot(project));
      project.rows = previous.rows;
      project.poolCardIds = previous.poolCardIds;
      project.cards = previous.cards;
      if (previous.compassPositions !== undefined) {
        project.compassPositions = previous.compassPositions;
      }
      touchProject(project);
    },

    redo(state) {
      const project = state.projects[state.activeProjectId];
      if (!project) return;
      const bucket = state.history[project.id];
      if (!bucket || bucket.future.length === 0) return;
      const next = bucket.future.pop()!;
      bucket.past.push(makeSnapshot(project));
      project.rows = next.rows;
      project.poolCardIds = next.poolCardIds;
      project.cards = next.cards;
      if (next.compassPositions !== undefined) {
        project.compassPositions = next.compassPositions;
      }
      touchProject(project);
    },

    // --- UI State ---
    setSelectedCardId(state, action: PayloadAction<string | null>) {
      state.selectedCardId = action.payload;
    },

    setSearchQuery(state, action: PayloadAction<string>) {
      state.searchQuery = action.payload;
    },

    toggleSfxMuted(state) {
      state.sfxMuted = !state.sfxMuted;
    },

    setPoolDock(state, action: PayloadAction<PoolDockPosition>) {
      state.poolDock = action.payload;
    },
  },
});

export const {
  hydrateFromDb,
  setSaveState,
  syncProjectFromTab,
  removeProjectFromTab,
  createProject,
  switchProject,
  duplicateProject,
  deleteProject,
  importProject,
  renameProject,
  updateSettings,
  addRow,
  updateRow,
  removeRow,
  moveRow,
  reorderRows,
  clearRow,
  resetAllCardsToPool,
  addCards,
  updateCard,
  toggleCardTag,
  removeCard,
  quickRankCard,
  moveCardToPool,
  applyRankedDistribution,
  setCompassPosition,
  removeCompassPosition,
  clearCompassBoard,
  updateCompassLabels,
  projectTiersToCompass,
  applyContainerOrder,
  commitPreDragSnapshot,
  undo,
  redo,
  setSelectedCardId,
  setSearchQuery,
  toggleSfxMuted,
  setPoolDock,
} = tierSlice.actions;

export default tierSlice.reducer;
