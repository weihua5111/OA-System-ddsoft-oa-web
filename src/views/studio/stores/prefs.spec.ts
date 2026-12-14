/**
 * 本机偏好的单测
 *
 * 20260916-chenweihua（20261001 后台优先策略）
 * 重点在「容错 + 数据源切换」：localStorage 里可能是旧版本残留、被手工改坏、甚至根本读不到；
 * 同时存储策略已改为「后台优先」——后台已确认可用（backendAlive）时读写全部走后台、
 * 禁止落 localStorage；仅后台未确认/离线时写草稿兜底，后台恢复后草稿随同步流程清除或上推。
 * 任何容错失败都只回落到默认值 —— 读不到偏好只是体验问题，
 * 升级成「编辑器打不开」才是事故。
 */

import { nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LS_PREFS, LS_RECENT_COLORS, LS_RECENT_COMMANDS, LS_THEME } from '../route';
import { RECENT_COLOR_LIMIT } from '../core/paint';
import {
  DEFAULT_PREFS,
  hasPendingPreferenceSync,
  readPrefs,
  readRecentColors,
  readThemeMode,
  resetPreferenceSyncForTest,
  setPreferencesReadonly,
  usePrefsStore
} from './prefs';

/**
 * prefs store 启动会拉取后台偏好（syncPreferences），保存会防抖写后台。
 * 单测关注本机读写、容错与数据源切换，统一 mock 后台客户端，不碰真实网络。
 * 20260930-chenweihua
 */
const prefHttp = vi.hoisted(() => ({
  listUserPreferences: vi.fn(async () => ({})),
  batchSaveUserPreferences: vi.fn(async () => {}),
  flushUserPreferencesOnUnload: vi.fn(() => {})
}));

vi.mock('../repository/remote/studioPreferenceHttp', () => ({
  studioPreferenceHttp: prefHttp
}));

/** 显式等 store 启动 sync 落定（fire-and-forget，直接 await store.syncPreferences 最可靠） */
async function settleSync(store: ReturnType<typeof usePrefsStore>): Promise<void> {
  await store.syncPreferences();
  await nextTick();
}

