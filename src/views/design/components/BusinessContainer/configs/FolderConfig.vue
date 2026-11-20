<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import type { FolderConfig, PrimaryFolder } from '@/views/design/types/businessContainer';
import { createFolderItem, createPrimaryFolder } from '@/views/design/types/businessContainer';
import { mockFolderList } from '@/views/design/mocks/businessContainer';
import { uploadDesignAsset } from '@/views/design/api/file';

const props = defineProps<{
  modelValue: FolderConfig;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: FolderConfig): void;
}>();

// Mock数据
const folderList = mockFolderList;

// 响应式状态
const source = ref<'api' | 'local'>(props.modelValue.source || 'local');
const folderIds = ref<string[]>(props.modelValue.folderIds || []);
const localFolders = ref<PrimaryFolder[]>(
  props.modelValue.localFolders?.length
    ? // 20260321-陈伟华-性能优化：使用 structuredClone 替换 JSON.parse(JSON.stringify())
      structuredClone(props.modelValue.localFolders)
    : []
);
const selectedFolderIds = ref<string[]>(props.modelValue.localFolders?.map(f => f.id) || []);
const columns = ref(props.modelValue.layout?.columns || 3);
const rows = ref(props.modelValue.layout?.rows || 4);
const uploadingCount = ref(0);

// 计算属性
const hasUploadedFiles = computed(() => {
  return localFolders.value.some(f => f.items.length > 0);
});

// 生成唯一ID
let idCounter = Date.now();
const generateId = () => `folder_${idCounter++}`;

// 事件处理
const onSourceChange = () => {
  emitUpdate();
};

const onLayoutChange = () => {
  emitUpdate();
};

const onFolderIdsChange = () => {
  emitUpdate();
};

const onSelectedFoldersChange = () => {
  emitUpdate();
};

const onFolderDataChange = () => {
  emitUpdate();
};

// 添加新文件夹
const addNewFolder = () => {
  const newFolder = createPrimaryFolder(generateId(), `一级文件夹${localFolders.value.length + 1}`);
  localFolders.value.push(newFolder);
  selectedFolderIds.value.push(newFolder.id);
  emitUpdate();
};

// 删除文件夹
const removeFolder = (index: number) => {
  const folder = localFolders.value[index];
  if (folder) {
    selectedFolderIds.value = selectedFolderIds.value.filter(id => id !== folder.id);
  }
  localFolders.value.splice(index, 1);
  emitUpdate();
};

// 20260914-chenweihua-本地文件走统一附件，配置只存可访问 URL
const handleFileUpload = (file: File, folder: PrimaryFolder) => {
  void (async () => {
    uploadingCount.value += 1;
    try {
      const url = await uploadDesignAsset(file);
      const fileItem = createFolderItem(generateId(), file.name, 'file', url);
      fileItem.size = file.size;
      folder.items.push(fileItem);
      emitUpdate();
      ElMessage.success(`已上传：${file.name}`);
    } catch (err) {
      console.error('文件夹文件上传失败', err);
      ElMessage.error(`上传失败：${file.name}`);
    } finally {
      uploadingCount.value = Math.max(0, uploadingCount.value - 1);
    }
  })();
  return false;
};

// 删除文件
const removeFile = (folder: PrimaryFolder, fileId: string) => {
  folder.items = folder.items.filter(item => item.id !== fileId);
  emitUpdate();
};

// 发送更新
const emitUpdate = () => {
  emit('update:modelValue', {
    source: source.value,
    folderIds: folderIds.value,
    // 20260321-陈伟华-性能优化：使用 structuredClone 替换 JSON.parse(JSON.stringify())
    localFolders: structuredClone(localFolders.value),
    layout: {
      columns: columns.value,
      rows: rows.value,
      gap: 12
    }
  });
};

// 监听props变化
watch(
  () => props.modelValue,
  val => {
    if (val) {
      source.value = val.source || 'local';
      folderIds.value = val.folderIds || [];
      if (val.localFolders?.length) {
        // 20260321-陈伟华-性能优化：使用 structuredClone 替换 JSON.parse(JSON.stringify())
        localFolders.value = structuredClone(val.localFolders);
        selectedFolderIds.value = val.localFolders.map(f => f.id);
      }
      columns.value = val.layout?.columns || 3;
      rows.value = val.layout?.rows || 4;
    }
  },
  { deep: true }
);
</script>

