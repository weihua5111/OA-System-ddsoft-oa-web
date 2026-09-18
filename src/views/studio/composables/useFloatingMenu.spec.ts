/**
 * useMenuRoaming：跳过 disabled + Home/End。
 * 20260918-chenweihua
 */

import { ref } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { useMenuRoaming } from './useFloatingMenu';

describe('useMenuRoaming', () => {
  it('ArrowDown / ArrowUp / Home / End 夹紧索引', () => {
    const open = ref(true);
    const count = ref(4);
    const activeIndex = ref(0);
    const onSelect = vi.fn();
    const { onPanelKeydown } = useMenuRoaming({ open, count, activeIndex, onSelect });

    onPanelKeydown(new KeyboardEvent('keydown', { code: 'ArrowDown' }));
    expect(activeIndex.value).toBe(1);
    onPanelKeydown(new KeyboardEvent('keydown', { code: 'End' }));
    expect(activeIndex.value).toBe(3);
    onPanelKeydown(new KeyboardEvent('keydown', { code: 'Home' }));
    expect(activeIndex.value).toBe(0);
    onPanelKeydown(new KeyboardEvent('keydown', { code: 'ArrowUp' }));
    expect(activeIndex.value).toBe(0);
  });

  it('Enter 触发 onSelect', () => {
    const open = ref(true);
    const count = ref(3);
    const activeIndex = ref(2);
    const onSelect = vi.fn();
    const { onPanelKeydown } = useMenuRoaming({ open, count, activeIndex, onSelect });
    onPanelKeydown(new KeyboardEvent('keydown', { code: 'Enter' }));
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it('ArrowDown 跳过 disabled，Enter 不选中 disabled', () => {
    const open = ref(true);
    const count = ref(4);
    const activeIndex = ref(0);
    const onSelect = vi.fn();
    const disabled = new Set([1, 2]);
    const { onPanelKeydown } = useMenuRoaming({
      open,
      count,
      activeIndex,
      isDisabled: i => disabled.has(i),
      onSelect
    });

    onPanelKeydown(new KeyboardEvent('keydown', { code: 'ArrowDown' }));
    expect(activeIndex.value).toBe(3);

    activeIndex.value = 1;
    onPanelKeydown(new KeyboardEvent('keydown', { code: 'Enter' }));
    expect(onSelect).not.toHaveBeenCalled();

    activeIndex.value = 3;
    onPanelKeydown(new KeyboardEvent('keydown', { code: 'Enter' }));
    expect(onSelect).toHaveBeenCalledWith(3);
  });

  it('打开时落在首个可选索引', async () => {
    const open = ref(false);
    const count = ref(3);
    const activeIndex = ref(0);
    useMenuRoaming({
      open,
      count,
      activeIndex,
      isDisabled: i => i === 0,
      onSelect: () => undefined
    });
    open.value = true;
    await Promise.resolve();
    expect(activeIndex.value).toBe(1);
  });
});
