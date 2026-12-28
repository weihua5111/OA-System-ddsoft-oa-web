/**
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）
 * B1 常用 Naive UI 组件领域层单测：类型注册、默认 props、视图模型、面板字段解析、代码/Markdown 安全渲染。
 */

import { describe, expect, it } from 'vitest';
import { readComponentTypes } from '../../../../../../scripts/studio/studio-catalog';
import { MATERIALS } from '../../../materials';
import type { ComponentType } from '../../../types/schema';
import { ATTR_SECTIONS } from '../../attributeRegistry';
import { capabilityTable } from '../../capabilities';
import { layerTypeIconEntries } from '../../layerIcons';
import { highlightCodeHtml, renderMarkdownHtml } from '../markdown';
import { BASIC_UI_MATERIAL_META, basicUiDefaultProps } from '../meta';
import { type UiFieldDef, formatFieldValue, parseFieldInput, uiPanelFields } from '../panelSchema';
import {
  alertView,
  breadcrumbView,
  codeBlockView,
  dateRangeView,
  dateStringToTimestamp,
  descriptionsView,
  dynamicTagsView,
  formatTimeWithPattern,
  inputNumberView,
  listView,
  markdownView,
  paginationView,
  segmentedView,
  splitView,
  statisticView,
  timeStringToTimestamp,
  timestampToDateString,
  timestampToTimeString
} from '../read';
import { BASIC_UI_GROUP, BASIC_UI_GROUP_TYPES, BASIC_UI_LABELS, BASIC_UI_TYPES, isBasicUiType } from '../types';

describe('B1 通用组件类型注册', () => {
  it('28 类类型唯一且分组 / 标签 / 判定函数全覆盖', () => {
    expect(BASIC_UI_TYPES).toHaveLength(28);
    expect(new Set(BASIC_UI_TYPES).size).toBe(28);
    for (const type of BASIC_UI_TYPES) {
      expect(isBasicUiType(type)).toBe(true);
      expect(BASIC_UI_GROUP[type]).toBeTruthy();
      expect(BASIC_UI_LABELS[type]).toBeTruthy();
    }
    expect(isBasicUiType('rect')).toBe(false);
    expect(isBasicUiType(undefined)).toBe(false);
    const grouped = [...BASIC_UI_GROUP_TYPES.display, ...BASIC_UI_GROUP_TYPES.form, ...BASIC_UI_GROUP_TYPES.layout];
    expect(grouped).toHaveLength(28);
    expect(new Set(grouped)).toEqual(new Set(BASIC_UI_TYPES));
  });

  it('schema / 能力表 / 图层图标 / 素材 / 属性面板分组均包含 28 类', () => {
    const schemaTypes = new Set<string>(readComponentTypes());
    const caps = capabilityTable();
    const icons = layerTypeIconEntries();
    for (const type of BASIC_UI_TYPES) {
      expect(schemaTypes.has(type), `schema 缺少 ${type}`).toBe(true);
      expect(caps.has(type), `能力表缺少 ${type}`).toBe(true);
      expect(icons[type as ComponentType], `图层图标缺少 ${type}`).toBeTruthy();
    }

    const metaTypes = BASIC_UI_MATERIAL_META.map(meta => meta.type);
    expect(new Set(metaTypes)).toEqual(new Set(BASIC_UI_TYPES));
    for (const meta of BASIC_UI_MATERIAL_META) {
      const material = MATERIALS.find(item => item.type === meta.type && item.category === meta.category);
      expect(material, `素材缺少 ${meta.type}`).toBeTruthy();
      expect(material!.key).toBe(`${meta.category}.${meta.name}`);
      const node = material!.create(0, 0);
      expect(node.type).toBe(meta.type);
      expect(node.width).toBe(meta.width);
      expect(node.height).toBe(meta.height);
      expect(node.props).toEqual(basicUiDefaultProps(meta.type));
    }

    const section = ATTR_SECTIONS.find(item => item.id === 'basicUi');
    expect(section).toBeTruthy();
    expect(new Set(section!.types)).toEqual(new Set(BASIC_UI_TYPES));
  });
});

