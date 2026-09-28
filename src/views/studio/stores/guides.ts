/**
 * 20260918-chenweihua
 * 参考线选中态与拖动瞬态。持久数据在 document.page.guides。
 *
 * 依赖：stores/document、core/guides
 * 被依赖：RulerArea、CanvasDom、editor 快捷键
 * 约束：拖动中只改 transient，松手才 setGuides 写 document（文档 11 / 15）。
 */

import { computed, ref, watch } from 'vue';
import { defineStore } from 'pinia';
import { createGuide } from '../core/guides';
import type { Guide } from '../types';
import type { Axis } from '../types/geometry';
import { useDocumentStore } from './document';
import { usePrefsStore } from './prefs';

export interface TransientGuide {
  axis: Axis;
  position: number;
  /** 拖动已有线时带 id；从标尺新建时为 null */
  id: string | null;
  /** Alt 复制时保留原线 */
  copying: boolean;
}

export const useGuidesStore = defineStore('studio-guides', () => {
  const selectedIds = ref<string[]>([]);
  /** 拖动中的预览线；不进响应式文档 */
  const transient = ref<TransientGuide | null>(null);

  /**
   * 直读 doc + version，不经 currentPage。
   * shallowRef 下 markStruct 后 currentPage 可能仍是同一页对象，Object.is 判定不变，
   * 经它派生的 guides 会卡在旧空数组，拖组件时 snap 候选里就没有参考线。
   * 20260918-chenweihua
   */
  const pageGuides = computed((): Guide[] => {
    const store = useDocumentStore();
    // 读 version 参与依赖：shallowRef 下 pages 内变更靠 markStruct 自增触发重算
    const version = store.version;
    const value = store.doc;
    if (!value || version < 0) return [];
    const page = value.pages.find(item => item.id === value.currentPageId);
    return page?.guides ?? [];
  });

  function select(ids: string[]) {
    selectedIds.value = [...ids];
  }

  function clearSelection() {
    selectedIds.value = [];
  }

  function setTransient(next: TransientGuide | null) {
    transient.value = next;
  }

  /** 从标尺松手：落库新建或取消；落成则联动打开「吸附参考线」 */
  function commitCreate(axis: Axis, position: number, cancel: boolean) {
    transient.value = null;
    if (cancel) return;
    const doc = useDocumentStore();
    const list = [...pageGuides.value];
    list.push(createGuide(axis, position));
    doc.setGuides(list, '添加参考线');
    ensureSnapToGuideOn();
  }

  /** 拖动已有线松手：更新位置 / 删除 / Alt 复制 */
  function commitMove(input: { id: string; position: number; remove: boolean; copy: boolean }) {
    transient.value = null;
    const doc = useDocumentStore();
    const list = [...pageGuides.value];
    const idx = list.findIndex(g => g.id === input.id);
    if (idx < 0) return;
    if (input.remove) {
      list.splice(idx, 1);
      selectedIds.value = selectedIds.value.filter(x => x !== input.id);
      doc.setGuides(list, '删除参考线');
      return;
    }
    if (input.copy) {
      list.push(createGuide(list[idx].axis, input.position, { color: list[idx].color }));
      doc.setGuides(list, '复制参考线');
      ensureSnapToGuideOn();
      return;
    }
    list[idx] = { ...list[idx], position: Math.round(input.position) };
    doc.setGuides(list, '移动参考线');
  }

  /**
   * 有参考线时联动打开背景面板「吸附参考线」，并关掉互斥的网格吸附。
   * 用户仍可手动改；再拖出线会再次打开。
   * 20260918-chenweihua
   */
  function ensureSnapToGuideOn() {
    const prefs = usePrefsStore();
    const patch: { snapToGuide?: boolean; snapToGrid?: boolean } = {};
    if (!prefs.prefs.snapToGuide) patch.snapToGuide = true;
    // 网格优先且互斥：开着网格时参考线候选根本不会进决议
    if (prefs.prefs.snapToGrid) patch.snapToGrid = false;
    if (patch.snapToGuide !== undefined || patch.snapToGrid !== undefined) {
      prefs.updatePrefs(patch);
    }
  }

  function removeSelected() {
    const ids = new Set(selectedIds.value);
    if (ids.size === 0) return;
    const doc = useDocumentStore();
    const prev = pageGuides.value;
    const list = prev.filter(g => !ids.has(g.id));
    selectedIds.value = [];
    // 当前页没有命中任何选中 id（例如切页后残留选中）→ 不写空历史
    if (list.length === prev.length) return;
    doc.setGuides(list, '删除参考线');
  }

  function clearAll() {
    const doc = useDocumentStore();
    if (pageGuides.value.length === 0) return;
    selectedIds.value = [];
    doc.setGuides([], '删除参考线');
  }

  /** 删除单条（右键菜单）；锁定线不可删 */
  function removeById(id: string) {
    const guide = pageGuides.value.find(g => g.id === id);
    if (!guide || guide.locked) return;
    const doc = useDocumentStore();
    const list = pageGuides.value.filter(g => g.id !== id);
    selectedIds.value = selectedIds.value.filter(x => x !== id);
    doc.setGuides(list, '删除参考线');
  }

  /** 切换单条锁定（右键菜单） */
  function toggleLocked(id: string) {
    const idx = pageGuides.value.findIndex(g => g.id === id);
    if (idx < 0) return;
    const wasLocked = Boolean(pageGuides.value[idx].locked);
    const list = pageGuides.value.map((g, i) => (i === idx ? { ...g, locked: !wasLocked } : g));
    useDocumentStore().setGuides(list, wasLocked ? '解锁参考线' : '锁定参考线');
  }

  /**
   * 全页参考线锁定/解锁（文档 11 §4.10 Ctrl+Alt+;）。
   * 有未锁 → 全锁；已全锁 → 全开。无参考线直接返回。
   * 20260923-chenweihua
   */
  function toggleAllLocked() {
    const prev = pageGuides.value;
    if (prev.length === 0) return;
    const allLocked = prev.every(g => Boolean(g.locked));
    const nextLocked = !allLocked;
    const list = prev.map(g => (Boolean(g.locked) === nextLocked ? g : { ...g, locked: nextLocked }));
    // 无实际变化不写历史
    if (list.every((g, i) => g === prev[i])) return;
    useDocumentStore().setGuides(list, nextLocked ? '锁定全部参考线' : '解锁全部参考线');
  }

  // 隐藏参考线时清掉拖中态，避免幽灵线
  watch(
    () => usePrefsStore().prefs.guidesVisible,
    visible => {
      if (!visible) {
        transient.value = null;
        selectedIds.value = [];
      }
    }
  );

  // 页上已有参考线（装载/切页）→ 等同自动打开吸附；0→N 时同样联动
  watch(
    () => pageGuides.value.length,
    (count, prev) => {
      if (count > 0 && (prev === undefined || prev === 0)) {
        ensureSnapToGuideOn();
      }
    },
    { immediate: true }
  );

  return {
    selectedIds,
    transient,
    pageGuides,
    select,
    clearSelection,
    setTransient,
    commitCreate,
    commitMove,
    removeSelected,
    clearAll,
    removeById,
    toggleLocked,
    toggleAllLocked
  };
});
