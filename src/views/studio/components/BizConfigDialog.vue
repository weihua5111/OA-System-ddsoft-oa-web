<!--
  2026-10-07 chenweihua
  BizConfigDialog — 业务容器「设置 / 标题」弹窗。
  意图：恢复 design/editor 的弹窗交互（业务容器设置表单项较多，不适合挤在右栏外观 Tab），
  设置 Tab 复用右栏 BizSpecificPanel（通用配置 + 组件专属设置块，零重复实现），
  标题 Tab 独立承载 TitleConfigBlock（标题栏高级设置 + 基础标题/更多按钮）。
  nodeId 固定当前业务容器：弹窗打开期间标题编辑目标不随选中集变化。
  弹窗支持拖拽移动（header 为拖拽手柄），内容区采用一行三列网格布局。
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useDocumentStore, usePrefsStore } from '../stores';
import type { BusinessComponentConfig, BusinessContentType } from '../types/business';
import { useFocusTrap } from '../composables/useFocusTrap';
import BizSpecificPanel from './panels/BizSpecificPanel.vue';
import TitleConfigBlock from './panels/biz-configs/TitleConfigBlock.vue';

const props = defineProps<{
  nodeId: string;
  /** 打开时默认落到的 Tab：settings=设置 / title=标题 */
  initialTab: 'settings' | 'title';
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const document = useDocumentStore();
const prefs = usePrefsStore();
const { resolvedTheme } = storeToRefs(prefs);

// initialTab 为弹窗挂载期快照，生命周期内不变，无需响应式同步
// eslint-disable-next-line vue/no-setup-props-reactivity-loss -- 2026-10-07 chenweihua: 挂载期快照，弹窗不跨节点复用
const activeTab = ref<'settings' | 'title'>(props.initialTab);
const panelRef = ref<HTMLElement | null>(null);
const trapActive = ref(true);

useFocusTrap(panelRef, trapActive);

/** 标题 Tab 数据源：按 nodeId 定位节点，与选中集解耦 */
const node = computed(() => document.orderedComponents.find(n => n.id === props.nodeId) ?? null);
const config = computed((): BusinessComponentConfig => {
  const n = node.value;
  if (!n) return { type: '' as BusinessContentType };
  const raw = n.props?.config as BusinessComponentConfig | undefined;
  const name = typeof n.type === 'string' && n.type.startsWith('biz-') ? n.type.slice(4) : '';
  return raw ?? { type: name as BusinessContentType };
});

function commit(patch: Record<string, unknown>) {
  const n = node.value;
  if (!n) return;
  document.setNodeProps([n.id], { config: { ...config.value, ...patch } });
}

function close() {
  emit('close');
}

function onOverlayClick(e: MouseEvent) {
  if (e.target === e.currentTarget) close();
}

function onKeydown(e: KeyboardEvent) {
  if (e.code === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    close();
  }
}

/* ---------- 拖拽移动（2026-10-07 chenweihua） ---------- */
const isDragging = ref(false);
const dragOffset = ref({ x: 0, y: 0 });
const dialogPos = ref({ x: 0, y: 0 });

const dialogStyle = computed(() => ({
  transform: `translate(${dialogPos.value.x}px, ${dialogPos.value.y}px)`
}));

function startDrag(e: MouseEvent) {
  const target = e.target as HTMLElement;
  if (target.closest('.biz-dialog__tab') || target.closest('.biz-dialog__close')) return;
  isDragging.value = true;
  dragOffset.value = { x: e.clientX - dialogPos.value.x, y: e.clientY - dialogPos.value.y };
  window.document.addEventListener('mousemove', onDragMove);
  window.document.addEventListener('mouseup', onDragEnd);
}

function onDragMove(e: MouseEvent) {
  if (!isDragging.value) return;
  dialogPos.value = { x: e.clientX - dragOffset.value.x, y: e.clientY - dragOffset.value.y };
}

function onDragEnd() {
  isDragging.value = false;
  window.document.removeEventListener('mousemove', onDragMove);
  window.document.removeEventListener('mouseup', onDragEnd);
}
</script>

<template>
  <Teleport to="body">
    <div
      class="studio-cheat-sheet"
      :data-theme="resolvedTheme"
      role="presentation"
      @click="onOverlayClick"
      @keydown="onKeydown"
    >
      <div
        ref="panelRef"
        class="studio-cheat-sheet__panel biz-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="业务容器设置"
        :style="dialogStyle"
        @click.stop
      >
        <header class="biz-dialog__header" @mousedown="startDrag">
          <div class="biz-dialog__tabs" @mousedown.stop>
            <button
              type="button"
              class="biz-dialog__tab"
              :class="{ 'is-active': activeTab === 'settings' }"
              @click="activeTab = 'settings'"
            >
              设置
            </button>
            <button
              type="button"
              class="biz-dialog__tab"
              :class="{ 'is-active': activeTab === 'title' }"
              @click="activeTab = 'title'"
            >
              标题
            </button>
          </div>
          <button type="button" class="biz-dialog__close" aria-label="关闭" @mousedown.stop @click="close">✕</button>
        </header>
        <div class="biz-dialog__body">
          <div v-show="activeTab === 'settings'" class="biz-dialog__scroll biz-dialog--grid">
            <BizSpecificPanel />
          </div>
          <div v-show="activeTab === 'title'" class="biz-dialog__scroll biz-dialog--grid">
            <TitleConfigBlock :config="config" @commit="commit" />
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.biz-dialog {
  width: min(860px, 94vw);
  height: min(680px, 90vh);
  padding: 0;
}

.biz-dialog__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  padding: 0 8px 0 16px;
  border-bottom: 1px solid var(--st-border-strong);
  cursor: grab;
  user-select: none;
}

