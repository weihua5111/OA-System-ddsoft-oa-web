<script lang="ts" setup>
import type { LinePoolItem } from '@/views/design/configs/lines';
import { PathLineLibs } from '@/views/design/configs/lines';

const emit = defineEmits<{
  (event: 'select', payload: LinePoolItem): void;
}>();

const selectLine = (line: LinePoolItem) => {
  emit('select', line);
};

const handleDragStart = (e: DragEvent, line: LinePoolItem) => {
  if (!e.dataTransfer) return;
  // 保存线条数据到拖拽事件  e.dataTransfer.effectAllowed = 'copy'
  e.dataTransfer.setData(
    'application/json',
    JSON.stringify({
      type: 'line',
      data: line
    })
  );
};
</script>

<template>
  <div class="line-pool">
    <div v-for="(item, i) in PathLineLibs" :key="item.type" class="category">
      <div class="category-name">{{ item.type }}</div>
      <div class="line-list">
        <div v-for="(line, j) in item.children" :key="j" class="line-item">
          <div
            class="line-content"
            role="button"
            tabindex="0"
            draggable="true"
            @click="selectLine(line)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            @dragstart="e => handleDragStart(e, line)"
          >
            <svg overflow="visible" width="20" height="20">
              <defs>
                <LinePointMarker
                  v-if="line.points[0]"
                  :id="`preset-line-${i}-${j}`"
                  class="line-marker"
                  position="start"
                  :type="line.points[0]"
                  color="currentColor"
                  :base-size="2"
                />
                <LinePointMarker
                  v-if="line.points[1]"
                  :id="`preset-line-${i}-${j}`"
                  class="line-marker"
                  position="end"
                  :type="line.points[1]"
                  color="currentColor"
                  :base-size="2"
                />
              </defs>
              <path
                class="line-path"
                :d="line.path"
                stroke="currentColor"
                fill="none"
                stroke-width="2"
                :stroke-dasharray="line.style === 'solid' ? '0, 0' : '4, 1'"
                :marker-start="line.points[0] ? `url(#${`preset-line-${i}-${j}`}-${line.points[0]}-start)` : ''"
                :marker-end="line.points[1] ? `url(#${`preset-line-${i}-${j}`}-${line.points[1]}-end)` : ''"
              ></path>
            </svg>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.line-pool {
  width: 100%;
  margin-bottom: -12px;
  margin-right: -12px;
  padding-right: 12px;
}
.category-name {
  width: 100%;
  font-size: 13px;
  margin-bottom: 10px;
  border-left: 4px solid #aaa;
  background-color: #eee;
  padding: 2px 0 2px 10px;
}
.line-list {
  @include flex-grid-layout();

  margin-bottom: 10px;
}
.line-item {
  @include flex-grid-layout-children(5, 19%);

  height: 0;
  padding-bottom: 19%;
  flex-shrink: 0;
  position: relative;
  cursor: pointer;
}
.line-content {
  @include absolute-0();

  display: flex;
  justify-content: center;
  align-items: center;
  color: #999;

  &:hover {
    color: $themeColor;
  }

  svg:not(:root) {
    overflow: visible;
  }
}
</style>
