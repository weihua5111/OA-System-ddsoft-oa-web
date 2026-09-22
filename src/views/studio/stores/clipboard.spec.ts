/**
 * 剪贴板 store：连续粘贴偏移、setPayload 归零。
 * 20260918-chenweihua
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { PASTE_OFFSET } from '../core/clipboard';
import { useClipboardStore } from './clipboard';

describe('stores/clipboard', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('连续 takeDefaultPasteOffset 累加；setPayload 归零', () => {
    const clip = useClipboardStore();
    clip.setPayload(
      {
        nodes: [],
        bounds: { left: 0, top: 0, width: 1, height: 1 }
      },
      { syncSystem: false }
    );
    expect(clip.takeDefaultPasteOffset()).toBe(PASTE_OFFSET);
    expect(clip.takeDefaultPasteOffset()).toBe(PASTE_OFFSET * 2);
    expect(clip.takeDefaultPasteOffset()).toBe(PASTE_OFFSET * 3);
    clip.setPayload(null, { syncSystem: false });
    clip.setPayload(
      {
        nodes: [],
        bounds: { left: 0, top: 0, width: 1, height: 1 }
      },
      { syncSystem: false }
    );
    expect(clip.takeDefaultPasteOffset()).toBe(PASTE_OFFSET);
  });

  it('属性剪贴板与节点剪贴板互不覆盖', () => {
    const clip = useClipboardStore();
    clip.setStylePayload({
      style: { fill: { type: 'solid', color: '#abc', opacity: 1 } },
      opacity: 0.8,
      radius: 4
    });
    expect(clip.hasStyleContent).toBe(true);
    clip.setPayload({ nodes: [], bounds: { left: 0, top: 0, width: 1, height: 1 } }, { syncSystem: false });
    expect(clip.hasStyleContent).toBe(true);
    expect(clip.stylePayload?.radius).toBe(4);
    clip.clear();
    expect(clip.hasStyleContent).toBe(false);
    expect(clip.hasContent).toBe(false);
  });
});
