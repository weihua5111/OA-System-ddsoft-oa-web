/**
 * 简单焦点陷阱：对话框打开时 Tab 在容器内循环，关闭后还原焦点。
 * 20260918-chenweihua
 */

import { nextTick, watch } from 'vue';
import type { Ref } from 'vue';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useFocusTrap(containerRef: Ref<HTMLElement | null>, active: Ref<boolean>) {
  let previous: HTMLElement | null = null;
  let boundEl: HTMLElement | null = null;

  function list(): HTMLElement[] {
    const root = boundEl ?? containerRef.value;
    if (!root) return [];
    return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(el => el.tabIndex !== -1);
  }

  function onKeydown(event: KeyboardEvent) {
    if (!active.value || event.code !== 'Tab') return;
    const items = list();
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const current = globalThis.document.activeElement;
    if (event.shiftKey) {
      if (current === first || !boundEl?.contains(current)) {
        event.preventDefault();
        last.focus();
      }
    } else if (current === last) {
      event.preventDefault();
      first.focus();
    }
  }

  watch(active, value => {
    if (value) {
      const el = globalThis.document.activeElement;
      previous = el instanceof HTMLElement ? el : null;
      nextTick(() => {
        boundEl = containerRef.value;
        if (!boundEl) return;
        boundEl.addEventListener('keydown', onKeydown);
        list()[0]?.focus();
      }).catch(() => undefined);
    } else {
      boundEl?.removeEventListener('keydown', onKeydown);
      boundEl = null;
      previous?.focus();
      previous = null;
    }
  });
}
