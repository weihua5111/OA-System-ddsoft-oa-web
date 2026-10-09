/**
 * 20261009-chenweihua
 * SearchViewer 输入防抖回归测试。
 *
 * 锁定 P0-1 修复：输入后 300ms 内连续输入不触发搜索，停止输入满 300ms 才触发一次；
 * 卸载时清理挂起 timer，不产生卸载后的迟到跳转。
 */
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SearchViewer from './SearchViewer.vue';

/** 最小可用配置：仅提供搜索地址，其余走组件默认值 */
const baseConfig = { type: 'search' as const, searchUrl: 'https://example.com/search' };

describe('SearchViewer 输入防抖', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('连续输入只触发一次搜索，且延迟 300ms 后执行', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    const wrapper = mount(SearchViewer, { props: { config: baseConfig } });
    const input = wrapper.find('input');

    // 300ms 内连续输入三个字符：应只保留最后一次防抖计时
    input.setValue('a');
    input.trigger('input');
    vi.advanceTimersByTime(100);
    input.setValue('ab');
    input.trigger('input');
    vi.advanceTimersByTime(100);
    input.setValue('abc');
    input.trigger('input');
    vi.advanceTimersByTime(100);
    // 未满 300ms，不应触发
    expect(open).not.toHaveBeenCalled();

    // 再推 200ms 凑满最后一次输入的 300ms 窗口
    vi.advanceTimersByTime(200);
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith('https://example.com/search?q=abc', '_blank');
    open.mockRestore();
  });

  it('组件卸载时清理挂起 timer，不产生迟到跳转', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    const wrapper = mount(SearchViewer, { props: { config: baseConfig } });

    wrapper.find('input').setValue('keyword');
    wrapper.find('input').trigger('input');
    wrapper.unmount();
    vi.advanceTimersByTime(500);

    expect(open).not.toHaveBeenCalled();
    open.mockRestore();
  });
});
