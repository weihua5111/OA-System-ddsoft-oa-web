<script setup lang="tsx">
/**
 * 迷你文件列表组件
 */
import { ref, computed } from 'vue';
import {
  NSpin,
  NEmpty,
  NButton,
  NIcon,
  NCheckbox
} from 'naive-ui';
import {
  RefreshOutline
} from '@vicons/ionicons5';;;
import MiniFile from './MiniFile.vue';
import type { FileItem } from '@/types/api/file';

defineOptions({
  name: 'MiniFileList'
});

interface Props {
  /** 文件列表 */
  files: FileItem[];
  /** 是否加载中 */
  loading?: boolean;
  /** 是否显示复选框 */
  showCheckbox?: boolean;
  /** 选中的文件ID列表 */
  selectedIds?: (string | number)[];
  /** 是否显示操作按钮 */
  showActions?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  files: () => [],
  loading: false,
  showCheckbox: false,
  selectedIds: () => [],
  showActions: true
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'select', file: FileItem): void;
  (e: 'dblclick', file: FileItem): void;
  (e: 'selectionChange', ids: (string | number)[]): void;
}>();

// 内部选中状态
const internalSelectedIds = ref<(string | number)[]>([]);

// 过滤后的选中ID
const allSelectedIds = computed(() => {
  return [...new Set([...props.selectedIds, ...internalSelectedIds.value])];
});

// 是否全选
const isAllSelected = computed(() => {
  if (props.files.length === 0) return false;
  return props.files.every(f => allSelectedIds.value.includes(f.id));
});

// 是否半选
const isIndeterminate = computed(() => {
  if (props.files.length === 0) return false;
  const selectedCount = props.files.filter(f => allSelectedIds.value.includes(f.id)).length;
  return selectedCount > 0 && selectedCount < props.files.length;
});

// 是否选中某文件
function isSelected(file: FileItem): boolean {
  return allSelectedIds.value.includes(file.id);
}

// 全选/取消全选
function handleSelectAll(checked: boolean) {
  if (checked) {
    internalSelectedIds.value = props.files.map(f => f.id);
  } else {
    internalSelectedIds.value = [];
  }
  emit('selectionChange', allSelectedIds.value);
}

// 单个选择变化
function handleCheckboxChange(file: FileItem, checked: boolean) {
  if (checked) {
    if (!allSelectedIds.value.includes(file.id)) {
      internalSelectedIds.value.push(file.id);
    }
  } else {
    const index = internalSelectedIds.value.indexOf(file.id);
    if (index > -1) {
      internalSelectedIds.value.splice(index, 1);
    }
  }
  emit('selectionChange', allSelectedIds.value);
}

// 点击文件
function handleClick(file: FileItem) {
  emit('select', file);
}

// 双击文件
function handleDblClick(file: FileItem) {
  emit('dblclick', file);
}

// 刷新
function handleRefresh() {
  emit('refresh');
}
</script>

<template>
  <div class="mini-file-list">
    <!-- 工具栏 -->
    <div v-if="showCheckbox && files.length > 0" class="toolbar">
      <NCheckbox
        :checked="isAllSelected"
        :indeterminate="isIndeterminate"
        @update:checked="handleSelectAll"
      >
        全选
      </NCheckbox>
      <span v-if="allSelectedIds.length > 0" class="selected-count">
        已选择 {{ allSelectedIds.length }} 项
      </span>
      
      <div class="toolbar-actions">
        <NButton v-if="showActions" size="tiny" @click="handleRefresh">
          <template #icon>
            <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
          </template>
        </NButton>
      </div>
    </div>

    <!-- 文件列表 -->
    <div class="file-list">
      <NSpin v-if="loading" />
      <NEmpty v-else-if="files.length === 0" description="暂无文件" size="small" />
      <template v-else>
        <div
          v-for="file in files"
          :key="file.id"
          class="file-item-wrapper"
          :class="{ 'is-selected': isSelected(file) }"
        >
          <NCheckbox
            v-if="showCheckbox"
            :checked="isSelected(file)"
            @update:checked="(checked: boolean) => handleCheckboxChange(file, checked)"
          />
          <MiniFile
            :file="file"
            @click="handleClick"
            @dblclick="handleDblClick"
          />
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped lang="scss">
.mini-file-list {
  .toolbar {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 12px;
    background: var(--hover-bg-color);
    border-radius: 6px;
    margin-bottom: 8px;
    
    .selected-count {
      font-size: 12px;
      color: #666;
    }
    
    .toolbar-actions {
      margin-left: auto;
    }
  }
  
  .file-list {
    max-height: 400px;
    overflow-y: auto;
    
    .file-item-wrapper {
      display: flex;
      align-items: center;
      gap: 8px;
      border-radius: 6px;
      
      &.is-selected {
        background: #e8f4fd;
      }
    }
  }
}
</style>