<template>
  <div class="folder-config">
    <!-- 顶部配置栏 -->
    <div class="config-header">
      <!-- 文件来源 -->
      <div class="source-section">
        <span class="label">文件来源：</span>
        <ElRadioGroup v-model="source" @change="onSourceChange">
          <ElRadio value="api">接口数据</ElRadio>
          <ElRadio value="local">本地上传</ElRadio>
        </ElRadioGroup>
      </div>

      <!-- 行列配置 -->
      <div class="layout-section">
        <span class="label">每行：</span>
        <ElInputNumber
          v-model="columns"
          :min="1"
          :max="10"
          size="small"
          controls-position="right"
          @change="onLayoutChange"
        />
        <span class="unit">列</span>

        <span class="label" style="margin-left: 16px">每列：</span>
        <ElInputNumber
          v-model="rows"
          :min="1"
          :max="20"
          size="small"
          controls-position="right"
          @change="onLayoutChange"
        />
        <span class="unit">行</span>
      </div>
    </div>

    <!-- 接口数据模式 -->
    <div v-if="source === 'api'" class="data-section">
      <ElSelect
        v-model="folderIds"
        multiple
        placeholder="选择文件夹(可多选)"
        class="folder-select"
        @change="onFolderIdsChange"
      >
        <ElOption v-for="folder in folderList" :key="folder.id" :label="folder.name" :value="folder.id" />
      </ElSelect>
    </div>

    <!-- 本地上传模式 -->
    <div v-else class="data-section">
      <!-- 新建按钮 -->
      <div class="action-bar">
        <ElButton type="primary" @click="addNewFolder">新建</ElButton>
      </div>

      <!-- 文件夹管理列表 -->
      <div class="folder-table">
        <ElTable :data="localFolders" border style="width: 100%">
          <ElTableColumn prop="name" label="一级文件夹" min-width="140">
            <template #default="{ row, $index }">
              <ElInput
                v-model="row.name"
                placeholder="输入文件夹名称"
                size="small"
                @change="onFolderDataChange"
                @keydown.delete.stop
              />
            </template>
          </ElTableColumn>
          <ElTableColumn prop="secondaryFolderName" label="二级文件夹" min-width="140">
            <template #default="{ row }">
              <ElInput
                v-model="row.secondaryFolderName"
                placeholder="可选"
                size="small"
                @change="onFolderDataChange"
                @keydown.delete.stop
              />
            </template>
          </ElTableColumn>
          <ElTableColumn label="上传文件" min-width="160">
            <template #default="{ row }">
              <ElUpload
                :show-file-list="false"
                :before-upload="(file: File) => handleFileUpload(file, row)"
                multiple
                class="file-upload"
              >
                <ElButton type="primary" size="small" :loading="uploadingCount > 0">点击上传</ElButton>
              </ElUpload>
              <span v-if="row.items.length > 0" class="file-count">({{ row.items.length }}个文件)</span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="80" align="center">
            <template #default="{ $index }">
              <ElButton type="danger" size="small" text @click="removeFolder($index)">删除</ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
      </div>

      <!-- 已上传文件列表 -->
      <div v-if="hasUploadedFiles" class="uploaded-files">
        <div class="section-title">已上传文件</div>
        <div v-for="folder in localFolders" :key="folder.id" class="folder-files">
          <template v-if="folder.items.length > 0">
            <div class="folder-path">
              {{ folder.name || '未命名文件夹' }}
              <template v-if="folder.secondaryFolderName">
                <span class="path-separator">></span>
                {{ folder.secondaryFolderName }}
              </template>
            </div>
            <div class="file-list">
              <div v-for="item in folder.items" :key="item.id" class="file-item">
                <span class="file-icon">{{ item.type === 'folder' ? '📁' : '📄' }}</span>
                <span class="file-name">{{ item.name }}</span>
                <ElButton type="danger" size="small" text @click="removeFile(folder, item.id)">✕</ElButton>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.folder-config {
  padding: 8px 0;
}

.config-header {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 16px;
}

.source-section {
  display: flex;
  align-items: center;
}

.layout-section {
  display: flex;
  align-items: center;
  gap: 8px;

  .el-input-number {
    width: 100px;
  }
}

.label {
  font-size: 14px;
  color: var(--text-2, rgb(102, 102, 102));
  white-space: nowrap;
}

.unit {
  font-size: 14px;
  color: var(--text-3, rgb(136, 136, 136));
}

.data-section {
  padding: 8px 0;
}

.action-bar {
  margin-bottom: 12px;
}

.folder-select {
  width: 100%;
  max-width: 400px;
}

.folder-table {
  margin-bottom: 16px;

  :deep(.el-table) {
    font-size: 13px;
  }
}

.file-upload {
  display: inline-block;
}

.file-count {
  margin-left: 8px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}

.uploaded-files {
  margin-top: 16px;
  padding: 12px;
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 4px;
}

.section-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 12px;
}

.folder-files {
  margin-bottom: 12px;

  &:last-child {
    margin-bottom: 0;
  }
}

.folder-path {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2, rgb(102, 102, 102));
  margin-bottom: 8px;

  .path-separator {
    color: var(--text-3, rgb(136, 136, 136));
    margin: 0 4px;
  }
}

.file-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.file-item {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 12px;
}

.file-icon {
  font-size: 14px;
}

.file-name {
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
