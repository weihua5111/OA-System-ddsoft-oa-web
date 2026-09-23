/**
 * 常用组件预设组（文档 11 P1-T26-13 / §7.13 15.15）。
 * 按钮 / 输入框 / 卡片 / 导航 / Tab。20260922-chenweihua
 */

import type { ComponentSchema } from '../types/schema';
import { makeButton, makeCard, makeInput, makeNav, makeTabs } from './builders';

export type UiPresetGroupId = 'button' | 'input' | 'card' | 'nav' | 'tabs';

export interface UiComponentPreset {
  id: string;
  group: UiPresetGroupId;
  label: string;
  desc: string;
  icon: string;
  /** 以放置点为左上角生成一组节点（id 每次新建） */
  build: (left: number, top: number) => ComponentSchema[];
}

export const UI_PRESET_GROUP_ORDER: readonly UiPresetGroupId[] = [
  'button',
  'input',
  'card',
  'nav',
  'tabs'
] as const;

export const UI_PRESET_GROUP_LABEL: Readonly<Record<UiPresetGroupId, string>> = {
  button: '按钮',
  input: '输入框',
  card: '卡片',
  nav: '导航',
  tabs: '页签'
};

export const UI_COMPONENT_PRESETS: readonly UiComponentPreset[] = [
  // —— 按钮 ——
  {
    id: 'btn-primary',
    group: 'button',
    label: '主按钮',
    desc: '强调操作',
    icon: 'i-lucide-mouse-pointer-click',
    build: (l, t) => [makeButton('确定', l, t, 120, 36, 'primary')]
  },
  {
    id: 'btn-secondary',
    group: 'button',
    label: '次按钮',
    desc: '描边次要操作',
    icon: 'i-lucide-circle',
    build: (l, t) => [makeButton('取消', l, t, 120, 36, 'secondary')]
  },
  {
    id: 'btn-ghost',
    group: 'button',
    label: '文字按钮',
    desc: '轻量文字链',
    icon: 'i-lucide-type',
    build: (l, t) => [makeButton('了解更多', l, t, 120, 36, 'ghost')]
  },
  {
    id: 'btn-pair',
    group: 'button',
    label: '确认取消组',
    desc: '确定 + 取消',
    icon: 'i-lucide-columns-2',
    build: (l, t) => [
      makeButton('确定', l, t, 100, 36, 'primary'),
      makeButton('取消', l + 112, t, 100, 36, 'secondary')
    ]
  },
  // —— 输入 ——
  {
    id: 'input-plain',
    group: 'input',
    label: '基础输入',
    desc: '单行占位',
    icon: 'i-lucide-text-cursor-input',
    build: (l, t) => [makeInput('请输入内容', l, t, 280, 38)]
  },
  {
    id: 'input-labeled',
    group: 'input',
    label: '带标签输入',
    desc: '标题 + 输入',
    icon: 'i-lucide-rectangle-ellipsis',
    build: (l, t) => [makeInput('请输入内容', l, t, 280, 38, '名称')]
  },
  {
    id: 'input-search',
    group: 'input',
    label: '搜索框',
    desc: '宽搜索占位',
    icon: 'i-lucide-search',
    build: (l, t) => [makeInput('搜索…', l, t, 320, 36)]
  },
  // —— 卡片 ——
  {
    id: 'card-basic',
    group: 'card',
    label: '信息卡片',
    desc: '标题 + 说明',
    icon: 'i-lucide-credit-card',
    build: (l, t) => [makeCard('卡片标题', '用于承载摘要信息或入口说明。', l, t)]
  },
  {
    id: 'card-metric',
    group: 'card',
    label: '指标卡片',
    desc: '数据摘要',
    icon: 'i-lucide-gauge',
    build: (l, t) => [makeCard('今日访问', '12,480 · 周环比 +8.2%', l, t, 240, 120)]
  },
  // —— 导航 ——
  {
    id: 'nav-top',
    group: 'nav',
    label: '顶部导航',
    desc: '首页 / 产品 / 方案',
    icon: 'i-lucide-menu',
    build: (l, t) => [makeNav(['首页', '产品', '方案', '关于'], l, t, 400, 48)]
  },
  // —— 页签 ——
  {
    id: 'tabs-line',
    group: 'tabs',
    label: '线型页签',
    desc: '三栏分段',
    icon: 'i-lucide-folder',
    build: (l, t) => [makeTabs(['概览', '详情', '设置'], l, t, 320, 44)]
  }
];

export function findUiComponentPreset(id: string): UiComponentPreset | undefined {
  return UI_COMPONENT_PRESETS.find(item => item.id === id);
}

/** 按分组输出，供面板渲染（O(n)，n 为预设条数） */
export function groupUiComponentPresets(
  presets: readonly UiComponentPreset[] = UI_COMPONENT_PRESETS
): ReadonlyArray<{ group: UiPresetGroupId; label: string; items: UiComponentPreset[] }> {
  const buckets = new Map<UiPresetGroupId, UiComponentPreset[]>();
  for (const id of UI_PRESET_GROUP_ORDER) buckets.set(id, []);
  for (const item of presets) buckets.get(item.group)?.push(item);
  return UI_PRESET_GROUP_ORDER.map(group => ({
    group,
    label: UI_PRESET_GROUP_LABEL[group],
    items: buckets.get(group) ?? []
  })).filter(g => g.items.length > 0);
}