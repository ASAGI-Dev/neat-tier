import { DEFAULT_COMPASS_LABELS, GRADIENT_PRESETS } from "../constants/presets";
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
  playful: {
    canvas: "#fff7ed",
    surface: "#ffffff",
    rowBg: "#fffdf9",
    border: "rgba(30,27,75,0.14)",
    dotColor: "rgba(244,63,94,0.20)",
    text: "#1e1b4b",
    muted: "#6b5e7a",
    cardBg: "#ffedd5",
  },
};

function getCardDimensions(aspect: CardAspectRatio, size: CardSize): { w: number; h: number } {
  const base = size === "sm" ? 84 : size === "lg" ? 124 : 102;
  if (aspect === "portrait") return { w: Math.round(base * 0.78), h: Math.round(base * 1.14) };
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

  const lastIdx = lines.length - 1;
  let last = lines[lastIdx];
  while (last.length > 1 && ctx.measureText(last).width > maxWidth) {
    last = `${last.slice(0, -2)}…`;
  }
  lines[lastIdx] = last;
  return lines.slice(0, maxLines);
}

function measureCardFooterHeight(
  measureCtx: CanvasRenderingContext2D,
  card: TierCard,
  cardW: number,
): number {
  if (card.kind !== "image" || !card.cardTitle?.trim()) return 0;
  measureCtx.font = "700 11px Inter, system-ui, sans-serif";
  const lines = wrapTextLines(measureCtx, card.cardTitle, cardW - 14, 2);
  return Math.max(24, lines.length * 14 + 10);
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
        ctx.arc(x, y, 1.15, 0, Math.PI * 2);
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
  mediaH: number,
  footerH: number,
  settings: BoardSettings,
  palette: ThemePalette,
  bitmap: ImageBitmap | undefined,
) {
  const totalH = mediaH + footerH;
  const isPlayful = settings.themeMode === "playful";
  const radius =
    settings.cardStyle === "sharp"
      ? 2
      : settings.cardStyle === "framed" || isPlayful
        ? 14
        : 9;

  // Playful tactile offset lip shadow
  if (isPlayful) {
    ctx.save();
    drawRoundedRect(ctx, x, y + 3, w, totalH, radius);
    ctx.fillStyle = "rgba(30, 27, 75, 0.14)";
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  drawRoundedRect(ctx, x, y, w, totalH, radius);
  ctx.clip();

  if (card.kind === "image" && bitmap) {
    ctx.fillStyle = palette.cardBg;
    ctx.fillRect(x, y, w, mediaH);

    const imgAspect = bitmap.width / bitmap.height;
    const boxAspect = w / mediaH;

    if (settings.imageFit === "contain") {
      const pad = 4;
      const availW = w - pad * 2;
      const availH = mediaH - pad * 2;
      let drawW = availW;
      let drawH = availH;
      if (imgAspect > availW / availH) {
        drawH = availW / imgAspect;
      } else {
        drawW = availH * imgAspect;
      }
      ctx.drawImage(bitmap, x + (w - drawW) / 2, y + (mediaH - drawH) / 2, drawW, drawH);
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
      ctx.drawImage(bitmap, sx, sy, sw, sh, x, y, w, mediaH);
    }

    // Optional overlay caption inside the image banner
    if (settings.showCaptions && card.label.trim()) {
      const scrimH = Math.max(22, Math.round(mediaH * 0.34));
      const grad = ctx.createLinearGradient(x, y + mediaH - scrimH, x, y + mediaH);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, "rgba(0,0,0,0.82)");
      ctx.fillStyle = grad;
      ctx.fillRect(x, y + mediaH - scrimH, w, scrimH);

      ctx.fillStyle = "#ffffff";
      ctx.font = "600 10px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      const [line] = wrapTextLines(ctx, card.label, w - 12, 1);
      if (line) {
        ctx.fillText(line, x + w / 2, y + mediaH - 5);
      }
    }

    // Optional blog-card external footer below the image
    if (footerH > 0 && card.cardTitle?.trim()) {
      const fy = y + mediaH;
      ctx.fillStyle = card.accentColor || palette.surface;
      ctx.fillRect(x, fy, w, footerH);

      // Subtle divider line
      ctx.fillStyle = palette.border;
      ctx.fillRect(x, fy, w, 1);

      ctx.fillStyle = card.accentColor ? getReadableTextColor(card.accentColor) : palette.text;
      ctx.font = "700 11px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const lines = wrapTextLines(ctx, card.cardTitle, w - 14, 2);
      const lineH = 14;
      const startY = fy + footerH / 2 - (lines.length * lineH) / 2 + lineH / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, x + w / 2, startY + idx * lineH);
      });
    }
  } else {
    const accent = card.accentColor || "#6366F1";
    const grad = ctx.createLinearGradient(x, y, x + w, y + mediaH);
    grad.addColorStop(0, hexWithAlpha(accent, 0.92));
    grad.addColorStop(1, hexWithAlpha(accent, 0.65));
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, mediaH);

    ctx.fillStyle = getReadableTextColor(accent);
    ctx.font = "700 13px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lines = wrapTextLines(ctx, card.label || "Card", w - 16, 3);
    const lineHeight = 16;
    const totalTextH = lines.length * lineHeight;
    const startY = y + mediaH / 2 - totalTextH / 2 + lineHeight / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, x + w / 2, startY + idx * lineHeight);
    });
  }

  ctx.restore();

  // Crisp border / frame
  ctx.save();
  drawRoundedRect(ctx, x + 0.5, y + 0.5, w - 1, totalH - 1, radius);
  ctx.strokeStyle =
    settings.cardStyle === "framed" || isPlayful
      ? settings.themeMode === "light" || isPlayful
        ? "rgba(30,27,75,0.20)"
        : "rgba(255,255,255,0.22)"
      : palette.border;
  ctx.lineWidth = settings.cardStyle === "framed" || isPlayful ? 2 : 1;
  ctx.stroke();
  ctx.restore();
}

