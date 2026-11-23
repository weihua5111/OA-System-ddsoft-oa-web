<script lang="ts" setup>
import { PathShapeLibs } from '@/views/design/configs/shape';
import type { PathPoolItem } from '@/views/design/types/elements';
const emit = defineEmits<{
  (event: 'select', payload: PathPoolItem): void;
}>();

const selectShape = (path: PathPoolItem) => {
  emit('select', path);
};

const handleDragStart = (e: DragEvent, shape: PathPoolItem) => {
  if (!e.dataTransfer) return;
  // 保存形状数据到拖拽事件  e.dataTransfer.effectAllowed = 'copy'
  e.dataTransfer.setData(
    'application/json',
    JSON.stringify({
      type: 'path',
      data: shape
    })
  );
};
</script>

<template>
  <div class="shape-pool">
    <div v-for="item in PathShapeLibs" :key="item.type" class="category">
      <div class="category-name">{{ item.type }}</div>
      <div class="shape-list">
        <div v-for="shape in item.children" :key="shape.path" class="shape-item">
          <div
            class="shape-content"
            role="button"
            tabindex="0"
            draggable="true"
            @click="selectShape(shape)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            @dragstart="e => handleDragStart(e, shape)"
          >
            <svg overflow="visible" width="20" height="20">
              <g
                :transform="`scale(${20 / shape.viewBox[0]}, ${20 / shape.viewBox[1]}) translate(0,0) matrix(1,0,0,1,0,0)`"
              >
                <path
                  class="shape-path"
                  :class="{ outlined: shape.outlined }"
                  vector-effect="non-scaling-stroke"
                  stroke-linecap="butt"
                  stroke-miterlimit="8"
                  :fill="shape.outlined ? '#999' : 'transparent'"
                  :stroke="shape.outlined ? 'transparent' : '#999'"
                  stroke-width="2"
                  :d="shape.path"
                ></path>
              </g>
            </svg>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.shape-pool {
  width: 100%;
  margin-top: -12px;
  margin-bottom: -12px;
  margin-right: -12px;
  padding-right: 12px;
  padding-top: 12px;
}
.category-name {
  width: 100%;
  font-size: 13px;
  margin-bottom: 10px;
  border-left: 4px solid #aaa;
  background-color: #eee;
  padding: 2px 0 2px 10px;
}
.shape-list {
  @include flex-grid-layout();
  margin-bottom: 10px;
}
.shape-item {
  @include flex-grid-layout-children(5, 19%);
  height: 0;
  padding-bottom: 19%;
  flex-shrink: 0;
  position: relative;
  cursor: pointer;
}
.shape-content {
  @include absolute-0();

  display: flex;
  justify-content: center;
  align-items: center;

  &:hover .shape-path {
    &:not(.outlined) {
      stroke: $themeColor;
    }
    &.outlined {
      fill: $themeColor;
    }
  }

  svg:not(:root) {
    overflow: visible;
  }
}
.title {
  height: 28px;
  line-height: 28px;
  background-color: #ededed;
  margin-bottom: 12px;
  padding: 0 14px;
  font-size: 12px;
  // display: flex;
  text-align: center;
  justify-content: space-between;
  user-select: none;

  .center {
    cursor: pointer;

    &:hover {
      color: $themeColor;
    }
  }
}
</style>
