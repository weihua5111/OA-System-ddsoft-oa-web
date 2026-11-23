<script lang="ts" setup>
import type { PropType } from 'vue';
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import type { Object as FabricObject, Group } from 'fabric';
import type { TextboxElement } from '@/views/design/types/canvas';
import { CanvasElement } from '@/views/design/types/canvas';
import { ElementNames } from '@/views/design/types/elements';
import { WorkSpaceDrawType } from '@/views/design/configs/canvas';
import { useMainStore } from '@/views/design/store';
import useHandleElement from '@/views/design/hooks/useHandleElement';

const props = defineProps({
  element: {
    type: Object as PropType<FabricObject>,
    required: true
  },
  index: {
    type: Number,
    required: true
  }
});

const {
  selectElement,
  visibleElement,
  lockElement,
  deleteElement,
  showElement,
  mouseoverElement,
  mouseleaveElement,
  checkElement
} = useHandleElement();

// //console.log('props:', props.element, 'id:', props.element.id, 'layerName:', props.element.layer)
const mainStore = useMainStore();
const { canvasObject } = storeToRefs(mainStore);

const handleElement = computed(() => canvasObject.value as FabricObject);
</script>

<template>
  <div class="layer-content">
    <div
      class="element-content"
      :class="handleElement && handleElement.id === element.id ? 'layer-active' : ''"
      :style="{ marginLeft: `${props.index * 10}px` }"
      role="button"
      tabindex="0"
      @click.stop="selectElement(element.id)"
      @mousemove.stop="mouseoverElement(element.id)"
      @mouseleave.stop="mouseleaveElement(element.id)"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <div class="element-info">
        <div v-if="element.type.toLowerCase() === ElementNames.GROUP">
          <ElTooltip placement="top" :hide-after="0" :content="(element as Group).isShow ? '收起' : '展开'">
            <IconExpandDownOne
              v-if="(element as Group).isShow"
              class="common-icon"
              @click.stop="showElement(element.id)"
            />
            <IconFoldUpOne v-else class="common-icon" @click.stop="showElement(element.id)" />
          </ElTooltip>
        </div>
        <ElTooltip v-else placement="top" :hide-after="0" content="拖拽">
          <IconApplicationMenu class="common-icon" />
        </ElTooltip>
        <div class="element-type">{{ element.type }}</div>
        <div v-if="element.type === ElementNames.TEXTBOX || element.type === ElementNames.TEXT" class="element-text">
          {{ (element as TextboxElement).text }}
        </div>
        <div v-if="element.layer" class="element-layer">{{ element.layer }}</div>
      </div>

      <div class="element-handler">
        <ElTooltip placement="top" :hide-after="0" :content="element.visible ? '隐藏' : '显示'">
          <IconPreviewOpen v-if="element.visible" class="common-icon" @click.stop="visibleElement(element.id, false)" />
          <IconPreviewClose v-else class="common-icon" @click.stop="visibleElement(element.id, true)" />
        </ElTooltip>
        <!-- 20260327-陈伟华-工作区（WorkSpaceDrawType）不提供解锁功能：仅允许永久锁定，由产品规格决定 -->
        <template v-if="element.id !== WorkSpaceDrawType">
          <ElTooltip
            placement="top"
            :hide-after="0"
            :content="element.lockMovementX && element.lockMovementY ? '解锁' : '锁定'"
          >
            <IconLock
              v-if="element.lockMovementX && element.lockMovementY"
              class="common-icon"
              @click.stop="lockElement(element.id, false)"
            />
            <IconUnlock v-else class="common-icon" @click.stop="lockElement(element.id, true)" />
          </ElTooltip>
        </template>
        <ElTooltip placement="top" :hide-after="0" content="删除">
          <IconDelete class="common-icon" @click.stop="deleteElement(element.id)" />
        </ElTooltip>
        <div
          v-if="
            element.type.toLowerCase() === ElementNames.TEXTBOX || element.type.toLowerCase() === ElementNames.ITEXT
          "
        >
          <ElTooltip
            placement="top"
            :hide-after="0"
            :content="(element as TextboxElement).editable ? '可编辑文字' : '不可编辑文字'"
          >
            <IconCheckOne
              v-if="(element as TextboxElement).editable"
              class="common-icon"
              @click.stop="checkElement(element.id)"
            />
            <IconRound v-else class="common-icon" @click.stop="checkElement(element.id)" />
          </ElTooltip>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.layout-search {
  margin: 0 auto;
  width: 68%;
  padding: 20px 10px 10px;
}
.layer-content {
  .element-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 30px;
    padding: 5px;
    border: 1px solid $borderColor;
    border-radius: 5px;
    margin-bottom: 5px;

    .element-info {
      display: flex;
      align-items: center;
    }

    .element-handler {
      display: flex;
    }

    &:not(.group-btn):hover {
      border: 1px solid $themeColor;
    }
  }
  .layer-active {
    border: 1px solid $themeColor;
  }
}
.element-type {
  width: 58px;
  margin-left: 10px;
  font-size: 12px;
}

.element-text {
  width: 50px;
  font-size: 12px;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.element-layer {
  width: 80px;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  &:hover {
    text-overflow: inherit;
    overflow: visible;
    white-space: pre-line;
  }
}
.common-icon {
  width: 24px;
  height: 24px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: $borderRadius;

  &:not(.group-btn):hover {
    background-color: #f1f1f1;
  }
}
</style>
