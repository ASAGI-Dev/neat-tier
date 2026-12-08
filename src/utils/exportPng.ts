import { GRADIENT_PRESETS } from "../constants/presets";
import { loadImageBlob } from "../storage/db";
import type {
  BoardSettings,
  CardAspectRatio,
  CardSize,
  ExportOptions,
  TierCard,
  TierProject,
} from "../types/tier";
import { getReadableTextColor, hexWithAlpha } from "./color";

interface ThemePalette {
  canvas: string;
  surface: string;
  rowBg: string;
  border: string;
  dotColor: string;
  text: string;
  muted: string;
  cardBg: string;
}

const THEME_PALETTES: Record<BoardSettings["themeMode"], ThemePalette> = {
  dark: {
    canvas: "#0b0c10",
    surface: "#12141b",
    rowBg: "#151822",
    border: "rgba(255,255,255,0.09)",
    dotColor: "rgba(255,255,255,0.12)",
    text: "#f1f5f9",
    muted: "#94a3b8",
    cardBg: "#1e2230",
  },
  light: {
    canvas: "#f5f6f8",
    surface: "#ffffff",
    rowBg: "#f8fafc",
    border: "rgba(15,23,42,0.10)",
    dotColor: "rgba(15,23,42,0.14)",
    text: "#0f172a",
    muted: "#64748b",
    cardBg: "#e2e8f0",
  },
  midnight: {
    canvas: "#080d1a",
    surface: "#0e1629",
    rowBg: "#111c33",
    border: "rgba(148,163,184,0.16)",
    dotColor: "rgba(148,163,184,0.18)",
    text: "#f8fafc",
    muted: "#94a3b8",
    cardBg: "#172542",
  },
};

function getCardDimensions(aspect: CardAspectRatio, size: CardSize): { w: number; h: number } {
  const base = size === "sm" ? 84 : size === "lg" ? 124 : 102;
  if (aspect === "portrait") return { w: Math.round(base * 0.76), h: Math.round(base * 1.12) };
  if (aspect === "wide") return { w: Math.round(base * 1.38), h: Math.round(base * 0.84) };
  return { w: base, h: base };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) break;
    }
  }
  lines.push(current);

  // Truncate last line with ellipsis if still too wide
  const lastIdx = lines.length - 1;
  let last = lines[lastIdx];
  while (last.length > 1 && ctx.measureText(last).width > maxWidth) {
    last = `${last.slice(0, -2)}…`;
  }
  lines[lastIdx] = last;
  return lines.slice(0, maxLines);
}

async function loadBitmapsForProject(
  project: TierProject,
  cardIds: string[],
): Promise<Map<string, ImageBitmap>> {
  const map = new Map<string, ImageBitmap>();
  const uniqueImageIds = new Set<string>();
  for (const cardId of cardIds) {
    const card = project.cards[cardId];
    if (card?.kind === "image" && card.imageId) {
      uniqueImageIds.add(card.imageId);
    }
  }

  await Promise.all(
    Array.from(uniqueImageIds).map(async (imageId) => {
      const blob = await loadImageBlob(imageId);
      if (!blob) return;
      try {
        const bitmap = await createImageBitmap(blob);
        map.set(imageId, bitmap);
      } catch {
        // Ignore broken image
      }
    }),
  );
  return map;
}

function paintBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  settings: BoardSettings,
  palette: ThemePalette,
) {
  if (settings.backgroundType === "gradient") {
    const preset =
      GRADIENT_PRESETS.find((g) => g.id === settings.gradientPresetId) ?? GRADIENT_PRESETS[0];
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, preset.stops[0]);
    grad.addColorStop(1, preset.stops[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  if (settings.backgroundType === "custom") {
    ctx.fillStyle = settings.customBgColor || palette.canvas;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  ctx.fillStyle = palette.canvas;
  ctx.fillRect(0, 0, w, h);

  if (settings.backgroundType === "dots") {
    ctx.fillStyle = palette.dotColor;
    for (let x = 16; x < w; x += 22) {
      for (let y = 16; y < h; y += 22) {
        ctx.beginPath();
        ctx.arc(x, y, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (settings.backgroundType === "grid") {
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }
  }
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  card: TierCard,
  x: number,
  y: number,
  w: number,
  h: number,
  settings: BoardSettings,
  palette: ThemePalette,
  bitmap: ImageBitmap | undefined,
) {
  const radius = settings.cardStyle === "sharp" ? 2 : settings.cardStyle === "framed" ? 12 : 9;

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, radius);
  ctx.clip();

  if (card.kind === "image" && bitmap) {
    ctx.fillStyle = palette.cardBg;
    ctx.fillRect(x, y, w, h);

    const imgAspect = bitmap.width / bitmap.height;
    const boxAspect = w / h;

    if (settings.imageFit === "contain") {
      const pad = 4;
      const availW = w - pad * 2;
      const availH = h - pad * 2;
      let drawW = availW;
      let drawH = availH;
      if (imgAspect > availW / availH) {
        drawH = availW / imgAspect;
      } else {
        drawW = availH * imgAspect;
      }
      ctx.drawImage(bitmap, x + (w - drawW) / 2, y + (h - drawH) / 2, drawW, drawH);
    } else {
      let sx = 0;
      let sy = 0;
      let sw = bitmap.width;
      let sh = bitmap.height;
      if (imgAspect > boxAspect) {
        sw = bitmap.height * boxAspect;
        sx = (bitmap.width - sw) / 2;
      } else {
        sh = bitmap.width / boxAspect;
        sy = (bitmap.height - sh) / 2;
      }
      ctx.drawImage(bitmap, sx, sy, sw, sh, x, y, w, h);
    }

    if (settings.showCaptions && card.label.trim()) {
      const scrimH = Math.max(24, Math.round(h * 0.34));
      const grad = ctx.createLinearGradient(x, y + h - scrimH, x, y + h);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, "rgba(0,0,0,0.82)");
      ctx.fillStyle = grad;
      ctx.fillRect(x, y + h - scrimH, w, scrimH);

      ctx.fillStyle = "#ffffff";
      ctx.font = "600 11px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      const [line] = wrapTextLines(ctx, card.label, w - 12, 1);
      if (line) {
        ctx.fillText(line, x + w / 2, y + h - 5);
      }
    }
  } else {
    const accent = card.accentColor || "#6366F1";
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, hexWithAlpha(accent, 0.92));
    grad.addColorStop(1, hexWithAlpha(accent, 0.65));
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = getReadableTextColor(accent);
    ctx.font = "700 13px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lines = wrapTextLines(ctx, card.label || "Card", w - 16, 3);
    const lineHeight = 16;
    const totalTextH = lines.length * lineHeight;
    const startY = y + h / 2 - totalTextH / 2 + lineHeight / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, x + w / 2, startY + idx * lineHeight);
    });
  }

  ctx.restore();

  // Crisp subtle border or frame
  ctx.save();
  drawRoundedRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, radius);
  ctx.strokeStyle =
    settings.cardStyle === "framed"
      ? settings.themeMode === "light"
        ? "rgba(15,23,42,0.18)"
        : "rgba(255,255,255,0.22)"
      : palette.border;
  ctx.lineWidth = settings.cardStyle === "framed" ? 2 : 1;
  ctx.stroke();
  ctx.restore();
}

