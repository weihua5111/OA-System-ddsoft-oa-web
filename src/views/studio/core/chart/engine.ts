/**
 * Studio 图表 ECharts 引擎封装（按需引入 12 类图表 + 必需组件）。
 *
 * 单独成模块便于单测 vi.mock 替换（jsdom 无 canvas 2d 上下文，不能真 init）。
 */
import * as echarts from 'echarts/core';
import {
  BarChart,
  FunnelChart,
  GaugeChart,
  GraphChart,
  HeatmapChart,
  LineChart,
  PieChart,
  RadarChart,
  SankeyChart,
  ScatterChart,
  TreemapChart
} from 'echarts/charts';
import {
  DatasetComponent,
  GridComponent,
  LegendComponent,
  TitleComponent,
  TooltipComponent,
  TransformComponent,
  VisualMapComponent
} from 'echarts/components';
import { LabelLayout } from 'echarts/features';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([
  TitleComponent,
  LegendComponent,
  TooltipComponent,
  GridComponent,
  DatasetComponent,
  TransformComponent,
  VisualMapComponent,
  BarChart,
  LineChart,
  PieChart,
  ScatterChart,
  RadarChart,
  GaugeChart,
  FunnelChart,
  HeatmapChart,
  TreemapChart,
  SankeyChart,
  GraphChart,
  LabelLayout,
  CanvasRenderer
]);

/** 渲染层实际用到的最小 echarts 实例接口（便于单测 mock） */
export interface StudioChartInstance {
  setOption(option: Record<string, unknown>, opts?: { notMerge?: boolean }): void;
  resize(): void;
  dispose(): void;
  on(event: string, handler: (params: unknown) => void): void;
  off(event: string, handler?: (params: unknown) => void): void;
}

/** 初始化 ECharts 实例；canvas 不可用（如 jsdom）时由调用方 try/catch 降级 */
export function initChart(el: HTMLElement, theme?: string): StudioChartInstance {
  const instance = echarts.init(el, theme, { renderer: 'canvas' });
  return instance as unknown as StudioChartInstance;
}
