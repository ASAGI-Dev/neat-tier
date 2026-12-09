import type { PoolDockPosition } from "../types/tier";

export function computeHoveredDock(
  clientX: number,
  clientY: number,
  viewportW: number,
  viewportH: number,
): PoolDockPosition | null {
  const sideThreshold = Math.min(300, Math.max(180, viewportW * 0.24));
  const bottomThreshold = Math.min(220, Math.max(140, viewportH * 0.26));

  if (clientX <= sideThreshold) return "left";
  if (clientX >= viewportW - sideThreshold) return "right";
  if (clientY >= viewportH - bottomThreshold) return "bottom";
  return null;
}
