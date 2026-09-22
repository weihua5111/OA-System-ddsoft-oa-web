/**
 * 预览端原型运行时装配：activePage 切换走 document.setCurrentPage（仅预览会话、无 autosave）。
 * 20260922-chenweihua（P1-T27-04）
 */

import { computed, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { dispatchNodeClick, createPrototypeRuntime, runtimeBack, runtimeNavigate } from '../core/event/runtime';
import type { ActionHooks } from '../core/event/actions';
import { useDocumentStore } from '../stores/document';

export function usePrototypeRuntime(enabled: Ref<boolean>) {
  const document = useDocumentStore();
  const state = ref(createPrototypeRuntime(''));
  const busy = ref(false);

  watch(
    () => [enabled.value, document.doc?.id, document.doc?.currentPageId] as const,
    ([on, , pageId]) => {
      if (!on || !pageId) return;
      // 文档重载：重置历史
      state.value = createPrototypeRuntime(pageId);
    },
    { immediate: true }
  );

  const hooks: ActionHooks = {
    navigate(pageId) {
      runtimeNavigate(state.value, pageId);
      // 预览无 autosave；setCurrentPage 触发 markStruct 仅刷新画布
      document.setCurrentPage(pageId);
    },
    back() {
      if (!runtimeBack(state.value)) return;
      document.setCurrentPage(state.value.activePageId);
    },
    openUrl(url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  async function onNodeClick(nodeId: string | null): Promise<void> {
    if (!enabled.value || busy.value || !nodeId) return;
    const node = document.getComponentsByIds([nodeId])[0];
    if (!node) return;
    busy.value = true;
    try {
      await dispatchNodeClick(node, hooks);
    } finally {
      busy.value = false;
    }
  }

  const canBack = computed(() => state.value.history.length > 0);

  return {
    activePageId: computed(() => state.value.activePageId),
    canBack,
    onNodeClick,
    hooks
  };
}