export async function renderProjectToCanvas(
  project: TierProject,
  options: ExportOptions,
): Promise<HTMLCanvasElement> {
  const { settings } = project;
  const palette = THEME_PALETTES[settings.themeMode];
  const rowsToDraw = options.includeEmptyRows
    ? project.rows
    : project.rows.filter((r) => r.cardIds.length > 0);
  const effectiveRows = rowsToDraw.length > 0 ? rowsToDraw : project.rows;

  const visibleCardIds = effectiveRows.flatMap((r) => r.cardIds);
  const bitmaps = await loadBitmapsForProject(project, visibleCardIds);

  try {
    const padding = options.padding;
    const labelColW = 104;
    const cardGap = 8;
    const rowInnerPad = 10;
    const rowGap = 6;
    const { w: cardW, h: cardH } = getCardDimensions(settings.aspectRatio, settings.cardSize);

    // Choose logical board width based on frame preset
    const boardWidth =
      options.frame === "4:5" ? 820 : options.frame === "1:1" ? 960 : 1120;
    const cardAreaW = boardWidth - labelColW - rowInnerPad * 2;
    const cardsPerLine = Math.max(1, Math.floor((cardAreaW + cardGap) / (cardW + cardGap)));

    const rowLayouts = effectiveRows.map((row) => {
      const count = row.cardIds.length;
      const lines = Math.max(1, Math.ceil(count / cardsPerLine));
      const height = Math.max(cardH + rowInnerPad * 2, lines * cardH + (lines - 1) * cardGap + rowInnerPad * 2);
      return { row, height };
    });

    const titleHeight = options.includeTitle ? (project.description.trim() ? 66 : 44) : 0;
    const rowsTotalHeight =
      rowLayouts.reduce((sum, r) => sum + r.height, 0) +
      Math.max(0, rowLayouts.length - 1) * rowGap;
    const watermarkHeight = options.includeWatermark ? 28 : 0;

    const contentW = boardWidth;
    const contentH = titleHeight + rowsTotalHeight + watermarkHeight;

    let canvasW = contentW + padding * 2;
    let canvasH = contentH + padding * 2;

    if (options.frame !== "auto") {
      const ratioMap = {
        "16:9": 16 / 9,
        "4:5": 4 / 5,
        "1:1": 1,
      };
      const targetRatio = ratioMap[options.frame];
      const currentRatio = canvasW / canvasH;
      if (currentRatio < targetRatio) {
        canvasW = Math.ceil(canvasH * targetRatio);
      } else {
        canvasH = Math.ceil(canvasW / targetRatio);
      }
    }

    const offsetX = Math.round((canvasW - contentW) / 2);
    const offsetY = Math.round((canvasH - contentH) / 2);

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(canvasW * options.scale);
    canvas.height = Math.round(canvasH * options.scale);

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not initialize 2D canvas context");

    ctx.scale(options.scale, options.scale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    paintBackground(ctx, canvasW, canvasH, settings, palette);

    // Header Title
    let cursorY = offsetY;
    if (options.includeTitle) {
      ctx.fillStyle =
        settings.backgroundType === "custom"
          ? getReadableTextColor(settings.customBgColor)
          : palette.text;
      ctx.font = "800 26px Inter, system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(project.title || "Untitled Tier List", offsetX, cursorY);

      if (project.description.trim()) {
        ctx.fillStyle = palette.muted;
        ctx.font = "500 13px Inter, system-ui, sans-serif";
        ctx.fillText(project.description.trim().slice(0, 110), offsetX, cursorY + 34);
      }
      cursorY += titleHeight;
    }

    // Outer Board Frame
    const boardRadius = 14;
    ctx.save();
    drawRoundedRect(ctx, offsetX, cursorY, contentW, rowsTotalHeight, boardRadius);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Draw Rows
    let rowY = cursorY;
    for (const { row, height } of rowLayouts) {
      const rowRadius = 10;
      const rx = offsetX;
      const ry = rowY;

      // Row card area container
      ctx.save();
      drawRoundedRect(ctx, rx, ry, contentW, height, rowRadius);
      ctx.fillStyle = palette.rowBg;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.clip();

      // Label Block
      ctx.fillStyle = row.color;
      ctx.fillRect(rx, ry, labelColW, height);

      // Label Text
      const labelInk = getReadableTextColor(row.color);
      ctx.fillStyle = labelInk;
      const fontSize = row.label.length <= 2 ? 24 : row.label.length <= 5 ? 18 : 14;
      ctx.font = `800 ${fontSize}px Inter, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const labelLines = wrapTextLines(ctx, row.label || "?", labelColW - 16, 3);
      const lh = fontSize + 4;
      const textStartY = ry + height / 2 - (labelLines.length * lh) / 2 + lh / 2;
      labelLines.forEach((line, idx) => {
        ctx.fillText(line, rx + labelColW / 2, textStartY + idx * lh);
      });

      // Cards
      row.cardIds.forEach((cardId, idx) => {
        const card = project.cards[cardId];
        if (!card) return;
        const col = idx % cardsPerLine;
        const line = Math.floor(idx / cardsPerLine);
        const cx = rx + labelColW + rowInnerPad + col * (cardW + cardGap);
        const cy = ry + rowInnerPad + line * (cardH + cardGap);
        const bitmap = card.imageId ? bitmaps.get(card.imageId) : undefined;
        drawCard(ctx, card, cx, cy, cardW, cardH, settings, palette, bitmap);
      });

      ctx.restore();
      rowY += height + rowGap;
    }

    // Optional subtle watermark
    if (options.includeWatermark) {
      ctx.fillStyle = palette.muted;
      ctx.font = "600 11px 'JetBrains Mono', ui-monospace, monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText("Made with NeatTier · ASAGI-Dev", offsetX + contentW, offsetY + contentH);
    }

    return canvas;
  } finally {
    for (const bmp of bitmaps.values()) {
      bmp.close();
    }
  }
}

export async function exportProjectToPngBlob(
  project: TierProject,
  options: ExportOptions,
): Promise<Blob> {
  const canvas = await renderProjectToCanvas(project, options);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), "image/png", 1);
  });
  if (!blob) throw new Error("Failed to generate PNG blob");
  return blob;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyPngBlobToClipboard(blob: Blob): Promise<void> {
  if (!navigator.clipboard || typeof ClipboardItem === "undefined") {
    throw new Error("Clipboard image copy is not supported in this browser.");
  }
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}
