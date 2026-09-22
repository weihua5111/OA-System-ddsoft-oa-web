/**
 * 内置图标库单测（P1-T26-14）。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  ICON_CATALOG,
  ICON_CATEGORY_ORDER,
  findIcon,
  groupIconsByCategory,
  searchIcons
} from './icons';

describe('ICON_CATALOG', () => {
  it('不少于 500 且 id/className 唯一', () => {
    expect(ICON_CATALOG.length).toBeGreaterThanOrEqual(500);
    const ids = ICON_CATALOG.map(i => i.id);
    const classes = ICON_CATALOG.map(i => i.className);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(classes).size).toBe(classes.length);
    for (const item of ICON_CATALOG) {
      expect(item.className.startsWith('i-lucide-')).toBe(true);
      expect(ICON_CATEGORY_ORDER.includes(item.category)).toBe(true);
    }
  });

  it('findIcon 按 id 命中', () => {
    expect(findIcon('home')?.className).toBe('i-lucide-home');
    expect(findIcon('')).toBeUndefined();
  });
});

describe('searchIcons / groupIconsByCategory', () => {
  it('空查询返回全部分类或全集', () => {
    expect(searchIcons('').length).toBe(ICON_CATALOG.length);
    expect(searchIcons('', 'arrows').every(i => i.category === 'arrows')).toBe(true);
  });

  it('子串匹配 id 与 label', () => {
    const hits = searchIcons('home');
    expect(hits.some(i => i.id === 'home')).toBe(true);
    expect(searchIcons('___no_such_icon___')).toEqual([]);
  });

  it('分组覆盖全部非空分类', () => {
    const groups = groupIconsByCategory();
    expect(groups.length).toBeGreaterThan(0);
    const total = groups.reduce((n, g) => n + g.items.length, 0);
    expect(total).toBe(ICON_CATALOG.length);
  });
});