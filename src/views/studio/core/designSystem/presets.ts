/**
 * STUDIO-AI-06-WP1：UI Preset 可选项（只读引用 templates/uiPresets.ts，不导出 build 函数）。
 *
 * 20261227-chenweihua
 */

import { UI_COMPONENT_PRESETS, UI_PRESET_GROUP_LABEL, UI_PRESET_GROUP_ORDER } from '../../templates/uiPresets';
import type { DesignSystemUiPreset } from './types';

/** 外部可注入的最小预设字段（避免把 build 函数带入快照） */
export interface UiPresetPromptSource {
  id: string;
  group: string;
  label: string;
  desc: string;
}

/**
 * 列出 prompt 可用的 UI Preset：只含 id/group/groupLabel/label/desc，
 * 顺序按 UI_PRESET_GROUP_ORDER → 组内声明顺序，确定性且纯可序列化。
 */
export function listUiPresetsForPrompt(
  presets: readonly UiPresetPromptSource[] = UI_COMPONENT_PRESETS,
  groupOrder: readonly string[] = UI_PRESET_GROUP_ORDER,
  groupLabels: Readonly<Record<string, string>> = UI_PRESET_GROUP_LABEL
): DesignSystemUiPreset[] {
  const orderIndex = new Map<string, number>();
  groupOrder.forEach((group, index) => orderIndex.set(group, index));
  const fallbackIndex = groupOrder.length;
  return presets
    .map((preset, sourceIndex) => ({ preset, sourceIndex }))
    .sort((a, b) => {
      const groupA = orderIndex.get(a.preset.group) ?? fallbackIndex;
      const groupB = orderIndex.get(b.preset.group) ?? fallbackIndex;
      if (groupA !== groupB) return groupA - groupB;
      if (groupA === fallbackIndex && a.preset.group !== b.preset.group) {
        return a.preset.group < b.preset.group ? -1 : 1;
      }
      return a.sourceIndex - b.sourceIndex;
    })
    .map(({ preset }) => ({
      id: preset.id,
      group: preset.group,
      groupLabel: groupLabels[preset.group] ?? preset.group,
      label: preset.label,
      desc: preset.desc
    }));
}
