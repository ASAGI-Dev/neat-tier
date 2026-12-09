import {
  BarChart,
  type BarSeriesOption,
  GraphChart,
  type GraphSeriesOption,
  RadarChart,
  type RadarSeriesOption,
} from "echarts/charts";
import {
  GridComponent,
  type GridComponentOption,
  LegendComponent,
  type LegendComponentOption,
  RadarComponent,
  type RadarComponentOption,
  TooltipComponent,
  type TooltipComponentOption,
} from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { useEffect, useRef } from "react";

echarts.use([
  RadarChart,
  BarChart,
  GraphChart,
  RadarComponent,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  CanvasRenderer,
]);

export type TasteChartOption = echarts.ComposeOption<
  | RadarSeriesOption
  | BarSeriesOption
  | GraphSeriesOption
  | RadarComponentOption
  | TooltipComponentOption
  | LegendComponentOption
  | GridComponentOption
>;

interface EChartCanvasProps {
  option: TasteChartOption;
  className?: string;
}

export function EChartCanvas({ option, className }: EChartCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = echarts.init(el, undefined, { renderer: "canvas" });
    instanceRef.current = chart;

    const ro = new ResizeObserver(() => {
      if (!chart.isDisposed()) {
        chart.resize();
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.dispose();
      instanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = instanceRef.current;
    if (!chart || chart.isDisposed()) return;
    chart.setOption(option, { notMerge: true, lazyUpdate: true });
  }, [option]);

  return <div ref={containerRef} className={className ?? "h-[340px] w-full"} />;
}
