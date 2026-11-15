/**
 * 指标在线动态监测 — ECharts 配置构造器
 *
 * 依赖：@/hooks/common/echarts、@/store/modules/theme、constants.ts
 * 被依赖：components/ImChart.vue 与各视图
 * 约束：原原型用手写 SVG 字符串 + v-html，本仓安全门禁禁裸 v-html，
 *       故整体改为 ECharts option；数据语义色（灯色/趋势四色）固定，
 *       文字/网格/轨道色随宿主主题明暗联动。
 */
import { useThemeStore } from '@/store/modules/theme';
import type { ECOption } from '@/hooks/common/echarts';
import type { LampKey, TrendSeries } from '@/types/api/indicator';
import { CATEGORY_COLORS, LAMP_META, TREND_BAND, TREND_COLOR } from './constants';
import { fmtNum } from './utils';

/**
 * 读取主题变量：ECharts 走 canvas，拿不到 CSS 的 var()，
 * 所以在这里把 :root 上的变量解析成真实色值再喂给 option。
 * 兜底值只在无 DOM（SSR/单测）时启用。
 */
function cssVar(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function palette() {
  const dark = useThemeStore().darkMode;
  return {
    text: `rgb(${cssVar('--base-text-color', dark ? '235 235 237' : '26 26 26')})`,
    sub: cssVar('--text-3', dark ? 'rgb(142, 142, 147)' : 'rgb(136, 136, 136)'),
    grid: cssVar('--line-color', dark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)'),
    track: cssVar('--fill-3', dark ? 'rgb(72, 72, 74)' : 'rgb(240, 241, 245)')
  };
}

export interface GaugeZone {
  from: number;
  to: number;
  color: string;
}

export interface GaugeInput {
  value: number;
  min?: number;
  max?: number;
  unit?: string;
  digits?: number;
  zones?: GaugeZone[];
}

/** 计划完成指数四色区间（FR-EXEC-02）：80~98.5 红 / 98.5~99.5 黄 / 99.5~101.5 绿 / 101.5~120 深绿 */
export const COMPLETION_ZONES: GaugeZone[] = [
  { from: 80, to: 98.5, color: LAMP_META.warn.color },
  { from: 98.5, to: 99.5, color: LAMP_META.watch.color },
  { from: 99.5, to: 101.5, color: LAMP_META.normal.color },
  { from: 101.5, to: 120, color: LAMP_META.good.color }
];

/** 非当前区间弱化：仅对 6 位十六进制色追加透明度，其它写法原样返回，避免把 rgba 拼坏 */
function fade(color: string, alpha = '33') {
  return /^#[0-9A-Fa-f]{6}$/.test(color) ? `${color}${alpha}` : color;
}

export function gaugeOption(input: GaugeInput): ECOption {
  const min = input.min ?? 0;
  const max = input.max ?? 100;
  const zones = input.zones ?? [{ from: min, to: max, color: LAMP_META.normal.color }];
  const p = palette();
  const span = max - min || 1;
  // 越界判定在图表内部做：调用方若先 clamp 再传进来，over 永远是 false，
  // 「（超量程）」提示就成了死代码，偏离严重的指标和刚及格的指标看起来一模一样。
  const over = input.value < min || input.value > max;
  const shown = Math.min(max, Math.max(min, input.value));
  // 20261116-chenweihua：指针与锚点跟随当前读数命中的区间色，读数与灯色一致，不必只靠指针位置判读
  const activeColor = over
    ? LAMP_META.warn.color
    : (zones.find(z => shown >= z.from && shown <= z.to)?.color ?? p.text);
  return {
    series: [
      {
        type: 'gauge',
        startAngle: 180,
        endAngle: 0,
        min,
        max,
        radius: '96%',
        // 20261115-chenweihua：圆心由 72% 上移到 68%，给圆环下方的数值和名称留足高度，避免名称被裁切
        center: ['50%', '68%'],
        axisLine: {
          lineStyle: {
            width: 12,
            // 20261116-chenweihua：当前区间保留原色，其余区间降低透明度弱化，让读数落点更醒目
            color: zones.map(z => {
              const to = Math.min(1, Math.max(0, (z.to - min) / span));
              return [to, z.color === activeColor ? z.color : fade(z.color)] as [number, string];
            })
          }
        },
        pointer: { width: 4, length: '62%', itemStyle: { color: activeColor } },
        anchor: { show: true, size: 8, itemStyle: { color: activeColor } },
        axisTick: { distance: -12, length: 4, lineStyle: { color: p.sub, width: 1 } },
        splitLine: { distance: -12, length: 10, lineStyle: { color: p.sub, width: 1 } },
        axisLabel: { distance: -6, color: p.sub, fontSize: 11 },
        detail: {
          valueAnimation: true,
          offsetCenter: [0, '34%'],
          fontSize: 20,
          fontWeight: 600,
          color: p.text,
          formatter: (v: number) => fmtNum(v, input.digits ?? 1)
        },
        title: { offsetCenter: [0, '58%'], fontSize: 11, color: p.sub },
        data: [{ value: shown, name: `${input.unit ?? ''}${over ? '（超量程）' : ''}` }]
      }
    ]
  };
}

/** 趋势组合图：灰柱去年同期 + 蓝柱本年累计 + 绿阶梯计划 + 橙平滑同比（右轴）
 *  + 预测虚线与置信带 + 异常点标注（规划文档 FE-P0-08 / FE-P0-09） */
export function trendOption(data: TrendSeries): ECOption {
  const p = palette();
  const rate = data.kind === 'rate';
  const forecast = data.forecast;
  const hasForecast = Boolean(forecast && forecast.labels.length);
  const fcLabels = hasForecast ? forecast!.labels : [];
  const labels = hasForecast ? [...data.labels, ...fcLabels] : data.labels;
  const anomalies = data.anomalies ?? [];

  const series: NonNullable<ECOption['series']> = [
    {
      name: '去年同期',
      type: 'bar',
      data: [...data.lastYear, ...fcLabels.map(() => null)],
      itemStyle: { color: TREND_COLOR.lastYear },
      barMaxWidth: 18
    },
    {
      name: '本年累计',
      type: 'bar',
      data: hasForecast ? [...data.cum, ...forecast!.value] : data.cum,
      itemStyle: { color: TREND_COLOR.cum },
      barMaxWidth: 18
    },
    {
      name: '计划值',
      type: 'line',
      step: 'middle',
      data: [...data.plan, ...fcLabels.map(() => null)],
      symbol: 'none',
      lineStyle: { color: TREND_COLOR.plan, width: 2 },
      itemStyle: { color: TREND_COLOR.plan }
    },
    {
      name: rate ? '同比(百分点)' : '同比',
      type: 'line',
      yAxisIndex: 1,
      smooth: true,
      data: [...data.yoy, ...fcLabels.map(() => null)],
      symbolSize: 5,
      lineStyle: { color: TREND_COLOR.yoy, width: 2 },
      itemStyle: { color: TREND_COLOR.yoy }
    }
  ];

  if (hasForecast) {
    const nulls = data.labels.map(() => null);
    series.push(
      {
        name: '置信带下沿',
        type: 'line',
        stack: 'band',
        symbol: 'none',
        data: [...nulls, ...forecast!.lower],
        lineStyle: { color: TREND_COLOR.forecast, width: 1, type: 'dashed', opacity: 0.6 },
        itemStyle: { color: TREND_COLOR.forecast },
        areaStyle: { opacity: 0 }
      },
      {
        name: '预测值',
        type: 'line',
        stack: 'band',
        symbol: 'none',
        data: [...nulls, ...forecast!.upper],
        lineStyle: { color: TREND_COLOR.forecast, width: 1, type: 'dashed', opacity: 0.6 },
        itemStyle: { color: TREND_COLOR.forecast },
        areaStyle: { color: TREND_BAND }
      }
    );
  }

  if (anomalies.length) {
    series.push({
      name: '异常点',
      type: 'scatter',
      symbolSize: 11,
      itemStyle: { color: LAMP_META.warn.color, borderColor: '#FFFFFF', borderWidth: 1 },
      data: anomalies.map(a => ({
        value: [a.index, a.value],
        name: `${a.label} ${a.kind}（偏离基线 ${a.score} 倍标准差）`
      }))
    });
  }

  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { top: 0, textStyle: { color: p.sub, fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
    grid: { left: 52, right: 52, top: 34, bottom: 26 },
    xAxis: {
      type: 'category',
      data: labels,
      axisLine: { lineStyle: { color: p.grid } },
      axisLabel: { color: p.sub, fontSize: 11 }
    },
    yAxis: [
      {
        type: 'value',
        name: data.unit,
        nameTextStyle: { color: p.sub, fontSize: 11 },
        axisLabel: { color: p.sub, fontSize: 11 },
        splitLine: { lineStyle: { color: p.grid } }
      },
      {
        type: 'value',
        name: '同比',
        nameTextStyle: { color: p.sub, fontSize: 11 },
        axisLabel: { color: p.sub, fontSize: 11, formatter: '{value}%' },
        splitLine: { show: false }
      }
    ],
    series
  };
}

export interface HBarItem {
  label: string;
  value: number;
  color?: string;
  lamp?: LampKey;
  digits?: number;
}

/** 横向排名条形：带轨道底色，右侧标灯色与数值 */
export function hbarOption(items: HBarItem[]): ECOption {
  const p = palette();
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 96, right: 74, top: 8, bottom: 8 },
    xAxis: { type: 'value', show: false },
    yAxis: {
      type: 'category',
      inverse: true,
      data: items.map(i => i.label),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: p.sub, fontSize: 11 }
    },
    series: [
      {
        type: 'bar',
        data: items.map(i => ({ value: i.value, itemStyle: { color: i.color ?? TREND_COLOR.cum } })),
        barWidth: 16,
        showBackground: true,
        backgroundStyle: { color: p.track, borderRadius: 2 },
        itemStyle: { borderRadius: 2 },
        label: {
          show: true,
          position: 'right',
          color: p.sub,
          fontSize: 11,
          formatter: (params: { dataIndex: number }) => {
            const item = items[params.dataIndex];
            const lamp = item.lamp ? `● ` : '';
            return `${lamp}${fmtNum(item.value, item.digits ?? 1)}`;
          }
        }
      }
    ]
  };
}

