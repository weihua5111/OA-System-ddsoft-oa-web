<script setup lang="ts">
/**
 * 底栏设计断点：切换芯片 + 自定义编辑浮层（P2-T34-01 / 文档 11 D17.3）。
 * 与画布尺寸（StatusCanvasSize）无关。
 * 20260923-chenweihua
 */

import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import {
  DEFAULT_DESIGN_BREAKPOINTS,
  findBreakpointNormalized,
  matchBreakpointNormalized,
  normalizeBreakpoints,
  readFrameResponsive,
  removeBreakpoint,
  upsertBreakpoint
} from '../core/designBreakpoints';
import { isFramePresetTarget } from '../core/framePresets';
import { useFloatingMenu } from '../composables/useFloatingMenu';
import { useDocumentStore, usePrefsStore, useSelectionStore } from '../stores';
import type { DesignBreakpoint } from '../types/breakpoints';

defineOptions({ name: 'StudioStatusBreakpoint' });

const MENU_ID = 'studio-bp-edit-menu';

const document = useDocumentStore();
const selection = useSelectionStore();
const prefs = usePrefsStore();
const { resolvedTheme } = storeToRefs(prefs);

const open = ref(false);
const btnRef = ref<HTMLButtonElement | null>(null);
const panelRef = ref<HTMLElement | null>(null);
/** 编辑草稿（与页表脱钩，点应用再写回） */
const draft = ref<DesignBreakpoint[]>([]);

/**
 * 断点列表。
 * 必须显式读 version：doc 是 shallowRef，markStruct 只把文档对象换新，
 * currentPage 重算后取出的仍是同一个页面对象，Vue 按 Object.is 判定「值没变」，
 * 不会通知下游 —— 于是改完断点点「应用」后，底栏芯片与编辑面板仍停在旧列表，
 * 看着就是没生效。20260930-chenweihua
 */
const breakpoints = computed(() => {
  void document.version;
  return normalizeBreakpoints(document.currentPage?.breakpoints ?? DEFAULT_DESIGN_BREAKPOINTS);
});

/** 选中画板宽优先；否则用页 active；再否则末档 */
const activeId = computed(() => {
  const page = document.currentPage;
  if (!page) return breakpoints.value[breakpoints.value.length - 1]?.id ?? 'bp_desktop';
  const selected = document.orderedComponents.filter(
    n => selection.isSelected(n.id) && isFramePresetTarget(n.type) && !n.parentId
  );
  if (selected.length === 1) {
    const meta = selected[0].responsive;
    if (meta && findBreakpointNormalized(breakpoints.value, meta.breakpointId)) {
      return meta.breakpointId;
    }
    return matchBreakpointNormalized(breakpoints.value, selected[0].width).id;
  }
  if (page.activeBreakpointId && findBreakpointNormalized(breakpoints.value, page.activeBreakpointId)) {
    return page.activeBreakpointId;
  }
  return breakpoints.value[breakpoints.value.length - 1]?.id ?? 'bp_desktop';
});

const { panelStyle, close: closeMenu } = useFloatingMenu({
  open,
  anchorRef: btnRef,
  panelRef,
  align: 'end',
  focusOnOpen: true,
  onClose: () => {
    draft.value = [];
  }
});

watch(open, value => {
  if (value) draft.value = breakpoints.value.map(bp => ({ ...bp }));
});

function pick(id: string) {
  if (id === activeId.value && document.currentPage?.activeBreakpointId === id) {
    focusArtboard(id);
    return;
  }
  document.setActiveBreakpoint(id);
  focusArtboard(id);
}

/** 切到同页已生成的对应该断点画板。20260923-chenweihua */
function focusArtboard(breakpointId: string) {
  const page = document.currentPage;
  if (!page) return;
  const selected = document.orderedComponents.filter(
    n => selection.isSelected(n.id) && isFramePresetTarget(n.type) && !n.parentId
  );
  const groupId = selected.length === 1 ? readFrameResponsive(selected[0])?.groupId : undefined;
  const hit = page.components.find(n => {
    if (n.parentId || !isFramePresetTarget(n.type)) return false;
    const meta = readFrameResponsive(n);
    if (!meta || meta.breakpointId !== breakpointId) return false;
    if (groupId && meta.groupId !== groupId) return false;
    return true;
  });
  if (hit) selection.select(hit.id);
}

