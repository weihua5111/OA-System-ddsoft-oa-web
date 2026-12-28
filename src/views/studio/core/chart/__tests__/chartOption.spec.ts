/**
 * STUDIO-AI-02-B1-WP1：ECharts option 安全白名单 + 12 类 chartType 构建单测。
 */
import { describe, expect, it } from 'vitest';
import { CHART_TYPES, seriesTypeOf } from '../types';
import {
  CHART_OPTION_ALLOWED_KEYS,
  ChartOptionSecurityError,
  assertSafeChartOption,
  sanitizeChartOption,
  validateChartOption
} from '../optionValidator';
import { buildChartOption, hasChartData } from '../buildOption';
import { CHART_MATERIAL_META, chartDefaultProps } from '../presets';
import { DARK_CHART_TOKENS } from '../theme';

/** 拆串拼接避免源码中直接出现脚本 URL 字面量（no-script-url 规则） */
const SCRIPT_URL = ['java', 'script:alert(1)'].join('');

describe('ECharts option 安全白名单：合法选项', () => {
  it('允许数据/样式字段（series/xAxis/yAxis/legend/tooltip/grid/color/backgroundColor/title）', () => {
    const raw = {
      color: ['#2563eb', '#10b981'],
      backgroundColor: 'transparent',
      title: { text: '销售额趋势', left: 'center', textStyle: { color: '#111827', fontSize: 14 } },
      tooltip: {
        show: true,
        trigger: 'axis',
        renderMode: 'richText',
        formatter: '{b}: {c}',
        textStyle: { color: '#111827' }
      },
      legend: { show: true, type: 'scroll', orient: 'horizontal', top: 4, textStyle: { color: '#111827' } },
      grid: { left: 12, right: 16, top: 40, bottom: 12, containLabel: true },
      xAxis: { type: 'category', data: ['1月', '2月'], axisLabel: { color: '#6b7280' } },
      yAxis: { type: 'value', splitLine: { show: true, lineStyle: { color: '#e5e7eb', type: 'dashed' } } },
      series: [
        {
          type: 'line',
          name: '销售额',
          smooth: true,
          data: [120, 160],
          lineStyle: { color: '#2563eb', width: 2 },
          areaStyle: { color: '#2563eb', opacity: 0.2 }
        }
      ]
    };
    expect(validateChartOption(raw)).toEqual([]);
    const result = sanitizeChartOption(raw);
    expect(result.ok).toBe(true);
    expect(result.option).toEqual(raw);
    expect(assertSafeChartOption(raw)).toEqual(raw);
    expect(CHART_OPTION_ALLOWED_KEYS).toContain('series');
  });
});