.biz-dialog__header:active {
  cursor: grabbing;
}

.biz-dialog__tabs {
  display: flex;
  align-self: stretch;
  gap: 20px;
}

.biz-dialog__tab {
  position: relative;
  padding: 0 2px;
  font-size: 14px;
  color: var(--st-text-2);
  background: none;
  border: none;
  cursor: pointer;
  outline: none;
}

.biz-dialog__tab:hover {
  color: var(--st-text-1);
}

.biz-dialog__tab.is-active {
  color: var(--st-text-1);
  font-weight: 600;
}

.biz-dialog__tab.is-active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: var(--st-accent);
}

.biz-dialog__close {
  padding: 10px;
  font-size: 14px;
  line-height: 1;
  color: var(--st-text-2);
  background: none;
  border: none;
  cursor: pointer;
  outline: none;
}

.biz-dialog__close:hover {
  color: var(--st-text-1);
}

.biz-dialog__body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.biz-dialog__scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px 16px 20px;
}

/* ---------- 一行三列网格布局（2026-10-07 chenweihua） ---------- */
.biz-dialog--grid :deep(.bcfg-block),
.biz-dialog--grid :deep(.studio-biz-panel) {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  align-content: start;
}

.biz-dialog--grid :deep(.bcfg-block__title),
.biz-dialog--grid :deep(.studio-biz-panel__title) {
  grid-column: 1 / -1;
  margin: 0;
}

.biz-dialog--grid :deep(.bcfg-field),
.biz-dialog--grid :deep(.studio-biz-panel__field) {
  margin-bottom: 0;
  min-width: 0;
}

.biz-dialog--grid :deep(.bcfg-field) > .bcfg-label:first-child,
.biz-dialog--grid :deep(.studio-biz-panel__label) {
  margin-bottom: 4px;
}

/* 占满三列的字段（内部含多个子控件或需要全宽展示） */
.biz-dialog--grid :deep(.bcfg-field--full) {
  grid-column: 1 / -1;
}
</style>
