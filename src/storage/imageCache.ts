import { useEffect, useState } from "react";
import { createId } from "../constants/presets";
import { deleteImageBlobs, loadImageBlob, saveImageBlob } from "./db";

const urlCache = new Map<string, string>();
const pendingLoads = new Map<string, Promise<string | null>>();

export function getCachedImageUrl(imageId: string | undefined): string | null {
  if (!imageId) return null;
  return urlCache.get(imageId) ?? null;
}

export async function ensureImageUrl(imageId: string): Promise<string | null> {
  const cached = urlCache.get(imageId);
  if (cached) return cached;

  const existing = pendingLoads.get(imageId);
  if (existing) return existing;

  const promise = loadImageBlob(imageId)
    .then((blob) => {
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      urlCache.set(imageId, url);
      return url;
    })
    .catch(() => null)
    .finally(() => {
      pendingLoads.delete(imageId);
    });

  pendingLoads.set(imageId, promise);
  return promise;
}

export function revokeCachedImages(imageIds: string[]): void {
  for (const id of imageIds) {
    const url = urlCache.get(id);
    if (url) {
      URL.revokeObjectURL(url);
      urlCache.delete(id);
    }
  }
  void deleteImageBlobs(imageIds);
}

/**
 * Downscales very large images (e.g., 4000px phone photos) to max 960px on the
 * longest side while preserving transparency, keeping IndexedDB lean and PNG export crisp.
 */
async function normalizeImageBlob(file: Blob): Promise<Blob> {
  if (file.type === "image/svg+xml" || file.type === "image/gif") {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 960;
    const { width, height } = bitmap;

    if (width <= maxDim && height <= maxDim && file.size <= 700_000) {
      bitmap.close();
      return file;
    }

    const scale = Math.min(1, maxDim / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    bitmap.close();

    const prefersLossy = file.type === "image/jpeg" || file.type === "image/jpg";
    const outputType = prefersLossy ? "image/webp" : "image/webp";

    const converted = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), outputType, 0.9);
    });

    if (converted && converted.size > 0) {
      return converted;
    }
    return file;
  } catch {
    return file;
  }
}

export function cleanFileNameToLabel(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, "");
  const spaced = withoutExt.replace(/[_-]+/g, " ").trim();
  return spaced.slice(0, 48);
}

export async function ingestImageFile(file: File | Blob, fallbackName = "Pasted Image"): Promise<{
  imageId: string;
  label: string;
}> {
  const normalized = await normalizeImageBlob(file);
  const imageId = createId("img");
  await saveImageBlob(imageId, normalized);
  const url = URL.createObjectURL(normalized);
  urlCache.set(imageId, url);

  const rawName = file instanceof File && file.name ? file.name : fallbackName;
  const label = file instanceof File && file.name ? cleanFileNameToLabel(rawName) : "";
  return { imageId, label };
}

export function useImageUrl(imageId: string | undefined): string | null {
  const cached = getCachedImageUrl(imageId);
  const [loaded, setLoaded] = useState<{ id: string; url: string | null } | null>(null);

  useEffect(() => {
    if (!imageId || getCachedImageUrl(imageId)) {
      return;
    }

    let active = true;
    void ensureImageUrl(imageId).then((resolved) => {
      if (active) setLoaded({ id: imageId, url: resolved });
    });
    return () => {
      active = false;
    };
  }, [imageId]);

  if (!imageId) return null;
  if (cached) return cached;
  return loaded && loaded.id === imageId ? loaded.url : null;
}