export interface DonutSegment {
  label: string;
  value: number;
  color?: string;
}

export function donutOption(segments: DonutSegment[], centerLabel?: string, centerSub?: string): ECOption {
  const p = palette();
  return {
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    title: {
      text: centerLabel ?? '',
      subtext: centerSub ?? '',
      left: 'center',
      top: '40%',
      textStyle: { color: p.text, fontSize: 18, fontWeight: 600 },
      subtextStyle: { color: p.sub, fontSize: 11 }
    },
    series: [
      {
        type: 'pie',
        radius: ['58%', '78%'],
        center: ['50%', '50%'],
        avoidLabelOverlap: true,
        label: { show: false },
        labelLine: { show: false },
        itemStyle: { borderColor: 'transparent', borderWidth: 2 },
        data: segments.map((s, i) => ({
          name: s.label,
          value: s.value,
          itemStyle: { color: s.color ?? CATEGORY_COLORS[i % CATEGORY_COLORS.length] }
        }))
      }
    ]
  };
}

export interface StackedSeries {
  name: string;
  values: number[];
  color?: string;
}

export function stackedOption(labels: string[], series: StackedSeries[]): ECOption {
  const p = palette();
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { top: 0, textStyle: { color: p.sub, fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
    grid: { left: 44, right: 12, top: 30, bottom: 24 },
    xAxis: {
      type: 'category',
      data: labels,
      axisLine: { lineStyle: { color: p.grid } },
      axisLabel: { color: p.sub, fontSize: 11 }
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: p.sub, fontSize: 11 },
      splitLine: { lineStyle: { color: p.grid } }
    },
    series: series.map((s, i) => ({
      name: s.name,
      type: 'bar' as const,
      stack: 'total',
      data: s.values,
      barMaxWidth: 34,
      itemStyle: { color: s.color ?? CATEGORY_COLORS[i % CATEGORY_COLORS.length] }
    }))
  };
}

