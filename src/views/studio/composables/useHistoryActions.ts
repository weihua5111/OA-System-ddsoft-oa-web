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

  /** 撤销；页已不存在的条目丢弃并继续弹 */
  function undo(): boolean {
    let entry = history.popPast();
    while (entry) {
      if (applyUndoEntry(entry)) {
        history.pushFuture(entry);
        retainSelection();
        return true;
      }
      entry = history.popPast();
    }
    return false;
  }

  function redo(): boolean {
    let entry = history.popFuture();
    while (entry) {
      if (applyRedoEntry(entry)) {
        history.pushPast(entry);
        retainSelection();
        return true;
      }
      entry = history.popFuture();
    }
    return false;
  }

  return { canUndo, canRedo, undo, redo, clear: () => history.clear() };
}
