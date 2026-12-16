<script setup lang="ts">
/**
 * 20261215
 * 拖动 / 缩放手势中的实时坐标读数条。
 *
 * 为什么需要它：StylePanel 的「尺寸」「位置」两组默认收起（`v-if` 不渲染），
 * 字段实时回显只在这两组被展开时看得见；手势中在面板顶部给一条只读读数，
 * 不管分组开没开都能看到当前 X/Y/W/H。
 *
 * 只读 transient.dragPreview，不写任何 store；没有手势时整条不渲染（v-if 在模板里）。
 *
 * 依赖：stores/transient.ts、core/panelNumber.ts
 * 被依赖：components/panels/StylePanel.vue
 */

import { computed } from 'vue';
import { useTransientStore } from '../../stores';
import { formatPanelNumber } from '../../core/panelNumber';

defineOptions({ name: 'StudioDragLiveReadout' });

const transient = useTransientStore();

const preview = computed(() => transient.dragPreview);

const cells = computed(() => {
  const box = preview.value;
  if (!box) return [];
  return [
    { key: 'x', label: 'X', value: formatPanelNumber(box.left) },
    { key: 'y', label: 'Y', value: formatPanelNumber(box.top) },
    { key: 'w', label: 'W', value: formatPanelNumber(box.width) },
    { key: 'h', label: 'H', value: formatPanelNumber(box.height) }
  ];
});
</script>

<template>
  <div v-if="preview" class="studio-drag-live" aria-live="off">
    <span class="studio-drag-live__tag">实时</span>
    <span v-for="cell in cells" :key="cell.key" class="studio-drag-live__cell">
      <i>{{ cell.label }}</i>
      <b>{{ cell.value }}</b>
    </span>
  </div>
</template>

<style scoped>
.studio-drag-live {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
  margin-bottom: 6px;
  border-radius: 6px;
  background: var(--st-bg-hover, #f0f0f0);
  font-size: 12px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  user-select: none;
}

.studio-drag-live__tag {
  opacity: 0.6;
}

.studio-drag-live__cell i {
  font-style: normal;
  opacity: 0.6;
  margin-right: 3px;
}

.studio-drag-live__cell b {
  font-weight: 600;
}
</style>
