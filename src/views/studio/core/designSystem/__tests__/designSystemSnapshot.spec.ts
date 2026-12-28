/**
 * STUDIO-AI-06-WP1 单测：设计系统快照结构、确定性排序/序列化与可序列化校验。
 * 20261227-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { TextStyleDef } from '../../../types/textStyle';
import type { TokenCollection } from '../../../types/token';
import { builtinTokenCollection } from '../../token/builtin';
import {
  DESIGN_SYSTEM_SCHEMA_VERSION,
  DesignSystemSerializationError,
  buildDesignSystemSnapshot,
  serializeDesignSystemSnapshot
} from '../index';

describe('buildDesignSystemSnapshot', () => {
  it('从既有真源构建完整快照：token/主题/文本样式/UI Preset/计数一致', () => {
    const snapshot = buildDesignSystemSnapshot();
    expect(snapshot.schemaVersion).toBe(DESIGN_SYSTEM_SCHEMA_VERSION);
    expect(snapshot.tokenCollections).toHaveLength(1);
    expect(snapshot.tokenCollections[0]!.id).toBe('col_builtin');
    expect(snapshot.tokenCollections[0]!.modes.map(mode => mode.id)).toEqual(['light', 'dark']);
    expect(snapshot.tokens).toHaveLength(9);
    expect(snapshot.textStyles).toEqual([]);
    expect(Object.keys(snapshot.themes).sort()).toEqual(['dark', 'light']);
    expect(snapshot.themes.light.mode).toBe('light');
    expect(snapshot.themes.dark.mode).toBe('dark');

    // 与 builtinTokenCollection 保持同一份数据（不另建调色板）
    const builtin = builtinTokenCollection();
    expect(snapshot.tokens.map(token => token.id).sort()).toEqual(builtin.tokens.map(token => token.id).sort());
    const accent = snapshot.tokens.find(token => token.id === 'tok_accent')!;
    expect(accent.name).toBe('color/accent');
    expect(accent.type).toBe('color');
    expect(accent.collectionId).toBe('col_builtin');
    expect(accent.resolved).toEqual({ light: '#0d99ff', dark: '#0d99ff' });
    expect(accent.values.light).toEqual({ kind: 'literal', value: '#0d99ff' });

    // 排序：type 优先级（color→radius→spacing）→ name → id
    const types = snapshot.tokens.map(token => token.type);
    expect(types.slice(0, 6).every(type => type === 'color')).toBe(true);
    expect(types.slice(6, 8)).toEqual(['radius', 'radius']);
    expect(types[8]).toBe('spacing');
    for (let i = 1; i < snapshot.tokens.length; i += 1) {
      const prev = snapshot.tokens[i - 1]!;
      const cur = snapshot.tokens[i]!;
      if (prev.type === cur.type) expect(prev.name <= cur.name).toBe(true);
    }

    // 主题取值与语义别名
    expect(snapshot.themes.light.tokens['color/bg/default']).toBe('#ffffff');
    expect(snapshot.themes.dark.tokens['color/bg/default']).toBe('#1e1e1e');
    expect(snapshot.themes.light.tokens['color/text/primary']).toBe('#1e1e1e');
    expect(snapshot.themes.dark.tokens['color/text/primary']).toBe('#ffffff');
    expect(snapshot.themes.light.tokens['radius/md']).toBe(6);
    expect(snapshot.themes.light.aliases).toMatchObject({
      background: 'color/bg/default',
      surface: 'color/bg/surface',
      textPrimary: 'color/text/primary',
      accent: 'color/accent',
      radiusMd: 'radius/md'
    });
    expect(snapshot.themes.light.tokenCollectionIds).toEqual(['col_builtin']);
    expect(snapshot.themes.dark.tokenCollectionIds).toEqual(['col_builtin']);

    // 字体默认值来自既有定义，文本样式仓库默认空
    expect(snapshot.typography).toMatchObject({
      defaultFontFamily: 'system-ui',
      defaultFontSize: 14,
      defaultFontWeight: 400
    });

    // UI Preset：只保留可序列化字段，不带 build
    expect(snapshot.uiPresets).toHaveLength(11);
    expect(snapshot.uiPresetGroups.map(group => group.group)).toEqual(['button', 'input', 'card', 'nav', 'tabs']);
    expect(snapshot.uiPresetGroups.map(group => group.presetIds.length)).toEqual([4, 3, 2, 1, 1]);
    for (const preset of snapshot.uiPresets) {
      expect(Object.keys(preset).sort()).toEqual(['desc', 'group', 'groupLabel', 'id', 'label']);
      expect(typeof preset.id).toBe('string');
    }

    // counts 与内容一致
    expect(snapshot.counts).toEqual({
      tokenCollections: 1,
      tokens: 9,
      tokensByType: { color: 6, radius: 2, spacing: 1 },
      textStyles: 0,
      themes: 2,
      uiPresetGroups: 5,
      uiPresets: 11
    });
  });

  it('两次构建/序列化字节完全一致，纯 JSON 可往返', () => {
    const first = serializeDesignSystemSnapshot(buildDesignSystemSnapshot());
    const second = serializeDesignSystemSnapshot(buildDesignSystemSnapshot());
    expect(first).toBe(second);
    expect(first.endsWith('\n')).toBe(true);
    expect(first.includes('"build"')).toBe(false);
    expect(first.includes('undefined')).toBe(false);
    const parsed = JSON.parse(first) as Record<string, unknown>;
    expect(parsed.schemaVersion).toBe('studio.design-system/v1');
    // 对象键排序：顶层 keys 升序
    const topKeys = Object.keys(parsed);
    expect(topKeys).toEqual([...topKeys].sort());
    // 数组顺序保留确定性排序
    expect(Array.isArray(parsed.tokens)).toBe(true);
    expect(serializeDesignSystemSnapshot(parsed)).toBe(first);
  });

  it('支持注入自定义 tokenCollections/textStyles/uiPresets 并统一归一化', () => {
    const custom: TokenCollection = {
      id: 'col_custom',
      name: '自定义',
      modes: [
        { id: 'light', name: '浅色' },
        { id: 'dark', name: '深色' }
      ],
      tokens: [
        {
          id: 'tok_custom_alias',
          name: 'color/custom/alias',
          type: 'color',
          values: {
            light: { kind: 'alias', tokenId: 'tok_custom_base' },
            dark: { kind: 'alias', tokenId: 'tok_custom_base' }
          }
        },
        {
          id: 'tok_custom_base',
          name: 'color/custom/base',
          type: 'color',
          description: '自定义主色',
          values: {
            light: { kind: 'literal', value: '#111111' },
            dark: { kind: 'literal', value: '#eeeeee' }
          }
        }
      ]
    };
    const textStyles: TextStyleDef[] = [
      {
        id: 'ts_body',
        name: '正文',
        style: { fontSize: 14, color: '#111827' },
        createdAt: 1,
        updatedAt: 2
      },
      {
        id: 'ts_title',
        name: '标题',
        style: { fontSize: 20, fontWeight: 600 },
        description: '页面标题',
        createdAt: 1,
        updatedAt: 2
      }
    ];
    const snapshot = buildDesignSystemSnapshot({
      tokenCollections: [custom, builtinTokenCollection()],
      textStyles,
      uiPresets: [
        { id: 'p2', group: 'card', label: '卡片', desc: '说明' },
        { id: 'p1', group: 'button', label: '主按钮', desc: '强调' }
      ],
      uiPresetGroupOrder: ['button', 'card'],
      uiPresetGroupLabels: { button: '按钮', card: '卡片' }
    });
    expect(snapshot.tokenCollections.map(item => item.id)).toEqual(['col_builtin', 'col_custom']);
    expect(snapshot.tokens).toHaveLength(11);
    const alias = snapshot.tokens.find(token => token.id === 'tok_custom_alias')!;
    expect(alias.resolved).toEqual({ light: '#111111', dark: '#eeeeee' });
    expect(alias.values.light).toEqual({ kind: 'alias', tokenId: 'tok_custom_base' });
    expect(snapshot.textStyles.map(style => style.id)).toEqual(['ts_body', 'ts_title']);
    expect(snapshot.textStyles[1]).toEqual({
      id: 'ts_title',
      name: '标题',
      style: { fontSize: 20, fontWeight: 600 },
      description: '页面标题'
    });
    expect(snapshot.themes.light.tokenCollectionIds).toEqual(['col_builtin', 'col_custom']);
    expect(snapshot.themes.light.textStyleIds).toEqual(['ts_body', 'ts_title']);
    expect(snapshot.themes.light.tokens['color/custom/alias']).toBe('#111111');
    expect(snapshot.themes.dark.tokens['color/custom/alias']).toBe('#eeeeee');
    expect(snapshot.uiPresets.map(preset => preset.id)).toEqual(['p1', 'p2']);
    expect(snapshot.uiPresetGroups).toEqual([
      { group: 'button', label: '按钮', presetIds: ['p1'] },
      { group: 'card', label: '卡片', presetIds: ['p2'] }
    ]);
    expect(snapshot.counts.textStyles).toBe(2);
    expect(snapshot.counts.tokens).toBe(11);
    expect(snapshot.counts.tokensByType).toEqual({ color: 8, radius: 2, spacing: 1 });
    // 快照不含时间戳，序列化稳定
    const serialized = serializeDesignSystemSnapshot(snapshot);
    expect(serialized.includes('createdAt')).toBe(false);
    expect(serialized).toBe(
      serializeDesignSystemSnapshot(
        buildDesignSystemSnapshot({
          tokenCollections: [custom, builtinTokenCollection()],
          textStyles,
          uiPresets: [
            { id: 'p1', group: 'button', label: '主按钮', desc: '强调' },
            { id: 'p2', group: 'card', label: '卡片', desc: '说明' }
          ],
          uiPresetGroupOrder: ['button', 'card'],
          uiPresetGroupLabels: { button: '按钮', card: '卡片' }
        })
      )
    );
  });

  it('不可序列化值（函数/循环引用）在序列化时直接报错', () => {
    expect(() => serializeDesignSystemSnapshot({ handler: () => 1 })).toThrow(DesignSystemSerializationError);
    const cyclic: Record<string, unknown> = { name: 'loop' };
    cyclic.self = cyclic;
    expect(() => serializeDesignSystemSnapshot(cyclic)).toThrow(DesignSystemSerializationError);
    expect(() => serializeDesignSystemSnapshot({ bad: Number.NaN })).toThrow(DesignSystemSerializationError);
  });
});