function toggleEdit() {
  open.value = !open.value;
}

function close() {
  closeMenu();
}

function patchDraft(id: string, field: 'name' | 'minWidth' | 'width', raw: string) {
  const list = draft.value;
  const i = list.findIndex(bp => bp.id === id);
  if (i < 0) return;
  if (field === 'name') {
    draft.value = upsertBreakpoint(list, { id, name: raw });
    return;
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) return;
  draft.value = upsertBreakpoint(list, { id, [field]: n });
}

function addDraft() {
  if (draft.value.length >= 12) return;
  draft.value = upsertBreakpoint(draft.value, {});
}

function removeDraft(id: string) {
  if (draft.value.length <= 1) return;
  draft.value = removeBreakpoint(draft.value, id);
}

function resetDraft() {
  draft.value = DEFAULT_DESIGN_BREAKPOINTS.map(bp => ({ ...bp }));
}

function applyDraft() {
  const next = normalizeBreakpoints(draft.value);
  document.setPageBreakpoints(next);
  close();
}
</script>

<template>
  <div class="studio-status-bp" role="group" aria-label="设计断点">
    <button
      v-for="bp in breakpoints"
      :key="bp.id"
      type="button"
      class="studio-status-bp__chip"
      :class="{ 'is-active': bp.id === activeId }"
      :aria-pressed="bp.id === activeId"
      :title="`${bp.name} · ≥${bp.minWidth} → ${bp.width}px`"
      @click="pick(bp.id)"
    >
      {{ bp.name }}
    </button>
    <button
      ref="btnRef"
      type="button"
      class="studio-status-bp__edit"
      :aria-expanded="open"
      :aria-controls="MENU_ID"
      title="编辑断点"
      aria-label="编辑断点"
      @click="toggleEdit"
    >
      <span class="i-lucide-sliders-horizontal" />
    </button>

    <Teleport to="body">
      <div
        v-if="open"
        :id="MENU_ID"
        ref="panelRef"
        class="studio-status-pop studio-status-pop--bp"
        :data-theme="resolvedTheme"
        role="dialog"
        aria-label="编辑设计断点"
        :style="panelStyle"
        @keydown.escape.prevent="close"
      >
        <header class="studio-status-pop__bp-head">
          <strong>断点</strong>
          <span class="studio-status-pop__bp-hint">minWidth 升序 · 最多 12</span>
        </header>
        <div class="studio-status-pop__bp-rows">
          <div v-for="bp in draft" :key="bp.id" class="studio-status-pop__bp-row">
            <input
              class="studio-input"
              type="text"
              maxlength="40"
              :value="bp.name"
              aria-label="断点名称"
              @change="patchDraft(bp.id, 'name', ($event.target as HTMLInputElement).value)"
            />
            <label class="studio-status-pop__bp-field">
              <span>≥</span>
              <input
                class="studio-input"
                type="number"
                min="0"
                max="8192"
                :value="bp.minWidth"
                aria-label="最小宽度"
                @change="patchDraft(bp.id, 'minWidth', ($event.target as HTMLInputElement).value)"
              />
            </label>
            <label class="studio-status-pop__bp-field">
              <span>宽</span>
              <input
                class="studio-input"
                type="number"
                min="1"
                max="8192"
                :value="bp.width"
                aria-label="画板参考宽"
                @change="patchDraft(bp.id, 'width', ($event.target as HTMLInputElement).value)"
              />
            </label>
            <button
              type="button"
              class="studio-status-pop__bp-del"
              :disabled="draft.length <= 1"
              title="删除"
              aria-label="删除断点"
              @click="removeDraft(bp.id)"
            >
              <span class="i-lucide-x" />
            </button>
          </div>
        </div>
        <div class="studio-status-pop__bp-actions">
          <button type="button" class="studio-text-btn" :disabled="draft.length >= 12" @click="addDraft">添加</button>
          <button type="button" class="studio-text-btn" @click="resetDraft">恢复默认</button>
          <span class="studio-status-pop__bp-spacer" />
          <button type="button" class="studio-text-btn" @click="close">取消</button>
          <button type="button" class="studio-text-btn" @click="applyDraft">应用</button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
