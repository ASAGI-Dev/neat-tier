import {
  BarChart3,
  Crown,
  FlaskConical,
  Link2,
  PaintBucket,
  Radar,
  Share2,
  Tag,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { ThemeMode, TierProject } from "../types/tier";
import { cn } from "../utils/cn";
import { getReadableTextColor } from "../utils/color";
import { computeTraitAnalytics } from "../utils/traitAnalytics";
import { playSfx } from "../utils/sfx";
import { EChartCanvas, type TasteChartOption } from "./EChartCanvas";
import { ModalShell } from "./ModalShell";

export interface TasteLabModalProps {
  open: boolean;
  onClose: () => void;
  project: TierProject;
  onStartTagPainter: (suggestedTag: string) => void;
}

type LabTab = "radar" | "breakdown" | "web";

function getChartTheme(mode: ThemeMode) {
  if (mode === "light") {
    return {
      text: "#0f172a",
      muted: "#64748b",
      line: "rgba(15, 23, 42, 0.14)",
      splitArea: ["rgba(15, 23, 42, 0.02)", "rgba(15, 23, 42, 0.05)"],
      accent: "#6366f1",
      accentFill: "rgba(99, 102, 241, 0.24)",
      tooltipBg: "rgba(255, 255, 255, 0.96)",
      tooltipBorder: "rgba(15, 23, 42, 0.14)",
    };
  }
  if (mode === "playful") {
    return {
      text: "#1e1b4b",
      muted: "#6b5e7a",
      line: "rgba(30, 27, 75, 0.16)",
      splitArea: ["rgba(244, 63, 94, 0.03)", "rgba(244, 63, 94, 0.07)"],
      accent: "#f43f5e",
      accentFill: "rgba(244, 63, 94, 0.24)",
      tooltipBg: "rgba(255, 255, 255, 0.98)",
      tooltipBorder: "rgba(30, 27, 75, 0.20)",
    };
  }
  if (mode === "midnight") {
    return {
      text: "#f8fafc",
      muted: "#94a3b8",
      line: "rgba(148, 163, 184, 0.20)",
      splitArea: ["rgba(56, 189, 248, 0.03)", "rgba(56, 189, 248, 0.07)"],
      accent: "#38bdf8",
      accentFill: "rgba(56, 189, 248, 0.25)",
      tooltipBg: "rgba(14, 22, 41, 0.96)",
      tooltipBorder: "rgba(148, 163, 184, 0.28)",
    };
  }
  return {
    text: "#f1f5f9",
    muted: "#94a3b8",
    line: "rgba(255, 255, 255, 0.13)",
    splitArea: ["rgba(255, 255, 255, 0.02)", "rgba(255, 255, 255, 0.045)"],
    accent: "#818cf8",
    accentFill: "rgba(129, 140, 248, 0.26)",
    tooltipBg: "rgba(18, 20, 27, 0.96)",
    tooltipBorder: "rgba(255, 255, 255, 0.16)",
  };
}

export default function TasteLabModal({
  open,
  onClose,
  project,
  onStartTagPainter,
}: TasteLabModalProps) {
  const [activeTab, setActiveTab] = useState<LabTab>("radar");
  const report = useMemo(() => computeTraitAnalytics(project), [project]);
  const palette = useMemo(
    () => getChartTheme(project.settings.themeMode),
    [project.settings.themeMode],
  );

  // 1. Taste Radar Option (Top 8 ranked traits by count & average tier affinity)
  const radarOption = useMemo<TasteChartOption>(() => {
    const items = report.topRadarTraits;
    return {
      animationDuration: 420,
      tooltip: {
        trigger: "item",
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 12 },
        formatter: () => {
          const rowsHtml = items
            .map((t) => {
              const tierLabel = t.closestRow ? t.closestRow.label : "—";
              return `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:3px;">
                <span style="font-weight:600;">#${t.tag}</span>
                <span style="font-family:monospace;">${t.affinityPct}% · avg ${tierLabel} (${t.rankedCount})</span>
              </div>`;
            })
            .join("");
          return `<div style="font-weight:700;margin-bottom:4px;">Taste Affinity Profile (Top ${items.length})</div>${rowsHtml}`;
        },
      },
      radar: {
        radius: "66%",
        splitNumber: 4,
        axisName: {
          color: palette.text,
          fontSize: 11,
          fontWeight: 700,
        },
        splitLine: { lineStyle: { color: palette.line } },
        splitArea: { areaStyle: { color: palette.splitArea } },
        axisLine: { lineStyle: { color: palette.line } },
        indicator: items.map((t) => ({
          name: `#${t.tag}`,
          max: 100,
        })),
      },
      series: [
        {
          name: "Tier Affinity",
          type: "radar",
          symbol: "circle",
          symbolSize: 7,
          lineStyle: { width: 2.5, color: palette.accent },
          itemStyle: { color: palette.accent },
          areaStyle: { color: palette.accentFill },
          data: [
            {
              value: items.map((t) => t.affinityPct),
              name: "Average Tier Affinity (%)",
            },
          ],
        },
      ],
    };
  }, [report.topRadarTraits, palette]);

  // 2. Stacked Bar Option (Exact Tier Counts per Trait using Board's Row Colors!)
  const breakdownOption = useMemo<TasteChartOption>(() => {
    const displayTraits = report.rankedTraits.slice(0, 12).reverse();
    return {
      animationDuration: 380,
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 12 },
      },
      legend: {
        top: 0,
        textStyle: { color: palette.muted, fontSize: 11 },
        itemWidth: 12,
        itemHeight: 12,
      },
      grid: {
        top: 36,
        right: 20,
        bottom: 18,
        left: 12,
        containLabel: true,
      },
      xAxis: {
        type: "value",
        minInterval: 1,
        axisLabel: { color: palette.muted, fontSize: 11 },
        splitLine: { lineStyle: { color: palette.line } },
      },
      yAxis: {
        type: "category",
        data: displayTraits.map((t) => `#${t.tag}`),
        axisLabel: { color: palette.text, fontSize: 11, fontWeight: 600 },
        axisLine: { lineStyle: { color: palette.line } },
      },
      series: project.rows.map((row) => ({
        name: row.label,
        type: "bar" as const,
        stack: "tiers",
        barMaxWidth: 22,
        itemStyle: {
          color: row.color,
          borderRadius: [2, 2, 2, 2],
        },
        emphasis: { focus: "series" as const },
        data: displayTraits.map((t) => t.tierCounts[row.id] ?? 0),
      })),
    };
  }, [report.rankedTraits, project.rows, palette]);

  // 3. Co-Occurrence Network Graph Option (Trait Web connecting shared tags!)
  const webOption = useMemo<TasteChartOption>(() => {
    const maxCount = Math.max(1, ...report.traits.map((t) => t.totalCount));
    const maxEdgeWeight = Math.max(1, ...report.edges.map((e) => e.weight));

    const nodes = report.traits.slice(0, 20).map((t) => {
      const symbolSize = Math.round(22 + (t.totalCount / maxCount) * 28);
      const color = t.closestRow?.color ?? palette.accent;
      return {
        name: t.tag,
        value: t.totalCount,
        symbolSize,
        itemStyle: {
          color,
          borderColor: palette.tooltipBg,
          borderWidth: 2,
        },
        label: {
          show: true,
          formatter: `#${t.tag}`,
          color: palette.text,
          fontSize: 11,
          fontWeight: 700,
        },
      };
    });

    const nodeNames = new Set(nodes.map((n) => n.name));
    const links = report.edges
      .filter((e) => nodeNames.has(e.source) && nodeNames.has(e.target))
      .map((e) => ({
        source: e.source,
        target: e.target,
        value: e.weight,
        lineStyle: {
          width: 1.5 + (e.weight / maxEdgeWeight) * 5,
          curveness: 0.22,
          color: palette.accent,
          opacity: 0.45 + (e.weight / maxEdgeWeight) * 0.45,
        },
      }));

    return {
      animationDuration: 450,
      tooltip: {
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as {
            dataType?: string;
            name?: string;
            data?: { source?: string; target?: string; value?: number };
          };
          if (p.dataType === "edge" && p.data) {
            return `<strong>#${p.data.source}</strong> ↔ <strong>#${p.data.target}</strong><br/>Shared on <strong>${p.data.value}</strong> ${p.data.value === 1 ? "card" : "cards"}`;
          }
          const stat = report.traits.find((t) => t.tag === p.name);
          if (!stat) return `#${p.name ?? ""}`;
          const tierText = stat.closestRow
            ? `Avg Tier: <strong>${stat.closestRow.label}</strong> (${stat.affinityPct}%)`
            : "Unranked (in pool)";
          return `<strong>#${stat.tag}</strong><br/>${stat.totalCount} cards (${stat.rankedCount} ranked)<br/>${tierText}`;
        },
      },
      series: [
        {
          type: "graph",
          layout: "circular",
          circular: { rotateLabel: false },
          roam: false,
          emphasis: {
            focus: "adjacency",
            lineStyle: { width: 5, opacity: 1 },
          },
          data: nodes,
          links,
        },
      ],
    };
  }, [report.traits, report.edges, palette]);

  const tabs: Array<{ id: LabTab; label: string; icon: typeof Radar }> = [
    { id: "radar", label: "Taste Radar", icon: Radar },
    { id: "breakdown", label: "Tier Breakdown", icon: BarChart3 },
    { id: "web", label: "Trait Web", icon: Share2 },
  ];

  const hasAnyTraits = report.traits.length > 0;
  const hasRankedTraits = report.rankedTraits.length > 0;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Taste DNA — Trait Analytics Lab"
      subtitle="Tree-shaken ECharts visualization of your card traits, tier affinity, and trait co-occurrence."
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        {/* Top DNA Insight Cards */}
        <div className="grid gap-2.5 sm:grid-cols-3">
          {/* Top Affinity Trait */}
          <div className="rounded-xl border border-studio-border bg-studio-elevated/50 p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-studio-muted">
              <Crown className="h-3.5 w-3.5 text-amber-400" />
              Top Tier Affinity
            </div>
            {report.topAffinityTrait ? (
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="truncate text-sm font-extrabold text-studio-text">
                  #{report.topAffinityTrait.tag}
                </span>
                {report.topAffinityTrait.closestRow && (
                  <span
                    className="shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-extrabold"
                    style={{
                      backgroundColor: report.topAffinityTrait.closestRow.color,
                      color: getReadableTextColor(report.topAffinityTrait.closestRow.color),
                    }}
                  >
                    {report.topAffinityTrait.closestRow.label} ·{" "}
                    {report.topAffinityTrait.affinityPct}%
                  </span>
                )}
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-studio-muted">Rank tagged cards to unlock</p>
            )}
          </div>

          {/* Strongest Co-Occurrence Combo */}
          <div className="rounded-xl border border-studio-border bg-studio-elevated/50 p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-studio-muted">
              <Link2 className="h-3.5 w-3.5 text-studio-accent" />
              Strongest Trait Combo
            </div>
            {report.strongestCombo ? (
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="truncate text-xs font-extrabold text-studio-text">
                  #{report.strongestCombo.source} + #{report.strongestCombo.target}
                </span>
                <span className="shrink-0 rounded-full bg-studio-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-studio-muted">
                  {report.strongestCombo.weight}×
                </span>
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-studio-muted">Add 2+ traits to a card</p>
            )}
          </div>

          {/* Coverage */}
          <div className="rounded-xl border border-studio-border bg-studio-elevated/50 p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-studio-muted">
              <Tag className="h-3.5 w-3.5 text-emerald-400" />
              Trait Coverage
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <span className="text-sm font-extrabold text-studio-text">
                {report.traits.length} {report.traits.length === 1 ? "trait" : "traits"}
              </span>
              <span className="font-mono text-[11px] text-studio-muted">
                {report.rankedTaggedCount}/{report.totalCardCount} ranked
              </span>
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-studio-border bg-studio-elevated p-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    playSfx("click");
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                    activeTab === tab.id
                      ? "bg-studio-surface text-studio-text shadow-xs"
                      : "text-studio-muted hover:text-studio-text",
                  )}
                >
                  <Icon className="h-3.5 w-3.5 text-studio-accent" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              const nextTag = report.traits[0]?.tag ?? "Favorite";
              onClose();
              onStartTagPainter(nextTag);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-2.5 text-xs font-semibold text-studio-text transition hover:border-emerald-400 hover:text-emerald-400"
          >
            <PaintBucket className="h-3.5 w-3.5 text-emerald-400" />
            Quick Tag Painter
          </button>
        </div>

        {/* Chart Stage */}
        <div className="rounded-2xl border border-studio-border bg-studio-canvas/70 p-4">
          {!hasAnyTraits ? (
            <div className="flex min-h-[290px] flex-col items-center justify-center text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-studio-accent-soft text-studio-accent">
                <FlaskConical className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-bold text-studio-text">No Card Traits Yet</h3>
              <p className="mt-1 max-w-sm text-xs text-studio-muted">
                Edit any card to add traits like <span className="font-mono">#Kind</span> or{" "}
                <span className="font-mono">#Chaos</span>, or use the 1-click{" "}
                <strong>Tag Painter</strong> to stamp traits across your board.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartTagPainter("Chaos");
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-studio-accent px-4 py-2 text-xs font-bold text-white hover:opacity-90"
              >
                <PaintBucket className="h-3.5 w-3.5" />
                Start Tag Painter
              </button>
            </div>
          ) : activeTab === "radar" ? (
            report.topRadarTraits.length < 3 ? (
              <div className="flex min-h-[290px] flex-col items-center justify-center text-center">
                <Radar className="mb-2.5 h-9 w-9 text-studio-accent/70" />
                <h3 className="text-sm font-bold text-studio-text">
                  Radar Needs at Least 3 Ranked Traits
                </h3>
                <p className="mt-1 max-w-sm text-xs text-studio-muted">
                  You currently have <strong>{report.topRadarTraits.length}</strong> ranked{" "}
                  {report.topRadarTraits.length === 1 ? "trait" : "traits"}. Rank a few more tagged
                  cards—or check <strong>Tier Breakdown</strong> and <strong>Trait Web</strong>{" "}
                  right now!
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("breakdown")}
                    className="rounded-lg border border-studio-border-strong bg-studio-surface px-3 py-1.5 text-xs font-semibold text-studio-text hover:border-studio-accent"
                  >
                    View Tier Breakdown
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("web")}
                    className="rounded-lg bg-studio-accent px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                  >
                    View Trait Web
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="mb-2 flex items-center justify-between text-[11px] text-studio-muted">
                  <span>
                    Showing Top {report.topRadarTraits.length} ranked traits (constrained ≤ 8 for
                    clean geometry)
                  </span>
                  <span className="font-mono">100% = {project.rows[0]?.label ?? "Top"} Tier</span>
                </div>
                <EChartCanvas option={radarOption} className="h-[320px] w-full" />
              </div>
            )
          ) : activeTab === "breakdown" ? (
            !hasRankedTraits ? (
              <div className="flex min-h-[290px] flex-col items-center justify-center text-center">
                <BarChart3 className="mb-2.5 h-9 w-9 text-studio-accent/70" />
                <h3 className="text-sm font-bold text-studio-text">No Ranked Cards Tagged Yet</h3>
                <p className="mt-1 max-w-sm text-xs text-studio-muted">
                  Move some tagged cards from the Card Pool into your tier rows to see exact per-tier
                  counts here.
                </p>
              </div>
            ) : (
              <div>
                <div className="mb-2 flex items-center justify-between text-[11px] text-studio-muted">
                  <span>Exact card counts per tier row for each trait</span>
                  <span>Hover any bar to inspect exact tier split</span>
                </div>
                <EChartCanvas
                  option={breakdownOption}
                  className="h-[320px] w-full"
                />
              </div>
            )
          ) : (
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-studio-muted">
                <span>
                  Nodes sized by card count · colored by avg tier · curved links connect co-occurring
                  traits
                </span>
                <span className="font-mono">
                  {report.edges.length} {report.edges.length === 1 ? "connection" : "connections"}
                </span>
              </div>
              <EChartCanvas option={webOption} className="h-[330px] w-full" />
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
