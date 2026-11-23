<script lang="ts" setup>
import type { PropType } from 'vue';
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import type { FabricImage, FabricObject, Group } from 'fabric';
import useHandleElement from '@/views/design/hooks/useHandleElement';
import { useMainStore, useTemplatesStore } from '@/views/design/store';
import type { TextboxElement } from '@/views/design/types/canvas';
import { ElementNames } from '@/views/design/types/elements';
import { WorkSpaceDrawType } from '@/views/design/configs/canvas';

const props = defineProps({
  element: {
    type: Object as PropType<FabricObject>,
    required: true
  },
  index: {
    type: Number,
    default: 0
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
  checkElement,
  maskElement
} = useHandleElement();

const mainStore = useMainStore();
const templatesStore = useTemplatesStore();
const { canvasObject, handleElementId } = storeToRefs(mainStore);
const { currentTemplate } = storeToRefs(templatesStore);
const handleElement = computed(() => canvasObject.value as FabricObject);

// 2026-09-14 chenweihua：补上 ref 导入，保留 inputRef（勿因漏 import 直接删掉字段）
const inputRef = ref<HTMLInputElement | undefined>();

const dbclickElement = (eid: string) => {
  handleElementId.value = eid;
};

const blurElement = () => {
  handleElementId.value = '';
};
</script>

<template>
  <div class="layer-content">
    <div
      class="element-content"
      :class="handleElement && handleElement.id === element.id ? 'layer-active' : ''"
      role="button"
      tabindex="0"
      @click.stop="selectElement(element.id)"
      @mousemove.stop="mouseoverElement(element.id)"
      @mouseleave.stop="mouseleaveElement(element.id)"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <div class="element-info">
        <IconPreviewOpen v-if="element.visible" class="common-icon" @click.stop="visibleElement(element.id)" />
        <IconPreviewClose v-else class="common-icon" @click.stop="visibleElement(element.id)" />
        <span v-if="index" class="common-span" />
        <div v-if="element.type.toLowerCase() === ElementNames.GROUP">
          <IconDownOne
            v-if="(element as Group).isShow"
            class="common-icon text-[20px]"
            @click.stop="showElement(element.id)"
          />
          <IconRightOne v-else class="common-icon text-[20px]" @click.stop="showElement(element.id)" />
        </div>
        <div class="element-type">{{ element.type }}</div>
        <i
          v-if="(element as FabricImage).mask"
          class="icon-font iconfont icon-mask"
          @click.stop="maskElement(element.id)"
        />
        <span v-else class="icon-span" />
        <div v-if="(element as FabricImage).mask" class="mask-image">
          <img :src="(element as FabricImage).mask?.src" alt="" />
        </div>
        <div v-if="element.type === ElementNames.TEXTBOX || element.type === ElementNames.TEXT" class="element-text">
          {{ (element as TextboxElement).text }}
        </div>
        <div class="element-layer">
          <ElInput
            v-if="element.id == handleElementId"
            v-model="element.layer"
            size="small"
            @blur="blurElement"
          ></ElInput>
          <p v-else @dblclick.stop="dbclickElement(element.id)">{{ element.layer ? element.layer : element.id }}</p>
        </div>
      </div>

      <div class="element-handler">
        <!-- 20260327-陈伟华-工作区不提供解锁功能：仅允许永久锁定 -->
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
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.layer-content {
  .element-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 35px;
    padding: 5px 2px;
    border: 1px solid $borderColor;
    border-radius: 2px;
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
  margin-left: 5px;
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
  margin-left: 3px;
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
.common-span {
  width: 24px;
}
.icon-font {
  cursor: pointer;
  border-radius: $borderRadius;
  &:not(.group-btn):hover {
    background-color: #f1f1f1;
  }
}
.icon-span {
  width: 16px;
}
.mask-image {
  height: 35px;
  padding: 3px 0;
  img {
    height: 100%;
    border: 1px solid $borderColor;
  }
}
</style>