/** 实时曲线：平滑 + 10% 面积，末点高亮 */
export function lineOption(values: number[], labels: string[], color = TREND_COLOR.cum): ECOption {
  const p = palette();
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 40, right: 10, top: 12, bottom: 20 },
    xAxis: {
      type: 'category',
      data: labels,
      boundaryGap: false,
      axisLine: { lineStyle: { color: p.grid } },
      axisLabel: { color: p.sub, fontSize: 11, interval: Math.floor(labels.length / 2) }
    },
    yAxis: {
      type: 'value',
      scale: true,
      axisLabel: { color: p.sub, fontSize: 11 },
      splitLine: { lineStyle: { color: p.grid } }
    },
    series: [
      {
        type: 'line',
        smooth: true,
        data: values,
        symbol: 'circle',
        symbolSize: (_v: unknown, params: { dataIndex: number }) => (params.dataIndex === values.length - 1 ? 7 : 0),
        lineStyle: { color, width: 2 },
        itemStyle: { color },
        areaStyle: { color, opacity: 0.1 }
      }
    ]
  };
}

/** 迷你趋势：无轴无网格，只留一条平滑线与末点 */
export function sparkOption(values: number[], color = TREND_COLOR.cum): ECOption {
  return {
    grid: { left: 2, right: 4, top: 3, bottom: 3 },
    xAxis: { type: 'category', show: false, boundaryGap: false, data: values.map((_v, i) => i) },
    yAxis: { type: 'value', show: false, scale: true },
    series: [
      {
        type: 'line',
        smooth: true,
        data: values,
        symbol: 'circle',
        symbolSize: (_v: unknown, params: { dataIndex: number }) => (params.dataIndex === values.length - 1 ? 4 : 0),
        lineStyle: { color, width: 1.6 },
        itemStyle: { color }
      }
    ]
  };
}
