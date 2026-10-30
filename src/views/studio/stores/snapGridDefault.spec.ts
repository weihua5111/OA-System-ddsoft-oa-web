/**
 * 吸附网格 / 吸附参考线默认值的语义锁定。
 *
 * 20261013 曾把「吸附网格」定为默认开；20261030 用户要求改回：
 * **默认生效的是「吸附参考线」，「吸附网格」默认不选中。**
 *
 * 三条必须锁住的语义，否则会被后续改动悄悄改坏：
 *
 * ① 默认值是 false —— 但**只是初始值**，不是「强制关」：
 *    用户手动打开网格吸附后写回后台用户级偏好，重新进入编辑器必须仍是开的。
 *    这条最容易被后来人误读成「这里就该始终为 false」，于是每次开编辑器
 *    都把用户的选择强按回去，比改之前更糟。
 *
 * ② 默认态下参考线吸附必须是生效方：
 *    core/snap.ts 是 `if (gridEnabled) … else if (guideEnabled)`（网格优先），
 *    所以 guide 必须为 true、grid 必须为 false，二者组合才让初次进入就吸参考线。
 *    两个都 true（旧默认）会让面板上「谁在生效谁亮」的高亮口径失去意义，
 *    两个都 false 则等于默认完全不吸附。
 *
 * ③ 面板高亮口径 `snapToGuide && !snapToGrid` 仍然必要：
 *    editor/index.vue 的快捷键是单字段翻转（`updatePrefs({ snapToX: !snapToX })`），
 *    绕过互斥，运行时可落到「两者皆 true」，此时生效的是网格。
 *
 * 走 readPrefs（而非 sanitizePrefs）驱动：后者是模块私有的，
 * 公开入口 readPrefs 内部第一步就是 sanitizePrefs，覆盖同一批分支。
 */

import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LS_PREFS } from '../route';
import { DEFAULT_PREFS, readPrefs, resetPreferenceSyncForTest, usePrefsStore } from './prefs';

/**
 * 后台偏好客户端。迁移发生在 syncPreferences 里，必须能编排后台返回值与断言回写载荷。
 * mockImplementation 由每条用例自己设（返回**新对象**，见下）。
 */
const prefHttp = vi.hoisted(() => ({
  listUserPreferences: vi.fn(async () => ({}) as Record<string, unknown>),
  batchSaveUserPreferences: vi.fn(async () => {}),
  flushUserPreferencesOnUnload: vi.fn(() => {})
}));

vi.mock('../repository/remote/studioPreferenceHttp', () => ({ studioPreferenceHttp: prefHttp }));

describe('吸附网格默认关闭、吸附参考线默认开启', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('首次进入（无任何存档）时网格吸附为不选中', () => {
    expect(DEFAULT_PREFS.snapToGrid).toBe(false);
    expect(readPrefs().snapToGrid).toBe(false);
  });

  it('首次进入时参考线吸附为选中，且它才是生效方', () => {
    const prefs = readPrefs();
    expect(prefs.snapToGuide).toBe(true);
    // 面板的高亮口径：谁在生效谁亮。grid 关 → guide 亮。
    expect(prefs.snapToGuide && !prefs.snapToGrid).toBe(true);
  });

  it('用户显式打开网格时保持打开（默认值不得覆盖用户选择）', () => {
    localStorage.setItem(LS_PREFS, JSON.stringify({ snapToGrid: true, snapToGuide: false }));
    const prefs = readPrefs();
    expect(prefs.snapToGrid).toBe(true);
    expect(prefs.snapToGuide && !prefs.snapToGrid).toBe(false);
  });

  it('字段类型非法时回落到新的默认值 false', () => {
    localStorage.setItem(LS_PREFS, JSON.stringify({ snapToGrid: 'false' }));
    expect(readPrefs().snapToGrid).toBe(false);
  });

  it('两者皆 true（快捷键可造成）时生效方是网格，参考线不得显示为生效', () => {
    localStorage.setItem(LS_PREFS, JSON.stringify({ snapToGrid: true, snapToGuide: true }));
    const prefs = readPrefs();
    expect(prefs.snapToGrid).toBe(true);
    expect(prefs.snapToGuide && !prefs.snapToGrid).toBe(false);
  });

  it('关掉网格后参考线吸附成为生效方（复刻 toggleSnapToGrid 的非对称回写）', () => {
    localStorage.setItem(LS_PREFS, JSON.stringify({ snapToGrid: false, snapToGuide: true }));
    const prefs = readPrefs();
    expect(prefs.snapToGrid).toBe(false);
    expect(prefs.snapToGuide && !prefs.snapToGrid).toBe(true);
  });
});

