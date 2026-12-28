<script setup lang="ts">
/**
 * 左栏模板库：组件预设 + 页面模板（P1-T26-13）+ 白板模板（M12）。
 * 与素材同口径：可拖入画布；点击则视口居中插入并钳画布（不 fit zoom）。
 * 20260922-chenweihua；T28-08 白板钳画布。20260923-chenweihua
 */

import type { ObjectDirective } from 'vue';
import { useDocumentStore, useSelectionStore, useViewportStore } from '../../stores';
import { BOARD_TEMPLATES, type BoardTemplate } from '../../templates/catalog';
import { PAGE_TEMPLATES, type PageTemplate } from '../../templates/pageTemplates';
import { type UiComponentPreset, groupUiComponentPresets } from '../../templates/uiPresets';
import { nodesBounds, prepareTemplateAtViewCenter } from '../../templates/apply';
import { type TemplateSource, resolveTemplateBuild, templateInsertLabel } from '../../templates/resolve';
import { type PanelDragSource, type TemplateDragItem, usePanelDrag } from '../../composables/useDragFromPanel';
import type { ComponentSchema } from '../../types/schema';
import type { BlockLibraryItem } from '../../templates/blockLibrary';
import BlockTemplatePanel from './BlockTemplatePanel.vue';

defineOptions({ name: 'StudioTemplatePanel' });

const document = useDocumentStore();
const selection = useSelectionStore();
const viewport = useViewportStore();

/** 分组一次算完；预设表静态，无需响应式深追踪。20260922-chenweihua */
const uiGroups = groupUiComponentPresets();

/**
 * 只读页（本页被自己锁定 / 被他人占用 / 角色无写权限）不给起拖。
 * 画布侧在只读时不注册投放目标，若这里还放行，就会出现「拖得起、放不下、还不报错」，
 * 与点击插入时的「页面已锁定，无法操作，请先解锁。」提示互相矛盾。20261216-chenweihua
 */
const { bind, unbind } = usePanelDrag({ canDrag: () => !document.currentPageReadonly });

const vTemplateDrag: ObjectDirective<HTMLElement, PanelDragSource> = {
  mounted(el, binding) {
    bind(el, binding.value);
  },
  unmounted(el) {
    unbind(el);
  }
};

/** 声明式预览尺寸：不 build 探针，打开面板零分配。20260923-chenweihua */
const PREVIEW_BY_SOURCE: Record<TemplateSource, { width: number; height: number }> = {
  ui: { width: 160, height: 40 },
  page: { width: 200, height: 56 },
  board: { width: 220, height: 64 }
};

function makeDragSource(source: TemplateSource, id: string, label: string): PanelDragSource {
  const item: TemplateDragItem = {
    source,
    id,
    label,
    previewSize: PREVIEW_BY_SOURCE[source]
  };
  return { kind: 'template', item };
}

/** 静态目录 → 稳定拖源对象。20260923-chenweihua */
const uiDragById = new Map(
  uiGroups.flatMap(g => g.items.map(item => [item.id, makeDragSource('ui', item.id, item.label)] as const))
);
const pageDragById = new Map(
  PAGE_TEMPLATES.map(item => [item.id, makeDragSource('page', item.id, item.name)] as const)
);
const boardDragById = new Map(
  BOARD_TEMPLATES.map(item => [item.id, makeDragSource('board', item.id, item.name)] as const)
);

function canvasSize() {
  const canvas = document.currentCanvas;
  return {
    width: canvas?.width ?? document.doc?.width ?? 1920,
    height: canvas?.height ?? document.doc?.height ?? 1080
  };
}

function commitNodes(nodes: ComponentSchema[], label: string) {
  if (!document.currentPage || nodes.length === 0) return;
  // 超限整批拒绝：不选中、不跟视口
  if (!document.addComponents(nodes, label)) return;
  selection.set(nodes.map(n => n.id));
  // 仅平移确保可见，不改 zoom。20260923-chenweihua
  const box = nodesBounds(nodes.filter(n => n.type !== 'connector'));
  if (box) viewport.ensureWorldRectVisible(box);
}

