export type SyncMessage =
  | {
      type: "project-saved";
      senderId: string;
      projectId: string;
      updatedAt: number;
    }
  | {
      type: "project-deleted";
      senderId: string;
      projectId: string;
    };

const CHANNEL_NAME = "neattier-idb-sync";

export const TAB_SENDER_ID =
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `tab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL_NAME);
  }
  return channel;
}

export function broadcastProjectSaved(projectId: string, updatedAt: number): void {
  const ch = getChannel();
  if (!ch) return;
  try {
    const msg: SyncMessage = {
      type: "project-saved",
      senderId: TAB_SENDER_ID,
      projectId,
      updatedAt,
    };
    ch.postMessage(msg);
  } catch {
    // Ignore channel errors on closing tabs
  }
}

export function broadcastProjectDeleted(projectId: string): void {
  const ch = getChannel();
  if (!ch) return;
  try {
    const msg: SyncMessage = {
      type: "project-deleted",
      senderId: TAB_SENDER_ID,
      projectId,
    };
    ch.postMessage(msg);
  } catch {
    // Ignore
  }
}

export function subscribeToSyncChannel(onMessage: (msg: SyncMessage) => void): () => void {
  const ch = getChannel();
  if (!ch) return () => {};
  const handler = (event: MessageEvent<SyncMessage>) => {
    const data = event.data;
    if (!data || data.senderId === TAB_SENDER_ID) return;
    onMessage(data);
  };
  ch.addEventListener("message", handler);
  return () => ch.removeEventListener("message", handler);
}
