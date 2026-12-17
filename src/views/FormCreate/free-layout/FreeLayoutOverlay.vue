<script setup lang="ts">
/**
 * 20261215-chenweihua：自由布局的覆盖层。
 * 只画「选中框 / 缩放手柄 / 吸附参考线 / 对齐工具条」，不接管画布本身的指针事件
 * （pointer-events: none），手柄与工具条单独打开。
 */
import { computed } from 'vue';
import type { GuideLine } from '@/views/studio/types/geometry';
import type { AlignMode, DistributeAxis } from '@/views/studio/core/arrange';
import type { OverlayItem } from './useFreeLayout';

const props = defineProps<{
  items: OverlayItem[];
  guides: GuideLine[];
  readout: string;
  dragging: boolean;
}>();

const emit = defineEmits<{
  (e: 'resize', side: string, event: PointerEvent): void;
  (e: 'align', mode: AlignMode): void;
  (e: 'distribute', axis: DistributeAxis): void;
}>();

const HANDLES = ['top-left', 'top', 'top-right', 'right', 'bottom-right', 'bottom', 'bottom-left', 'left'];

const selectedItems = computed(() => props.items.filter(item => item.selected));
const single = computed(() => (selectedItems.value.length === 1 ? selectedItems.value[0] : null));

const alignButtons: { mode: AlignMode; label: string }[] = [
  { mode: 'left', label: '左对齐' },
  { mode: 'hcenter', label: '水平居中' },
  { mode: 'right', label: '右对齐' },
  { mode: 'top', label: '顶对齐' },
  { mode: 'vcenter', label: '垂直居中' },
  { mode: 'bottom', label: '底对齐' }
];

function guideStyle(line: GuideLine) {
  if (line.axis === 'x') {
    return {
      left: `${line.pos}px`,
      top: `${line.from}px`,
      width: '1px',
      height: `${Math.max(1, line.to - line.from)}px`
    };
  }
  return {
    top: `${line.pos}px`,
    left: `${line.from}px`,
    height: '1px',
    width: `${Math.max(1, line.to - line.from)}px`
  };
}

function boxStyle(item: OverlayItem) {
  return {
    left: `${item.x}px`,
    top: `${item.y}px`,
    width: `${item.w}px`,
    height: `${item.h}px`
  };
}

function toolbarStyle(item: OverlayItem) {
  const top = item.y + item.h + 8;
  return { left: `${Math.max(0, item.x)}px`, top: `${top}px` };
}
</script>

<template>
  <div class="fc-free-overlay" :class="{ 'is-dragging': dragging }">
    <div
      v-for="(line, index) in guides"
      :key="`g-${index}`"
      class="fc-free-guide"
      :class="line.kind === 'center' ? 'is-center' : 'is-edge'"
      :style="guideStyle(line)"
    ></div>

    <div v-for="item in selectedItems" :key="item.id" class="fc-free-box" :style="boxStyle(item)">
      <template v-if="single && single.id === item.id">
        <span
          v-for="side in HANDLES"
          :key="side"
          class="fc-free-handle"
          :class="`is-${side}`"
          :data-side="side"
          @pointerdown="emit('resize', side, $event)"
        ></span>
      </template>
    </div>

    <div v-if="single && readout" class="fc-free-readout" :style="toolbarStyle(single)">{{ readout }}</div>

    <div v-if="selectedItems.length > 1" class="fc-free-toolbar" :style="toolbarStyle(selectedItems[0])">
      <button v-for="button in alignButtons" :key="button.mode" type="button" @click="emit('align', button.mode)">
        {{ button.label }}
      </button>
      <span class="fc-free-split"></span>
      <button type="button" @click="emit('distribute', 'horizontal')">水平等距</button>
      <button type="button" @click="emit('distribute', 'vertical')">垂直等距</button>
    </div>
  </div>
</template>

<style scoped>
.fc-free-overlay {
  position: absolute;
  inset: 0;
  z-index: 1900;
  pointer-events: none;
}

.fc-free-guide {
  position: absolute;
  background: #ff4d6a;
}

.fc-free-guide.is-center {
  background: #2e73ff;
}

.fc-free-box {
  position: absolute;
  border: 1px solid #2e73ff;
  box-sizing: border-box;
}

.fc-free-handle {
  position: absolute;
  width: 8px;
  height: 8px;
  background: #fff;
  border: 1px solid #2e73ff;
  border-radius: 2px;
  pointer-events: auto;
}

.fc-free-handle.is-top-left {
  top: -5px;
  left: -5px;
  cursor: nwse-resize;
}

.fc-free-handle.is-top {
  top: -5px;
  left: calc(50% - 4px);
  cursor: ns-resize;
}

.fc-free-handle.is-top-right {
  top: -5px;
  right: -5px;
  cursor: nesw-resize;
}

.fc-free-handle.is-right {
  top: calc(50% - 4px);
  right: -5px;
  cursor: ew-resize;
}

.fc-free-handle.is-bottom-right {
  bottom: -5px;
  right: -5px;
  cursor: nwse-resize;
}

.fc-free-handle.is-bottom {
  bottom: -5px;
  left: calc(50% - 4px);
  cursor: ns-resize;
}

.fc-free-handle.is-bottom-left {
  bottom: -5px;
  left: -5px;
  cursor: nesw-resize;
}

.fc-free-handle.is-left {
  top: calc(50% - 4px);
  left: -5px;
  cursor: ew-resize;
}

.fc-free-readout {
  position: absolute;
  padding: 2px 6px;
  font-size: 12px;
  line-height: 16px;
  color: #fff;
  background: #2e73ff;
  border-radius: 2px;
  white-space: nowrap;
}

.fc-free-toolbar {
  position: absolute;
  display: flex;
  gap: 4px;
  align-items: center;
  padding: 4px;
  background: #fff;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  box-shadow: 0 4px 12px rgb(0 0 0 / 12%);
  pointer-events: auto;
}

.fc-free-toolbar button {
  padding: 2px 6px;
  font-size: 12px;
  color: #303133;
  background: #f5f7fa;
  border: 1px solid #e4e7ed;
  border-radius: 2px;
  cursor: pointer;
}

.fc-free-toolbar button:hover {
  color: #2e73ff;
  border-color: #2e73ff;
}

.fc-free-split {
  width: 1px;
  height: 14px;
  background: #dcdfe6;
}
</style>