describe('B1 默认 props', () => {
  it('均为可序列化纯数据且每次返回新对象 / 新数组', () => {
    for (const type of BASIC_UI_TYPES) {
      const props = basicUiDefaultProps(type);
      expect(Object.keys(props).length, `${type} 默认 props 为空`).toBeGreaterThan(0);
      expect(JSON.parse(JSON.stringify(props))).toEqual(props);
      expect(basicUiDefaultProps(type)).not.toBe(props);
    }
    const a = basicUiDefaultProps('dynamicTags');
    const b = basicUiDefaultProps('dynamicTags');
    expect(a.value).not.toBe(b.value);
  });
});

describe('B1 视图模型（read）', () => {
  it('非法值回落默认值，数字钳制到合法区间', () => {
    expect(paginationView(null)).toMatchObject({ page: 1, pageCount: 5, size: 'medium' });
    expect(paginationView({ page: 999, pageCount: 5, size: 'huge' })).toMatchObject({
      page: 5,
      pageCount: 5,
      size: 'medium'
    });
    expect(descriptionsView({ columns: 99, labelPlacement: 'right' })).toMatchObject({
      columns: 6,
      labelPlacement: 'left'
    });
    expect(inputNumberView({ value: 100, min: 10, max: 20 }).value).toBe(20);
    expect(inputNumberView({ value: 'bad' }).value).toBe(1);
    expect(alertView({ type: 'evil' }).type).toBe('info');
    expect(dynamicTagsView({ type: 'evil', max: 999 }).type).toBe('default');
    expect(dynamicTagsView({ max: 999 }).max).toBe(100);
    expect(segmentedView({ value: '不存在', options: ['日', '周'] }).value).toBe('日');
    expect(splitView({ defaultSize: 5, direction: 'evil' })).toMatchObject({
      defaultSize: 0.9,
      direction: 'horizontal'
    });
    expect(breadcrumbView({ items: [], separator: '' }).separator).toBe('/');
  });

  it('对象数组过滤非法项，字符串数值转字符串', () => {
    expect(descriptionsView({ items: [{ label: 'A', value: 1 }, 'bad', null] }).items).toEqual([
      { label: 'A', value: '' }
    ]);
    expect(listView({ items: [{ title: 'T', description: 'D' }, 3] }).items).toEqual([
      { title: 'T', description: 'D' }
    ]);
    expect(statisticView({ value: 12345 }).value).toBe('12345');
  });

  it('时间 / 日期字符串与时间戳互转，非法值返回 null 并回落', () => {
    const time = timeStringToTimestamp('09:30:05');
    expect(time).not.toBeNull();
    expect(timestampToTimeString(time!)).toBe('09:30:05');
    expect(timeStringToTimestamp('09:30')).not.toBeNull();
    expect(timeStringToTimestamp('24:00:00')).toBeNull();
    expect(timeStringToTimestamp('9点')).toBeNull();
    expect(formatTimeWithPattern('09:30:05', 'HH:mm')).toBe('09:30');

    const date = dateStringToTimestamp('2026-12-01');
    expect(date).not.toBeNull();
    expect(timestampToDateString(date!)).toBe('2026-12-01');
    expect(dateStringToTimestamp('2026-02-30')).toBeNull();
    expect(dateStringToTimestamp('2026/12/01')).toBeNull();

    const swapped = dateRangeView({ start: '2026-12-31', end: '2026-12-01' });
    expect([swapped.start, swapped.end]).toEqual(['2026-12-01', '2026-12-31']);
    const fallback = dateRangeView({ start: 'bad', end: 'also-bad' });
    expect([fallback.start, fallback.end]).toEqual(['2026-12-01', '2026-12-31']);
  });

  it('代码块 / Markdown 缺省示例与语言规范化', () => {
    expect(codeBlockView({ code: '', language: ' TS ' })).toMatchObject({ language: 'ts' });
    expect(codeBlockView({ code: '' }).code).toContain('function greet');
    expect(markdownView({ content: '' }).content).toContain('# Markdown 标题');
  });
});

