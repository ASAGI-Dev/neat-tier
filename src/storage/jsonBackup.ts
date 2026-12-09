import { createId, DEFAULT_BOARD_SETTINGS, DEFAULT_COMPASS_LABELS } from "../constants/presets";
import type { BackupPayload, TierProject } from "../types/tier";
import { loadImageBlob, saveImageBlob } from "./db";

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Failed reading blob"));
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function exportProjectToBackupJson(project: TierProject): Promise<string> {
  const images: Record<string, string> = {};
  const imageIds = new Set<string>();

  for (const card of Object.values(project.cards)) {
    if (card.imageId) imageIds.add(card.imageId);
  }

  for (const imageId of imageIds) {
    const blob = await loadImageBlob(imageId);
    if (blob) {
      images[imageId] = await blobToDataUrl(blob);
    }
  }

  const payload: BackupPayload = {
    version: 1,
    exportedAt: Date.now(),
    project,
    images,
  };

  return JSON.stringify(payload, null, 2);
}

export async function importProjectFromBackupJson(rawJson: string): Promise<TierProject> {
  const parsed = JSON.parse(rawJson) as Partial<BackupPayload>;
  if (!parsed || typeof parsed !== "object" || !parsed.project) {
    throw new Error("Invalid NeatTier backup file: missing project payload.");
  }

  const src = parsed.project;
  if (!Array.isArray(src.rows) || typeof src.cards !== "object" || src.cards === null) {
    throw new Error("Invalid NeatTier backup file: malformed rows or cards.");
  }

  const imageIdMap = new Map<string, string>();
  const images = parsed.images ?? {};

  for (const [oldImgId, dataUrl] of Object.entries(images)) {
    if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) continue;
    const blob = await dataUrlToBlob(dataUrl);
    const newImgId = createId("img");
    await saveImageBlob(newImgId, blob);
    imageIdMap.set(oldImgId, newImgId);
  }

  const remappedCards: TierProject["cards"] = {};
  for (const [cardId, card] of Object.entries(src.cards)) {
    remappedCards[cardId] = {
      ...card,
      imageId: card.imageId ? (imageIdMap.get(card.imageId) ?? card.imageId) : undefined,
    };
  }

  const now = Date.now();
  const importedProject: TierProject = {
    id: createId("proj"),
    title: typeof src.title === "string" && src.title.trim() ? src.title.trim() : "Imported Tier List",
    description: typeof src.description === "string" ? src.description : "",
    rows: src.rows.map((row) => ({
      id: typeof row.id === "string" ? row.id : createId("row"),
      label: typeof row.label === "string" ? row.label : "?",
      color: typeof row.color === "string" ? row.color : "#818CF8",
      cardIds: Array.isArray(row.cardIds) ? row.cardIds.filter((id) => Boolean(remappedCards[id])) : [],
    })),
    poolCardIds: Array.isArray(src.poolCardIds)
      ? src.poolCardIds.filter((id) => Boolean(remappedCards[id]))
      : [],
    cards: remappedCards,
    compassLabels: {
      ...DEFAULT_COMPASS_LABELS,
      ...(src.compassLabels ?? {}),
    },
    compassPositions:
      src.compassPositions && typeof src.compassPositions === "object"
        ? Object.fromEntries(
            Object.entries(src.compassPositions).filter(([id]) => Boolean(remappedCards[id])),
          )
        : {},
    settings: {
      ...DEFAULT_BOARD_SETTINGS,
      ...(src.settings ?? {}),
    },
    createdAt: now,
    updatedAt: now,
  };

  return importedProject;
}
