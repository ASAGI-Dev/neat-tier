import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import type { TierProject } from "../types/tier";

export interface StoredImageRecord {
  id: string;
  blob: Blob;
  mimeType: string;
  createdAt: number;
}

interface MetaRecord {
  key: string;
  value: unknown;
}

interface NeatTierDB extends DBSchema {
  projects: {
    key: string;
    value: TierProject;
    indexes: { "by-updated": number };
  };
  images: {
    key: string;
    value: StoredImageRecord;
  };
  meta: {
    key: string;
    value: MetaRecord;
  };
}

const DB_NAME = "neattier-studio-db";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<NeatTierDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<NeatTierDB>> {
  if (!dbPromise) {
    dbPromise = openDB<NeatTierDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("projects")) {
          const projectStore = db.createObjectStore("projects", { keyPath: "id" });
          projectStore.createIndex("by-updated", "updatedAt");
        }
        if (!db.objectStoreNames.contains("images")) {
          db.createObjectStore("images", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta", { keyPath: "key" });
        }
      },
    });
  }
  return dbPromise;
}

export async function loadAllProjects(): Promise<TierProject[]> {
  const db = await getDb();
  const list = await db.getAllFromIndex("projects", "by-updated");
  return list.reverse();
}

export async function saveProjectToDb(project: TierProject): Promise<void> {
  const db = await getDb();
  await db.put("projects", project);
}

export async function deleteProjectFromDb(projectId: string): Promise<void> {
  const db = await getDb();
  await db.delete("projects", projectId);
}

export async function saveImageBlob(id: string, blob: Blob): Promise<void> {
  const db = await getDb();
  await db.put("images", {
    id,
    blob,
    mimeType: blob.type || "image/png",
    createdAt: Date.now(),
  });
}

export async function loadImageBlob(id: string): Promise<Blob | undefined> {
  const db = await getDb();
  const record = await db.get("images", id);
  return record?.blob;
}

export async function deleteImageBlobs(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await getDb();
  const tx = db.transaction("images", "readwrite");
  await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done]);
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const db = await getDb();
  const rec = await db.get("meta", key);
  return rec?.value as T | undefined;
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
  const db = await getDb();
  await db.put("meta", { key, value });
}
