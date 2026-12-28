/**
 * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）
 * B2 剩余 Naive UI 缺件 13 类领域层单测：类型注册、默认 props、视图模型、面板字段解析。
 */

import { describe, expect, it } from 'vitest';
import { readComponentTypes } from '../../../../../../scripts/studio/studio-catalog';
import { MATERIALS } from '../../../materials';
import type { ComponentType } from '../../../types/schema';
import { ATTR_SECTIONS } from '../../attributeRegistry';
import { capabilityTable } from '../../capabilities';
import { layerTypeIconEntries } from '../../layerIcons';
import { B2_UI_MATERIAL_META, b2UiDefaultProps } from '../meta';
import { type UiFieldDef, b2PanelFields, formatFieldValue, parseFieldInput } from '../panelSchema';
import {
  affixView,
  anchorView,
  backTopView,
  carouselView,
  ellipsisView,
  floatButtonView,
  inputOtpView,
  mentionView,
  menuView,
  popselectView,
  qrcodeView,
  scrollbarView,
  watermarkView
} from '../read';
import { B2_UI_GROUP, B2_UI_GROUP_TYPES, B2_UI_LABELS, B2_UI_TYPES, isB2UiType } from '../types';

describe('B2 缺件组件类型注册', () => {
  it('13 类类型唯一且分组 / 标签 / 判定函数全覆盖', () => {
    expect(B2_UI_TYPES).toHaveLength(13);
    expect(new Set(B2_UI_TYPES).size).toBe(13);
    for (const type of B2_UI_TYPES) {
      expect(isB2UiType(type)).toBe(true);
      expect(B2_UI_GROUP[type]).toBeTruthy();
      expect(B2_UI_LABELS[type]).toBeTruthy();
    }
    expect(isB2UiType('rect')).toBe(false);
    expect(isB2UiType('pageHeader')).toBe(false);
    expect(isB2UiType(undefined)).toBe(false);
    const grouped = [...B2_UI_GROUP_TYPES.display, ...B2_UI_GROUP_TYPES.form, ...B2_UI_GROUP_TYPES.layout];
    expect(grouped).toHaveLength(13);
    expect(new Set(grouped)).toEqual(new Set(B2_UI_TYPES));
    expect(B2_UI_GROUP_TYPES.display).toHaveLength(9);
    expect(B2_UI_GROUP_TYPES.form).toHaveLength(2);
    expect(B2_UI_GROUP_TYPES.layout).toHaveLength(2);
  });

  it('schema / 能力表 / 图层图标 / 素材 / 属性面板分组均包含 13 类', () => {
    const schemaTypes = new Set<string>(readComponentTypes());
    const caps = capabilityTable();
    const icons = layerTypeIconEntries();
    for (const type of B2_UI_TYPES) {
      expect(schemaTypes.has(type), `schema 缺少 ${type}`).toBe(true);
      expect(caps.has(type), `能力表缺少 ${type}`).toBe(true);
      expect(icons[type as ComponentType], `图层图标缺少 ${type}`).toBeTruthy();
    }

    const metaTypes = B2_UI_MATERIAL_META.map(meta => meta.type);
    expect(new Set(metaTypes)).toEqual(new Set(B2_UI_TYPES));
    for (const meta of B2_UI_MATERIAL_META) {
      const material = MATERIALS.find(item => item.type === meta.type && item.category === meta.category);
      expect(material, `素材缺少 ${meta.type}`).toBeTruthy();
      expect(material!.key).toBe(`${meta.category}.${meta.name}`);
      expect(material!.label).toBe(meta.label);
      const node = material!.create(0, 0);
      expect(node.type).toBe(meta.type);
      expect(node.width).toBe(meta.width);
      expect(node.height).toBe(meta.height);
      expect(node.props).toEqual(b2UiDefaultProps(meta.type));
    }

    const section = ATTR_SECTIONS.find(item => item.id === 'b2Ui');
    expect(section).toBeTruthy();
    expect(new Set(section!.types)).toEqual(new Set(B2_UI_TYPES));
  });
});

