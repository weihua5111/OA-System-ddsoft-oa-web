<script lang="ts" setup>
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { WarningFilled } from '@element-plus/icons-vue';
import Draggable from 'vuedraggable';
import useHandleTemplate from '@/views/design/hooks/useHandleTemplate';
import useLoadTemplates from '@/views/design/hooks/useLoadTemplates';
import useI18n from '@/views/design/hooks/useI18n';
import { contextMenusThumbnails } from '@/views/design/configs/contextMenu';
import { useKeyboardStore, useMainStore, useTemplatesStore } from '@/views/design/store';
import type { ContextMenu } from '@/views/design/components/Contextmenu/types';
import { fillDigit } from '@/views/design/utils/common/common';
import ThumbnailTemplate from './components/Template.vue';

const mainStore = useMainStore();
const templatesStore = useTemplatesStore();
const keyboardStore = useKeyboardStore();
const { t } = useI18n();
const { templatesLoadLimit } = useLoadTemplates();
const { templates, templateIndex, serverDataLoaded } = storeToRefs(templatesStore);
const { selectedTemplatesIndex: _selectedTemplatesIndex, thumbnailsFocus } = storeToRefs(mainStore);
const { ctrlKeyState, shiftKeyState } = storeToRefs(keyboardStore);
const { createTemplate, deleteTemplate, sortTemplates, cutTemplate, pasteTemplate } = useHandleTemplate();

const selectedTemplatesIndex = computed(() => [..._selectedTemplatesIndex.value, templateIndex.value]);
const menuRef = ref();
const menuPopoverRef = ref();

// 20260109-陈伟华-重新加载后台数据
const retryLoad = async () => {
  await templatesStore.loadFromServer(true); // 强制重新加载
  if (templatesStore.serverDataLoaded) {
    await templatesStore.renderTemplate();
  }
};
const contextmenusThumbnailItem = (): ContextMenu[] => {
  return [
    {
      text: '剪切',
      subText: 'Ctrl + X',
      handler: cutTemplate
    },
    {
      text: '复制',
      subText: 'Ctrl + C'
      // handler: copySlide,
    },
    {
      text: '粘贴',
      subText: 'Ctrl + V',
      handler: pasteTemplate
    },
    {
      text: '全选',
      subText: 'Ctrl + A'
      // handler: selectAllSlide,
    },
    { divider: true },
    {
      text: '新建页面',
      subText: 'Enter',
      handler: createTemplate
    },
    {
      text: '复制页面',
      subText: 'Ctrl + D'
      // handler: copyAndPasteSlide,
    },
    {
      text: '删除页面',
      subText: 'Delete',
      handler: () => deleteTemplate()
    },
    { divider: true },
    {
      text: '从当前预览',
      subText: 'Shift + F5'
      // handler: enterScreening,
    }
  ];
};

// 设置缩略图工具栏聚焦状态（只有聚焦状态下，该部分的快捷键才能生效）
const setThumbnailsFocus = (focus: boolean) => {
  if (thumbnailsFocus.value === focus) return;
  mainStore.setThumbnailsFocus(focus);

  if (!focus) mainStore.updateSelectedTemplatesIndex([]);
};

// 拖拽调整页面顺序后进行数据的同步
const handleDragEnd = (eventData: { newIndex: number; oldIndex: number }) => {
  const { newIndex, oldIndex } = eventData;
  sortTemplates(newIndex, oldIndex);
};

// 点击缩略图
const handleClickTemplateThumbnail = (e: MouseEvent, index: number) => {
  const isMultiSelected = selectedTemplatesIndex.value.length > 1;

  if (isMultiSelected && selectedTemplatesIndex.value.includes(index) && e.button !== 0) return;

  // 按住Ctrl键，点击选中页面，再次点击已选中的页面则取消选中
  if (ctrlKeyState.value) {
    if (templateIndex.value === index) {
      if (!isMultiSelected) return;

      // const newSelectedSlidesIndex = selectedSlidesIndex.value.filter(item => item !== index)
      // mainStore.updateSelectedSlidesIndex(newSelectedSlidesIndex)
      // changeSlideIndex(selectedSlidesIndex.value[0])
    } else if (selectedTemplatesIndex.value.includes(index)) {
      const newSelectedSlidesIndex = selectedTemplatesIndex.value.filter(item => item !== index);
      // mainStore.updateSelectedSlidesIndex(newSelectedSlidesIndex)
    } else {
      const newSelectedSlidesIndex = [...selectedTemplatesIndex.value, index];
      // mainStore.updateSelectedSlidesIndex(newSelectedSlidesIndex)
      // changeSlideIndex(index)
    }
  }
  // 按住Shift键，选择范围内的全部页面
  else if (shiftKeyState.value) {
    if (templateIndex.value === index && !isMultiSelected) return;

    let minIndex = Math.min(...selectedTemplatesIndex.value);
    let maxIndex = index;

    if (index < minIndex) {
      maxIndex = Math.max(...selectedTemplatesIndex.value);
      minIndex = index;
    }

    const newSelectedSlidesIndex = [];
    for (let i = minIndex; i <= maxIndex; i++) newSelectedSlidesIndex.push(i);
    // mainStore.updateSelectedSlidesIndex(newSelectedSlidesIndex)
    // changeSlideIndex(index)
  }
  // 正常切换页面
  else {
    mainStore.updateSelectedTemplatesIndex([]);
    changeSlideIndex(index);
  }
};