function insertBySource(source: TemplateSource, id: string) {
  const build = resolveTemplateBuild(source, id);
  if (!build) return;
  commitNodes(
    prepareTemplateAtViewCenter(build, viewport.view, viewport.size, canvasSize()),
    templateInsertLabel(source)
  );
}

function insertUiPreset(preset: UiComponentPreset) {
  insertBySource('ui', preset.id);
}

function insertPage(template: PageTemplate) {
  insertBySource('page', template.id);
}

function insertBoard(template: BoardTemplate) {
  insertBySource('board', template.id);
}

/**
 * 20261227（STUDIO-AI-05-WP1）：Block 模板插入当前页。
 * 与既有 ui/page/board 模板共用 commitNodes（addComponents + 选中 + 视口平移），
 * 落点统一由 prepareTemplateAtViewCenter 计算（组中心对齐视口中心并钳画布）。
 */
function insertBlock(item: BlockLibraryItem) {
  commitNodes(prepareTemplateAtViewCenter(item.build, viewport.view, viewport.size, canvasSize()), '插入 Block 模板');
}
</script>

<template>
  <div class="studio-templates">
    <p class="studio-panel__hint">拖到画布放置；点击则插入到视口中心，可撤销。</p>

    <h4 class="studio-templates__section">组件预设</h4>
    <section v-for="group in uiGroups" :key="group.group" class="studio-templates__group">
      <div class="studio-templates__group-title">{{ group.label }}</div>
      <div class="studio-templates__chips">
        <button
          v-for="item in group.items"
          :key="item.id"
          v-template-drag="uiDragById.get(item.id)!"
          type="button"
          class="studio-chip studio-templates__chip"
          :title="item.desc"
          @click="insertUiPreset(item)"
        >
          <span :class="item.icon" class="studio-templates__chip-icon" />
          {{ item.label }}
        </button>
      </div>
    </section>

    <h4 class="studio-templates__section">页面模板</h4>
    <article
      v-for="item in PAGE_TEMPLATES"
      :key="item.id"
      v-template-drag="pageDragById.get(item.id)!"
      class="studio-template-card"
    >
      <div class="studio-template-card__body">
        <h4 class="studio-template-card__title">{{ item.name }}</h4>
        <p class="studio-template-card__desc">{{ item.desc }}</p>
      </div>
      <button type="button" class="studio-chip" @click.stop="insertPage(item)">插入</button>
    </article>

    <h4 class="studio-templates__section">Block 模板</h4>
    <BlockTemplatePanel @insert="insertBlock" />

    <h4 class="studio-templates__section">白板模板</h4>
    <article
      v-for="item in BOARD_TEMPLATES"
      :key="item.id"
      v-template-drag="boardDragById.get(item.id)!"
      class="studio-template-card"
    >
      <div class="studio-template-card__body">
        <h4 class="studio-template-card__title">{{ item.name }}</h4>
        <p class="studio-template-card__desc">{{ item.desc }}</p>
      </div>
      <button type="button" class="studio-chip" @click.stop="insertBoard(item)">插入</button>
    </article>
  </div>
</template>

<style scoped>
.studio-templates {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.studio-templates__section {
  margin: 8px 0 0;
  font-size: var(--st-font-size-xs);
  font-weight: 600;
  color: var(--st-text-2);
  letter-spacing: 0.02em;
}

.studio-templates__section:first-of-type {
  margin-top: 0;
}

.studio-templates__group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.studio-templates__group-title {
  font-size: var(--st-font-size-xs);
  color: var(--st-text-3);
}

.studio-templates__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.studio-templates__chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: grab;
}

.studio-templates__chip:active {
  cursor: grabbing;
}

.studio-templates__chip-icon {
  font-size: 12px;
}

.studio-template-card {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  background: var(--st-bg);
  border: 1px solid var(--st-border);
  border-radius: 8px;
  cursor: grab;
}

.studio-template-card:active {
  cursor: grabbing;
}

.studio-template-card__body {
  flex: 1 1 auto;
  min-width: 0;
}

.studio-template-card__title {
  margin: 0 0 4px;
  font-size: var(--st-font-size-sm);
  font-weight: 600;
  color: var(--st-text);
}

.studio-template-card__desc {
  margin: 0;
  font-size: var(--st-font-size-xs);
  line-height: 1.5;
  color: var(--st-text-3);
}
</style>
