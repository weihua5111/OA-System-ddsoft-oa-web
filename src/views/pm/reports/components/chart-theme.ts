/**
 * 图表主题桥（20261127-chenweihua）
 * echarts 不认 CSS 变量，这里把主题三元组变量解析成具体色值；
 * 监听 html class（暗色切换）重读，保证图表跟随主题而不是写死色板。
 */
import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { Ref } from 'vue';

export interface ChartColors {
  primary: string;
  success: string;
  warning: string;
  error: string;
  info: string;
  text: string;
  muted: string;
  faint: string;
  line: string;
  surface: string;
}

function rgbVar(name: string, alpha = 1): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (!raw) return 'currentColor';
  return alpha >= 1 ? `rgb(${raw})` : `rgb(${raw} / ${alpha})`;
}

function readColors(): ChartColors {
  return {
    primary: rgbVar('--primary-color'),
    success: rgbVar('--success-color'),
    warning: rgbVar('--warning-color'),
    error: rgbVar('--error-color'),
    info: rgbVar('--info-color'),
    text: rgbVar('--base-text-color'),
    muted: rgbVar('--base-text-color', 0.55),
    faint: rgbVar('--base-text-color', 0.38),
    line: rgbVar('--base-text-color', 0.08),
    surface: rgbVar('--container-bg-color')
  };
}

export function useChartColors(): Ref<ChartColors> {
  const colors = ref(readColors());
  let observer: MutationObserver | null = null;
  onMounted(() => {
    observer = new MutationObserver(() => {
      colors.value = readColors();
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  });
  onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
  });
  return colors;
}

/** 带透明度的主题色（面积图/热力底）；缺省 alpha=1 即实色（线/点样式用） */
export function themeAlpha(name: string, alpha = 1): string {
  return rgbVar(name, alpha);
}

/** 统一网格：留足刻度空间，containLabel 防裁切（Arco §8） */
export const CHART_GRID = { left: 8, right: 16, top: 36, bottom: 8, containLabel: true } as const;

/** 统一悬浮提示：主题表面底 + 主文字色 */
export function chartTooltip(c: ChartColors) {
  return {
    backgroundColor: c.surface,
    borderColor: c.line,
    textStyle: { color: c.text, fontSize: 12 },
    extraCssText: `box-shadow: 0 4px 12px ${rgbVar('--base-text-color', 0.12)};`
  } as const;
}

/** 类目轴通用样式（11px 刻度下限） */
export function categoryAxis(c: ChartColors, data: string[]) {
  return {
    type: 'category' as const,
    data,
    axisTick: { alignWithLabel: true, lineStyle: { color: c.line } },
    axisLine: { lineStyle: { color: c.line } },
    axisLabel: { color: c.muted, fontSize: 11 }
  };
}

/** 数值轴通用样式：横向网格线 + 11px 刻度 */
export function valueAxis(c: ChartColors, name?: string) {
  return {
    type: 'value' as const,
    name,
    nameTextStyle: { color: c.muted, fontSize: 11 },
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: c.muted, fontSize: 11 },
    splitLine: { lineStyle: { color: c.line } }
  };
}