describe('ECharts option 安全白名单：注入与非法字段拒绝', () => {
  it('拒绝字符串函数 formatter（function(...)）', () => {
    const errors = validateChartOption({
      tooltip: { formatter: 'function(){ return "<img src=x onerror=alert(1)>"; }' },
      series: [{ type: 'line', data: [1, 2] }]
    });
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.join('|')).toContain('禁止函数字符串');
  });

  it('拒绝箭头函数字符串与真实函数值', () => {
    const arrowErrors = validateChartOption({
      series: [{ type: 'line', data: [1], label: { show: true, formatter: '(p) => p.value' } }]
    });
    expect(arrowErrors.join('|')).toContain('禁止箭头函数字符串');

    const fnErrors = validateChartOption({
      tooltip: { formatter: () => 'x' },
      series: [{ type: 'line', data: [1] }]
    });
    expect(fnErrors.join('|')).toContain('禁止函数值');
  });

  it('拒绝 HTML 内容（formatter / 标题 / 数据项）与 onerror=', () => {
    const formatterErrors = validateChartOption({
      tooltip: { formatter: '<img src=x onerror=alert(1)>' },
      series: [{ type: 'line', data: [1] }]
    });
    expect(formatterErrors.join('|')).toMatch(/禁止 HTML|禁止内联事件属性/);

    const titleErrors = validateChartOption({
      title: { text: '<script>alert(1)</script>' },
      series: [{ type: 'line', data: [1] }]
    });
    expect(titleErrors.join('|')).toContain('禁止 HTML');

    const dataErrors = validateChartOption({
      series: [{ type: 'line', data: ['<img src=x onerror=alert(1)>'] }]
    });
    expect(dataErrors.length).toBeGreaterThan(0);
  });

  it('拒绝 link: javascript: / vbscript: / data:text/html URL', () => {
    const linkErrors = validateChartOption({
      series: [{ type: 'graph', data: [{ name: 'A' }], links: [{ source: 'A', target: 'A', link: SCRIPT_URL }] }]
    });
    expect(linkErrors.length).toBeGreaterThan(0);

    const plainLinkErrors = validateChartOption({
      title: { text: SCRIPT_URL },
      series: [{ type: 'line', data: [1] }]
    });
    expect(plainLinkErrors.join('|')).toContain('禁止脚本 URL');

    const dataUrlErrors = validateChartOption({
      tooltip: { formatter: 'data:text/html,<b>x</b>' },
      series: [{ type: 'line', data: [1] }]
    });
    expect(dataUrlErrors.length).toBeGreaterThan(0);
  });

  it('拒绝 rich 嵌入 HTML、tooltip renderMode=html 与未知顶层/嵌套字段', () => {
    const richErrors = validateChartOption({
      tooltip: { rich: { a: { color: '#fff', text: '<img onerror=alert(1)>' } } },
      series: [{ type: 'line', data: [1] }]
    });
    expect(richErrors.join('|')).toContain('不在白名单字段内');

    const htmlModeErrors = validateChartOption({
      tooltip: { renderMode: 'html' },
      series: [{ type: 'line', data: [1] }]
    });
    expect(htmlModeErrors.join('|')).toContain('不在允许枚举内');

    const unknownErrors = validateChartOption({
      script: 'alert(1)',
      series: [{ type: 'line', data: [1], onClick: true }]
    });
    expect(unknownErrors.join('|')).toContain('option.script: 不在白名单字段内');
    expect(unknownErrors.join('|')).toContain('series[0].onClick: 不在白名单字段内');
  });

  it('拒绝非纯数据对象 / 非有限数 / 原型污染键', () => {
    expect(validateChartOption({ series: [{ type: 'line', data: [Number.NaN] }] }).length).toBeGreaterThan(0);
    expect(validateChartOption({ series: new Map() }).length).toBeGreaterThan(0);
    const polluted = JSON.parse('{"__proto__":{"x":1},"series":[{"type":"line","data":[1]}]}') as unknown;
    expect(validateChartOption(polluted).join('|')).toContain('禁止的字段名');
  });

  it('assertSafeChartOption 失败时抛 ChartOptionSecurityError', () => {
    expect(() => assertSafeChartOption({ tooltip: { formatter: 'function(){}' } })).toThrow(ChartOptionSecurityError);
  });
});

