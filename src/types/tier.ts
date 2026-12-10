export type CardAspectRatio = "square" | "portrait" | "wide";
export type CardImageFit = "cover" | "contain";
export type CardStyle = "rounded" | "sharp" | "framed";
export type CardSize = "sm" | "md" | "lg";
export type ThemeMode = "dark" | "light" | "midnight" | "playful";
export type PoolDockPosition = "bottom" | "left" | "right";
export type BoardViewMode = "tiers" | "compass";
export type BoardBackgroundType = "solid" | "dots" | "grid" | "gradient" | "custom";

export interface CompassAxisLabels {
  top: string;
  bottom: string;
  left: string;
  right: string;
}

export interface CompassPosition {
  /** Normalized 0..1 horizontal position (0 = left, 1 = right) */
  x: number;
  /** Normalized 0..1 vertical position (0 = top, 1 = bottom) */
  y: number;
}
export type ExportFramePreset = "auto" | "16:9" | "4:5" | "1:1";

export interface CardStamp {
  id: string;
  /** Emoji or short badge text, e.g. "👑", "🔥", "GOAT" */
  symbol: string;
  /** Normalized X coordinate relative to card width (allows -0.14..1.14 for pop-out!) */
  x: number;
  /** Normalized Y coordinate relative to card height (allows -0.14..1.14 for pop-out!) */
  y: number;
  /** Playful rotation angle in degrees (-28..28) */
  rotation: number;
  /** Optional vinyl badge background color (undefined = floating emoji sticker) */
  bgColor?: string;
}

export interface TierCard {
  id: string;
  kind: "image" | "text";
  label: string;
  /** Optional blog-card style title rendered outside/below the image inside the same card container */
  cardTitle?: string;
  /** Optional array of traits/genres (e.g. ["Kind", "Chaos"]) for filtering & Taste DNA analytics */
  tags?: string[];
  /** Optional pop-out stickers/stamps positioned anywhere on or around the card */
  stamps?: CardStamp[];
  imageId?: string;
  accentColor?: string;
  createdAt: number;
}

export interface TierRow {
  id: string;
  label: string;
  color: string;
  cardIds: string[];
}

export interface BoardSettings {
  themeMode: ThemeMode;
  viewMode?: BoardViewMode;
  backgroundType: BoardBackgroundType;
  customBgColor: string;
  gradientPresetId: string;
  aspectRatio: CardAspectRatio;
  imageFit: CardImageFit;
  cardStyle: CardStyle;
  cardSize: CardSize;
  showCaptions: boolean;
  showBoardTitle: boolean;
}

export interface TierProject {
  id: string;
  title: string;
  description: string;
  rows: TierRow[];
  poolCardIds: string[];
  cards: Record<string, TierCard>;
  compassLabels?: CompassAxisLabels;
  compassPositions?: Record<string, CompassPosition>;
  settings: BoardSettings;
  createdAt: number;
  updatedAt: number;
}

export interface ProjectSnapshot {
  rows: TierRow[];
  poolCardIds: string[];
  cards: Record<string, TierCard>;
  compassPositions?: Record<string, CompassPosition>;
}

export type ExportBoardContainer = "padded" | "floating";

export interface ExportOptions {
  scale: 2 | 3;
  frame: ExportFramePreset;
  boardContainer: ExportBoardContainer;
  includeTitle: boolean;
  includeWatermark: boolean;
  includeEmptyRows: boolean;
  padding: number;
}

export interface TemplateDefinition {
  id: string;
  name: string;
  description: string;
  rows: Array<{ label: string; color: string }>;
}

export interface GradientPreset {
  id: string;
  name: string;
  css: string;
  stops: [string, string];
  angleDeg: number;
}

export interface BackupPayload {
  version: 1;
  exportedAt: number;
  project: TierProject;
  images: Record<string, string>;
}