/**
 * 一次性迁移（migrateSnapGridDefault）。
 *
 * 上面 6 条走 readPrefs，覆盖不到迁移：它发生在 syncPreferences 里，改写的是
 * **后台原样**，然后由普通采纳流程落进本机。只有 store + 后台 mock 才测得到，
 * 而这一层恰恰是「改了默认值却没生效」的真实成因 —— 老账号后台已整包存了
 * snapToGrid=true，后台字段在增量合并里覆盖本地，新默认值永远读不进来。
 *
 * 防抖窗口 500ms，用假定时器推进；不用真等，也不让定时器漏到下一条用例。
 */
describe('后台已存旧默认时的吸附值一次性迁移', () => {
  /** 防抖窗口（PREF_SYNC_DEBOUNCE_MS 未导出，多推一点即可） */
  const DEBOUNCE_MS = 600;

  beforeEach(() => {
    vi.useFakeTimers();
    setActivePinia(createPinia());
    localStorage.clear();
    // 模块级同步状态机跨用例共享，不重置会串味（dirty 标记影响是否清草稿）
    resetPreferenceSyncForTest();
    prefHttp.listUserPreferences.mockReset();
    prefHttp.batchSaveUserPreferences.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('后台存着旧默认 true → 本机回落新默认，台账与纠正值同批回写', async () => {
    prefHttp.listUserPreferences.mockImplementation(async () => ({ snapToGrid: true, snapToGuide: true }));

    const store = usePrefsStore();
    await store.syncPreferences();
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);

    expect(store.prefs.snapToGrid).toBe(false);
    expect(store.prefs.snapToGuide).toBe(true);
    // 面板高亮口径：迁移后生效方必须是参考线
    expect(store.prefs.snapToGuide && !store.prefs.snapToGrid).toBe(true);

    // 必须同批回写「台账 + 两个纠正值」：只写台账的话后台仍是 true，下次启动照原样读回，迁移等于没做。
    // 精确匹配（不是 objectContaining）：顺带锁定迁移不会把整包 prefs 推上后台。
    expect(prefHttp.batchSaveUserPreferences).toHaveBeenCalledWith({
      snapGridDefaultV2: true,
      snapToGrid: false,
      snapToGuide: true
    });
  });

  it('台账已存在 → 用户手动打开的网格永久保留，不再回写', async () => {
    prefHttp.listUserPreferences.mockImplementation(async () => ({
      snapGridDefaultV2: true,
      snapToGrid: true,
      snapToGuide: true
    }));

    const store = usePrefsStore();
    await store.syncPreferences();
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);

    // 这条是「开一次网格后每次进编辑器都被强按回去」的防线
    expect(store.prefs.snapToGrid).toBe(true);
    expect(prefHttp.batchSaveUserPreferences).not.toHaveBeenCalled();
  });

  it('后台为空（新账号）→ 本机保持新默认，但台账照样落库', async () => {
    prefHttp.listUserPreferences.mockImplementation(async () => ({}));

    const store = usePrefsStore();
    await store.syncPreferences();
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);

    expect(store.prefs.snapToGrid).toBe(false);
    // 后台一个吸附键都没有也必须落台账：台账的意义是「迁移只做一次」，
    // 若留给「下次再说」，用户此刻手动打开网格推上 snapToGrid=true，
    // 下次同步就会被当成旧默认清掉 —— 首次选择就被误伤。
    expect(prefHttp.batchSaveUserPreferences).toHaveBeenCalledWith({
      snapGridDefaultV2: true,
      snapToGrid: false,
      snapToGuide: true
    });
  });

  it('台账键只是台账，不得进入本机偏好对象', async () => {
    prefHttp.listUserPreferences.mockImplementation(async () => ({ snapToGrid: true }));

    const store = usePrefsStore();
    await store.syncPreferences();
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);

    // decodeRemotePrefs 的 `key in DEFAULT_PREFS` 过滤是这里成立的原因；
    // 一旦台账混进 prefs，它会被整包 watch 当成偏好字段推回后台并参与冲突对账。
    expect('snapGridDefaultV2' in store.prefs).toBe(false);
    expect(readPrefs()).toEqual(DEFAULT_PREFS);
  });

  it('后台不可达 → 不迁移、不回写，本机草稿值原样保留', async () => {
    // 旧默认时代留下的草稿：网格吸附是 true
    localStorage.setItem(LS_PREFS, JSON.stringify({ ...DEFAULT_PREFS, snapToGrid: true, snapToGuide: true }));
    prefHttp.listUserPreferences.mockRejectedValue(new Error('离线'));

    const store = usePrefsStore();
    await store.syncPreferences();
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);

    // 读不到台账就无从判断「是否已迁过」，贸然回落会误伤离线期间的用户选择
    expect(store.prefs.snapToGrid).toBe(true);
    expect(prefHttp.batchSaveUserPreferences).not.toHaveBeenCalled();
  });
});