// 切换页面
const changeSlideIndex = async (index: number) => {
  if (templateIndex.value === index) return;
  templatesStore.setTemplateIndex(index);
  await templatesStore.renderTemplate();
};
</script>

<template>
  <div
    v-click-outside="() => setThumbnailsFocus(false)"
    v-design-contextmenu="contextMenusThumbnails"
    @mousedown="() => setThumbnailsFocus(true)"
  >
    <ElRow class="thumb-handle items-center">
      <ElCol :span="12" class="flex justify-center text-[16px]">
        <div>
          <ElButton ref="menuRef" text>文件</ElButton>
          <HomePopover :menu-ref="menuRef" :menu-popover-ref="menuPopoverRef" />
        </div>
      </ElCol>
    </ElRow>

    <!-- 20260109-陈伟华-后台数据加载失败时显示空状态提示 -->
    <div v-if="!serverDataLoaded" class="empty-state">
      <ElIcon :size="48" color="#909399"><WarningFilled /></ElIcon>
      <p class="empty-title">后台服务连接失败</p>
      <p class="empty-desc">无法加载页面数据，请检查后台服务是否正常运行</p>
      <ElButton type="primary" @click="retryLoad">重新连接</ElButton>
    </div>

    <!-- 正常显示页面列表 -->
    <Draggable
      v-else
      class="thumb-content"
      :model-value="templates"
      :animation="300"
      :scroll="true"
      :scroll-sensitivity="50"
      :set-data="null"
      item-key="id"
      @end="handleDragEnd"
    >
      <template #item="{ element, index }">
        <div
          v-design-contextmenu="contextmenusThumbnailItem"
          class="thumbnail-item"
          :class="{
            active: templateIndex === index,
            selected: selectedTemplatesIndex.includes(index)
          }"
          @mousedown="($event: MouseEvent) => handleClickTemplateThumbnail($event, index)"
        >
          <div class="label" :class="{ 'offset-left': index >= 99 }">{{ fillDigit(index + 1, 2) }}</div>
          <ThumbnailTemplate class="thumbnail" :template="element" :size="120" :visible="index < templatesLoadLimit" />
        </div>
      </template>
    </Draggable>

    <div v-if="serverDataLoaded" class="thumb-number">
      {{ t('message.pages') }}{{ templateIndex + 1 }} / {{ templates.length }}
    </div>
  </div>
</template>

<style lang="scss" scoped>
.thumb-handle {
  height: $headerHeight;
  font-size: 12px;
  display: flex;
  flex-shrink: 0;
  border-bottom: 1px solid $borderColor;

  .btn {
    flex: 1;
    display: flex;
    justify-content: center;
    align-items: center;

    &:hover {
      background-color: $lightGray;
    }
  }
  .select-btn {
    width: 30px;
    display: flex;
    justify-content: center;
    align-items: center;
    border-left: 1px solid $borderColor;

    &:hover {
      background-color: $lightGray;
    }
  }

  .icon {
    margin-right: 3px;
    font-size: 14px;
  }
}
.thumb-content {
  padding: 5px 0;
  flex: 1;
  overflow: auto;
  border-left: 1px solid $borderColor;
}
.thumbnail-item {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 5px 0;

  .thumbnail {
    outline: 1px solid rgba($color: $themeColor, $alpha: 0.15);
  }

  &.active {
    .label {
      color: $themeColor;
    }
    .thumbnail {
      outline-color: $themeColor;
    }
  }
  &.selected {
    .thumbnail {
      outline-color: $themeColor;
    }
  }
}
.label {
  font-size: 12px;
  color: #999;
  width: 20px;
  cursor: grab;

  &.offset-left {
    position: relative;
    left: -4px;
  }

  &:active {
    cursor: grabbing;
  }
}
.thumb-number {
  height: 0;
  font-size: 12px;
  border-top: 1px solid $borderColor;
  line-height: 40px;
  text-align: center;
  color: #666;
}

// 20260109-陈伟华-空状态样式
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  text-align: center;
  color: #909399;

  .empty-title {
    margin: 16px 0 8px;
    font-size: 16px;
    font-weight: 500;
    color: #606266;
  }

  .empty-desc {
    margin: 0 0 20px;
    font-size: 13px;
    color: #909399;
    line-height: 1.5;
  }
}
</style>
