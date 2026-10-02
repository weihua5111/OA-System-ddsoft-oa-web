/**
 * 提示队列：入队、上限、自动消失。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dismissToast, notify, resetToastsForTest, toasts } from './toast';

describe('studio toast', () => {
  beforeEach(() => {
    resetToastsForTest();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('默认是成功提示，按入队顺序排列', () => {
    notify('已收藏');
    notify('收藏失败', 'error');

    expect(toasts.value.map(item => [item.text, item.kind])).toEqual([
      ['已收藏', 'success'],
      ['收藏失败', 'error']
    ]);
  });

  it('空文案不入队，避免出现没有内容的色块', () => {
    notify('');
    expect(toasts.value).toHaveLength(0);
  });

  it('同时最多 3 条，超出的丢掉最早的', () => {
    for (const text of ['1', '2', '3', '4']) notify(text);
    expect(toasts.value.map(item => item.text)).toEqual(['2', '3', '4']);
  });

  it('到点自动消失', () => {
    notify('已删除');
    expect(toasts.value).toHaveLength(1);

    vi.advanceTimersByTime(2600);
    expect(toasts.value).toHaveLength(0);
  });

  it('可以手动关掉指定的一条', () => {
    notify('a');
    notify('b');
    const first = toasts.value[0]!;

    dismissToast(first.id);

    expect(toasts.value.map(item => item.text)).toEqual(['b']);
  });
});
