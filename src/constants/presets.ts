import type {
  BoardSettings,
  CompassAxisLabels,
  GradientPreset,
  TemplateDefinition,
  TierProject,
} from "../types/tier";

export const POOL_CONTAINER_ID = "__pool__";
export const COMPASS_CONTAINER_ID = "__compass__";

export const DEFAULT_COMPASS_LABELS: CompassAxisLabels = {
  top: "Overrated",
  bottom: "Underrated",
  left: "Casual",
  right: "Hardcore",
};

export const COMPASS_AXIS_PRESETS: Array<{ id: string; name: string; labels: CompassAxisLabels }> = [
  {
    id: "overrated-casual",
    name: "Overrated / Hardcore",
    labels: { top: "Overrated", bottom: "Underrated", left: "Casual", right: "Hardcore" },
  },
  {
    id: "dnd-alignment",
    name: "Lawful / Good (RPG)",
    labels: { top: "Good", bottom: "Evil", left: "Lawful", right: "Chaotic" },
  },
  {
    id: "peak-cozy",
    name: "Peak / Cozy",
    labels: { top: "Peak", bottom: "Mid", left: "Cozy", right: "Sweaty" },
  },
  {
    id: "mainstream-nostalgic",
    name: "Mainstream / Retro",
    labels: { top: "Mainstream", bottom: "Hidden Gem", left: "Nostalgic", right: "Modern" },
  },
];

export const TIER_COLOR_SWATCHES = [
  "#FF5C77", // Coral Rose (S)
  "#FF8E53", // Tangerine (A)
  "#FFCA4B", // Amber Gold (B)
  "#A3E635", // Lime Mint (C)
  "#34D399", // Emerald (D)
  "#38BDF8", // Sky Cyan (E)
  "#818CF8", // Indigo (F)
  "#C084FC", // Violet
  "#F472B6", // Pink
  "#94A3B8", // Slate
  "#FB7185", // Crimson Soft
  "#2DD4BF", // Teal
] as const;

export const TEXT_CARD_COLORS = [
  "#6366F1",
  "#EC4899",
  "#F59E0B",
  "#10B981",
  "#0EA5E9",
  "#8B5CF6",
  "#EF4444",
  "#14B8A6",
] as const;

export interface StampPreset {
  symbol: string;
  name: string;
  defaultRotation: number;
  bgColor?: string;
}

export const CARD_STAMP_PRESETS: StampPreset[] = [
  { symbol: "👑", name: "Crown", defaultRotation: -12 },
  { symbol: "🔥", name: "Hot", defaultRotation: 10 },
  { symbol: "⭐", name: "Star", defaultRotation: -8 },
  { symbol: "💎", name: "Gem", defaultRotation: 8 },
  { symbol: "❤️", name: "Love", defaultRotation: -10 },
  { symbol: "💀", name: "Skull", defaultRotation: 12 },
  { symbol: "⚡", name: "Meta", defaultRotation: -6 },
  { symbol: "👀", name: "Eyes", defaultRotation: 6 },
  { symbol: "GOAT", name: "GOAT Badge", defaultRotation: -12, bgColor: "#F59E0B" },
  { symbol: "HOT", name: "Hot Take", defaultRotation: 10, bgColor: "#EF4444" },
  { symbol: "PEAK", name: "Peak", defaultRotation: -8, bgColor: "#8B5CF6" },
  { symbol: "MVP", name: "MVP", defaultRotation: 8, bgColor: "#10B981" },
  { symbol: "MID", name: "Mid", defaultRotation: -6, bgColor: "#64748B" },
];

export const GRADIENT_PRESETS: GradientPreset[] = [
  {
    id: "obsidian-violet",
    name: "Obsidian Violet",
    css: "linear-gradient(135deg, #0d0f1a 0%, #1d1534 100%)",
    stops: ["#0d0f1a", "#1d1534"],
    angleDeg: 135,
  },
  {
    id: "midnight-ocean",
    name: "Midnight Ocean",
    css: "linear-gradient(135deg, #081226 0%, #0f2942 100%)",
    stops: ["#081226", "#0f2942"],
    angleDeg: 135,
  },
  {
    id: "carbon-ember",
    name: "Carbon Ember",
    css: "linear-gradient(135deg, #141115 0%, #2a181c 100%)",
    stops: ["#141115", "#2a181c"],
    angleDeg: 135,
  },
  {
    id: "studio-paper",
    name: "Studio Paper",
    css: "linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)",
    stops: ["#f8fafc", "#e2e8f0"],
    angleDeg: 135,
  },
  {
    id: "soft-aurora",
    name: "Soft Aurora",
    css: "linear-gradient(135deg, #eef2ff 0%, #fae8ff 100%)",
    stops: ["#eef2ff", "#fae8ff"],
    angleDeg: 135,
  },
];

