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

export interface StorageHealth {
  persisted: boolean | null;
  projectCount: number;
  imageCount: number;
  usageBytes: number | null;
  quotaBytes: number | null;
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

export function resetDbConnection(): void {
  dbPromise = null;
}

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
      blocking() {
        // Another tab requested an upgrade — release connection cleanly
        resetDbConnection();
      },
      terminated() {
        // Browser reclaimed/closed the idle IDB connection — clear singleton so next op reopens
        resetDbConnection();
      },
    }).catch((err) => {
      // Never cache a permanently rejected Promise
      resetDbConnection();
      throw err;
    });
  }
  return dbPromise;
}

function isClosedConnectionError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const name = err.name;
  const msg = err.message.toLowerCase();
  return (
    name === "InvalidStateError" ||
    name === "TransactionInactiveError" ||
    name === "AbortError" ||
    msg.includes("closing") ||
    msg.includes("closed") ||
    msg.includes("terminated")
  );
}

/**
 * Executes an IndexedDB operation with automatic reconnect & single retry if
 * the browser closed an idle connection in the background.
 */
async function withDb<T>(operation: (db: IDBPDatabase<NeatTierDB>) => Promise<T>): Promise<T> {
  try {
    const db = await getDb();
    return await operation(db);
  } catch (err) {
    if (isClosedConnectionError(err)) {
      resetDbConnection();
      const freshDb = await getDb();
      return await operation(freshDb);
    }
    throw err;
  }
}

export async function loadAllProjects(): Promise<TierProject[]> {
  return withDb(async (db) => {
    const list = await db.getAllFromIndex("projects", "by-updated");
    return list.reverse();
  });
}

export async function loadProjectById(projectId: string): Promise<TierProject | undefined> {
  return withDb((db) => db.get("projects", projectId));
}

export async function saveProjectToDb(project: TierProject): Promise<void> {
  // Clone plain serializable structure so frozen/proxied objects never fail structuredClone
  const plainProject: TierProject = structuredClone(project);
  return withDb(async (db) => {
    await db.put("projects", plainProject);
  });
}

export async function deleteProjectFromDb(projectId: string): Promise<void> {
  return withDb(async (db) => {
    await db.delete("projects", projectId);
  });
}

export async function saveImageBlob(id: string, blob: Blob): Promise<void> {
  return withDb(async (db) => {
    await db.put("images", {
      id,
      blob,
      mimeType: blob.type || "image/png",
      createdAt: Date.now(),
    });
  });
}

export async function loadImageBlob(id: string): Promise<Blob | undefined> {
  return withDb(async (db) => {
    const record = await db.get("images", id);
    return record?.blob;
  });
}

export async function deleteImageBlobs(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  return withDb(async (db) => {
    const tx = db.transaction("images", "readwrite");
    await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done]);
  });
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return withDb(async (db) => {
    const rec = await db.get("meta", key);
    return rec?.value as T | undefined;
  });
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
  return withDb(async (db) => {
    await db.put("meta", { key, value });
  });
}

/**
 * Requests browser Persistent Storage so IndexedDB is exempt from automatic
 * best-effort eviction under disk pressure.
 */
export async function requestPersistentStorage(): Promise<boolean | null> {
  if (typeof navigator === "undefined" || !navigator.storage) return null;
  try {
    if (typeof navigator.storage.persisted === "function") {
      const already = await navigator.storage.persisted();
      if (already) return true;
    }
    if (typeof navigator.storage.persist === "function") {
      return await navigator.storage.persist();
    }
    return null;
  } catch {
    return null;
  }
}

export async function getStorageHealth(): Promise<StorageHealth> {
  const [projectCount, imageCount] = await withDb(async (db) =>
    Promise.all([db.count("projects"), db.count("images")]),
  );

  let persisted: boolean | null = null;
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;

  if (typeof navigator !== "undefined" && navigator.storage) {
    try {
      if (typeof navigator.storage.persisted === "function") {
        persisted = await navigator.storage.persisted();
      }
      if (typeof navigator.storage.estimate === "function") {
        const est = await navigator.storage.estimate();
        usageBytes = typeof est.usage === "number" ? est.usage : null;
        quotaBytes = typeof est.quota === "number" ? est.quota : null;
      }
    } catch {
      // Ignore unsupported storage estimate APIs
    }
  }

  return {
    persisted,
    projectCount,
    imageCount,
    usageBytes,
    quotaBytes,
  };
}