describe('B2 默认 props', () => {
  it('均为可序列化纯数据且每次返回新对象 / 新数组', () => {
    for (const type of B2_UI_TYPES) {
      const props = b2UiDefaultProps(type);
      expect(Object.keys(props).length, `${type} 默认 props 为空`).toBeGreaterThan(0);
      expect(JSON.parse(JSON.stringify(props))).toEqual(props);
      expect(b2UiDefaultProps(type)).not.toBe(props);
    }
    const a = b2UiDefaultProps('carousel');
    const b = b2UiDefaultProps('carousel');
    expect(a.items).not.toBe(b.items);
  });
});

describe('B2 视图模型（read）', () => {
  it('popselect：选项/当前值/方向/宽度回落与钳制', () => {
    expect(popselectView(null)).toMatchObject({
      triggerText: '请选择',
      value: '选项一',
      placement: 'bottom',
      disabled: false,
      width: 160
    });
    expect(popselectView(null).options).toEqual([
      { label: '选项一', value: '选项一' },
      { label: '选项二', value: '选项二' },
      { label: '选项三', value: '选项三' }
    ]);
    const clamped = popselectView({ value: '不存在', placement: 'evil', width: 9999 });
    expect(clamped).toMatchObject({ value: '选项一', placement: 'bottom', width: 600 });
  });

  it('scrollbar：行数据/最大高度/横向开关', () => {
    expect(scrollbarView(null)).toMatchObject({ maxHeight: 120, horizontal: false });
    expect(scrollbarView(null).items).toHaveLength(6);
    const custom = scrollbarView({ items: ['A', 3, null], maxHeight: 1, horizontal: true });
    expect(custom).toEqual({ items: ['A', '3'], maxHeight: 40, horizontal: true });
  });

  it('ellipsis：缺省示例文案与最大行数钳制', () => {
    const fallback = ellipsisView(null);
    expect(fallback.text).toContain('这是一段较长的文本内容');
    expect(fallback).toMatchObject({ lineClamp: 2, tooltip: true });
    expect(ellipsisView({ text: '', lineClamp: 99 })).toMatchObject({ lineClamp: 10 });
    expect(ellipsisView({ text: '短文本', lineClamp: 0, tooltip: false })).toMatchObject({
      text: '短文本',
      lineClamp: 1,
      tooltip: false
    });
  });

  it('qrcode：内容/尺寸/颜色/纠错等级/渲染方式回落与钳制', () => {
    expect(qrcodeView(null)).toEqual({
      value: 'https://example.com/studio',
      size: 128,
      color: '#111827',
      backgroundColor: '#ffffff',
      padding: 8,
      errorCorrectionLevel: 'M',
      type: 'svg'
    });
    const custom = qrcodeView({
      value: '  ',
      size: 1,
      color: '',
      backgroundColor: '',
      padding: 999,
      errorCorrectionLevel: 'X',
      type: 'canvas'
    });
    expect(custom).toMatchObject({
      value: 'https://example.com/studio',
      size: 48,
      color: '#111827',
      backgroundColor: '#ffffff',
      padding: 64,
      errorCorrectionLevel: 'M',
      type: 'canvas'
    });
  });

  it('watermark：文案/字号/旋转/宽高/开关回落与钳制', () => {
    expect(watermarkView(null)).toEqual({
      content: '内部资料',
      text: '受保护内容区域',
      fontSize: 14,
      fontColor: 'rgba(15, 23, 42, 0.15)',
      rotate: -22,
      width: 120,
      height: 96,
      cross: false,
      fullscreen: false
    });
    const clamped = watermarkView({ content: '  ', fontSize: 999, rotate: -999, width: 1, cross: true });
    expect(clamped).toMatchObject({
      content: '内部资料',
      fontSize: 72,
      rotate: -90,
      width: 40,
      cross: true
    });
  });

  it('anchor：锚点项生成 href / 样式类型 / 开关 / 偏移', () => {
    const fallback = anchorView(null);
    expect(fallback.type).toBe('block');
    expect(fallback.showRail).toBe(true);
    expect(fallback.showBackground).toBe(true);
    expect(fallback.bound).toBe(12);
    expect(fallback.items).toEqual([
      { title: '基础信息', href: '#studio-anchor-1' },
      { title: '扩展配置', href: '#studio-anchor-2' },
      { title: '权限设置', href: '#studio-anchor-3' }
    ]);
    const custom = anchorView({ items: ['概述', '明细'], type: 'rail', bound: 999, showRail: false });
    expect(custom).toMatchObject({
      type: 'rail',
      showRail: false,
      bound: 200,
      items: [
        { title: '概述', href: '#studio-anchor-1' },
        { title: '明细', href: '#studio-anchor-2' }
      ]
    });
    expect(anchorView({ type: 'evil' }).type).toBe('block');
  });

  it('backTop：文案/常显/边距/阈值', () => {
    expect(backTopView(null)).toEqual({
      text: '回到顶部',
      show: true,
      right: 8,
      bottom: 8,
      visibilityHeight: 180
    });
    expect(backTopView({ show: false, right: 999, bottom: -5, visibilityHeight: 99999 })).toEqual({
      text: '回到顶部',
      show: false,
      right: 400,
      bottom: 0,
      visibilityHeight: 2000
    });
  });

  it('floatButton：文案/形状/类型/停靠位置坐标/尺寸', () => {
    const fallback = floatButtonView(null);
    expect(fallback).toMatchObject({
      label: '新建',
      shape: 'square',
      type: 'primary',
      placement: 'bottom-right',
      width: 64,
      height: 64
    });
    expect(fallback.position).toEqual({ right: 8, bottom: 8 });

    const topLeft = floatButtonView({ placement: 'top-left', shape: 'circle', type: 'default', width: 999 });
    expect(topLeft.position).toEqual({ left: 8, top: 8 });
    expect(topLeft).toMatchObject({ shape: 'circle', type: 'default', width: 160 });

    const topRight = floatButtonView({ placement: 'top-right' });
    expect(topRight.position).toEqual({ right: 8, top: 8 });
    const bottomLeft = floatButtonView({ placement: 'bottom-left' });
    expect(bottomLeft.position).toEqual({ left: 8, bottom: 8 });
    expect(floatButtonView({ placement: 'evil' }).placement).toBe('bottom-right');
  });

  it('affix：文案/方向/上下阈值', () => {
    expect(affixView(null)).toEqual({ text: '固顶内容', mode: 'top', top: 12, bottom: 12 });
    expect(affixView({ mode: 'bottom', top: 999, bottom: -1 })).toEqual({
      text: '固顶内容',
      mode: 'bottom',
      top: 400,
      bottom: 0
    });
    expect(affixView({ mode: 'evil' }).mode).toBe('top');
  });

  it('mention：候选/值/前缀/分隔符/尺寸', () => {
    const fallback = mentionView(null);
    expect(fallback).toMatchObject({
      value: '',
      prefix: '@',
      separator: ' ',
      placeholder: '输入 @ 提及成员',
      disabled: false,
      size: 'medium'
    });
    expect(fallback.options).toEqual([
      { label: '张三', value: '张三' },
      { label: '李四', value: '李四' },
      { label: '王五', value: '王五' }
    ]);
    const custom = mentionView({ value: '你好 @张', prefix: '', separator: '', size: 'huge', disabled: true });
    expect(custom).toMatchObject({
      value: '你好 @张',
      prefix: '@',
      separator: ' ',
      size: 'medium',
      disabled: true
    });
  });

  it('inputOtp：默认值按位数截断 / 位数钳制 / 选项回落', () => {
    expect(inputOtpView(null)).toEqual({
      value: '',
      length: 4,
      mask: false,
      disabled: false,
      size: 'medium',
      gap: 8,
      placeholder: '请输入验证码'
    });
    expect(inputOtpView({ value: '12 34', length: 0 })).toMatchObject({ value: '1', length: 1 });
    expect(inputOtpView({ value: '1234567890abc', length: 99 })).toMatchObject({
      value: '1234567890ab',
      length: 12
    });
    expect(inputOtpView({ mask: true, size: 'evil', gap: 999 })).toMatchObject({
      mask: true,
      size: 'medium',
      gap: 32
    });
  });

  it('menu：菜单项 key 生成 / 当前值回落 / 方向 / 缩进', () => {
    const fallback = menuView(null);
    expect(fallback.value).toBe('menu-1');
    expect(fallback.mode).toBe('vertical');
    expect(fallback.collapsed).toBe(false);
    expect(fallback.indent).toBe(24);
    expect(fallback.options).toEqual([
      { label: '工作台', key: 'menu-1' },
      { label: '项目管理', key: 'menu-2' },
      { label: '系统设置', key: 'menu-3' }
    ]);
    const custom = menuView({ value: '不存在', mode: 'horizontal', collapsed: true, indent: 999 });
    expect(custom).toMatchObject({
      value: 'menu-1',
      mode: 'horizontal',
      collapsed: true,
      indent: 64
    });
  });

  it('carousel：轮播项 / 自动播放 / 间隔 / 指示点 / 效果', () => {
    expect(carouselView(null)).toEqual({
      items: ['轮播图 1', '轮播图 2', '轮播图 3'],
      autoplay: false,
      interval: 3000,
      showArrow: true,
      showDots: true,
      dotPlacement: 'bottom',
      effect: 'slide',
      loop: true
    });
    expect(
      carouselView({ interval: 1, effect: 'fade', dotPlacement: 'evil', autoplay: true, loop: false })
    ).toMatchObject({
      interval: 500,
      effect: 'fade',
      dotPlacement: 'bottom',
      autoplay: true,
      loop: false
    });
  });
});