export const PROJECT_TEMPLATES: TemplateDefinition[] = [
  {
    id: "classic-sd",
    name: "Classic S–D",
    description: "Clean 5-tier layout for everyday rankings",
    rows: [
      { label: "S", color: "#FF5C77" },
      { label: "A", color: "#FF8E53" },
      { label: "B", color: "#FFCA4B" },
      { label: "C", color: "#A3E635" },
      { label: "D", color: "#38BDF8" },
    ],
  },
  {
    id: "extended-sf",
    name: "Extended S–F",
    description: "7-tier breakdown for deep game, anime, or album rankings",
    rows: [
      { label: "S", color: "#FF5C77" },
      { label: "A", color: "#FF8E53" },
      { label: "B", color: "#FFCA4B" },
      { label: "C", color: "#A3E635" },
      { label: "D", color: "#34D399" },
      { label: "E", color: "#38BDF8" },
      { label: "F", color: "#818CF8" },
    ],
  },
  {
    id: "quick-3",
    name: "Quick 3-Tier",
    description: "Fast Top / Mid / Pass sorting board",
    rows: [
      { label: "Top", color: "#FF5C77" },
      { label: "Solid", color: "#FFCA4B" },
      { label: "Skip", color: "#94A3B8" },
    ],
  },
  {
    id: "vibes",
    name: "GOAT to Meh",
    description: "Expressive labels ready for Discord & streams",
    rows: [
      { label: "GOAT", color: "#FF5C77" },
      { label: "Great", color: "#FF8E53" },
      { label: "Good", color: "#FFCA4B" },
      { label: "Okay", color: "#34D399" },
      { label: "Meh", color: "#818CF8" },
    ],
  },
];

export const DEFAULT_BOARD_SETTINGS: BoardSettings = {
  themeMode: "dark",
  viewMode: "tiers",
  backgroundType: "solid",
  customBgColor: "#10121a",
  gradientPresetId: "obsidian-violet",
  aspectRatio: "square",
  imageFit: "cover",
  cardStyle: "rounded",
  cardSize: "md",
  showCaptions: true,
  showBoardTitle: true,
};

export function createId(prefix = "nt"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createProjectFromTemplate(
  templateId = "classic-sd",
  title = "Untitled Tier List",
  seedDemoCards = false,
): TierProject {
  const template = PROJECT_TEMPLATES.find((t) => t.id === templateId) ?? PROJECT_TEMPLATES[0];
  const now = Date.now();
  const rows = template.rows.map((row) => ({
    id: createId("row"),
    label: row.label,
    color: row.color,
    cardIds: [] as string[],
  }));

  const cards: TierProject["cards"] = {};
  const poolCardIds: string[] = [];

  if (seedDemoCards) {
    const starterItems: Array<{ label: string; color: string; tags: string[]; rowIndex?: number }> = [
      { label: "Drag me", color: "#6366F1", tags: ["Tactile", "Core"], rowIndex: 0 },
      { label: "Paste Ctrl+V", color: "#EC4899", tags: ["Fast", "Workflow"] },
      { label: "Drop Images", color: "#10B981", tags: ["Media", "Fast"] },
      { label: "Press S/A/B", color: "#F59E0B", tags: ["Keyboard", "Core"] },
    ];
    starterItems.forEach((item, idx) => {
      const id = createId("card");
      cards[id] = {
        id,
        kind: "text",
        label: item.label,
        tags: item.tags,
        accentColor: item.color,
        createdAt: now + idx,
      };
      if (item.rowIndex !== undefined && rows[item.rowIndex]) {
        rows[item.rowIndex].cardIds.push(id);
      } else {
        poolCardIds.push(id);
      }
    });
  }

  return {
    id: createId("proj"),
    title,
    description: "",
    rows,
    poolCardIds,
    cards,
    compassLabels: { ...DEFAULT_COMPASS_LABELS },
    compassPositions: {},
    settings: { ...DEFAULT_BOARD_SETTINGS },
    createdAt: now,
    updatedAt: now,
  };
}
