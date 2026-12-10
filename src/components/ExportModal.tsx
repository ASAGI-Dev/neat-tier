import { Check, ClipboardCopy, Download, FileJson, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import type {
  ExportBoardContainer,
  ExportFramePreset,
  ExportOptions,
  TierProject,
} from "../types/tier";
import { cn } from "../utils/cn";
import {
  copyPngBlobToClipboard,
  downloadBlob,
  exportProjectToPngBlob,
  renderProjectToCanvas,
} from "../utils/exportPng";
import { playSfx } from "../utils/sfx";
import { ModalShell } from "./ModalShell";

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  project: TierProject;
  onExportJson: () => void;
}

export function ExportModal({ open, onClose, project, onExportJson }: ExportModalProps) {
  const [options, setOptions] = useState<ExportOptions>({
    scale: 2,
    frame: "auto",
    boardContainer: "padded",
    includeTitle: true,
    includeWatermark: true,
    includeEmptyRows: true,
    padding: 36,
  });
  const isCompassMode = project.settings.viewMode === "compass";

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      setIsRendering(true);
      setErrorMsg(null);
      void renderProjectToCanvas(project, { ...options, scale: 2 })
        .then((canvas) => {
          if (cancelled) return;
          const logicalW = Math.round(canvas.width / 2);
          const logicalH = Math.round(canvas.height / 2);
          setDimensions({
            w: logicalW * options.scale,
            h: logicalH * options.scale,
          });
          setPreviewUrl(canvas.toDataURL("image/png"));
        })
        .catch((err) => {
          if (!cancelled) setErrorMsg(err instanceof Error ? err.message : "Preview render failed");
        })
        .finally(() => {
          if (!cancelled) setIsRendering(false);
        });
    }, 90);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, project, options]);

  const slug =
    project.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "neattier-list";

  const handleDownloadPng = async () => {
    setIsWorking(true);
    setErrorMsg(null);
    try {
      const blob = await exportProjectToPngBlob(project, options);
      downloadBlob(blob, `${slug}-${options.scale}x.png`);
      playSfx("success");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Export failed");
    } finally {
      setIsWorking(false);
    }
  };

  const handleCopyPng = async () => {
    setIsWorking(true);
    setErrorMsg(null);
    try {
      const blob = await exportProjectToPngBlob(project, options);
      await copyPngBlobToClipboard(blob);
      playSfx("success");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not copy image to clipboard");
    } finally {
      setIsWorking(false);
    }
  };

  const frames: Array<{ id: ExportFramePreset; label: string; hint: string }> = [
    { id: "auto", label: "Auto Fit", hint: "Tight board" },
    { id: "16:9", label: "16:9", hint: "Discord / YT" },
    { id: "4:5", label: "4:5", hint: "Instagram" },
    { id: "1:1", label: "1:1", hint: "Square" },
  ];

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Export High-Res PNG"
      subtitle="Crisp 2× / 3× Canvas 2D export tailored for Discord, Instagram, and crisp sharing."
      maxWidthClass="max-w-3xl"
    >
      <div className="grid gap-5 md:grid-cols-[1fr_240px]">
        {/* Live Preview Stage */}
        <div className="flex flex-col gap-2">
          <div className="relative flex min-h-[280px] items-center justify-center overflow-hidden rounded-xl border border-studio-border bg-studio-canvas/80 p-3">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Export preview"
                className="max-h-[380px] w-auto rounded-lg object-contain shadow-lg"
              />
            ) : (
              <div className="flex items-center gap-2 text-xs text-studio-muted">
                <Loader2 className="h-4 w-4 animate-spin" />
                Rendering preview…
              </div>
            )}

            {isRendering && previewUrl && (
              <div className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-medium text-white">
                <Loader2 className="h-3 w-3 animate-spin" />
                Updating
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-studio-muted">
            <span>
              {dimensions
                ? `Output: ${dimensions.w} × ${dimensions.h} px (${options.scale}× Retina PNG)`
                : "Calculating resolution…"}
            </span>
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1 font-medium text-studio-text hover:text-studio-accent"
            >
              <FileJson className="h-3.5 w-3.5" />
              Save .json backup
            </button>
          </div>
          {errorMsg && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
              {errorMsg}
            </p>
          )}
        </div>

        {/* Export Controls */}
        <div className="flex flex-col justify-between gap-4">
          <div className="space-y-4">
            {/* Aspect Frame */}
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-studio-muted">
                Frame Preset
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {frames.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setOptions((o) => ({ ...o, frame: f.id }))}
                    className={cn(
                      "flex flex-col rounded-lg border px-2.5 py-1.5 text-left transition",
                      options.frame === f.id
                        ? "border-studio-accent bg-studio-accent-soft text-studio-text"
                        : "border-studio-border bg-studio-elevated text-studio-muted hover:text-studio-text",
                    )}
                  >
                    <span className="text-xs font-bold">{f.label}</span>
                    <span className="text-[10px] opacity-75">{f.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Resolution Scale */}
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-studio-muted">
                Resolution
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {([2, 3] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setOptions((o) => ({ ...o, scale: sc }))}
                    className={cn(
                      "rounded-lg border py-1.5 text-xs font-bold transition",
                      options.scale === sc
                        ? "border-studio-accent bg-studio-accent-soft text-studio-accent"
                        : "border-studio-border bg-studio-elevated text-studio-muted hover:text-studio-text",
                    )}
                  >
                    {sc}× PNG
                  </button>
                ))}
              </div>
            </div>

            {/* Board Container Style (Tiers mode only) */}
            {!isCompassMode && (
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-studio-muted">
                  Board Container
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: "padded", label: "Studio Frame", hint: "Padded border" },
                      { id: "floating", label: "Floating Rows", hint: "Clean borderless" },
                    ] as Array<{ id: ExportBoardContainer; label: string; hint: string }>
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setOptions((o) => ({ ...o, boardContainer: item.id }))}
                      className={cn(
                        "flex flex-col rounded-lg border px-2.5 py-1.5 text-left transition",
                        options.boardContainer === item.id
                          ? "border-studio-accent bg-studio-accent-soft text-studio-text"
                          : "border-studio-border bg-studio-elevated text-studio-muted hover:text-studio-text",
                      )}
                    >
                      <span className="text-xs font-bold">{item.label}</span>
                      <span className="text-[10px] opacity-75">{item.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Padding */}
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-bold uppercase tracking-wider text-studio-muted">
                  Frame Padding
                </span>
                <span className="font-mono text-studio-text">{options.padding}px</span>
              </div>
              <input
                type="range"
                min={16}
                max={72}
                step={4}
                value={options.padding}
                onChange={(e) => setOptions((o) => ({ ...o, padding: Number(e.target.value) }))}
                className="w-full accent-indigo-500"
              />
            </div>

            {/* Switches */}
            <div className="space-y-2">
              <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-studio-text">
                <span>Include title header</span>
                <input
                  type="checkbox"
                  checked={options.includeTitle}
                  onChange={(e) => setOptions((o) => ({ ...o, includeTitle: e.target.checked }))}
                  className="h-4 w-4 accent-indigo-500"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-studio-text">
                <span>Include NeatTier badge</span>
                <input
                  type="checkbox"
                  checked={options.includeWatermark}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, includeWatermark: e.target.checked }))
                  }
                  className="h-4 w-4 accent-indigo-500"
                />
              </label>
              {!isCompassMode && (
                <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-studio-text">
                  <span>Include empty rows</span>
                  <input
                    type="checkbox"
                    checked={options.includeEmptyRows}
                    onChange={(e) =>
                      setOptions((o) => ({ ...o, includeEmptyRows: e.target.checked }))
                    }
                    className="h-4 w-4 accent-indigo-500"
                  />
                </label>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 border-t border-studio-border pt-3">
            <button
              type="button"
              disabled={isWorking}
              onClick={() => void handleDownloadPng()}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-studio-accent px-4 text-xs font-bold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
            >
              {isWorking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Download {options.scale}× PNG
            </button>
            <button
              type="button"
              disabled={isWorking}
              onClick={() => void handleCopyPng()}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-studio-border-strong bg-studio-elevated px-4 text-xs font-semibold text-studio-text transition hover:bg-studio-surface disabled:opacity-50"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied to Clipboard!
                </>
              ) : (
                <>
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  Copy PNG to Clipboard
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
