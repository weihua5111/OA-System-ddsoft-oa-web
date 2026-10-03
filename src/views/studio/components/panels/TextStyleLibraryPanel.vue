<script setup lang="ts">
/**
 * 资产「样式」：项目级命名文本样式 CRUD + 应用到选中文本节点。
 *
 * 依赖：stores/document、selection、core/text/styles
 * 被依赖：AssetsPanel
 * 20260923-chenweihua（P3-T39-02）
 */

import { computed } from 'vue';
import { useDocumentStore, useSelectionStore } from '../../stores';

const props = withDefaults(
  defineProps<{
    keyword?: string;
  }>(),
  { keyword: '' }
);

defineOptions({ name: 'StudioTextStyleLibraryPanel' });

const document = useDocumentStore();
const selection = useSelectionStore();

const TEXTUAL = new Set(['text', 'textBoard', 'button', 'badge', 'tag', 'sticky', 'comment']);

const styles = computed(() => {
  const kw = props.keyword.trim().toLowerCase();
  const all = document.textStyles();
  if (!kw) return all;
  return all.filter(s => s.name.toLowerCase().includes(kw) || s.id.toLowerCase().includes(kw));
});

const selectedTextIds = computed(() => {
  const map = document.componentById;
  const out: string[] = [];
  for (const id of selection.selectedIds) {
    const n = map.get(id);
    if (!n) continue;
    if (TEXTUAL.has(n.type) || n.type.startsWith('shape')) out.push(id);
  }
  return out;
});

function previewCss(style: {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  fontStyle?: string;
  color?: string;
}): Record<string, string> {
  return {
    fontFamily: style.fontFamily ?? 'system-ui, sans-serif',
    fontSize: `${Math.min(18, style.fontSize ?? 14)}px`,
    fontWeight: String(style.fontWeight ?? 400),
    fontStyle: style.fontStyle ?? 'normal',
    color: style.color ?? '#1e1e1e'
  };
}

function onRename(styleId: string, event: Event) {
  document.renameTextStyle(styleId, (event.target as HTMLInputElement).value);
}

function onApply(styleId: string) {
  if (selectedTextIds.value.length === 0) return;
  document.applyTextStyle(selectedTextIds.value, styleId);
}

function onCreate() {
  if (selectedTextIds.value.length === 0) return;
  document.createTextStyleFromNodes(selectedTextIds.value);
}

function onRemove(styleId: string) {
  document.removeTextStyle(styleId);
}
</script>

<template>
  <div class="studio-text-style-lib">
    <div class="studio-btn-row">
      <button
        type="button"
        class="studio-chip"
        :disabled="selectedTextIds.length === 0"
        title="用当前选中文本的外观新建样式"
        @click="onCreate"
      >
        + 从选中创建
      </button>
    </div>
    <p v-if="styles.length === 0" class="studio-panel__empty">
      {{ props.keyword.trim() ? '没有匹配的文本样式' : '还没有文本样式。选中文本后点「从选中创建」。' }}
    </p>
    <div
      v-for="item in styles"
      :key="item.id"
      class="studio-lib__row studio-text-style-lib__row"
      :class="{
        'is-active': selectedTextIds.some(id => document.componentById.get(id)?.props?.textStyleId === item.id)
      }"
    >
      <span class="studio-text-style-lib__preview" :style="previewCss(item.style)">Ag</span>
      <input
        class="studio-input studio-text-style-lib__name"
        type="text"
        :value="item.name"
        :title="item.name"
        @change="onRename(item.id, $event)"
      />
      <button type="button" class="studio-chip" :disabled="selectedTextIds.length === 0" @click="onApply(item.id)">
        应用
      </button>
      <button type="button" class="studio-chip" title="删除文本样式" @click="onRemove(item.id)">×</button>
    </div>
  </div>
</template>

<style scoped>
.studio-text-style-lib {
  min-height: 0;
}

.studio-text-style-lib__row {
  display: flex;
  gap: 6px;
  align-items: center;
  margin-top: 6px;
}

.studio-text-style-lib__row.is-active {
  outline: 1px solid var(--st-accent, #2563eb);
  border-radius: 4px;
}

.studio-text-style-lib__preview {
  flex: none;
  width: 28px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--st-border);
  border-radius: 4px;
  overflow: hidden;
  line-height: 1;
}

.studio-text-style-lib__name {
  flex: 1;
  min-width: 0;
}
</style>
