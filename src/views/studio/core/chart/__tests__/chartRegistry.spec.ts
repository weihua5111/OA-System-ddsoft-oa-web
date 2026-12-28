/**
 * STUDIO-AI-02-B1-WP1：图表注册链路（物料 / 能力 / 属性分组 / Catalog / 面板数据）单测。
 */
import { describe, expect, it } from 'vitest';
import { MATERIALS, MATERIAL_GROUPS } from '../../../materials';
import type { ComponentType } from '../../../types/schema';
import { capabilitiesOf } from '../../capabilities';
import { sectionsForSelection } from '../../attributeRegistry';
import { layerTypeIcon } from '../../layerIcons';
import {
  buildStudioCatalog,
  readComponentTypes,
  serializeCatalog
} from '../../../../../../scripts/studio/studio-catalog';
import { CHART_TYPES } from '../types';
import { CHART_MATERIAL_META, chartDefaultProps, chartTypeSwitchPatch } from '../presets';
import { chartPanelDataFields, formatChartFieldValue, parseChartFieldInput } from '../panelData';

interface CatalogComponent {
  type: string;
  displayName: string;
  grade: string;
  generatable: boolean;
  tier: number | null;
  group: string | null;
  materialKeys: string[];
  propsSchema: { name: string; type: string; options: unknown; description: string | null }[];
  defaults: { props: Record<string, unknown>; size: { width: number; height: number } | null };
  events: string[];
  actions: string[];
  capabilities: string[];
  ai: { promptHint: string; whenToUse: string | null; examples: { name: string; props: Record<string, unknown> }[] };
}

describe('图表物料与共享注册', () => {
  it('ComponentType 新增 chart，12 个图表素材入口都有独立默认 props', () => {
    const types = readComponentTypes();
    expect(types).toContain('chart');
    const chartMaterials = MATERIALS.filter(item => item.category === 'chart');
    expect(chartMaterials).toHaveLength(12);
    expect(new Set(chartMaterials.map(item => item.key)).size).toBe(12);
    const chartTypes = chartMaterials.map(item => {
      const node = item.create(10, 20);
      expect(node.type).toBe('chart');
      expect(node.props.chartType).toBeDefined();
      // 默认值必须完全可序列化为纯 JSON
      const roundTrip = JSON.parse(JSON.stringify(node.props)) as Record<string, unknown>;
      expect(roundTrip).toEqual(node.props);
      return node.props.chartType;
    });
    expect(chartTypes).toEqual(CHART_TYPES);
    expect(MATERIAL_GROUPS.find(group => group.category === 'chart')).toEqual({ category: 'chart', label: '图表' });
  });

  it('能力/属性分组/图层图标：chart 命中图表专属配置分组，普通类型不命中', () => {
    const caps = capabilitiesOf('chart' as ComponentType);
    expect(caps.has('fillable')).toBe(true);
    expect(caps.has('strokeable')).toBe(true);
    expect(caps.has('effectable')).toBe(true);
    expect(caps.has('interactive')).toBe(true);

    const chartSections = sectionsForSelection(['chart']);
    expect(chartSections).toContain('chart');
    expect(chartSections).toContain('specific');
    expect(chartSections).toContain('style');
    expect(sectionsForSelection(['rect'])).not.toContain('chart');
    expect(sectionsForSelection(['table'])).not.toContain('chart');

    expect(layerTypeIcon('chart')).toBe('i-lucide-chart-line');
  });

  it('Catalog：chart 可生成、propsSchema.chartType 暴露 12 类枚举、ai.examples 覆盖 12 类', () => {
    const catalog = buildStudioCatalog();
    const chart = (catalog.components as unknown as CatalogComponent[]).find(item => item.type === 'chart');
    expect(chart).toBeDefined();
    expect(chart!.displayName).toBe('图表');
    expect(chart!.grade).toBe('GENERATABLE');
    expect(chart!.generatable).toBe(true);
    expect(chart!.group).toBe('chart');
    expect(chart!.tier).toBe(2);
    expect(chart!.events.length).toBeGreaterThan(0);
    expect(chart!.actions.length).toBeGreaterThan(0);
    expect(chart!.capabilities).toEqual(
      expect.arrayContaining(['fillable', 'strokeable', 'effectable', 'interactive'])
    );
    expect(chart!.materialKeys).toHaveLength(12);

    const chartTypeField = chart!.propsSchema.find(field => field.name === 'chartType');
    expect(chartTypeField).toBeDefined();
    expect(chartTypeField!.type).toBe('string');
    expect(chartTypeField!.options).toEqual([...CHART_TYPES]);
    expect(typeof chartTypeField!.description).toBe('string');

    const themeField = chart!.propsSchema.find(field => field.name === 'theme');
    expect(themeField!.options).toEqual(['auto', 'light', 'dark']);

    expect(chart!.ai.examples).toHaveLength(12);
    const exampleTypes = chart!.ai.examples.map(example => example.props.chartType);
    expect(new Set(exampleTypes)).toEqual(new Set(CHART_TYPES));
    for (const example of chart!.ai.examples) {
      expect(example.props.chartType).toBeDefined();
      expect(example.name.length).toBeGreaterThan(0);
    }
    expect(chart!.defaults.props.chartType).toBe('line');
    expect(chart!.defaults.size).toEqual({ width: 480, height: 300 });

    // 快照可序列化（无函数/Symbol）
    expect(() => serializeCatalog(catalog)).not.toThrow();
  });
});

