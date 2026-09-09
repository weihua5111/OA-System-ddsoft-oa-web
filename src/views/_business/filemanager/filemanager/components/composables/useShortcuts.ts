/**
 * 快捷键系统（P2）：把「F2 重命名 / Delete 删除 / F5 刷新 / Esc 取消选择 /
 * Ctrl+A 全选 / Enter 打开」等高频键映射到页面动作。
 *
 * 设计取舍：
 * - hook 只负责三件事：解析按键签名、守卫可编辑控件、在 window 上挂/卸监听；
 *   「按键 → 具体动作」的绑定由调用方（index.vue）注册，避免把业务逻辑塞进通用 hook。
 * - 守卫只排除「正在输入」的控件（INPUT/TEXTAREA/contenteditable/SELECT），
 *   其余区域（文件列表、空白、命令栏按钮之间）都响应——这是 Finder / Win11 的行为：
 *   焦点在文件区就能直接按 Delete，不必先点一下。
 * - 破坏性动作（Delete）是否放行由 action 内部再判（无选中不删），hook 不做二次决策。
 */
import { onUnmounted } from 'vue';

/** 写法示例：'f2' / 'delete' / 'escape' / 'f5' / 'ctrl+a' / 'ctrl+shift+n'；ctrl 与 meta 视为同键 */
type ComboSpec = string;

export interface ShortcutHandler {
  combo: ComboSpec;
  /** 命中后执行的动作 */
  action: () => void;
}

interface Parsed {
  key: string;
  ctrl: boolean; // 要求 ctrl 或 meta 按下
  shift: boolean;
  alt: boolean;
}

// 拆分签名：末尾为按键，其余为修饰符
function parseCombo(spec: ComboSpec): Parsed {
  const parts = spec.split('+').map(p => p.toLowerCase());
  const key = parts.pop() ?? '';
  let ctrl = false;
  let shift = false;
  let alt = false;
  for (const m of parts) {
    if (m === 'ctrl' || m === 'meta') ctrl = true;
    else if (m === 'shift') shift = true;
    else if (m === 'alt') alt = true;
  }
  return { key, ctrl, shift, alt };
}

function isEditableTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true; // 富文本等可编辑元素
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

// 命中判定：签名要求的修饰必须按下；签名未要求的修饰不能按下，
// 否则 ctrl+a 会误吃 shift+ctrl+a、delete 会误吃 ctrl+delete。
// ctrl/meta 视为同一键位：要求 ctrl 即接受 meta（mac Command），反之亦然。
function matches(p: Parsed, e: KeyboardEvent, key: string): boolean {
  if (key !== p.key) return false;
  const ctrlDown = e.ctrlKey || e.metaKey;
  if (p.ctrl !== ctrlDown) return false;
  if (p.shift !== e.shiftKey) return false;
  if (p.alt !== e.altKey) return false;
  return true;
}

/**
 * 注册一组快捷键。
 * @param handlers 静态数组或可取值函数（ref 场景传 () => ref.value 即可随状态动态增删）
 * @param enabled 可选总开关：返回 false 时整组不响应
 * @param target 监听容器，默认 window
 * @returns cleanup 供调用方在 onUnmounted 手工调用
 */
export function useShortcuts(
  handlers: ShortcutHandler[] | (() => ShortcutHandler[]),
  enabled?: () => boolean,
  target: Window = window
) {
  function resolveList(): ShortcutHandler[] {
    return typeof handlers === 'function' ? handlers() : handlers;
  }

  function onKeyDown(e: KeyboardEvent): void {
    // 输入态不劫持按键：否则无法在重命名框 / 搜索框打字或按 Delete 删字
    if (isEditableTarget(e.target)) return;
    // 纯修饰键按下（Ctrl/Shift/Alt/Meta 单独）无对应动作，忽略
    if (['control', 'shift', 'alt', 'meta'].includes(e.key.toLowerCase())) return;
    if (enabled && !enabled()) return;

    const key = e.key.toLowerCase();
    for (const h of resolveList()) {
      // 命中才执行动作并停止，未命中则跳过该 handler 继续匹配下一个
      if (matches(parseCombo(h.combo), e, key)) {
        e.preventDefault(); // 吃掉浏览器默认（F5 刷新、Ctrl+A 选中整页文本等）
        h.action();
        break; // 同一按键只触发一个动作
      }
    }
  }

  target.addEventListener('keydown', onKeyDown, true);
  const cleanup = () => target.removeEventListener('keydown', onKeyDown, true);
  onUnmounted(cleanup);

  return { cleanup };
}