describe('stores/prefs', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    // 模块级同步状态机跨用例共享，必须重置，否则 dirty 标记会串味
    resetPreferenceSyncForTest();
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
      localStorage.setItem(
        LS_PREFS,
        JSON.stringify({
          showGrid: true,
          gridSize: '不是数字',
          snapToGuide: false
        })
      );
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

    it('网格线自定义色：空串是「未设置」，非法值同样回落未设置', () => {
      localStorage.setItem(LS_PREFS, JSON.stringify({ gridColor: '#12345678' }));
      expect(readPrefs().gridColor).toBe('#12345678');

      // 空串合法：表示跟随主题默认色，不能被当成损坏数据
      localStorage.setItem(LS_PREFS, JSON.stringify({ gridColor: '' }));
      expect(readPrefs().gridColor).toBe('');

      // 非法色若照收，Canvas 会静默忽略 strokeStyle 赋值，网格线变成上一个画笔色
      localStorage.setItem(LS_PREFS, JSON.stringify({ gridColor: '深灰' }));
      expect(readPrefs().gridColor).toBe(DEFAULT_PREFS.gridColor);

      localStorage.setItem(LS_PREFS, JSON.stringify({ gridColor: 42 }));
      expect(readPrefs().gridColor).toBe(DEFAULT_PREFS.gridColor);
    });

    it('左栏页签 / 取色格式：合法值保留，未知或非字符串回落默认', () => {
      localStorage.setItem(LS_PREFS, JSON.stringify({ leftTab: 'assets', colorFormat: 'hsl' }));
      const prefs = readPrefs();
      expect(prefs.leftTab).toBe('assets');
      expect(prefs.colorFormat).toBe('hsl');

      // 脏值必须回落：未知页签会让左栏渲染空白，未知格式会让取色器按不认识的格式渲染文本
      localStorage.setItem(LS_PREFS, JSON.stringify({ leftTab: '不存在的页签', colorFormat: 'cmyk' }));
      expect(readPrefs().leftTab).toBe(DEFAULT_PREFS.leftTab);
      expect(readPrefs().colorFormat).toBe(DEFAULT_PREFS.colorFormat);

      localStorage.setItem(LS_PREFS, JSON.stringify({ leftTab: 3, colorFormat: null }));
      expect(readPrefs().leftTab).toBe(DEFAULT_PREFS.leftTab);
      expect(readPrefs().colorFormat).toBe(DEFAULT_PREFS.colorFormat);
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

    it('后台可用时主题变更只走后台、不落 localStorage', async () => {
      const store = usePrefsStore();
      await settleSync(store);
      store.setTheme('dark');
      await nextTick();

      // 数据源是后台：本机变更标记待同步，但绝不写 localStorage
      expect(hasPendingPreferenceSync()).toBe(true);
      expect(localStorage.getItem(LS_THEME)).toBeNull();
      expect(localStorage.getItem(LS_PREFS)).toBeNull();
    });

    it('后台不可达（离线）时主题变更落草稿，可读回；Sync 时后台仍是主源', async () => {
      // 永久离线：fire-and-forget 与显式 sync 都失败，backendAlive 保持 false
      prefHttp.listUserPreferences.mockRejectedValue(new Error('离线'));
      const store = usePrefsStore();
      await store.syncPreferences();
      store.setTheme('light');
      await nextTick();

      // 离线期间本机值落草稿，不丢
      expect(localStorage.getItem(LS_THEME)).toBe('light');
      expect(readThemeMode()).toBe('light');

      // 重建 store（新 pinia）以草稿为初值渲染本机
      setActivePinia(createPinia());
      const rebuilt = usePrefsStore();
      expect(rebuilt.theme).toBe('light');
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
    });

    it('snapToLayoutGrid 默认开，可独立关闭', async () => {
      const store = usePrefsStore();
      expect(store.prefs.snapToLayoutGrid).toBe(true);
      store.updatePrefs({ snapToLayoutGrid: false });
      await nextTick();
      expect(store.prefs.snapToLayoutGrid).toBe(false);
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

  describe('最近使用列表后台化（文档 35 §7.4，20261001）', () => {
    beforeEach(() => {
      vi.useRealTimers();
      resetPreferenceSyncForTest();
      prefHttp.listUserPreferences.mockReset().mockResolvedValue({});
      prefHttp.batchSaveUserPreferences.mockReset().mockResolvedValue(undefined);
    });

    it('后台已确认时 recent 变更只走后台、不落 localStorage，且不污染偏好脏标记', async () => {
      const store = usePrefsStore();
      await settleSync(store);
      store.pushRecentColor('#123456');
      store.pushRecentCommand('cmd-a');
      await nextTick();

      expect(localStorage.getItem(LS_RECENT_COLORS)).toBeNull();
      expect(localStorage.getItem(LS_RECENT_COMMANDS)).toBeNull();
      // recent 走 applyRemoteRecentList 独立合并通道上推，不得把 theme/prefs 脏标记顶起来
      expect(hasPendingPreferenceSync()).toBe(false);

      expect(await store.flushPreferencesToBackend()).toBe(true);
      expect(prefHttp.batchSaveUserPreferences).toHaveBeenLastCalledWith(
        expect.objectContaining({
          recentColors: ['#123456'],
          recentCommands: ['cmd-a']
        })
      );
    });

    it('离线时 recent 落草稿可读回；后台恢复后并集收敛、上推并清草稿', async () => {
      prefHttp.listUserPreferences.mockRejectedValue(new Error('离线'));
      const store = usePrefsStore();
      await store.syncPreferences();
      store.pushRecentColor('#aaa111');
      await nextTick();
      // 离线期：本机值落草稿，不丢
      expect(readRecentColors()).toEqual(['#aaa111']);

      // 后台恢复：拉到后台既有值，并集收敛（本机在前、后台特有项追加），等防抖窗口过期真实上推并清草稿
      prefHttp.listUserPreferences.mockResolvedValueOnce({
        recentColors: ['#bbb222']
      });
      await store.syncPreferences();
      expect(store.recentColors).toEqual(['#aaa111', '#bbb222']);
      await new Promise<void>(resolve => {
        setTimeout(resolve, 550);
      });
      expect(prefHttp.batchSaveUserPreferences).toHaveBeenLastCalledWith(
        expect.objectContaining({ recentColors: ['#aaa111', '#bbb222'] })
      );
      expect(localStorage.getItem(LS_RECENT_COLORS)).toBeNull();
    });

    it('后台已有值且本机不同时并集收敛采纳，不弹偏好冲突框', async () => {
      const store = usePrefsStore();
      await settleSync(store);
      store.pushRecentColor('#123123');
      await nextTick();

      prefHttp.listUserPreferences.mockResolvedValueOnce({
        theme: 'light',
        recentColors: ['#999999', '#123123']
      });
      await store.syncPreferences();

      expect(store.recentColors).toEqual(['#123123', '#999999']);
      // recent 合并不置起 theme/prefs 冲突框（本机从未改过主题偏好，只是用过颜色）
      expect(store.preferenceConflict).toBeNull();
    });
  });

  describe('偏好同步状态与冲突（Phase3，文档 35 §8.1）', () => {
    beforeEach(async () => {
      vi.useRealTimers();
      // 前序用例可能遗留 500ms 防抖 timer：先让其真实过期落定，避免 then 链污染脏标记；
      // 本套件改用假定时器，自身埋的防抖 timer 不再跨用例泄漏。
      await new Promise<void>(resolve => {
        setTimeout(resolve, 550);
      });
      vi.useFakeTimers();
      resetPreferenceSyncForTest();
      prefHttp.listUserPreferences.mockReset().mockResolvedValue({});
      prefHttp.batchSaveUserPreferences.mockReset().mockResolvedValue(undefined);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    /** 等一轮微任务：store 启动 sync 与 fire-and-forget 上推的微任务链就此落定（不推进防抖窗口） */
    async function flushAsync(): Promise<void> {
      await vi.advanceTimersByTimeAsync(1);
      await nextTick();
    }

    it('无未同步变更时后台拉取照常覆盖（默认行为不回归）', async () => {
      const store = usePrefsStore();
      await flushAsync();
      expect(hasPendingPreferenceSync()).toBe(false);

      prefHttp.listUserPreferences.mockResolvedValue({
        theme: 'dark',
        showGrid: true
      });
      await store.syncPreferences();
      await flushAsync();

      expect(store.theme).toBe('dark');
      expect(store.prefs.showGrid).toBe(true);
      expect(store.preferenceConflict).toBeNull();
    });

    it('flushPreferencesToBackend 整体上推并清掉防抖载荷', async () => {
      const store = usePrefsStore();
      await flushAsync();
      store.setTheme('dark');
      store.updatePrefs({ showGrid: true });
      await nextTick();
      expect(hasPendingPreferenceSync()).toBe(true);

      expect(await store.flushPreferencesToBackend()).toBe(true);
      expect(prefHttp.batchSaveUserPreferences).toHaveBeenCalledTimes(1);
      expect(prefHttp.batchSaveUserPreferences).toHaveBeenLastCalledWith(
        expect.objectContaining({ theme: 'dark', showGrid: true })
      );
      expect(hasPendingPreferenceSync()).toBe(false);
    });

    it('flush 后台不可达时返回 false 且不抛', async () => {
      const store = usePrefsStore();
      await flushAsync();
      store.setTheme('dark');
      await nextTick();
      prefHttp.batchSaveUserPreferences.mockRejectedValueOnce(new Error('离线'));

      expect(await store.flushPreferencesToBackend()).toBe(false);
      expect(hasPendingPreferenceSync()).toBe(true);
    });

    it('断网期间连续编辑偏好，恢复后整体上推且载荷与本地一致（文档 35 §7 4.4）', async () => {
      const store = usePrefsStore();
      await flushAsync();

      // 断网阶段：多次修改，flush 全部失败 → 变更留在本地待同步
      prefHttp.batchSaveUserPreferences.mockRejectedValue(new Error('离线'));
      store.setTheme('dark');
      store.updatePrefs({ showGrid: true });
      await nextTick();
      expect(await store.flushPreferencesToBackend()).toBe(false);
      expect(hasPendingPreferenceSync()).toBe(true);
      // 断网期继续编辑（合并进同一批待同步载荷）
      store.updatePrefs({ snapToGuide: false });
      await nextTick();

      // 恢复联网：整体上推成功，载荷包含断网期间的全部变更，且与本地字段一致
      prefHttp.batchSaveUserPreferences.mockReset().mockResolvedValue(undefined);
      expect(await store.flushPreferencesToBackend()).toBe(true);
      expect(prefHttp.batchSaveUserPreferences).toHaveBeenCalledTimes(1);
      expect(prefHttp.batchSaveUserPreferences).toHaveBeenLastCalledWith(
        expect.objectContaining({
          theme: 'dark',
          showGrid: true,
          snapToGuide: false
        })
      );
      expect(store.theme).toBe('dark');
      expect(store.prefs.showGrid).toBe(true);
      expect(store.prefs.snapToGuide).toBe(false);
      expect(hasPendingPreferenceSync()).toBe(false);
    });

    it('有未同步变更且后台值不同 → 强制采用后台值、不弹冲突框（20261009 后台优先）', async () => {
      const store = usePrefsStore();
      await flushAsync();
      store.setTheme('dark');
      store.updatePrefs({ showGrid: true });
      await nextTick();

      prefHttp.listUserPreferences.mockResolvedValue({
        theme: 'light',
        showGrid: false
      });
      await store.syncPreferences();
      await flushAsync();

      // 不再置起冲突框：一律以后台为准
      expect(store.preferenceConflict).toBeNull();
      expect(store.theme).toBe('light');
      expect(store.prefs.showGrid).toBe(false);
      // 本地未同步变更已作废清除，避免下次启动再判为冲突
      expect(hasPendingPreferenceSync()).toBe(false);
    });

    /**
     * 20261009-chenweihua：冲突交互已废除（后台优先），以下用例改为验证「后台优先」新契约：
     * syncPreferences 不再置起 preferenceConflict；后台不可达时则报错提示并保留本地值等待重试。
     */
    it('后台不可达 → 保持本地值、不丢草稿、不弹冲突框', async () => {
      const store = usePrefsStore();
      await flushAsync();
      store.setTheme('dark');
      await nextTick();
      prefHttp.listUserPreferences.mockRejectedValueOnce(new Error('offline'));

      await store.syncPreferences();

      expect(store.preferenceConflict).toBeNull();
      // 离线时本地值不被覆盖，未同步标记保留，后台恢复后可补推
      expect(store.theme).toBe('dark');
      expect(hasPendingPreferenceSync()).toBe(true);
    });

    it('后台不可达 → 已确认过后台的偏好不受影响（本地值保持、无冲突框）', async () => {
      const store = usePrefsStore();
      await flushAsync();
      expect(hasPendingPreferenceSync()).toBe(false);
      prefHttp.listUserPreferences.mockRejectedValueOnce(new Error('offline'));

      await store.syncPreferences();
      await flushAsync();

      expect(store.preferenceConflict).toBeNull();
      expect(store.theme).toBe('dark');
      expect(hasPendingPreferenceSync()).toBe(false);
    });

    /**
     * 20261009-chenweihua：冲突横幅交互已废除（后台优先，无用户选择）。
     * resolvePreferenceConflict 保留导出仅为向后兼容，将不再被 UI 调用；
     * 上传失败/进行中标记等旧横幅行为用例已随交互删除。
     */
    it('后台优先模式下不会置起冲突（并发同步多次仍采用后台值）', async () => {
      const store = usePrefsStore();
      await flushAsync();
      store.setTheme('dark');
      store.updatePrefs({ showGrid: true });
      await nextTick();
      prefHttp.listUserPreferences.mockResolvedValue({
        theme: 'light',
        showGrid: false
      });

      // 并发调用两次 syncPreferences，均应采用后台值，冲突框始终为空
      const [r1, r2] = await Promise.all([store.syncPreferences(), store.syncPreferences()]);
      await Promise.all([r1, r2]);
      await flushAsync();

      expect(store.preferenceConflict).toBeNull();
      expect(store.theme).toBe('light');
      expect(store.prefs.showGrid).toBe(false);
      expect(hasPendingPreferenceSync()).toBe(false);
    });
  });

  /**
   * 20261214：只读模式（只读预览深链）。
   * 预览页只该「读」偏好 —— store 一创建就跑同步，迁移台账 / 最近使用并集回写都会顺手写后台，
   * 实测每次打开预览都白打一条 POST /studio/preference/user。
   */
  describe('只读模式（预览深链）', () => {
    afterEach(() => {
      setPreferencesReadonly(false);
    });

    it('只读时改偏好不上推后台', async () => {
      setPreferencesReadonly(true);
      const store = usePrefsStore();
      await settleSync(store);
      prefHttp.batchSaveUserPreferences.mockClear();

      store.setTheme('dark');
      store.updatePrefs({ showGrid: true });
      await nextTick();
      // 等过 500ms 防抖窗口，确认真的没有发出请求
      await new Promise<void>(resolve => {
        setTimeout(() => resolve(), 700);
      });

      expect(prefHttp.batchSaveUserPreferences).not.toHaveBeenCalled();
    });

    it('只读时 flush 不写后台（直接返回成功）', async () => {
      setPreferencesReadonly(true);
      const store = usePrefsStore();
      await settleSync(store);
      prefHttp.batchSaveUserPreferences.mockClear();

      const ok = await store.flushPreferencesToBackend();

      expect(ok).toBe(true);
      expect(prefHttp.batchSaveUserPreferences).not.toHaveBeenCalled();
    });

    it('关闭只读后恢复上推', async () => {
      setPreferencesReadonly(false);
      const store = usePrefsStore();
      await settleSync(store);
      prefHttp.batchSaveUserPreferences.mockClear();

      const ok = await store.flushPreferencesToBackend();

      expect(ok).toBe(true);
      expect(prefHttp.batchSaveUserPreferences).toHaveBeenCalled();
    });
  });
});