function drawCardStamps(
  ctx: CanvasRenderingContext2D,
  card: TierCard,
  x: number,
  y: number,
  w: number,
  totalH: number,
) {
  if (!card.stamps || card.stamps.length === 0) return;
  for (const stamp of card.stamps) {
    const sx = x + stamp.x * w;
    const sy = y + stamp.y * totalH;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate((stamp.rotation * Math.PI) / 180);

    if (stamp.bgColor) {
      const label = stamp.symbol.toUpperCase();
      ctx.font = "900 10px Inter, system-ui, sans-serif";
      const tw = ctx.measureText(label).width;
      const pillW = Math.max(28, tw + 12);
      const pillH = 18;

      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 2;

      drawRoundedRect(ctx, -pillW / 2, -pillH / 2, pillW, pillH, 5);
      ctx.fillStyle = stamp.bgColor;
      ctx.fill();

      ctx.shadowColor = "transparent";
      ctx.strokeStyle = "rgba(255,255,255,0.92)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = getReadableTextColor(stamp.bgColor);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 0, 0.5);
    } else {
      ctx.shadowColor = "rgba(0,0,0,0.5)";
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 2;
      ctx.font = "22px 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(stamp.symbol, 0, 1);
    }

    ctx.restore();
  }
}

export async function renderProjectToCanvas(
  project: TierProject,
  options: ExportOptions,
): Promise<HTMLCanvasElement> {
  if (project.settings.viewMode === "compass") {
    return renderCompassToCanvas(project, options);
  }
  const { settings } = project;
  const palette = THEME_PALETTES[settings.themeMode];
  const rowsToDraw = options.includeEmptyRows
    ? project.rows
    : project.rows.filter((r) => r.cardIds.length > 0);
  const effectiveRows = rowsToDraw.length > 0 ? rowsToDraw : project.rows;

  const visibleCardIds = effectiveRows.flatMap((r) => r.cardIds);
  const bitmaps = await loadBitmapsForProject(project, visibleCardIds);

  try {
    const measureCanvas = document.createElement("canvas");
    const measureCtx = measureCanvas.getContext("2d");
    if (!measureCtx) throw new Error("Could not initialize measure context");

    const padding = options.padding;
    const isPaddedContainer = options.boardContainer !== "floating";
    const containerPad = isPaddedContainer ? 12 : 0;
    const labelColW = 104;
    const cardGap = 8;
    const rowInnerPad = 10;
    const rowGap = 8;
    const { w: cardW, h: cardH } = getCardDimensions(settings.aspectRatio, settings.cardSize);

    const boardWidth =
      options.frame === "4:5" ? 820 : options.frame === "1:1" ? 960 : 1120;
    const innerRowWidth = boardWidth - containerPad * 2;
    const cardAreaW = innerRowWidth - labelColW - rowInnerPad * 2;
    const cardsPerLine = Math.max(1, Math.floor((cardAreaW + cardGap) / (cardW + cardGap)));

    const rowLayouts = effectiveRows.map((row) => {
      const cardMeta = row.cardIds.map((cardId) => {
        const card = project.cards[cardId];
        const footerH = card ? measureCardFooterHeight(measureCtx, card, cardW) : 0;
        return { cardId, card, footerH };
      });

      const lineCount = Math.max(1, Math.ceil(cardMeta.length / cardsPerLine));
      const lineHeights: number[] = [];
      for (let line = 0; line < lineCount; line++) {
        const slice = cardMeta.slice(line * cardsPerLine, (line + 1) * cardsPerLine);
        const maxFooter = slice.reduce((m, c) => Math.max(m, c.footerH), 0);
        lineHeights.push(cardH + maxFooter);
      }

      const contentH =
        lineHeights.reduce((sum, lh) => sum + lh, 0) +
        Math.max(0, lineHeights.length - 1) * cardGap;
      const height = Math.max(cardH + rowInnerPad * 2, contentH + rowInnerPad * 2);

      return { row, cardMeta, lineHeights, height };
    });

    const titleHeight = options.includeTitle ? (project.description.trim() ? 66 : 44) : 0;
    const rowsTotalHeight =
      rowLayouts.reduce((sum, r) => sum + r.height, 0) +
      Math.max(0, rowLayouts.length - 1) * rowGap;
    const boardContainerHeight = rowsTotalHeight + containerPad * 2;
    const watermarkHeight = options.includeWatermark ? 28 : 0;

    const contentW = boardWidth;
    const contentH = titleHeight + boardContainerHeight + watermarkHeight;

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

    // Outer Board Frame (only drawn in "padded" Studio Frame mode with concentric padding)
    const isPlayful = settings.themeMode === "playful";
    const rowRadius = isPlayful ? 14 : 10;
    if (isPaddedContainer) {
      const boardRadius = rowRadius + 6;
      ctx.save();
      drawRoundedRect(ctx, offsetX, cursorY, contentW, boardContainerHeight, boardRadius);
      ctx.fillStyle = palette.surface;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = isPlayful ? 2 : 1;
      ctx.stroke();
      ctx.restore();
    }

    // Draw Rows (defer pop-out stamps so they render cleanly above row/card clips)
    const deferredStamps: Array<{
      card: TierCard;
      x: number;
      y: number;
      w: number;
      totalH: number;
    }> = [];
    let rowY = cursorY + containerPad;
    for (const { row, cardMeta, lineHeights, height } of rowLayouts) {
      const rx = offsetX + containerPad;
      const ry = rowY;

      ctx.save();
      drawRoundedRect(ctx, rx, ry, innerRowWidth, height, rowRadius);
      ctx.fillStyle = palette.rowBg;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = isPlayful ? 2 : 1;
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
      const lineOffsets: number[] = [];
      let accY = ry + rowInnerPad;
      for (const lhVal of lineHeights) {
        lineOffsets.push(accY);
        accY += lhVal + cardGap;
      }

      cardMeta.forEach(({ card, footerH }, idx) => {
        if (!card) return;
        const col = idx % cardsPerLine;
        const line = Math.floor(idx / cardsPerLine);
        const cx = rx + labelColW + rowInnerPad + col * (cardW + cardGap);
        const cy = lineOffsets[line];
        const bitmap = card.imageId ? bitmaps.get(card.imageId) : undefined;
        drawCard(ctx, card, cx, cy, cardW, cardH, footerH, settings, palette, bitmap);
        if (card.stamps && card.stamps.length > 0) {
          deferredStamps.push({ card, x: cx, y: cy, w: cardW, totalH: cardH + footerH });
        }
      });

      ctx.restore();
      rowY += height + rowGap;
    }

    // Paint all pop-out stamps cleanly on top of row boundaries
    for (const item of deferredStamps) {
      drawCardStamps(ctx, item.card, item.x, item.y, item.w, item.totalH);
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

async function renderCompassToCanvas(
  project: TierProject,
  options: ExportOptions,
): Promise<HTMLCanvasElement> {
  const { settings } = project;
  const palette = THEME_PALETTES[settings.themeMode];
  const labels = project.compassLabels ?? DEFAULT_COMPASS_LABELS;
  const positions = project.compassPositions ?? {};
  const placedIds = Object.keys(positions).filter((id) => Boolean(project.cards[id]));
  const bitmaps = await loadBitmapsForProject(project, placedIds);

  try {
    const measureCanvas = document.createElement("canvas");
    const measureCtx = measureCanvas.getContext("2d");
    if (!measureCtx) throw new Error("Could not initialize measure context");

    const padding = options.padding;
    const { w: cardW, h: cardH } = getCardDimensions(settings.aspectRatio, settings.cardSize);
    const boardW = options.frame === "4:5" ? 820 : options.frame === "1:1" ? 960 : 1080;
    const planeH = options.frame === "4:5" ? 880 : options.frame === "1:1" ? 820 : 660;

    const titleHeight = options.includeTitle ? (project.description.trim() ? 66 : 44) : 0;
    const watermarkHeight = options.includeWatermark ? 28 : 0;
    const contentW = boardW;
    const contentH = titleHeight + planeH + watermarkHeight;

    let canvasW = contentW + padding * 2;
    let canvasH = contentH + padding * 2;

    if (options.frame !== "auto") {
      const ratioMap = { "16:9": 16 / 9, "4:5": 4 / 5, "1:1": 1 };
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

    let cursorY = offsetY;
    if (options.includeTitle) {
      ctx.fillStyle =
        settings.backgroundType === "custom"
          ? getReadableTextColor(settings.customBgColor)
          : palette.text;
      ctx.font = "800 26px Inter, system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(project.title || "Untitled Alignment Compass", offsetX, cursorY);

      if (project.description.trim()) {
        ctx.fillStyle = palette.muted;
        ctx.font = "500 13px Inter, system-ui, sans-serif";
        ctx.fillText(project.description.trim().slice(0, 110), offsetX, cursorY + 34);
      }
      cursorY += titleHeight;
    }

    const px = offsetX;
    const py = cursorY;
    const radius = settings.themeMode === "playful" ? 20 : 14;

    ctx.save();
    drawRoundedRect(ctx, px, py, contentW, planeH, radius);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.clip();

    // Subtle 4-quadrant tints
    const halfW = contentW / 2;
    const halfH = planeH / 2;
    ctx.fillStyle = "rgba(244, 63, 94, 0.05)";
    ctx.fillRect(px, py, halfW, halfH);
    ctx.fillStyle = "rgba(245, 158, 11, 0.05)";
    ctx.fillRect(px + halfW, py, halfW, halfH);
    ctx.fillStyle = "rgba(16, 185, 129, 0.05)";
    ctx.fillRect(px, py + halfH, halfW, halfH);
    ctx.fillStyle = "rgba(14, 165, 233, 0.05)";
    ctx.fillRect(px + halfW, py + halfH, halfW, halfH);

    // Quarter dashed sub-grid
    ctx.save();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    [0.25, 0.75].forEach((f) => {
      ctx.beginPath();
      ctx.moveTo(px + contentW * f, py);
      ctx.lineTo(px + contentW * f, py + planeH);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px, py + planeH * f);
      ctx.lineTo(px + contentW, py + planeH * f);
      ctx.stroke();
    });
    ctx.restore();

    // Center crosshair axes
    ctx.strokeStyle = palette.dotColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px + halfW, py + 24);
    ctx.lineTo(px + halfW, py + planeH - 24);
    ctx.moveTo(px + 24, py + halfH);
    ctx.lineTo(px + contentW - 24, py + halfH);
    ctx.stroke();

    // Helper to paint crisp axis label pills
    const drawAxisPill = (text: string, cx: number, cy: number) => {
      const clean = text.trim() || "—";
      ctx.font = "800 13px Inter, system-ui, sans-serif";
      const tw = ctx.measureText(clean).width;
      const pillW = Math.max(88, tw + 26);
      const pillH = 28;
      ctx.save();
      drawRoundedRect(ctx, cx - pillW / 2, cy - pillH / 2, pillW, pillH, 14);
      ctx.fillStyle = palette.surface;
      ctx.fill();
      ctx.strokeStyle = palette.dotColor;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = palette.text;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(clean, cx, cy);
      ctx.restore();
    };

    drawAxisPill(labels.top, px + halfW, py + 24);
    drawAxisPill(labels.bottom, px + halfW, py + planeH - 24);
    drawAxisPill(labels.left, px + 68, py + halfH);
    drawAxisPill(labels.right, px + contentW - 68, py + halfH);

    // Draw placed cards (defer stamps so they pop out cleanly above edges)
    const compassStamps: Array<{
      card: TierCard;
      x: number;
      y: number;
      w: number;
      totalH: number;
    }> = [];
    for (const cardId of placedIds) {
      const card = project.cards[cardId];
      const pos = positions[cardId];
      if (!card || !pos) continue;
      const footerH = measureCardFooterHeight(measureCtx, card, cardW);
      const totalH = cardH + footerH;
      const cx = Math.round(px + pos.x * contentW - cardW / 2);
      const cy = Math.round(py + pos.y * planeH - totalH / 2);
      const bitmap = card.imageId ? bitmaps.get(card.imageId) : undefined;
      drawCard(ctx, card, cx, cy, cardW, cardH, footerH, settings, palette, bitmap);
      if (card.stamps && card.stamps.length > 0) {
        compassStamps.push({ card, x: cx, y: cy, w: cardW, totalH });
      }
    }

    ctx.restore();

    for (const item of compassStamps) {
      drawCardStamps(ctx, item.card, item.x, item.y, item.w, item.totalH);
    }

    // Outer frame stroke
    ctx.save();
    drawRoundedRect(ctx, px + 0.5, py + 0.5, contentW - 1, planeH - 1, radius);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = settings.themeMode === "playful" ? 2 : 1;
    ctx.stroke();
    ctx.restore();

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