describe('buildChartOption：12 类 chartType 全部生成合法 option', () => {
  it('12 类默认 props 均可通过白名单且 series.type 对应正确', () => {
    expect(CHART_MATERIAL_META.map(item => item.chartType)).toEqual([...CHART_TYPES]);
    for (const chartType of CHART_TYPES) {
      const props = chartDefaultProps(chartType);
      const result = buildChartOption({ chartType, props });
      expect(result.ok, `${chartType}: ${result.errors.join('; ')}`).toBe(true);
      expect(result.errors).toEqual([]);
      expect(result.option).not.toBeNull();
      const series = result.option!.series as { type: string; areaStyle?: unknown }[];
      expect(series.length).toBeGreaterThan(0);
      expect(series[0]!.type).toBe(seriesTypeOf(chartType));
      if (chartType === 'area') expect(series[0]!.areaStyle).toBeDefined();
      expect(validateChartOption(result.option)).toEqual([]);
    }
  });

  it('props 注入（tooltip.formatter 函数字符串 / HTML 标题 / series.link）在构建入口被拒', () => {
    const base = chartDefaultProps('line');

    const fnInject = buildChartOption({
      chartType: 'line',
      props: { ...base, tooltip: { formatter: 'function(){return 1}' } }
    });
    expect(fnInject.ok).toBe(false);
    expect(fnInject.option).toBeNull();
    expect(fnInject.errors.join('|')).toContain('禁止函数字符串');

    const htmlInject = buildChartOption({
      chartType: 'line',
      props: { ...base, tooltip: { formatter: '<img onerror=alert(1)>' } }
    });
    expect(htmlInject.ok).toBe(false);
    expect(htmlInject.errors.join('|')).toMatch(/禁止 HTML|禁止内联事件属性/);

    const titleInject = buildChartOption({
      chartType: 'bar',
      props: { ...base, chartType: 'bar', title: '<img src=x onerror=alert(1)>' }
    });
    expect(titleInject.ok).toBe(false);
    expect(titleInject.errors.join('|')).toMatch(/禁止 HTML|禁止内联事件属性/);

    const linkInject = buildChartOption({
      chartType: 'line',
      props: {
        ...base,
        series: [{ name: '系列', data: [1, 2], link: SCRIPT_URL }]
      }
    });
    expect(linkInject.ok).toBe(false);
    expect(linkInject.errors.join('|')).toContain('link');
  });

  it('数据集绑定：props.dataset 生成类目轴与多系列，dataset 非法字段被拒', () => {
    const props = {
      ...chartDefaultProps('line'),
      categories: [],
      series: [],
      dataset: {
        dimensions: ['月份', '销售额', '利润'],
        source: [
          ['1月', 120, 60],
          ['2月', 160, 80]
        ]
      }
    };
    const result = buildChartOption({ chartType: 'line', props });
    expect(result.ok, result.errors.join('; ')).toBe(true);
    const option = result.option!;
    expect((option.xAxis as { data: unknown[] }).data).toEqual(['1月', '2月']);
    const series = option.series as { name: string; data: unknown[] }[];
    expect(series.map(item => item.name)).toEqual(['销售额', '利润']);
    expect(series[0]!.data).toEqual([120, 160]);

    const badDataset = buildChartOption({
      chartType: 'line',
      props: { ...props, dataset: { ...props.dataset, link: SCRIPT_URL } }
    });
    expect(badDataset.ok).toBe(false);
    expect(badDataset.errors.join('|')).toContain('link');
  });

  it('暗色主题令牌注入 tooltip/坐标轴文字色', () => {
    const props = chartDefaultProps('line');
    const dark = buildChartOption({ chartType: 'line', props, theme: { dark: true } });
    expect(dark.ok).toBe(true);
    expect((dark.option!.tooltip as { backgroundColor: string }).backgroundColor).toBe(DARK_CHART_TOKENS.tooltipBg);
    expect(dark.option!.backgroundColor as string).toBe('transparent');
  });
});

describe('hasChartData 空数据判定', () => {
  it('按图表类型识别空数据', () => {
    expect(hasChartData('line', chartDefaultProps('line'))).toBe(true);
    expect(hasChartData('line', { ...chartDefaultProps('line'), series: [] })).toBe(false);
    expect(hasChartData('gauge', chartDefaultProps('gauge'))).toBe(true);
    expect(hasChartData('gauge', { ...chartDefaultProps('gauge'), value: Number.NaN })).toBe(false);
    expect(hasChartData('sankey', chartDefaultProps('sankey'))).toBe(true);
    expect(hasChartData('sankey', { ...chartDefaultProps('sankey'), links: [] })).toBe(false);
    expect(hasChartData('graph', chartDefaultProps('graph'))).toBe(true);
    expect(hasChartData('graph', { ...chartDefaultProps('graph'), nodes: [] })).toBe(false);
  });
});
