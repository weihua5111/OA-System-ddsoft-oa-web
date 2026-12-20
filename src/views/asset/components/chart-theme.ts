// 20261219-chenweihua：图表配色与坐标轴样式（主题变量联动明暗模式）。
// 依赖：@/store/modules/theme。被依赖：dashboard/finance/report 页的 ECharts option。
// 约束：UI 主色/文字/网格一律读 CSS 变量，不写死色值（UI 规范 §3）；分类数据色只用于 series（§3.5）。

import { computed } from 'vue';
import { useThemeStore } from '@/store/modules/theme';

function cssVar(name: string): string {
  if (typeof document === 'undefined') return '';
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function rgbVar(name: string): string {
  const v = cssVar(name);
  return v ? `rgb(${v})` : '';
}

export function useChartColors() {
  const themeStore = useThemeStore();
  return computed(() => {
    // 依赖 darkMode 触发重算：变量值在 html.dark 切换后才更新
    const mode = themeStore.darkMode ? 'dark' : 'light';
    return {
      mode,
      primary: rgbVar('--primary-color'),
      success: rgbVar('--success-color'),
      warning: rgbVar('--warning-color'),
      error: rgbVar('--error-color'),
      info: rgbVar('--info-color'),
      text1: cssVar('--text-1'),
      text2: cssVar('--text-2'),
      text3: cssVar('--text-3'),
      line: cssVar('--line-color'),
      surface: cssVar('--surface-bg-color')
    };
  });
}

/** 分类数据色：仅用于图表 series / 徽章分类，不用于主界面 UI（UI 规范 §3.5） */
export const seriesColors = ['#1F7A6D', '#E0A030', '#2F6BFF', '#B8418F', '#2FA36B', '#5E8B86', '#C8912A', '#D64545'];

export const CHART_GRID = { left: 8, right: 12, top: 28, bottom: 8, containLabel: true };

export function baseTooltip(colors: { text1: string; surface: string; line: string }) {
  return {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    textStyle: { color: colors.text1, fontSize: 12 },
    padding: [6, 10]
  };
}

export function categoryAxis(colors: { text3: string; line: string }, data: string[]) {
  return {
    type: 'category' as const,
    data,
    axisLine: { lineStyle: { color: colors.line } },
    axisTick: { show: false },
    axisLabel: { color: colors.text3, fontSize: 11 }
  };
}

export function valueAxis(colors: { text3: string; line: string }, name?: string) {
  return {
    type: 'value' as const,
    name,
    nameTextStyle: { color: colors.text3, fontSize: 11 },
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: colors.text3, fontSize: 11 },
    splitLine: { lineStyle: { color: colors.line, type: 'dashed' as const } }
  };
}
