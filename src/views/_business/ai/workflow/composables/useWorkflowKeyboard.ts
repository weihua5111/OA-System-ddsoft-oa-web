/**
 * 工作流 Studio 全局键盘快捷键：保存、调试、撤销重做、复制粘贴、删除、适配画布与 Esc 关闭浮层。20261223-chenweihua
 */
export function useWorkflowKeyboard(options: {
  save: () => void;
  openDebug: () => void;
  undo: () => void;
  redo: () => void;
  copy: () => void;
  paste: () => void;
  fit: () => void;
  deleteSelection: () => void;
  openPalette: () => void;
  closeInspector: () => void;
  closePalette: () => void;
  closeInfo: () => void;
  isBlocked: () => boolean;
  hasSelection: () => boolean;
  hasPalette: () => boolean;
  hasInfo: () => boolean;
}) {
  const ctrlActions: Record<string, () => void> = {
    s: () => options.save(),
    Enter: () => options.openDebug(),
    y: () => options.redo(),
    c: () => options.copy(),
    v: () => options.paste(),
    '1': () => options.fit()
  };

  function isTypingTarget(target: EventTarget | null): boolean {
    const el = target as HTMLElement | null;
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  }

  function runCtrlShortcut(event: KeyboardEvent, key: string): boolean {
    if (key === 'z') {
      if (event.shiftKey) options.redo();
      else options.undo();
      return true;
    }
    const action = ctrlActions[key];
    if (!action) return false;
    action();
    return true;
  }

  function handleEscape(): void {
    if (options.hasPalette()) options.closePalette();
    else if (options.hasInfo()) options.closeInfo();
    else if (options.hasSelection()) options.closeInspector();
  }

  function handleEditKey(key: string): boolean {
    if (key === 'delete' || key === 'backspace') {
      options.deleteSelection();
      return true;
    }
    if (key === '/') {
      options.openPalette();
      return true;
    }
    return false;
  }

  function onKeydown(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    const ctrl = event.ctrlKey || event.metaKey;
    if (isTypingTarget(event.target)) {
      if (ctrl && key === 's') {
        event.preventDefault();
        options.save();
      }
      return;
    }
    if (event.key === 'Escape') {
      handleEscape();
      return;
    }
    if (options.isBlocked()) return;
    const handled = ctrl ? runCtrlShortcut(event, event.key) : handleEditKey(key);
    if (handled) event.preventDefault();
  }

  return { onKeydown };
}