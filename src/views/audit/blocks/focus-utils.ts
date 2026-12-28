/**
 * D-WB-08：块内动作（审批/下一步/导出/分页/行操作）emit 后的焦点保活。
 * 块只 emit 事件，父级可能同步/异步重渲染或把焦点移到块外（如 ASK 输入框），
 * 因此这里只在“焦点确实掉到 body”时兜底：优先恢复仍存在的触发按钮，
 * 否则聚焦块内带 aria-live 的状态/结果容器（tabindex=-1，可程序化聚焦但不进 Tab 序列）。
 */
import { nextTick } from 'vue';

export function focusResult(root: HTMLElement | null | undefined, resultSelector?: string): void {
  if (!root) return;
  const target =
    (resultSelector ? root.querySelector<HTMLElement>(resultSelector) : null) ||
    root.querySelector<HTMLElement>('[data-focus-result]') ||
    root.querySelector<HTMLElement>('[role="status"][tabindex="-1"], [role="alert"][tabindex="-1"]') ||
    root.querySelector<HTMLElement>('button:not([disabled])');
  if (!target) return;
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  try {
    target.focus({ preventScroll: false });
  } catch {
    target.focus();
  }
}

export async function preserveFocusAfterAction(
  trigger: HTMLElement | null | undefined,
  root: HTMLElement | null | undefined,
  resultSelector?: string
): Promise<void> {
  await nextTick();
  const active = document.activeElement as HTMLElement | null;
  // 焦点仍在块内（触发按钮或重渲染后的新元素）：不干预。
  if (active && active !== document.body && root && root.contains(active)) return;
  // 父级/外部接管焦点（如全局追问输入框、路由跳转）：不抢夺。
  if (active && active !== document.body && (!root || !root.contains(active))) return;
  // 焦点掉到 body：优先恢复触发按钮（若仍在且可用）。
  if (trigger && trigger.isConnected && !trigger.hasAttribute('disabled')) {
    trigger.focus();
    return;
  }
  focusResult(root, resultSelector);
}
