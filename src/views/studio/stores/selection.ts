/**
 * 20260917-chenweihua
 * 选中集合。
 *
 * 依赖：无（不依赖 document，避免循环引用）；选择历史纯函数见 core/selectionHistory.ts
 * 被依赖：engine/dom/DomNode.vue、engine/dom/CanvasDom.vue、composables/useMarquee.ts
 * 约束：
 *   1. 用数组而不是 Set 承载：Vue 3 对 Set 的响应式支持需要额外一层包装，
 *      而这里的规模（同时选中的节点通常 < 100）用数组线性查找完全够用；
 *   2. 查询走 `selectedSet` 这个 computed —— 选中态在拖拽期会被每帧查询，
 *      每次都跑一遍 includes 在框选 200 个节点时会退化成 O(n²)；
 *   3. 不在这里校验 id 是否存在：删除节点的清理由调用方负责（删除动作本身知道删了谁），
 *      store 去反查文档会引入对 document store 的依赖，而选中集合本身与文档无关。
 *   4. depthStack：Enter 进容器后的隔离栈（P1-T26-03）；与 selectedIds 独立。
 *   5. 20260924-chenweihua：选择历史（D2.26）；historyBack/Forward 抑制再入栈。
 */

import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
  pushSelectionHistory,
  stepSelectionHistory,
  type SelectionHistoryState
} from '../core/selectionHistory';

export const useSelectionStore = defineStore('studio-selection', () => {
  const selectedIds = ref<string[]>([]);
  /** 已进入的容器 id，栈顶为当前隔离层。20260922-chenweihua */
  const depthStack = ref<string[]>([]);
  /** 画布悬停节点（状态栏悬停信息）；空=无。20260923-chenweihua（P2-T35-03） */
  const hoverId = ref<string | null>(null);

  /** 选择历史：栈 + 游标。20260924-chenweihua（D2.26） */
  let hist: SelectionHistoryState = { stack: [], cursor: -1 };
  let histMute = false;

  function recordHistory(ids: string[]) {
    if (histMute) return;
    hist = pushSelectionHistory(hist, ids);
  }

  /** 供高频查询使用的哈希集合。见文件头约束 2 */
  const selectedSet = computed(() => new Set(selectedIds.value));

  const count = computed(() => selectedIds.value.length);
  const isEmpty = computed(() => selectedIds.value.length === 0);
  const depthTop = computed(() => depthStack.value[depthStack.value.length - 1] ?? null);

  function isSelected(id: string): boolean {
    return selectedSet.value.has(id);
  }

  /** 整体替换（框选、图层树多选走这里） */
  function set(ids: string[]) {
    selectedIds.value = [...ids];
    recordHistory(selectedIds.value);
  }

  /**
   * 选中一个。
   * additive 为 true 时：已选中则取消（Shift 点选的常规行为），未选中则加入。
   */
  function select(id: string, additive = false) {
    if (!additive) {
      selectedIds.value = [id];
      recordHistory(selectedIds.value);
      return;
    }
    if (isSelected(id)) {
      selectedIds.value = selectedIds.value.filter(item => item !== id);
    } else {
      selectedIds.value = [...selectedIds.value, id];
    }
    recordHistory(selectedIds.value);
  }

  /** 在保留其它选中项的前提下切换某一项（框选叠加时用） */
  function toggle(id: string) {
    select(id, true);
  }

  function clear() {
    selectedIds.value = [];
    // 与选中一并清悬停，切页/清空不会复活底栏。20260923-chenweihua（二次审计 P2）
    hoverId.value = null;
    recordHistory(selectedIds.value);
  }

  function setHover(id: string | null) {
    if (hoverId.value === id) return;
    hoverId.value = id;
  }

  /** 进入容器：压栈并清空选中，便于在子树内点选。20260922-chenweihua */
  function enterDepth(containerId: string) {
    if (!containerId) return;
    if (depthStack.value[depthStack.value.length - 1] === containerId) {
      selectedIds.value = [];
      hoverId.value = null;
      recordHistory(selectedIds.value);
      return;
    }
    depthStack.value = [...depthStack.value, containerId];
    selectedIds.value = [];
    hoverId.value = null;
    recordHistory(selectedIds.value);
  }

  /** 退出一层；栈空返回 false。20260922-chenweihua */
  function exitDepth(): boolean {
    if (depthStack.value.length === 0) return false;
    depthStack.value = depthStack.value.slice(0, -1);
    return true;
  }

  function replaceDepth(stack: string[]) {
    depthStack.value = [...stack];
  }

  function clearDepth() {
    depthStack.value = [];
  }

  /** 过滤掉已不存在的 id。删除节点与切换页面后调用，避免选中幽灵 id */
  function retain(validIds: Iterable<string>) {
    const valid = new Set(validIds);
    selectedIds.value = selectedIds.value.filter(id => valid.has(id));
    depthStack.value = depthStack.value.filter(id => valid.has(id));
    // 切页/删节点后清悬停，避免底栏幽灵。20260923-chenweihua（审计 P2）
    if (hoverId.value && !valid.has(hoverId.value)) hoverId.value = null;
    // retain 是纠错，不推历史，避免噪音。20260924-chenweihua
  }

  /** 选择历史后退。20260924-chenweihua（D2.26） */
  function historyBack(): boolean {
    const stepped = stepSelectionHistory(hist, -1);
    if (!stepped) return false;
    histMute = true;
    hist = stepped.state;
    selectedIds.value = stepped.ids;
    histMute = false;
    return true;
  }

  /** 选择历史前进。20260924-chenweihua（D2.26） */
  function historyForward(): boolean {
    const stepped = stepSelectionHistory(hist, 1);
    if (!stepped) return false;
    histMute = true;
    hist = stepped.state;
    selectedIds.value = stepped.ids;
    histMute = false;
    return true;
  }

  return {
    selectedIds,
    selectedSet,
    depthStack,
    depthTop,
    hoverId,
    count,
    isEmpty,
    isSelected,
    set,
    select,
    toggle,
    clear,
    setHover,
    enterDepth,
    exitDepth,
    replaceDepth,
    clearDepth,
    retain,
    historyBack,
    historyForward
  };
});
