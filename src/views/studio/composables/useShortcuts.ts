/**
 * 表驱动快捷键分发。
 *
 * 依赖：core/shortcuts.ts
 * 被依赖：editor/index.vue
 * 约束：
 *   1. handler 由装配方注入；本文件不碰 store。
 *   2. 输入框聚焦时不拦截（与既有 isTypingTarget 同口径）。
 *   3. dispatch:false 的条目跳过（仅总览展示）。
 *
 * 20260918-chenweihua
 */

import { onScopeDispose } from 'vue';
import { SHORTCUTS, matchShortcut } from '../core/shortcuts';
import type { ShortcutDef } from '../core/shortcuts';

export type ShortcutHandler = (event: KeyboardEvent, def: ShortcutDef) => void;

export interface UseShortcutsOptions {
  /** id → 处理函数；未注册的 id 忽略 */
  handlers: Record<string, ShortcutHandler>;
  /** 额外前置：返回 true 表示已处理，不再走表 */
  beforeMatch?: (event: KeyboardEvent) => boolean;
  enabled?: () => boolean;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

function isModifierCode(code: string): boolean {
  return (
    code === 'AltLeft' ||
    code === 'AltRight' ||
    code === 'ControlLeft' ||
    code === 'ControlRight' ||
    code === 'ShiftLeft' ||
    code === 'ShiftRight' ||
    code === 'MetaLeft' ||
    code === 'MetaRight'
  );
}

export function useShortcuts(options: UseShortcutsOptions) {
  function onKeyDown(event: KeyboardEvent) {
    if (options.enabled && !options.enabled()) return;
    if (isTypingTarget(event.target)) return;
    if (isModifierCode(event.code)) return;
    if (options.beforeMatch?.(event)) return;

    for (const def of SHORTCUTS) {
      if (def.dispatch === false) {
        // 仅总览展示
      } else if (matchShortcut(event, def)) {
        const handler = options.handlers[def.id];
        if (handler) {
          handler(event, def);
          return;
        }
      }
    }
  }

  window.addEventListener('keydown', onKeyDown);
  onScopeDispose(() => window.removeEventListener('keydown', onKeyDown));

  return { onKeyDown };
}
