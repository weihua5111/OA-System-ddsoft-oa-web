/**
 * 本机偏好的单测
 *
 * 20260916-chenweihua
 * 重点在「容错」：localStorage 里可能是旧版本残留、被手工改坏、甚至根本读不到。
 * 这些情况下都必须回落到默认值 —— 读不到偏好只是体验问题，
 * 升级成「编辑器打不开」才是事故。
 */

import { nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LS_PREFS, LS_RECENT_COLORS, LS_THEME } from '../route';
import { RECENT_COLOR_LIMIT } from '../core/paint';
import { DEFAULT_PREFS, readPrefs, readRecentColors, readThemeMode, usePrefsStore } from './prefs';

/**
 * prefs store 启动会拉取后台偏好（syncPreferences），保存会防抖写后台。
 * 单测关注本机读写与容错，统一 mock 后台客户端，不碰真实网络。
 * 20260930-chenweihua
 */
vi.mock('../repository/remote/studioPreferenceHttp', () => ({
  studioPreferenceHttp: {
    listUserPreferences: vi.fn(async () => ({})),
    batchSaveUserPreferences: vi.fn(async () => {})
  }
}));

describe('stores/prefs', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
  });

  describe('readPrefs', () => {
    it('无数据时返回默认值', () => {
      expect(readPrefs()).toEqual(DEFAULT_PREFS);
    });

    it('JSON 损坏时返回默认值', () => {
      localStorage.setItem(LS_PREFS, '{这不是合法的 JSON');
      expect(readPrefs()).toEqual(DEFAULT_PREFS);
    });

    it('内容不是对象时返回默认值', () => {
      localStorage.setItem(LS_PREFS, '"字符串"');
      expect(readPrefs()).toEqual(DEFAULT_PREFS);
    });

    it('逐字段回落：坏掉的字段用默认值，好的字段保留', () => {
      localStorage.setItem(LS_PREFS, JSON.stringify({ showGrid: true, gridSize: '不是数字', snapToGuide: false }));
      const prefs = readPrefs();

      expect(prefs.showGrid).toBe(true);
      expect(prefs.snapToGuide).toBe(false);
      expect(prefs.gridSize).toBe(DEFAULT_PREFS.gridSize);
      // 缺失的字段同样回落，而不是变成 undefined
      expect(prefs.snapToGrid).toBe(DEFAULT_PREFS.snapToGrid);
      expect(prefs.leftPanelWidth).toBe(DEFAULT_PREFS.leftPanelWidth);
      expect(prefs.leftFloating).toBe(false);
    });

    it('面板宽度越界回默认；合法宽度保留', () => {
      localStorage.setItem(LS_PREFS, JSON.stringify({ leftPanelWidth: 10, rightPanelWidth: 300 }));
      const prefs = readPrefs();
      expect(prefs.leftPanelWidth).toBe(DEFAULT_PREFS.leftPanelWidth);
      expect(prefs.rightPanelWidth).toBe(300);
    });

    it('拒绝非正数的网格间距（0 会让吸附除零、网格画满整屏）', () => {
      localStorage.setItem(LS_PREFS, JSON.stringify({ gridSize: 0 }));
      expect(readPrefs().gridSize).toBe(DEFAULT_PREFS.gridSize);

      localStorage.setItem(LS_PREFS, JSON.stringify({ gridSize: -8 }));
      expect(readPrefs().gridSize).toBe(DEFAULT_PREFS.gridSize);
    });
  });

  describe('readThemeMode', () => {
    it('合法值原样返回', () => {
      localStorage.setItem(LS_THEME, 'dark');
      expect(readThemeMode()).toBe('dark');
    });

    it('非法值回落 auto', () => {
      localStorage.setItem(LS_THEME, '蓝色');
      expect(readThemeMode()).toBe('auto');
    });
  });

  describe('usePrefsStore', () => {
    it('resolvedTheme 按主题偏好与系统深色折算', () => {
      const store = usePrefsStore();

      store.setTheme('light');
      expect(store.resolvedTheme).toBe('light');

      store.setTheme('dark');
      expect(store.resolvedTheme).toBe('dark');

      store.setTheme('auto');
      store.setSystemDark(true);
      expect(store.resolvedTheme).toBe('dark');
      store.setSystemDark(false);
      expect(store.resolvedTheme).toBe('light');
    });

    it('主题变更会落 localStorage，下次创建 store 时能读回', async () => {
      usePrefsStore().setTheme('dark');
      await nextTick();

      expect(localStorage.getItem(LS_THEME)).toBe('dark');
    });

    it('updatePrefs 是局部更新，不会重置未传的字段', async () => {
      const store = usePrefsStore();
      store.updatePrefs({ showGrid: true, gridSize: 16 });
      expect(store.prefs.snapToGuide).toBe(DEFAULT_PREFS.snapToGuide);

      store.updatePrefs({ snapToGuide: false });
      await nextTick();

      expect(store.prefs.showGrid).toBe(true);
      expect(store.prefs.gridSize).toBe(16);
      expect(store.prefs.snapToGuide).toBe(false);
      expect(store.prefs.snapToLayoutGrid).toBe(DEFAULT_PREFS.snapToLayoutGrid);
      expect(JSON.parse(localStorage.getItem(LS_PREFS) ?? '{}')).toMatchObject({
        showGrid: true,
        gridSize: 16,
        snapToGuide: false
      });
    });

    it('snapToLayoutGrid 默认开，可独立关闭', async () => {
      const store = usePrefsStore();
      expect(store.prefs.snapToLayoutGrid).toBe(true);
      store.updatePrefs({ snapToLayoutGrid: false });
      await nextTick();
      expect(store.prefs.snapToLayoutGrid).toBe(false);
      expect(JSON.parse(localStorage.getItem(LS_PREFS) ?? '{}')).toMatchObject({ snapToLayoutGrid: false });
    });
  });

  describe('最近使用颜色（M6）', () => {
    it('去重后置顶，最多保留 RECENT_COLOR_LIMIT 条', () => {
      const store = usePrefsStore();

      store.pushRecentColor('#ff0000');
      store.pushRecentColor('#00ff00');
      store.pushRecentColor('#ff0000');

      expect(store.recentColors).toEqual(['#ff0000', '#00ff00']);
    });

    it('超出上限时淘汰最旧的', () => {
      const store = usePrefsStore();
      // 用互不相同的色号，否则会被去重逻辑提前收敛，测不到淘汰
      for (let index = 0; index < RECENT_COLOR_LIMIT + 3; index += 1) {
        store.pushRecentColor(`#0000${(index + 16).toString(16)}`);
      }
      expect(store.recentColors).toHaveLength(RECENT_COLOR_LIMIT);
      // 最近一次推入的必须还在
      expect(store.recentColors[0]).toBe(`#0000${(RECENT_COLOR_LIMIT + 2 + 16).toString(16)}`);
    });

    it('空串不记入，避免色板里出现一个点不动的空格子', () => {
      const store = usePrefsStore();
      store.pushRecentColor('');
      expect(store.recentColors).toEqual([]);
    });

    it('落盘后能读回；内容损坏时回落空列表而不是抛错', async () => {
      const store = usePrefsStore();
      store.pushRecentColor('#abcdef');
      await nextTick();

      expect(readRecentColors()).toEqual(['#abcdef']);

      localStorage.setItem(LS_RECENT_COLORS, '{坏掉的 JSON');
      expect(readRecentColors()).toEqual([]);

      // 非数组、含非字符串项时都只挑可用的，不允许把坏值带进色板
      localStorage.setItem(LS_RECENT_COLORS, JSON.stringify(['#111111', 42, '#111111', null]));
      expect(readRecentColors()).toEqual(['#111111']);
    });
  });
});
