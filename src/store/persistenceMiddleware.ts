import { createListenerMiddleware, isAnyOf } from "@reduxjs/toolkit";
import { deleteProjectFromDb, saveProjectToDb, setMeta } from "../storage/db";
import { revokeCachedImages } from "../storage/imageCache";
import type { RootState } from "./store";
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
  importProject,
  moveCardToPool,
  moveRow,
  projectTiersToCompass,
  quickRankCard,
  redo,
  removeCard,
  removeCompassPosition,
  removeRow,
  renameProject,
  reorderRows,
  resetAllCardsToPool,
  setCompassPosition,
  setPoolDock,
  switchProject,
  toggleCardTag,
  toggleSfxMuted,
  undo,
  updateCard,
  updateCompassLabels,
  updateRow,
  updateSettings,
} from "./tierSlice";

export const persistenceMiddleware = createListenerMiddleware();

const startAppListening = persistenceMiddleware.startListening.withTypes<RootState>();

// Debounced save of the active project on any project mutation
startAppListening({
  matcher: isAnyOf(
    createProject,
    duplicateProject,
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
    applyContainerOrder,
    applyRankedDistribution,
    setCompassPosition,
    removeCompassPosition,
    clearCompassBoard,
    updateCompassLabels,
    projectTiersToCompass,
    commitPreDragSnapshot,
    undo,
    redo,
  ),
  effect: async (_action, listenerApi) => {
    listenerApi.cancelActiveListeners();
    await listenerApi.delay(260);
    const state = listenerApi.getState();
    if (!state.tier.hydrated) return;
    const active = state.tier.projects[state.tier.activeProjectId];
    if (active) {
      await saveProjectToDb(active);
      await setMeta("activeProjectId", active.id);
    }
  },
});

// Immediately persist active project switch
startAppListening({
  actionCreator: switchProject,
  effect: async (action) => {
    await setMeta("activeProjectId", action.payload);
  },
});

// Immediately persist SFX mute preference
startAppListening({
  actionCreator: toggleSfxMuted,
  effect: async (_action, listenerApi) => {
    await setMeta("sfxMuted", listenerApi.getState().tier.sfxMuted);
  },
});

// Immediately persist preferred Card Pool dock position
startAppListening({
  actionCreator: setPoolDock,
  effect: async (action) => {
    await setMeta("poolDock", action.payload);
  },
});

// Delete project from IndexedDB and clean up unreferenced image blobs
startAppListening({
  actionCreator: deleteProject,
  effect: async (action, listenerApi) => {
    const prevProject = listenerApi.getOriginalState().tier.projects[action.payload];
    await deleteProjectFromDb(action.payload);

    const nextState = listenerApi.getState();
    await setMeta("activeProjectId", nextState.tier.activeProjectId);

    const nextActive = nextState.tier.projects[nextState.tier.activeProjectId];
    if (nextActive) {
      await saveProjectToDb(nextActive);
    }

    if (prevProject) {
      const stillUsed = new Set<string>();
      for (const proj of Object.values(nextState.tier.projects)) {
        for (const card of Object.values(proj.cards)) {
          if (card.imageId) stillUsed.add(card.imageId);
        }
      }
      const orphanIds: string[] = [];
      for (const card of Object.values(prevProject.cards)) {
        if (card.imageId && !stillUsed.has(card.imageId)) {
          orphanIds.push(card.imageId);
        }
      }
      if (orphanIds.length > 0) {
        revokeCachedImages(orphanIds);
      }
    }
  },
});