describe('图表面板数据模型（纯函数）', () => {
  it('切换 chartType 补丁只补缺失字段并保留已有值', () => {
    const current = chartDefaultProps('line');
    current.title = '我的标题';
    const patch = chartTypeSwitchPatch(current, 'gauge');
    expect(patch.chartType).toBe('gauge');
    expect(patch).not.toHaveProperty('title');
    expect(patch).not.toHaveProperty('series');
    const empty: Record<string, unknown> = { chartType: 'line' };
    const patch2 = chartTypeSwitchPatch(empty, 'sankey');
    expect(patch2.chartType).toBe('sankey');
    expect(Array.isArray(patch2.nodes)).toBe(true);
    expect(Array.isArray(patch2.links)).toBe(true);
  });

  it('按图表类型返回数据字段并正确解析/回显', () => {
    expect(chartPanelDataFields('line').map(field => field.key)).toEqual(['categories', 'series']);
    expect(chartPanelDataFields('gauge').map(field => field.key)).toEqual(['value', 'min', 'max', 'unit']);
    expect(chartPanelDataFields('sankey').map(field => field.key)).toEqual(['nodes', 'links']);
    expect(chartPanelDataFields('graph').map(field => field.key)).toEqual(['nodeCategories', 'nodes', 'links']);

    expect(parseChartFieldInput('csv', '1月, 2月，3月')).toEqual({ ok: true, value: ['1月', '2月', '3月'] });
    expect(parseChartFieldInput('json', '[{"name":"A","data":[1,2]}]')).toEqual({
      ok: true,
      value: [{ name: 'A', data: [1, 2] }]
    });
    expect(parseChartFieldInput('json', '{bad json').ok).toBe(false);
    expect((parseChartFieldInput('json', '{"a":1}') as { ok: boolean }).ok).toBe(false);
    expect(parseChartFieldInput('number', '72.5')).toEqual({ ok: true, value: 72.5 });
    expect(parseChartFieldInput('number', 'abc').ok).toBe(false);
    expect(parseChartFieldInput('text', '元')).toEqual({ ok: true, value: '元' });

    expect(formatChartFieldValue(['a', 'b'], 'csv')).toBe('a, b');
    expect(formatChartFieldValue({ a: 1 }, 'json')).toContain('"a": 1');
    expect(formatChartFieldValue(88, 'number')).toBe('88');
  });

  it('12 类素材元信息与预设数据一一对应', () => {
    expect(CHART_MATERIAL_META.map(item => item.chartType)).toEqual(CHART_TYPES);
    for (const meta of CHART_MATERIAL_META) {
      expect(meta.icon.startsWith('i-lucide-')).toBe(true);
      expect(meta.width).toBeGreaterThan(0);
      expect(meta.height).toBeGreaterThan(0);
      const props = chartDefaultProps(meta.chartType);
      expect(props.chartType).toBe(meta.chartType);
    }
  });
});
