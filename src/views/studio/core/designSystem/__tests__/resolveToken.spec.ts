/**
 * STUDIO-AI-06-WP1 单测：resolveDesignToken / resolveDesignTokenValue（id / 名称 / 语义别名 → light/dark）。
 * 20261227-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { TokenCollection } from '../../../types/token';
import { buildDesignSystemSnapshot, resolveDesignToken, resolveDesignTokenValue } from '../index';

describe('resolveDesignToken', () => {
  const snapshot = buildDesignSystemSnapshot();

  it('按 token id 解析到 light/dark 值', () => {
    const token = resolveDesignToken(snapshot, 'tok_accent');
    expect(token).toEqual({
      id: 'tok_accent',
      name: 'color/accent',
      type: 'color',
      collectionId: 'col_builtin',
      light: '#0d99ff',
      dark: '#0d99ff'
    });
    const bg = resolveDesignToken(snapshot, 'tok_bg_default');
    expect(bg?.light).toBe('#ffffff');
    expect(bg?.dark).toBe('#1e1e1e');
  });

  it('按 token 名称解析（忽略首尾空白）', () => {
    const token = resolveDesignToken(snapshot, ' color/bg/default ');
    expect(token?.id).toBe('tok_bg_default');
    expect(token?.light).toBe('#ffffff');
    expect(token?.dark).toBe('#1e1e1e');
    const radius = resolveDesignToken(snapshot, 'radius/md');
    expect(radius?.light).toBe(6);
    expect(radius?.dark).toBe(6);
  });

  it('按语义别名解析（themes.aliases）', () => {
    const background = resolveDesignToken(snapshot, 'background');
    expect(background?.name).toBe('color/bg/default');
    expect(background?.light).toBe('#ffffff');
    expect(background?.dark).toBe('#1e1e1e');
    const accent = resolveDesignToken(snapshot, 'accent');
    expect(accent?.id).toBe('tok_accent');
    const spacing = resolveDesignToken(snapshot, 'spacingBase');
    expect(spacing?.name).toBe('spacing/base');
    expect(spacing?.light).toBe(8);
  });

  it('按指定模式返回单值，默认 light；未知引用返回 null', () => {
    expect(resolveDesignTokenValue(snapshot, 'color/text/primary')).toBe('#1e1e1e');
    expect(resolveDesignTokenValue(snapshot, 'color/text/primary', 'dark')).toBe('#ffffff');
    expect(resolveDesignTokenValue(snapshot, 'background', 'dark')).toBe('#1e1e1e');
    expect(resolveDesignTokenValue(snapshot, 'radiusSm')).toBe(4);
    expect(resolveDesignToken(snapshot, 'not-exists')).toBeNull();
    expect(resolveDesignToken(snapshot, '')).toBeNull();
    expect(resolveDesignToken(snapshot, '   ')).toBeNull();
    expect(resolveDesignTokenValue(snapshot, 'not-exists', 'dark')).toBeNull();
  });

  it('自定义集合中的别名 token 可经既有 resolveToken 链式解析', () => {
    const custom: TokenCollection = {
      id: 'col_custom',
      name: '自定义',
      modes: [
        { id: 'light', name: '浅色' },
        { id: 'dark', name: '深色' }
      ],
      tokens: [
        {
          id: 'tok_resolve_alias_1',
          name: 'color/custom/primary',
          type: 'color',
          values: {
            light: { kind: 'alias', tokenId: 'tok_resolve_base_1' },
            dark: { kind: 'alias', tokenId: 'tok_resolve_base_1' }
          }
        },
        {
          id: 'tok_resolve_base_1',
          name: 'color/custom/base1',
          type: 'color',
          values: {
            light: { kind: 'literal', value: '#336699' },
            dark: { kind: 'literal', value: '#99ccff' }
          }
        }
      ]
    };
    const customSnapshot = buildDesignSystemSnapshot({ tokenCollections: [custom] });
    const resolved = resolveDesignToken(customSnapshot, 'color/custom/primary');
    expect(resolved?.light).toBe('#336699');
    expect(resolved?.dark).toBe('#99ccff');
    expect(resolveDesignTokenValue(customSnapshot, 'tok_resolve_alias_1', 'dark')).toBe('#99ccff');
    // 内置别名目标不存在时自动过滤，不悬空
    expect(customSnapshot.themes.light.aliases).toEqual({});
  });
});
