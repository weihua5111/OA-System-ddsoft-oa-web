/**
 * 快捷键表冲突与匹配单测。
 * 20260918-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { SHORTCUTS, findShortcutConflicts, matchShortcut, shortcutById } from './shortcuts';

function fakeEvent(partial: Partial<KeyboardEvent> & { code: string }): KeyboardEvent {
  return {
    code: partial.code,
    ctrlKey: partial.ctrlKey ?? false,
    metaKey: partial.metaKey ?? false,
    shiftKey: partial.shiftKey ?? false,
    altKey: partial.altKey ?? false
  } as KeyboardEvent;
}

describe('core/shortcuts', () => {
  it('登记表无冲突', () => {
    expect(findShortcutConflicts()).toEqual([]);
  });

  it('Ctrl+Alt+G 命中容器化，不误命中编组', () => {
    const wrap = shortcutById('wrap-in-frame')!;
    const group = shortcutById('group')!;
    const e = fakeEvent({ code: 'KeyG', ctrlKey: true, altKey: true });
    expect(matchShortcut(e, wrap)).toBe(true);
    expect(matchShortcut(e, group)).toBe(false);
  });

  it("Ctrl+; / Ctrl+Alt+; / Ctrl+Shift+; / Ctrl+' 互不误命中", () => {
    const guides = shortcutById('toggle-guides')!;
    const lock = shortcutById('lock-guides')!;
    const clear = shortcutById('guide-clear-all')!;
    const grid = shortcutById('toggle-grid')!;
    const semi = fakeEvent({ code: 'Semicolon', ctrlKey: true });
    const lockE = fakeEvent({ code: 'Semicolon', ctrlKey: true, altKey: true });
    const clearE = fakeEvent({ code: 'Semicolon', ctrlKey: true, shiftKey: true });
    const quote = fakeEvent({ code: 'Quote', ctrlKey: true });
    expect(matchShortcut(semi, guides)).toBe(true);
    expect(matchShortcut(semi, lock)).toBe(false);
    expect(matchShortcut(semi, clear)).toBe(false);
    expect(matchShortcut(lockE, lock)).toBe(true);
    expect(matchShortcut(lockE, guides)).toBe(false);
    expect(matchShortcut(clearE, clear)).toBe(true);
    expect(matchShortcut(clearE, guides)).toBe(false);
    expect(matchShortcut(quote, grid)).toBe(true);
    expect(matchShortcut(quote, guides)).toBe(false);
  });

  it('Shift+R 命中标尺，不误命中工具 R', () => {
    const ruler = shortcutById('toggle-ruler')!;
    const shape = shortcutById('tool-shape')!;
    const e = fakeEvent({ code: 'KeyR', shiftKey: true });
    expect(matchShortcut(e, ruler)).toBe(true);
    expect(matchShortcut(e, shape)).toBe(false);
  });

  it('Shift+3 命中性能面板', () => {
    const perf = shortcutById('toggle-perf')!;
    expect(perf).toBeTruthy();
    const e = fakeEvent({ code: 'Digit3', shiftKey: true });
    expect(matchShortcut(e, perf)).toBe(true);
    expect(matchShortcut(fakeEvent({ code: 'Digit3' }), perf)).toBe(false);
  });

  it('bare 工具键拒绝带修饰', () => {
    const select = shortcutById('tool-select')!;
    expect(matchShortcut(fakeEvent({ code: 'KeyV' }), select)).toBe(true);
    expect(matchShortcut(fakeEvent({ code: 'KeyV', ctrlKey: true }), select)).toBe(false);
  });

  it('Ctrl+Alt+C 命中复制属性，不误命中复制', () => {
    const copy = shortcutById('copy')!;
    const copyAttrs = shortcutById('copy-attributes')!;
    const e = fakeEvent({ code: 'KeyC', ctrlKey: true, altKey: true });
    expect(matchShortcut(e, copyAttrs)).toBe(true);
    expect(matchShortcut(e, copy)).toBe(false);
  });

  it('Ctrl+\\ 命中专注模式', () => {
    const focus = shortcutById('toggle-focus')!;
    const e = fakeEvent({ code: 'Backslash', ctrlKey: true });
    expect(matchShortcut(e, focus)).toBe(true);
  });

  it('Ctrl+0 命中恢复视图，不误命中工具字母与 Ctrl+数字面板键', () => {
    const reset = shortcutById('zoom-reset')!;
    const palette = shortcutById('command-palette')!;
    const perf = shortcutById('toggle-perf')!;
    const grids = shortcutById('toggle-layout-grids')!;
    const e = fakeEvent({ code: 'Digit0', ctrlKey: true });
    expect(matchShortcut(e, reset)).toBe(true);
    expect(matchShortcut(e, palette)).toBe(false);
    expect(matchShortcut(e, perf)).toBe(false);
    expect(matchShortcut(e, grids)).toBe(false);
    // 单独按 0 不触发（工具字母走的 bare 口径）
    expect(matchShortcut(fakeEvent({ code: 'Digit0' }), reset)).toBe(false);
  });

  it('Shift+1 / Shift+2 分别命中适应画布与缩放到选区', () => {
    const fitCanvas = shortcutById('zoom-fit-canvas')!;
    const fitSelection = shortcutById('zoom-fit-selection')!;
    const perf = shortcutById('toggle-perf')!;
    const one = fakeEvent({ code: 'Digit1', shiftKey: true });
    const two = fakeEvent({ code: 'Digit2', shiftKey: true });
    expect(matchShortcut(one, fitCanvas)).toBe(true);
    expect(matchShortcut(one, fitSelection)).toBe(false);
    expect(matchShortcut(two, fitSelection)).toBe(true);
    expect(matchShortcut(two, fitCanvas)).toBe(false);
    // 与相邻的 Shift+3 性能面板互不串键
    expect(matchShortcut(fakeEvent({ code: 'Digit3', shiftKey: true }), perf)).toBe(true);
    expect(matchShortcut(one, perf)).toBe(false);
    // 裸按数字键不是快捷键（属于工具字母的 bare 口径之外的空白区）
    expect(matchShortcut(fakeEvent({ code: 'Digit1' }), fitCanvas)).toBe(false);
    expect(matchShortcut(fakeEvent({ code: 'Digit2' }), fitSelection)).toBe(false);
  });

  it('Ctrl+= / Ctrl+- 命中放大缩小，且 Shift 位数两种按法都认', () => {
    const zoomIn = shortcutById('zoom-in')!;
    const zoomOut = shortcutById('zoom-out')!;
    const reset = shortcutById('zoom-reset')!;
    // = 与 + 同一个物理键：不要求 Shift，两种按法都要命中
    expect(matchShortcut(fakeEvent({ code: 'Equal', ctrlKey: true }), zoomIn)).toBe(true);
    expect(matchShortcut(fakeEvent({ code: 'Equal', ctrlKey: true, shiftKey: true }), zoomIn)).toBe(true);
    // 小键盘加减号没有 Shift 之说，同样要认
    expect(matchShortcut(fakeEvent({ code: 'NumpadAdd', ctrlKey: true }), zoomIn)).toBe(true);
    expect(matchShortcut(fakeEvent({ code: 'Minus', ctrlKey: true }), zoomOut)).toBe(true);
    expect(matchShortcut(fakeEvent({ code: 'Minus', ctrlKey: true, shiftKey: true }), zoomOut)).toBe(true);
    expect(matchShortcut(fakeEvent({ code: 'NumpadSubtract', ctrlKey: true }), zoomOut)).toBe(true);
    // 不串到相邻的恢复视图；裸按 = / - 也不是快捷键
    expect(matchShortcut(fakeEvent({ code: 'Equal', ctrlKey: true }), reset)).toBe(false);
    expect(matchShortcut(fakeEvent({ code: 'Equal' }), zoomIn)).toBe(false);
    expect(matchShortcut(fakeEvent({ code: 'Minus' }), zoomOut)).toBe(false);
  });

  it('anyShift 只放宽 Shift 位，Ctrl 与 Alt 仍严格', () => {
    const zoomIn = shortcutById('zoom-in')!;
    expect(matchShortcut(fakeEvent({ code: 'Equal' }), zoomIn)).toBe(false);
    expect(matchShortcut(fakeEvent({ code: 'Equal', ctrlKey: true, altKey: true }), zoomIn)).toBe(false);
    expect(matchShortcut(fakeEvent({ code: 'Equal', altKey: true }), zoomIn)).toBe(false);
  });

  it('至少覆盖核心分组', () => {
    const groups = new Set(SHORTCUTS.map(s => s.group));
    expect(groups.has('edit')).toBe(true);
    expect(groups.has('view')).toBe(true);
    expect(groups.has('tool')).toBe(true);
  });
});