describe('B1 属性面板字段（panelSchema）', () => {
  it('28 类均有字段定义，字段键与默认 props 对齐且不重复', () => {
    for (const type of BASIC_UI_TYPES) {
      const fields = uiPanelFields(type);
      expect(fields.length, `${type} 缺少面板字段`).toBeGreaterThan(0);
      expect(new Set(fields.map(field => field.key)).size).toBe(fields.length);
      const defaults = basicUiDefaultProps(type);
      for (const field of fields) {
        expect(Object.hasOwn(defaults, field.key), `${type}.${field.key} 无默认值`).toBe(true);
      }
    }
  });

  it('lines / kvLines / rows2 / select / number / text 的回显与解析', () => {
    const linesField: UiFieldDef = { key: 'items', label: '条目', kind: 'lines' };
    expect(formatFieldValue(linesField, [' a ', '', 'b'])).toBe('a\nb');
    expect(parseFieldInput(linesField, ' a \n\n b ')).toEqual({ ok: true, value: ['a', 'b'] });

    const kvField: UiFieldDef = { key: 'items', label: '条目', kind: 'kvLines' };
    expect(
      formatFieldValue(kvField, [
        { label: 'A', value: '1' },
        { label: '', value: '' }
      ])
    ).toBe('A=1');
    expect(parseFieldInput(kvField, 'A=1')).toEqual({ ok: true, value: [{ label: 'A', value: '1' }] });
    expect(parseFieldInput(kvField, 'bad').ok).toBe(false);

    const rowsField: UiFieldDef = { key: 'items', label: '条目', kind: 'rows2' };
    expect(
      formatFieldValue(rowsField, [
        { title: 'T', description: 'D' },
        { title: 'T2', description: '' }
      ])
    ).toBe('T|D\nT2');
    expect(parseFieldInput(rowsField, 'T|D\nT2')).toEqual({
      ok: true,
      value: [
        { title: 'T', description: 'D' },
        { title: 'T2', description: '' }
      ]
    });
    expect(parseFieldInput(rowsField, '|D').ok).toBe(false);

    const numberField: UiFieldDef = { key: 'n', label: 'n', kind: 'number', min: 1, max: 10 };
    expect(parseFieldInput(numberField, 'abc')).toEqual({ ok: false, error: '请输入合法数字' });
    expect(parseFieldInput(numberField, '')).toEqual({ ok: false, error: '请输入数字' });
    expect(parseFieldInput(numberField, '99')).toEqual({ ok: true, value: 10 });
    expect(formatFieldValue(numberField, '3')).toBe(3);
    expect(formatFieldValue(numberField, 'bad')).toBe('');

    const selectField: UiFieldDef = { key: 's', label: 's', kind: 'select', options: [{ value: 'a', label: 'A' }] };
    expect(parseFieldInput(selectField, 'b').ok).toBe(false);
    expect(parseFieldInput(selectField, 'a')).toEqual({ ok: true, value: 'a' });
    expect(formatFieldValue(selectField, 'b')).toBe('a');

    const boolField: UiFieldDef = { key: 'b', label: 'b', kind: 'bool' };
    expect(formatFieldValue(boolField, undefined)).toBe(false);
    expect(formatFieldValue(boolField, true)).toBe(true);

    const textField: UiFieldDef = { key: 't', label: 't', kind: 'text' };
    expect(parseFieldInput(textField, 'x'.repeat(2100)).value).toHaveLength(2000);
  });
});

describe('B1 代码 / Markdown 安全渲染', () => {
  it('highlight.js 高亮 + 未知语言转义回落', () => {
    const ts = highlightCodeHtml('const answer = 42;', 'ts');
    expect(ts.language).toBe('typescript');
    expect(ts.html).toContain('hljs-');
    const evil = highlightCodeHtml('<script>alert(1)</script>', 'unknown-lang');
    expect(evil.language).toBe('unknown-lang');
    expect(evil.html).not.toContain('<script');
    expect(evil.html).toContain('&lt;script&gt;');
  });

  it('markdown-it 关闭原生 HTML，渲染结果经消毒', () => {
    const html = renderMarkdownHtml('# 标题\n\n**加粗**\n\n<script>alert(1)</script>');
    expect(html).toContain('<h1>');
    expect(html).toContain('<strong>');
    expect(html).not.toContain('<script');
    const img = renderMarkdownHtml('<img src=x onerror=alert(1)>');
    expect(img).not.toContain('<img');
    expect(renderMarkdownHtml('   ')).toBe('');
  });
});
