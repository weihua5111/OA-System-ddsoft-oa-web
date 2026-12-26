<script setup lang="tsx">
/**
 * 迷你文件列表组件
 * 用于文件选择器等场景的紧凑型文件列表展示
 */
import { computed, ref } from 'vue';
import { NEmpty, NGrid, NGridItem, NIcon, NSpin } from 'naive-ui';
import type { FileItem } from '@/types/api/file';
import FileMini from './FileMini.vue';

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  multiple: false,
  cols: 6
});

const emit = defineEmits<{
  (e: 'select', file: FileItem): void;
  (e: 'open', file: FileItem): void;
  (e: 'enter', file: FileItem): void;
  (e: 'checkedChange', checkedList: FileItem[]): void;
}>();

defineOptions({
  name: 'FileMiniList'
});

interface Props {
  /** 文件列表 */
  files: FileItem[];
  /** 是否加载中 */
  loading?: boolean;
  /** 是否多选模式 */
  multiple?: boolean;
  /** 选中列表 */
  checkedList?: FileItem[];
  /** 网格列数 */
  cols?: number;
}

// 是否选中
function isChecked(file: FileItem): boolean {
  return props.checkedList?.some(f => f.id === file.id) || false;
}

// 点击文件
function handleClick(file: FileItem) {
  if (props.multiple) {
    // 多选模式
    const newList = [...(props.checkedList || [])];
    const index = newList.findIndex(f => f.id === file.id);

    if (index > -1) {
      newList.splice(index, 1);
    } else {
      newList.push(file);
    }

    emit('checkedChange', newList);
  } else {
    // 单选模式
    emit('select', file);
  }
}

// 双击打开
function handleDblClick(file: FileItem) {
  emit('open', file);
}

// 进入文件夹
function handleEnter(file: FileItem) {
  emit('enter', file);
}
</script>

<template>
  <div class="file-mini-list">
    <!-- 加载状态 -->
    <NSpin v-if="props.loading" class="loading-spin" />

    <!-- 空状态 -->
    <NEmpty v-else-if="props.files.length === 0" description="暂无文件" />

    <!-- 文件网格 -->
    <div v-else class="file-grid">
      <FileMini
        v-for="file in props.files"
        :key="file.id"
        :file="file"
        :checked="isChecked(file)"
        :disabled="(file as FileItem & { isDisabled?: boolean }).isDisabled"
        @click="handleClick(file)"
        @dblclick="handleDblClick(file)"
        @enter="handleEnter(file)"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.file-mini-list {
  width: 100%;
  min-height: 200px;
  padding: 8px;

  .loading-spin {
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 200px;
  }

  .file-grid {
    display: grid;
    grid-template-columns: repeat(v-bind(cols), 1fr);
    gap: 8px;
  }
}
</style>
