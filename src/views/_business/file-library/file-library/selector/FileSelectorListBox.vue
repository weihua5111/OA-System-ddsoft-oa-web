<script setup lang="ts">
/**
 * 文件选择器列表项组件
 * 从 旧tr 的 Vue 2 + Ant Design Vue 迁移到 soybean-master 的 Vue 3 + Naive UI + TypeScript
 */
import { computed } from 'vue';
import { NCheckbox } from 'naive-ui';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
import type { FileItem } from '@/types/api/file';
import type { FileSelectorListBoxEmits, FileSelectorListBoxProps } from './file-selector-types';

const props = withDefaults(defineProps<FileSelectorListBoxProps>(), {
  multiple: false
});

const emit = defineEmits<
  FileSelectorListBoxEmits & {
    /** 单选模式下点击文件（共享 emits 类型暂未声明，视图内局部补齐，运行时事件不变） */
    (e: 'fileClick', file: FileItem): void;
  }
>();

// 计算文件大小
const fileSize = computed(() => {
  if (props.file.fileType === 'dir') {
    return ' - ';
  }
  const size = props.file.fileSize;
  if (size > 1024 * 1024 * 1024) {
    return `${(size / (1024 * 1024 * 1024)).toFixed(2)}GB`;
  }
  if (size > 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(1)}MB`;
  }
  if (size > 1024) {
    return `${(size / 1024).toFixed(0)}KB`;
  }
  return `${size}B`;
});

// 检查是否选中
const checkStatus = computed(() => {
  return props.checkedList.some(item => item.id === props.file.id);
});

// 处理复选框变化
function handleChange() {
  if (props.multiple) {
    if (checkStatus.value) {
      const list = props.checkedList.filter(item => item.id !== props.file.id);
      emit('updateCheckedList', list);
    } else {
      emit('updateCheckedList', [...props.checkedList, props.file]);
    }
  } else {
    emit('fileClick', props.file);
  }
}

// 处理双击（进入文件夹）
function handleDblClick() {
  if (props.file.fileType === 'dir') {
    emit('getIntoFolder', props.file);
  }
}
</script>

<template>
  <div
    class="file-selector-list-box"
    :class="{ 'target-box': target?.id === file.id }"
    role="button"
    tabindex="0"
    @click.stop="handleChange"
    @dblclick.stop="handleDblClick"
    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
  >
    <!-- 复选框（仅文件显示，多选模式下） -->
    <NCheckbox v-if="file.fileType !== 'dir' && multiple" :checked="checkStatus" @click.stop @change="handleChange" />
    <span v-else class="checkbox-placeholder"></span>

    <!-- 文件图标 -->
    <img v-if="file.thumbnailPath" :src="`/api${file.thumbnailPath}`" class="file-pic" alt="" />
    <icon-ant-design-folder-filled v-else class="file-folder-icon" />

    <!-- 文件名 -->
    <span class="file-name" :title="file.fileShowName">
      {{ file.fileShowName }}
    </span>

    <!-- 文件ID -->
    <span class="file-id">{{ file.fileNum || '-' }}</span>

    <!-- 文件大小 -->
    <span class="file-size">{{ fileSize }}</span>

    <!-- 创建时间 -->
    <span class="file-date">{{ formatCellTime(file.createDate) }}</span>
  </div>
</template>

<style scoped lang="scss">
.file-selector-list-box {
  display: flex;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid var(--line-color);
  cursor: pointer;
  transition: background-color 0.2s;

  &:hover {
    background-color: var(--hover-bg-color);
  }

  &.target-box {
    background-color: rgb(var(--primary-color) / 0.06);
  }
}

.checkbox-placeholder {
  width: 15px;
  padding-left: 15px;
}

.file-pic {
  max-height: 20px;
  max-width: 32px;
  margin: 0 4px 0 12px;
  object-fit: contain;
}

.file-folder-icon {
  width: 32px;
  height: 20px;
  margin: 0 4px 0 12px;
  color: #faad14;
}

.file-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin: 0 8px;
}

.file-id {
  width: 80px;
  text-align: center;
  color: var(--text-3);
  font-size: 12px;
}

.file-size {
  width: 80px;
  text-align: center;
  color: var(--text-2);
  font-size: 12px;
}

.file-date {
  width: 150px;
  text-align: center;
  color: var(--text-3);
  font-size: 12px;
}
</style>
