/**
 * 吸附网格默认开启的语义锁定（20261013）
 *
 * 用户要求：「吸附网格」默认选中，但用户可以人为取消。
 *
 * 两条必须锁住的语义，否则会被后续改动悄悄改坏：
 *
 * ① 默认值是 true —— 但**只是初始值**，不是「强制开」：
 *    用户手动关掉后写回后台用户级偏好，重新进入编辑器必须仍是关的。
 *    这条最容易被后来人误读成「开关应始终为 true」，于是每次开编辑器
 *    都被强按用户的选择，比改之前更糟。
 *
 * ② 默认态下「吸附参考线」不能同时高亮：
 *    snapToGuide 与 snapToGrid 的默认值同为 true，而 core/snap.ts 是
 *    `if (gridEnabled) … else if (guideEnabled)`（网格优先）。
 *    两个按钮各绑各的字段就会「两个都亮但只有一个在生效」，显示与行为不符。
 *    面板侧已用 `snapToGuide && !snapToGrid` 修正，这里把互斥口径钉住。
 *
 * 走 readPrefs（而非 sanitizePrefs）驱动：后者是模块私有的，
 * 公开入口 readPrefs 内部第一步就是 sanitizePrefs，覆盖同一批分支。
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LS_PREFS } from '../route';
import { DEFAULT_PREFS, readPrefs } from './prefs';

describe('吸附网格默认开启', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('首次进入（无任何存档）时为选中', () => {
    expect(DEFAULT_PREFS.snapToGrid).toBe(true);
    expect(readPrefs().snapToGrid).toBe(true);
  });

  it('用户显式关掉时保持关闭（默认值不得覆盖用户选择）', () => {
    localStorage.setItem(LS_PREFS, JSON.stringify({ snapToGrid: false }));
    expect(readPrefs().snapToGrid).toBe(false);
  });

  it('字段类型非法时回落到新的默认值 true', () => {
    localStorage.setItem(LS_PREFS, JSON.stringify({ snapToGrid: 'false' }));
    expect(readPrefs().snapToGrid).toBe(true);
  });

  it('默认态下网格优先：参考线不得同时显示为生效', () => {
    // 注意不是断言 snapToGuide 为 false —— 它必须保留 true，
    // 否则用户在面板上「关掉网格」后参考线吸附再也回不来（toggleSnapToGrid 的非对称回写依赖它）。
    expect(DEFAULT_PREFS.snapToGuide).toBe(true);

    // 面板的高亮口径：谁在生效谁亮
    const guideHighlight = DEFAULT_PREFS.snapToGuide && !DEFAULT_PREFS.snapToGrid;
    expect(DEFAULT_PREFS.snapToGrid).toBe(true);
    expect(guideHighlight).toBe(false);
  });

  it('关掉网格后参考线吸附成为生效方（面板高亮随之切换）', () => {
    // 复刻 toggleSnapToGrid 的关闭分支：关网格必须把参考线还回来
    localStorage.setItem(LS_PREFS, JSON.stringify({ snapToGrid: false, snapToGuide: true }));
    const prefs = readPrefs();
    expect(prefs.snapToGuide && !prefs.snapToGrid).toBe(true);
    expect(prefs.snapToGrid).toBe(false);
  });
});
