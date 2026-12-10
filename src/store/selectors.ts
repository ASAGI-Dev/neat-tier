import { createSelector } from "@reduxjs/toolkit";
import type { RootState } from "./store";

export const selectTierState = (state: RootState) => state.tier;

export const selectActiveProject = (state: RootState) =>
  state.tier.projects[state.tier.activeProjectId];

export const selectAllProjectsSorted = createSelector(
  [(state: RootState) => state.tier.projects],
  (projects) => Object.values(projects).sort((a, b) => b.updatedAt - a.updatedAt),
);

export const selectCanUndo = (state: RootState) => {
  const bucket = state.tier.history[state.tier.activeProjectId];
  return Boolean(bucket && bucket.past.length > 0);
};

export const selectCanRedo = (state: RootState) => {
  const bucket = state.tier.history[state.tier.activeProjectId];
  return Boolean(bucket && bucket.future.length > 0);
};

export const selectSfxMuted = (state: RootState) => state.tier.sfxMuted;
export const selectPoolDock = (state: RootState) => state.tier.poolDock;
export const selectSelectedCardId = (state: RootState) => state.tier.selectedCardId;
export const selectSearchQuery = (state: RootState) => state.tier.searchQuery;
export const selectHydrated = (state: RootState) => state.tier.hydrated;
export const selectSaveStatus = (state: RootState) => state.tier.saveStatus;
export const selectSaveError = (state: RootState) => state.tier.saveError;
export const selectLastSavedAt = (state: RootState) => state.tier.lastSavedAt;
