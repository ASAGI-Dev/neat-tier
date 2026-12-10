import { createListenerMiddleware, isAnyOf, type ThunkDispatch, type UnknownAction } from "@reduxjs/toolkit";
import { deleteProjectFromDb, saveProjectToDb, setMeta } from "../storage/db";
import { revokeCachedImages } from "../storage/imageCache";
import { broadcastProjectDeleted, broadcastProjectSaved } from "../storage/syncChannel";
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
  setSaveState,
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

// Track every project ID mutated since the last successful IndexedDB write
const dirtyProjectIds = new Set<string>();

type DispatchLike = ThunkDispatch<RootState, unknown, UnknownAction>;

/**
 * Immediately persists all dirty projects + activeProjectId to IndexedDB.
 * Safe to invoke on switchProject, visibilitychange, pagehide, or manual retry.
 */
export async function flushPendingPersistence(
  getState: () => RootState,
  dispatch?: DispatchLike,
  forceActive = false,
): Promise<boolean> {
  const state = getState();
  if (!state.tier.hydrated) return false;

  if (forceActive && state.tier.activeProjectId) {
    dirtyProjectIds.add(state.tier.activeProjectId);
  }

  if (dirtyProjectIds.size === 0) return true;

  const idsToSave = Array.from(dirtyProjectIds);
  dirtyProjectIds.clear();

  try {
    for (const id of idsToSave) {
      const proj = state.tier.projects[id];
      if (!proj) continue;
      await saveProjectToDb(proj);
      broadcastProjectSaved(proj.id, proj.updatedAt);
    }
    await setMeta("activeProjectId", state.tier.activeProjectId);
    dispatch?.(
      setSaveState({
        status: "saved",
        error: null,
        lastSavedAt: Date.now(),
      }),
    );
    return true;
  } catch (err) {
    // Put failed IDs back into dirty set so the next flush or retry saves them
    for (const id of idsToSave) dirtyProjectIds.add(id);
    const msg = err instanceof Error ? err.message : "IndexedDB write failed";
    dispatch?.(
      setSaveState({
        status: "error",
        error: msg,
      }),
    );
    return false;
  }
}

// Debounced save of any mutated project (tracks exact projectId so switching never drops edits)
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
    const stateBeforeDelay = listenerApi.getState();
    if (!stateBeforeDelay.tier.hydrated) return;

    const mutatedId = stateBeforeDelay.tier.activeProjectId;
    if (mutatedId) {
      dirtyProjectIds.add(mutatedId);
    }

    listenerApi.cancelActiveListeners();
    if (stateBeforeDelay.tier.saveStatus !== "saving") {
      listenerApi.dispatch(setSaveState({ status: "saving", error: null }));
    }

    await listenerApi.delay(180);
    await flushPendingPersistence(listenerApi.getState, listenerApi.dispatch);
  },
});

// Flush any pending edits to the previous project BEFORE switching activeProjectId
startAppListening({
  actionCreator: switchProject,
  effect: async (action, listenerApi) => {
    await flushPendingPersistence(listenerApi.getState, listenerApi.dispatch);
    try {
      await setMeta("activeProjectId", action.payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save active project";
      listenerApi.dispatch(setSaveState({ status: "error", error: msg }));
    }
  },
});

// Immediately persist SFX mute preference
startAppListening({
  actionCreator: toggleSfxMuted,
  effect: async (_action, listenerApi) => {
    try {
      await setMeta("sfxMuted", listenerApi.getState().tier.sfxMuted);
    } catch {
      // Non-critical UI preference
    }
  },
});

// Immediately persist preferred Card Pool dock position
startAppListening({
  actionCreator: setPoolDock,
  effect: async (action) => {
    try {
      await setMeta("poolDock", action.payload);
    } catch {
      // Non-critical UI preference
    }
  },
});

// Delete project from IndexedDB and clean up unreferenced image blobs
startAppListening({
  actionCreator: deleteProject,
  effect: async (action, listenerApi) => {
    dirtyProjectIds.delete(action.payload);
    const prevProject = listenerApi.getOriginalState().tier.projects[action.payload];
    try {
      await deleteProjectFromDb(action.payload);
      broadcastProjectDeleted(action.payload);

      const nextState = listenerApi.getState();
      await setMeta("activeProjectId", nextState.tier.activeProjectId);

      const nextActive = nextState.tier.projects[nextState.tier.activeProjectId];
      if (nextActive) {
        await saveProjectToDb(nextActive);
        broadcastProjectSaved(nextActive.id, nextActive.updatedAt);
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
      listenerApi.dispatch(
        setSaveState({ status: "saved", error: null, lastSavedAt: Date.now() }),
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed deleting project from IndexedDB";
      listenerApi.dispatch(setSaveState({ status: "error", error: msg }));
    }
  },
});