describe('B2 属性面板字段（panelSchema.b2PanelFields）', () => {
  it('13 类均有字段定义，字段键与默认 props 完全对齐且不重复', () => {
    for (const type of B2_UI_TYPES) {
      const fields = b2PanelFields(type);
      expect(fields.length, `${type} 缺少面板字段`).toBeGreaterThan(0);
      const fieldKeys = fields.map(field => field.key);
      expect(new Set(fieldKeys).size, `${type} 字段键重复`).toBe(fieldKeys.length);
      const defaults = b2UiDefaultProps(type);
      for (const key of fieldKeys) {
        expect(Object.hasOwn(defaults, key), `${type}.${key} 无默认值`).toBe(true);
      }
      expect(new Set(fieldKeys), `${type} 默认 props 未全部暴露到面板`).toEqual(new Set(Object.keys(defaults)));
    }
  });

  it('典型字段回显与解析：lines / select / number / bool / text', () => {
    const menuItems = b2PanelFields('menu').find(field => field.key === 'items') as UiFieldDef;
    expect(menuItems.kind).toBe('lines');
    expect(formatFieldValue(menuItems, ['工作台', '', ' 系统设置 '])).toBe('工作台\n系统设置');
    expect(parseFieldInput(menuItems, '工作台\n\n系统设置')).toEqual({ ok: true, value: ['工作台', '系统设置'] });

    const qrType = b2PanelFields('qrcode').find(field => field.key === 'type') as UiFieldDef;
    expect(qrType.kind).toBe('select');
    expect(parseFieldInput(qrType, 'canvas')).toEqual({ ok: true, value: 'canvas' });
    expect(parseFieldInput(qrType, 'pdf').ok).toBe(false);
    expect(formatFieldValue(qrType, 'pdf')).toBe('svg');

    const otpLength = b2PanelFields('inputOtp').find(field => field.key === 'length') as UiFieldDef;
    expect(otpLength.kind).toBe('number');
    expect(parseFieldInput(otpLength, '99')).toEqual({ ok: true, value: 12 });
    expect(parseFieldInput(otpLength, '0')).toEqual({ ok: true, value: 1 });
    expect(parseFieldInput(otpLength, 'abc')).toEqual({ ok: false, error: '请输入合法数字' });

    const popDisabled = b2PanelFields('popselect').find(field => field.key === 'disabled') as UiFieldDef;
    expect(popDisabled.kind).toBe('bool');
    expect(formatFieldValue(popDisabled, undefined)).toBe(false);
    expect(formatFieldValue(popDisabled, true)).toBe(true);

    const qrValue = b2PanelFields('qrcode').find(field => field.key === 'value') as UiFieldDef;
    expect(qrValue.kind).toBe('text');
    expect(parseFieldInput(qrValue, 'https://oa.example.com')).toEqual({
      ok: true,
      value: 'https://oa.example.com'
    });
  });
});
