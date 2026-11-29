/**
 * echarts 按需统一入口。
 *
 * 背景：仓库早就有 hooks/common/echarts.ts（echarts/core + 按需注册），但 24 个图表页仍
 * `import * as echarts from 'echarts'`，把完整包（含全部图表类型、坐标系、扩展）打进各自
 * chunk。这里收口成单一入口：注册本应用实际用到的图表/组件一次，其余页面共享同一份核心包。
 *
 * 迁移方式：把 `import * as echarts from 'echarts'` 改为 `from '@/utils/echarts'` 即可，
 * 运行时 API 与 `EChartsOption` 等类型名保持一致。类型名走 type-only 导出，编译后擦除，
 * 不会把完整 `echarts` 包带进产物。
 */
import * as echarts from 'echarts/core';
import {
  BarChart,
  FunnelChart,
  GaugeChart,
  GraphChart,
  LineChart,
  PictorialBarChart,
  PieChart,
  RadarChart,
  ScatterChart
} from 'echarts/charts';
import {
  AxisPointerComponent,
  DatasetComponent,
  GraphicComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  MarkPointComponent,
  RadarComponent,
  TitleComponent,
  ToolboxComponent,
  TooltipComponent,
  TransformComponent
} from 'echarts/components';
import { LabelLayout, UniversalTransition } from 'echarts/features';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([
  BarChart,
  LineChart,
  PieChart,
  ScatterChart,
  PictorialBarChart,
  RadarChart,
  GaugeChart,
  FunnelChart,
  GraphChart,
  TitleComponent,
  LegendComponent,
  TooltipComponent,
  AxisPointerComponent,
  GridComponent,
  DatasetComponent,
  TransformComponent,
  ToolboxComponent,
  GraphicComponent,
  MarkPointComponent,
  MarkLineComponent,
  RadarComponent,
  LabelLayout,
  UniversalTransition,
  CanvasRenderer
]);

export * from 'echarts/core';
/** 完整包里的聚合 option 类型；type-only 导出不产生运行时 import */
export type { ComposeOption, ECharts, EChartsOption } from 'echarts';
