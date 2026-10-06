/**
 * 20260918-chenweihua
 * 撤销/重做编排：弹栈 → applyPageEdit → 清选中幽灵 id。
 *
 * 依赖：stores/history、stores/document、stores/selection
 * 被依赖：editor/index.vue、Toolbar.vue
 */

import { storeToRefs } from 'pinia';
import type { HistoryEntry } from '../core/historySnapshot';
import { useDocumentStore, useHistoryStore, useSelectionStore } from '../stores';

export function useHistoryActions() {
  const history = useHistoryStore();
  const document = useDocumentStore();
  const selection = useSelectionStore();
  const { canUndo, canRedo } = storeToRefs(history);

  function retainSelection() {
    selection.retain(document.orderedComponents.map(node => node.id));
  }

  function applyUndoEntry(entry: HistoryEntry): boolean {
    return document.applyPageEdit(
      entry.pageId,
      entry.before,
      entry.documentBackground?.before,
      entry.componentLibrary?.before
    );
  }

  function applyRedoEntry(entry: HistoryEntry): boolean {
    return document.applyPageEdit(
      entry.pageId,
      entry.after,
      entry.documentBackground?.after,
      entry.componentLibrary?.after
    );
  }

  /**
   * 撤销。
   *
   * 两类失败必须区别处置：
   *   - 页已不存在（条目作废）→ 丢弃并继续弹栈，这是正常清理；
   *   - 被只读守卫拒绝（该页正被他人编辑）→ **立即中止并把条目放回**。
   *     放回是关键：popPast 是 slice+pop，有副作用。旧写法失败即继续弹，
   *     条目既没进 future 也没回 past —— 整条撤销栈被静默丢弃，
   *     用户表现为「Ctrl+Z 没反应、再按几下undo 计数清零」。20261006-chenweihua
   */
  function undo(): boolean {
    let entry = history.popPast();
    while (entry) {
      if (applyUndoEntry(entry)) {
        history.pushFuture(entry);
        retainSelection();
        return true;
      }
      if (document.pageEditBlockedReason === 'readonly') {
        // 放回原位，保持 undo 计数不变，用户可等锁释放后再试
        history.pushPast(entry);
        return false;
      }
      entry = history.popPast();
    }
    return false;
  }

  /** 重做；失败语义同撤销（被守卫拒绝时中止并放回）。 */
  function redo(): boolean {
    let entry = history.popFuture();
    while (entry) {
      if (applyRedoEntry(entry)) {
        history.pushPast(entry);
        retainSelection();
        return true;
      }
      if (document.pageEditBlockedReason === 'readonly') {
        history.pushFuture(entry);
        return false;
      }
      entry = history.popFuture();
    }
    return false;
  }

  return { canUndo, canRedo, undo, redo, clear: () => history.clear() };
}
