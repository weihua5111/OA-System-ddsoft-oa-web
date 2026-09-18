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
});
