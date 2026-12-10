import { useDroppable } from "@dnd-kit/react";
import {
  Captions,
  GripHorizontal,
  ImagePlus,
  Maximize2,
  Minimize2,
  PaintBucket,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Plus,
  Search,
  Sparkles,
  Tag,
  Type,
  Upload,
  X,
} from "lucide-react";
import {
  type ChangeEvent,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
  useRef,
  useState,
} from "react";
import { POOL_CONTAINER_ID, TEXT_CARD_COLORS } from "../constants/presets";
import type { BoardSettings, CardAspectRatio, PoolDockPosition, TierCard } from "../types/tier";
import { cn } from "../utils/cn";
import { SortableTierCard } from "./TierCardItem";

interface CardPoolProps {
  poolCardIds: string[];
  cardsById: Record<string, TierCard>;
  settings: BoardSettings;
  searchQuery: string;
  selectedCardId: string | null;
  allProjectTags: string[];
  activeTagFilter: string | null;
  paintTag: string | null;
  isUploading: boolean;
  dock: PoolDockPosition;
  isDockDragging: boolean;
  onChangeDock: (dock: PoolDockPosition) => void;
  onStartDockDrag: (e: ReactPointerEvent<HTMLElement>) => void;
  onSearchChange: (q: string) => void;
  onTagFilterChange: (tag: string | null) => void;
  onPaintTagChange: (tag: string | null) => void;
  onUploadFiles: (files: File[]) => void;
  onAddTextCard: (label: string, accentColor: string) => void;
  onUpdateSettings: (patch: Partial<BoardSettings>) => void;
  onSelectCard: (cardId: string) => void;
  onEditCard: (card: TierCard) => void;
  onDeleteCard: (cardId: string) => void;
}

