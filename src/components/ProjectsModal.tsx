import { Check, Copy, Database, Plus, ShieldCheck, Trash2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { PROJECT_TEMPLATES } from "../constants/presets";
import { getStorageHealth, type StorageHealth } from "../storage/db";
import type { TierProject } from "../types/tier";
import { cn } from "../utils/cn";
import { ModalShell } from "./ModalShell";

interface ProjectsModalProps {
  open: boolean;
  onClose: () => void;
  projects: TierProject[];
  activeProjectId: string;
  onSwitch: (projectId: string) => void;
  onCreate: (templateId: string, title: string) => void;
  onDuplicate: (projectId: string) => void;
  onDelete: (projectId: string) => void;
  onImportJson: () => void;
}

function formatRelativeDate(ts: number): string {
  const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ts).toLocaleDateString();
}

export function ProjectsModal({
  open,
  onClose,
  projects,
  activeProjectId,
  onSwitch,
  onCreate,
  onDuplicate,
  onDelete,
  onImportJson,
}: ProjectsModalProps) {
  const [newTitle, setNewTitle] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState(PROJECT_TEMPLATES[0].id);
  const [health, setHealth] = useState<StorageHealth | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void getStorageHealth()
      .then((h) => {
        if (active) setHealth(h);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, projects.length]);

  const formatBytes = (bytes: number | null) => {
    if (bytes === null) return null;
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleCreate = () => {
    onCreate(selectedTemplateId, newTitle.trim() || "Untitled Tier List");
    setNewTitle("");
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Projects & Templates"
      subtitle="All tier lists are auto-saved locally in your browser’s IndexedDB."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-6">
        {/* Create New Project */}
        <div className="rounded-xl border border-studio-border bg-studio-elevated/45 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-studio-muted">
              New Tier List
            </h3>
            <button
              type="button"
              onClick={() => {
                onClose();
                onImportJson();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-2.5 py-1 text-xs font-semibold text-studio-text transition hover:border-studio-border-strong"
            >
              <Upload className="h-3.5 w-3.5 text-studio-accent" />
              Import .json Backup
            </button>
          </div>

          <div className="mb-3 grid gap-2 sm:grid-cols-2">
            {PROJECT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelectedTemplateId(tpl.id)}
                className={cn(
                  "flex flex-col gap-1.5 rounded-xl border p-3 text-left transition",
                  selectedTemplateId === tpl.id
                    ? "border-studio-accent bg-studio-accent-soft"
                    : "border-studio-border bg-studio-surface hover:border-studio-border-strong",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-studio-text">{tpl.name}</span>
                  <div className="flex items-center gap-0.5">
                    {tpl.rows.slice(0, 6).map((r, i) => (
                      <span
                        key={`${tpl.id}-${i}`}
                        className="h-2.5 w-2.5 rounded-[3px]"
                        style={{ backgroundColor: r.color }}
                      />
                    ))}
                  </div>
                </div>
                <span className="text-[11px] text-studio-muted">{tpl.description}</span>
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newTitle}
              maxLength={64}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleCreate();
              }}
              placeholder="Give your new tier list a title..."
              className="h-9 flex-1 rounded-lg border border-studio-border-strong bg-studio-surface px-3 text-xs font-medium text-studio-text outline-none focus:border-studio-accent"
            />
            <button
              type="button"
              onClick={handleCreate}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-studio-accent px-4 text-xs font-semibold text-white transition hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              Create
            </button>
          </div>
        </div>

        {/* Saved Projects List */}
        <div>
          <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-studio-muted">
            Saved Locally ({projects.length})
          </h3>
          <div className="space-y-2">
            {projects.map((proj) => {
              const isActive = proj.id === activeProjectId;
              const cardCount = Object.keys(proj.cards).length;
              return (
                <div
                  key={proj.id}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition",
                    isActive
                      ? "border-studio-accent/60 bg-studio-accent-soft"
                      : "border-studio-border bg-studio-elevated/40 hover:border-studio-border-strong",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSwitch(proj.id);
                      onClose();
                    }}
                    className="flex min-w-0 flex-1 flex-col text-left"
                  >
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold text-studio-text">
                        {proj.title}
                      </span>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-studio-accent px-2 py-0.5 text-[10px] font-bold text-white">
                          <Check className="h-2.5 w-2.5" />
                          Active
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-studio-muted">
                      <span>{proj.rows.length} rows</span>
                      <span>·</span>
                      <span>{cardCount} cards</span>
                      <span>·</span>
                      <span>Updated {formatRelativeDate(proj.updatedAt)}</span>
                    </div>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onDuplicate(proj.id)}
                      title="Duplicate project"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-studio-muted transition hover:bg-studio-surface hover:text-studio-text"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(proj.id)}
                      title="Delete project"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-studio-muted transition hover:bg-rose-500/15 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Local IndexedDB Storage Health Readout */}
        {health && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-studio-border bg-studio-canvas/70 px-3.5 py-2.5 text-[11px] text-studio-muted">
            <div className="flex flex-wrap items-center gap-2">
              <Database className="h-3.5 w-3.5 text-studio-accent" />
              <span>
                <strong className="text-studio-text">IndexedDB:</strong> {health.projectCount}{" "}
                {health.projectCount === 1 ? "project" : "projects"} · {health.imageCount}{" "}
                {health.imageCount === 1 ? "image" : "images"}
                {formatBytes(health.usageBytes) ? ` · ${formatBytes(health.usageBytes)}` : ""}
              </span>
            </div>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold",
                health.persisted
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "bg-amber-500/15 text-amber-400",
              )}
              title={
                health.persisted
                  ? "Browser granted durable Persistent Storage."
                  : "Browser uses Best-Effort storage (may clear in Incognito or under site-data auto-clear rules). Export .json backups for important boards!"
              }
            >
              <ShieldCheck className="h-3 w-3" />
              {health.persisted ? "Persistent" : "Best-Effort"}
            </span>
          </div>
        )}
      </div>
    </ModalShell>
  );
}
