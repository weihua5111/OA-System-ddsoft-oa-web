<script setup lang="ts">
import { computed, h, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { Search } from '@element-plus/icons-vue';
import * as fileApi from '@/service/api/filemanager';
import { formatSize } from '@/utils/format-size';
import { $t } from '@/locales';
import FileIcons from './FileIcons.vue';

const props = defineProps<{
  modelValue: boolean;
  allowFolder?: boolean; // 是否允许选择文件夹
  allowMultiple?: boolean; // 是否允许多选
  accept?: string; // 接受的文件的MIME类型
  maxSize?: number; // 最大文件大小(MB)
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  confirm: [files: any[]];
}>();

const message = useMessage();

const dialogVisible = computed({
  get: () => props.modelValue,
  set: val => emit('update:modelValue', val)
});

const tableRef = ref();
const fileList = ref<any[]>([]);
const searchKeyword = ref('');
const filterType = ref<string | null>(null);
const viewMode = ref<'list' | 'grid'>('list');
const currentPage = ref(1);
const pageSize = ref(20);
const totalCount = ref(0);
const currentFolderId = ref<number | null>(null);
const breadcrumbList = ref<{ id: number | null; name: string }[]>([{ id: null, name: '' }]);

const filterTypeOptions = computed(() => [
  { label: $t('common.all'), value: '' },
  { label: $t('filemanager.selector.filterImage'), value: 'image' },
  { label: $t('filemanager.selector.filterDoc'), value: 'doc' },
  { label: $t('filemanager.selector.filterVideo'), value: 'video' },
  { label: $t('filemanager.selector.filterZip'), value: 'zip' }
]);

const viewModeOptions = computed(() => [
  { label: $t('filemanager.commandBar.viewList'), value: 'list' },
  { label: $t('filemanager.commandBar.viewGrid'), value: 'grid' }
]);

const tableColumns = computed<DataTableColumns<any>>(() => [
  {
    type: 'selection',
    width: 50,
    disabled: row => row.fileType === 'folder' && !props.allowFolder
  },
  {
    title: $t('filemanager.column.fileName'),
    key: 'fileName',
    width: 200,
    render: row => {
      return h('div', { class: 'file-name-cell' }, [
        h(FileIcons, {
          type: getFileIconType(row.fileType),
          size: 20,
          style: { color: getFileIconColor(row.fileType) },
          class: 'file-icon'
        }),
        h('span', { class: 'file-name' }, row.fileName)
      ]);
    }
  },
  {
    title: $t('filemanager.column.fileSize'),
    key: 'fileSize',
    width: 100,
    render: row => (row.fileType !== 'folder' ? formatSize(row.fileSize) : '-')
  },
  {
    title: $t('filemanager.column.updateTime'),
    key: 'createTime',
    width: 180
  }
]);

const handleDataUpdate = () => {
  // Handle data update if needed
};

const selectedFiles = computed(() => {
  return fileList.value.filter(f => f.selected);
});

const filteredFileList = computed(() => {
  if (!searchKeyword.value) {
    return fileList.value;
  }
  const keyword = searchKeyword.value.toLowerCase();
  return fileList.value.filter(f => f.fileName.toLowerCase().includes(keyword));
});

const onDialogOpened = () => {
  loadFileList();
};

const loadFileList = async () => {
  try {
    const params: any = {
      pageNo: currentPage.value,
      pageSize: pageSize.value
    };

    if (currentFolderId.value) {
      params.parentId = currentFolderId.value;
    }

    if (filterType.value) {
      params.fileType = filterType.value;
    }

    const res = await fileApi.fileList(params);
    if (res.code === 200) {
      const rows = res.data.rows || res.data || [];
      fileList.value = rows.map((f: any) => ({
        ...f,
        selected: f.selected || false
      }));
      totalCount.value = res.data.total || rows.length;
    }
  } catch (error: any) {
    message.error($t('filemanager.selector.loadFailed', { reason: error.message }));
  }
};

const handleSearch = () => {
  currentPage.value = 1;
};

const handleRowClick = (row: any) => {
  if (row.fileType === 'folder' && props.allowFolder) {
    enterFolder(row);
  }
};

const handleRowDblClick = (row: any) => {
  if (row.fileType === 'folder') {
    enterFolder(row);
  }
};

const handleGridClick = (file: any) => {
  if (file.fileType === 'folder' && props.allowFolder) {
    enterFolder(file);
  }
};

const enterFolder = (folder: any) => {
  breadcrumbList.value.push({ id: folder.id, name: folder.fileName });
  currentFolderId.value = folder.id;
  currentPage.value = 1;
  loadFileList();
};

const navigateTo = (index: number) => {
  if (index === breadcrumbList.value.length - 1) return;

  const target = breadcrumbList.value[index];
  breadcrumbList.value = breadcrumbList.value.slice(0, index + 1);
  currentFolderId.value = target.id;
  currentPage.value = 1;
  loadFileList();
};

const handleSelectChange = (file: any) => {
  if (!props.allowMultiple && file.selected) {
    // 单选模式下，取消其他选中
    fileList.value.forEach(f => {
      if (f.id !== file.id) {
        f.selected = false;
      }
    });
  }
};

const removeSelected = (file: any) => {
  file.selected = false;
};

const clearSelection = () => {
  fileList.value.forEach(f => {
    f.selected = false;
  });
};

const handleConfirm = () => {
  if (selectedFiles.value.length === 0) {
    message.warning($t('filemanager.selector.selectFileFirst'));
    return;
  }

  emit('confirm', selectedFiles.value);
  dialogVisible.value = false;
};

const handleCancel = () => {
  dialogVisible.value = false;
};

const getFileIconType = (type: string) => {
  switch (type) {
    case 'folder':
      return 'folder';
    case 'image':
    case 'jpg':
    case 'jpeg':
    case 'png':
    case 'gif':
      return 'image';
    case 'video':
    case 'mp4':
    case 'avi':
    case 'mov':
      return 'video';
    case 'audio':
    case 'mp3':
    case 'wav':
      return 'audio';
    case 'zip':
    case 'rar':
    case '7z':
      return 'zip';
    case 'pdf':
      return 'pdf';
    case 'doc':
    case 'docx':
      return 'word';
    case 'xls':
    case 'xlsx':
      return 'excel';
    case 'ppt':
    case 'pptx':
      return 'ppt';
    case 'text':
    case 'txt':
      return 'text';
    default:
      return 'file';
  }
};

const getFileIconColor = (type: string) => {
  switch (type) {
    case 'folder':
      return '#FBBF24';
    case 'image':
    case 'jpg':
    case 'jpeg':
    case 'png':
    case 'gif':
      return '#10B981';
    case 'video':
    case 'mp4':
    case 'avi':
    case 'mov':
      return '#8B5CF6';
    case 'audio':
    case 'mp3':
    case 'wav':
      return '#EC4899';
    case 'zip':
    case 'rar':
    case '7z':
      return '#8B5CF6';
    case 'doc':
    case 'docx':
      return '#3B82F6';
    case 'xls':
    case 'xlsx':
      return '#22C55E';
    case 'ppt':
    case 'pptx':
      return '#F97316';
    case 'pdf':
      return '#EF4444';
    case 'text':
    case 'txt':
      return '#6B7280';
    default:
      return '#6B7280';
  }
};

watch(dialogVisible, val => {
  if (val) {
    searchKeyword.value = '';
    filterType.value = null;
    currentPage.value = 1;
    currentFolderId.value = null;
    breadcrumbList.value = [{ id: null, name: $t('filemanager.sideNav.allFiles') }];
    loadFileList();
  }
});
</script>

<template>
  <NModal
    v-model:show="dialogVisible"
    preset="dialog"
    :title="$t('filemanager.selector.dialogTitle')"
    style="width: 900px"
    :mask-closable="false"
    @after-enter="onDialogOpened"
  >
    <!-- 搜索和筛选 -->
    <div class="selector-toolbar">
      <NInput
        v-model:value="searchKeyword"
        :placeholder="$t('filemanager.selector.searchPlaceholder')"
        clearable
        style="width: 200px"
        @input="handleSearch"
      >
        <template #prefix>
          <NIcon aria-hidden="true"><Search /></NIcon>
        </template>
      </NInput>

      <NSelect
        v-model:value="filterType"
        :placeholder="$t('filemanager.selector.fileTypePlaceholder')"
        clearable
        style="width: 120px"
        :options="filterTypeOptions"
        @change="loadFileList"
      />

      <NSelect v-model:value="viewMode" style="width: 100px" :options="viewModeOptions" />
    </div>

    <!-- 路径导航 -->
    <div class="path-nav">
      <NBreadcrumb separator="/">
        <template v-for="(folder, index) in breadcrumbList" :key="folder.id">
          <NBreadcrumbItem v-if="folder" @click="navigateTo(index)">
            <span :class="{ current: index === breadcrumbList.length - 1 }">
              {{ index === 0 ? $t('filemanager.sideNav.allFiles') : folder.name }}
            </span>
          </NBreadcrumbItem>
        </template>
      </NBreadcrumb>
    </div>

    <!-- 文件列表 -->
    <div class="file-list-container" :class="viewMode">
      <!-- 列表视图 -->
      <NDataTable
        v-if="viewMode === 'list'"
        ref="tableRef"
        :columns="tableColumns"
        :data="filteredFileList"
        :pagination="false"
        :row-key="(row: any) => row.id"
        :row-props="(row: any) => ({ onClick: () => handleRowClick(row) })"
        @update:data="handleDataUpdate"
      />

      <!-- 网格视图 -->
      <div v-else class="grid-view">
        <div
          v-for="file in filteredFileList"
          :key="file.id"
          class="file-grid-item"
          :class="{ selected: file.selected }"
          role="button"
          tabindex="0"
          @click="handleGridClick(file)"
          @dblclick="handleRowDblClick(file)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <div class="grid-checkbox">
            <NCheckbox
              v-model:checked="file.selected"
              :disabled="file.fileType === 'folder' && !allowFolder"
              @click.stop
              @update:checked="handleSelectChange(file)"
            />
          </div>
          <FileIcons
            :type="getFileIconType(file.fileType)"
            :size="48"
            :style="{ color: getFileIconColor(file.fileType) }"
            class="grid-icon"
          />
          <div class="grid-name">{{ file.fileName }}</div>
        </div>
      </div>
    </div>

    <!-- 已选文件 -->
    <div v-if="selectedFiles.length > 0" class="selected-files">
      <div class="selected-header">
        <span>{{ $t('filemanager.selector.selectedFiles', { n: selectedFiles.length }) }}</span>
        <NButton text type="primary" @click="clearSelection">{{ $t('common.clear') }}</NButton>
      </div>
      <div class="selected-list">
        <NTag v-for="file in selectedFiles" :key="file.id" closable @close="removeSelected(file)">
          <template #icon>
            <FileIcons
              :type="getFileIconType(file.fileType)"
              :size="14"
              :style="{ color: getFileIconColor(file.fileType) }"
              style="margin-right: 4px"
            />
          </template>
          {{ file.fileName }}
        </NTag>
      </div>
    </div>

    <!-- 分页 -->
    <div class="pagination">
      <NPagination
        v-model:page="currentPage"
        v-model:page-size="pageSize"
        :page-sizes="[10, 20, 50, 100]"
        :item-count="totalCount"
        show-size-selector
        @update:page="loadFileList"
        @update:page-size="loadFileList"
      />
    </div>

    <!-- 底部按钮 -->
    <template #action>
      <NButton @click="handleCancel">{{ $t('common.cancel') }}</NButton>
      <NButton type="primary" :disabled="selectedFiles.length === 0" @click="handleConfirm">
        {{ $t('filemanager.selector.confirmSelection', { n: selectedFiles.length }) }}
      </NButton>
    </template>
  </NModal>
</template>

<style scoped>
.selector-toolbar {
  display: flex;
  gap: 15px;
  margin-bottom: 15px;
}

.path-nav {
  padding: 10px;
  background: var(--surface-bg-color);
  border-radius: 4px;
  margin-bottom: 15px;
  cursor: pointer;
}

.path-nav .current {
  font-weight: bold;
  color: var(--fm-primary);
}

.file-list-container {
  border: 1px solid var(--fm-line-soft);
  border-radius: 4px;
}

.file-list-container.grid-view {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
  gap: 10px;
  padding: 10px;
  max-height: 400px;
  overflow-y: auto;
}

.file-grid-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10px;
  border-radius: 4px;
  cursor: pointer;
  position: relative;
}

.file-grid-item:hover {
  background: var(--surface-bg-color);
}

.file-grid-item.selected {
  background: var(--fm-bg-primary-soft);
  border: 1px solid var(--fm-primary);
}

.grid-checkbox {
  position: absolute;
  top: 5px;
  left: 5px;
}

.grid-icon {
  font-size: 40px;
  margin-bottom: 5px;
}

.grid-name {
  font-size: 12px;
  text-align: center;
  word-break: break-all;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 90px;
}

.file-name-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.file-icon {
  font-size: 20px;
}

.file-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.selected-files {
  margin-top: 15px;
  padding: 15px;
  background: var(--fm-bg-success-soft);
  border-radius: 4px;
}

.selected-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 10px;
  font-size: 14px;
  color: var(--fm-success-alt);
}

.selected-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.selected-list :deep(.n-tag) {
  display: flex;
  align-items: center;
  gap: 5px;
}

.pagination {
  margin-top: 15px;
  display: flex;
  justify-content: flex-end;
}
</style>