export function CardPool({
  poolCardIds,
  cardsById,
  settings,
  searchQuery,
  selectedCardId,
  allProjectTags,
  activeTagFilter,
  paintTag,
  isUploading,
  dock,
  isDockDragging,
  onChangeDock,
  onStartDockDrag,
  onSearchChange,
  onTagFilterChange,
  onPaintTagChange,
  onUploadFiles,
  onAddTextCard,
  onUpdateSettings,
  onSelectCard,
  onEditCard,
  onDeleteCard,
}: CardPoolProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isFileDragging, setIsFileDragging] = useState(false);
  const [showTextComposer, setShowTextComposer] = useState(false);
  const [showTraitsBar, setShowTraitsBar] = useState(false);
  const [paintInput, setPaintInput] = useState("");
  const [textLabel, setTextLabel] = useState("");
  const [textColor, setTextColor] = useState<string>(TEXT_CARD_COLORS[0]);

  const isSideDocked = dock === "left" || dock === "right";

  const { ref: poolDropRef, isDropTarget } = useDroppable({
    id: POOL_CONTAINER_ID,
    type: "container",
    accept: ["card"],
    collisionPriority: 1,
    data: {
      kind: "container",
      containerId: POOL_CONTAINER_ID,
    },
  });

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleIds = poolCardIds.filter((id) => {
    const card = cardsById[id];
    if (!card) return false;
    if (
      activeTagFilter &&
      !card.tags?.some((t) => t.toLowerCase() === activeTagFilter.toLowerCase())
    ) {
      return false;
    }
    if (!normalizedQuery) return true;
    return (
      card.label.toLowerCase().includes(normalizedQuery) ||
      (card.cardTitle?.toLowerCase().includes(normalizedQuery) ?? false) ||
      (card.tags?.some((t) => t.toLowerCase().includes(normalizedQuery)) ?? false)
    );
  });

  const isFiltered = Boolean(normalizedQuery || activeTagFilter);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length > 0) {
      onUploadFiles(files);
    }
    e.target.value = "";
  };

  const handleDragEnter = (e: DragEvent) => {
    if (e.dataTransfer.types.includes("Files")) {
      e.preventDefault();
      setIsFileDragging(true);
    }
  };

  const handleDragOver = (e: DragEvent) => {
    if (e.dataTransfer.types.includes("Files")) {
      e.preventDefault();
      setIsFileDragging(true);
    }
  };

  const handleDragLeave = (e: DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsFileDragging(false);
  };

  const handleDrop = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    setIsFileDragging(false);
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/"));
    if (files.length > 0) {
      onUploadFiles(files);
    }
  };

  const handleCreateTextCard = () => {
    const trimmed = textLabel.trim();
    if (!trimmed) return;
    onAddTextCard(trimmed, textColor);
    setTextLabel("");
    const currentIdx = TEXT_CARD_COLORS.indexOf(textColor as (typeof TEXT_CARD_COLORS)[number]);
    setTextColor(TEXT_CARD_COLORS[(currentIdx + 1) % TEXT_CARD_COLORS.length]);
  };

  const aspectOptions: Array<{ value: CardAspectRatio; label: string }> = [
    { value: "square", label: "1:1" },
    { value: "portrait", label: "3:4" },
    { value: "wide", label: "16:10" },
  ];

  const dockOptions: Array<{ id: PoolDockPosition; label: string; icon: typeof PanelLeft }> = [
    { id: "left", label: "Dock Left Sidebar", icon: PanelLeft },
    { id: "bottom", label: "Dock Bottom", icon: PanelBottom },
    { id: "right", label: "Dock Right Sidebar", icon: PanelRight },
  ];

  return (
    <section
      aria-label="Card pool"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        "relative flex flex-col rounded-2xl border border-studio-border bg-studio-surface/95 shadow-sm transition-all",
        isSideDocked && "lg:sticky lg:top-[68px] lg:max-h-[calc(100vh-5.5rem)]",
        isDropTarget && "border-studio-accent/70 ring-2 ring-studio-accent/20",
        isFileDragging && "border-studio-accent ring-2 ring-studio-accent/40",
        isDockDragging && "opacity-45 ring-2 ring-dashed ring-studio-accent",
      )}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Pool Header Bar */}
      <div
        className={cn(
          "flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-studio-border px-4 py-3",
          isSideDocked && "lg:flex-col lg:items-stretch lg:gap-2.5 lg:px-3.5",
        )}
      >
        {/* Top Title + Drag-to-Dock Handle + Quick Dock Switcher */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {/* Desktop Drag-to-Dock Grip Handle */}
            <button
              type="button"
              onPointerDown={onStartDockDrag}
              title="Drag to Left, Right, or Bottom edge to dock Card Pool"
              aria-label="Drag Card Pool to dock"
              className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-transparent text-studio-muted transition hover:border-studio-border hover:bg-studio-elevated hover:text-studio-text cursor-grab active:cursor-grabbing lg:inline-flex"
            >
              <GripHorizontal className="h-4 w-4" />
            </button>

            <h2 className="text-sm font-bold tracking-tight text-studio-text">Card Pool</h2>
            <span className="rounded-full bg-studio-elevated px-2 py-0.5 font-mono text-[11px] font-semibold text-studio-muted">
              {isFiltered
                ? `${visibleIds.length}/${poolCardIds.length}`
                : isSideDocked
                  ? `${poolCardIds.length}`
                  : `${poolCardIds.length} unranked`}
            </span>
            {!isSideDocked && (
              <span className="hidden text-xs text-studio-muted xl:inline">
                · Paste with{" "}
                <kbd className="rounded border border-studio-border-strong bg-studio-elevated px-1.5 py-0.5 font-mono text-[10px]">
                  Ctrl+V
                </kbd>{" "}
                or drag grip to dock sidebar
              </span>
            )}
          </div>

          {/* 1-Click Desktop Dock Switcher (Left / Bottom / Right) */}
          <div
            className="hidden items-center rounded-lg border border-studio-border bg-studio-elevated p-0.5 lg:flex"
            role="group"
            aria-label="Card Pool dock position"
          >
            {dockOptions.map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.label}
                  aria-label={opt.label}
                  aria-pressed={dock === opt.id}
                  onClick={() => onChangeDock(opt.id)}
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-md transition",
                    dock === opt.id
                      ? "bg-studio-surface text-studio-accent shadow-xs"
                      : "text-studio-muted hover:text-studio-text",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Pool Controls Toolbar */}
        <div
          className={cn(
            "flex flex-wrap items-center gap-2",
            isSideDocked && "lg:gap-1.5",
          )}
        >
          {/* Search Input */}
          <div className={cn("relative", isSideDocked && "lg:w-full")}>
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-studio-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter pool..."
              className={cn(
                "h-8 rounded-lg border border-studio-border bg-studio-elevated pr-7 pl-8 text-xs text-studio-text placeholder:text-studio-muted outline-none transition focus:border-studio-accent",
                isSideDocked ? "w-44 lg:w-full" : "w-36 focus:w-44 sm:w-44",
              )}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="absolute top-1/2 right-2 -translate-y-1/2 text-studio-muted hover:text-studio-text"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Aspect Ratio Segmented Control */}
          <div
            className="flex items-center rounded-lg border border-studio-border bg-studio-elevated p-0.5"
            title="Card aspect ratio"
          >
            {aspectOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onUpdateSettings({ aspectRatio: opt.value })}
                className={cn(
                  "rounded-md px-2 py-1 text-[11px] font-semibold transition",
                  settings.aspectRatio === opt.value
                    ? "bg-studio-surface text-studio-text shadow-xs"
                    : "text-studio-muted hover:text-studio-text",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Image Fit Toggle */}
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                imageFit: settings.imageFit === "cover" ? "contain" : "cover",
              })
            }
            title={`Image fit: ${settings.imageFit === "cover" ? "Cover (fill crop)" : "Contain (full logo)"}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-2 text-xs font-medium text-studio-text transition hover:border-studio-border-strong"
          >
            {settings.imageFit === "cover" ? (
              <Maximize2 className="h-3.5 w-3.5 text-studio-muted" />
            ) : (
              <Minimize2 className="h-3.5 w-3.5 text-studio-accent" />
            )}
            <span className={cn("hidden sm:inline", isSideDocked && "lg:hidden")}>
              {settings.imageFit === "cover" ? "Cover" : "Contain"}
            </span>
          </button>

          {/* Captions Toggle */}
          <button
            type="button"
            onClick={() => onUpdateSettings({ showCaptions: !settings.showCaptions })}
            title="Toggle card text captions"
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition",
              settings.showCaptions
                ? "border-studio-accent/40 bg-studio-accent-soft text-studio-accent"
                : "border-studio-border bg-studio-elevated text-studio-muted hover:text-studio-text",
            )}
          >
            <Captions className="h-3.5 w-3.5" />
            <span className={cn("hidden md:inline", isSideDocked && "lg:hidden")}>Captions</span>
          </button>

          {/* Traits Filter & Quick Tag Painter Toggle */}
          <button
            type="button"
            onClick={() => setShowTraitsBar((v) => !v)}
            title="Filter by trait or paint traits onto cards in 1 click"
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition",
              showTraitsBar || paintTag || activeTagFilter
                ? "border-studio-accent bg-studio-accent-soft text-studio-accent"
                : "border-studio-border bg-studio-elevated text-studio-text hover:border-studio-border-strong",
            )}
          >
            <Tag className="h-3.5 w-3.5" />
            <span className={cn(isSideDocked && "lg:hidden")}>Traits</span>
            {allProjectTags.length > 0 && (
              <span className="rounded bg-studio-surface px-1 py-0.5 font-mono text-[10px] text-studio-muted">
                {allProjectTags.length}
              </span>
            )}
          </button>

          {/* Add Text Card */}
          <button
            type="button"
            onClick={() => setShowTextComposer((v) => !v)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition",
              isSideDocked && "lg:flex-1 lg:justify-center",
              showTextComposer
                ? "border-studio-accent bg-studio-accent-soft text-studio-accent"
                : "border-studio-border bg-studio-elevated text-studio-text hover:border-studio-border-strong",
            )}
          >
            <Type className="h-3.5 w-3.5" />
            <span>Text Card</span>
          </button>

          {/* Upload Images */}
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg bg-studio-accent px-3 text-xs font-semibold text-white shadow-xs transition hover:opacity-90 disabled:opacity-60",
              isSideDocked && "lg:flex-1 lg:justify-center",
            )}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>{isUploading ? "Importing…" : "Add Images"}</span>
          </button>
        </div>
      </div>

      {/* Traits Filter & Quick Tag Painter Strip */}
      {(showTraitsBar || Boolean(paintTag) || Boolean(activeTagFilter)) && (
        <div className="flex shrink-0 flex-col gap-2 border-b border-studio-border bg-studio-elevated/45 px-3.5 py-2.5">
          {/* Paint Trait Row */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-studio-muted">
              <PaintBucket className="h-3.5 w-3.5 text-emerald-400" />
              Tag Painter:
            </span>
            <input
              type="text"
              value={paintInput}
              maxLength={24}
              onChange={(e) => setPaintInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && paintInput.trim()) {
                  onPaintTagChange(paintInput.trim());
                  setPaintInput("");
                }
              }}
              placeholder="Trait to stamp (e.g. Chaos)..."
              className="h-7 min-w-[140px] flex-1 rounded-lg border border-studio-border-strong bg-studio-surface px-2.5 text-xs text-studio-text outline-none focus:border-emerald-400"
            />
            <button
              type="button"
              disabled={!paintInput.trim()}
              onClick={() => {
                if (!paintInput.trim()) return;
                onPaintTagChange(paintInput.trim());
                setPaintInput("");
              }}
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-emerald-500 px-2.5 text-[11px] font-bold text-white transition hover:brightness-105 disabled:opacity-40"
            >
              Paint
            </button>
            {paintTag && (
              <button
                type="button"
                onClick={() => onPaintTagChange(null)}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-2 text-[11px] font-bold text-emerald-400 hover:bg-emerald-500/25"
              >
                Painting #{paintTag}
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Filter & Quick-Paint Existing Trait Chips */}
          {allProjectTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => onTagFilterChange(null)}
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[10px] font-semibold transition",
                  !activeTagFilter
                    ? "border-studio-accent bg-studio-accent-soft text-studio-accent"
                    : "border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text",
                )}
              >
                All
              </button>
              {allProjectTags.map((tag) => {
                const isFiltering = activeTagFilter?.toLowerCase() === tag.toLowerCase();
                const isPainting = paintTag?.toLowerCase() === tag.toLowerCase();
                return (
                  <div
                    key={tag}
                    className={cn(
                      "inline-flex items-center overflow-hidden rounded-full border text-[10px] font-semibold",
                      isPainting
                        ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                        : isFiltering
                          ? "border-studio-accent bg-studio-accent-soft text-studio-accent"
                          : "border-studio-border bg-studio-surface text-studio-muted",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => onTagFilterChange(isFiltering ? null : tag)}
                      title={`Filter pool by #${tag}`}
                      className="px-2 py-0.5 hover:text-studio-text"
                    >
                      #{tag}
                    </button>
                    <button
                      type="button"
                      onClick={() => onPaintTagChange(isPainting ? null : tag)}
                      title={isPainting ? "Stop painting this trait" : `Stamp #${tag} onto cards`}
                      className={cn(
                        "border-l border-studio-border px-1.5 py-0.5 transition hover:text-emerald-400",
                        isPainting && "text-emerald-400",
                      )}
                    >
                      <PaintBucket className="h-2.5 w-2.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Inline Text Card Composer */}
      {showTextComposer && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-studio-border bg-studio-elevated/60 px-3.5 py-2.5">
          <div className="flex items-center gap-1.5">
            {TEXT_CARD_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setTextColor(c)}
                className={cn(
                  "h-5 w-5 rounded-full border transition-transform hover:scale-110",
                  textColor === c ? "border-white ring-2 ring-studio-accent" : "border-black/20",
                )}
                style={{ backgroundColor: c }}
                title={c}
              />
            ))}
          </div>
          <div className="flex min-w-[180px] flex-1 items-center gap-1.5">
            <input
              type="text"
              value={textLabel}
              maxLength={48}
              autoFocus
              onChange={(e) => setTextLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleCreateTextCard();
                if (e.key === "Escape") setShowTextComposer(false);
              }}
              placeholder="Type card text and press Enter..."
              className="h-8 min-w-0 flex-1 rounded-lg border border-studio-border-strong bg-studio-surface px-2.5 text-xs font-medium text-studio-text outline-none focus:border-studio-accent"
            />
            <button
              type="button"
              disabled={!textLabel.trim()}
              onClick={handleCreateTextCard}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-studio-accent px-3 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>
      )}

      {/* Pool Cards Area (scrollable internally when side-docked!) */}
      <div
        ref={poolDropRef}
        className={cn(
          "relative flex min-h-[146px] flex-wrap content-start items-start gap-2.5 p-4",
          isSideDocked && "lg:flex-1 lg:overflow-y-auto lg:p-3.5",
        )}
      >
        {visibleIds.length === 0 ? (
          <div className="flex w-full flex-col items-center justify-center py-6 text-center">
            {poolCardIds.length === 0 ? (
              <>
                <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl border border-studio-border bg-studio-elevated text-studio-accent">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-studio-text">
                  Drop images here, click Add Images, or press Ctrl+V
                </p>
                <p className="mt-1 text-xs text-studio-muted">
                  Everything stays 100% local in your browser’s IndexedDB — instant auto-save, zero
                  uploads.
                </p>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1.5">
                <Sparkles className="h-5 w-5 text-studio-muted" />
                <p className="text-xs font-medium text-studio-muted">
                  No unranked cards match {activeTagFilter ? `#${activeTagFilter}` : `“${searchQuery}”`}.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onTagFilterChange(null);
                    onSearchChange("");
                  }}
                  className="mt-1 rounded-lg border border-studio-border-strong bg-studio-elevated px-2.5 py-1 text-[11px] font-semibold text-studio-text hover:border-studio-accent"
                >
                  Clear filter
                </button>
              </div>
            )}
          </div>
        ) : (
          visibleIds.map((cardId) => {
            const card = cardsById[cardId];
            if (!card) return null;
            const realIndex = poolCardIds.indexOf(cardId);
            return (
              <SortableTierCard
                key={card.id}
                card={card}
                index={realIndex}
                containerId={POOL_CONTAINER_ID}
                settings={settings}
                isSelected={selectedCardId === card.id}
                paintTag={paintTag}
                onSelect={onSelectCard}
                onEdit={onEditCard}
                onReturnToPool={() => {}}
                onDelete={onDeleteCard}
              />
            );
          })
        )}

        {/* File Drag Overlay */}
        {isFileDragging && (
          <div className="pointer-events-none absolute inset-2 z-20 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-studio-accent bg-studio-surface/90 backdrop-blur-xs">
            <ImagePlus className="mb-2 h-8 w-8 text-studio-accent" />
            <p className="text-sm font-bold text-studio-text">Release to add images to pool</p>
          </div>
        )}
      </div>
    </section>
  );
}
