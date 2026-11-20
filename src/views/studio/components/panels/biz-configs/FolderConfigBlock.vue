<!--
  2026-10-08 chenweihua
  FolderConfigBlock — 文件组件设置块
  对齐 design/editor FolderConfig.vue 布局（config-row 行式 + label 70px 右对齐），
  控件全部替换为 naive-ui（NRadioGroup/NRadio/NSelect/NInputNumber/NButton）。
  保留 script 逻辑、emit commit 契约与 uploadDesignAsset 上传行为。
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import { NButton, NInput, NInputNumber, NRadio, NRadioGroup, NSelect } from 'naive-ui';
import { mockFolderList } from '@/views/design/mocks/businessContainer';
import type { BusinessComponentConfig } from '../../../types/business';
import { deepToRaw } from '../../../utils/biz/safeClone';

type FileItemLike = { id?: string; name?: string; size?: number; url?: string; type?: 'folder' | 'file' };

type FolderLike = {
  source?: 'api' | 'local';
  localFolders?: Array<{
    id?: string;
    name?: string;
    secondaryFolderName?: string;
    items?: FileItemLike[];
  }>;
  layout?: { columns?: number; rows?: number; gap?: number };
  folderIds?: string[];
};

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

const cfg = () => props.config as unknown as FolderLike;

const source = ref<'api' | 'local'>(cfg().source ?? 'local');
const folders = ref<NonNullable<FolderLike['localFolders']>>(deepToRaw(cfg().localFolders ?? []));
const columns = ref(cfg().layout?.columns ?? 3);
const rows = ref(cfg().layout?.rows ?? 4);
const folderIds = ref<string[]>(cfg().folderIds ?? []);
const folderOptions = mockFolderList.map(f => ({ label: f.name, value: f.id }));

watch(cfg, val => {
  source.value = val.source ?? 'local';
  folders.value = deepToRaw(val.localFolders ?? []);
  columns.value = val.layout?.columns ?? 3;
  rows.value = val.layout?.rows ?? 4;
  folderIds.value = val.folderIds ?? [];
});

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

function genId(): string {
  return `folder_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function onSource(val: 'api' | 'local') {
  source.value = val;
  commit({ source: val });
}

function addFolder() {
  folders.value.push({
    id: genId(),
    name: `一级文件夹${folders.value.length + 1}`,
    secondaryFolderName: '',
    items: []
  });
  emitFolders();
}

function removeFolder(i: number) {
  folders.value.splice(i, 1);
  emitFolders();
}

function updateFolderName(i: number, val: string) {
  folders.value[i].name = val;
  emitFolders();
}

function updateSecondaryName(i: number, val: string) {
  folders.value[i].secondaryFolderName = val;
  emitFolders();
}

async function onFileUpload(e: Event, i: number) {
  const files = (e.target as HTMLInputElement).files;
  if (!files || files.length === 0) return;
  try {
    const { uploadDesignAsset } = await import('@/views/design/api/file');
    const uploaded = await Promise.all(
      Array.from(files, file =>
        uploadDesignAsset(file).then(url => ({
          id: genId(),
          name: file.name,
          size: file.size,
          url,
          type: 'file' as const
        }))
      )
    );
    folders.value[i].items?.push(...uploaded);
    emitFolders();
  } catch {
    // 上传失败静默
  } finally {
    (e.target as HTMLInputElement).value = '';
  }
}

function removeFile(folderIndex: number, fileIndex: number) {
  folders.value[folderIndex].items?.splice(fileIndex, 1);
  emitFolders();
}

function onColumns(val: number | null) {
  const v = val ?? 3;
  columns.value = v;
  emitLayout();
}
function onRows(val: number | null) {
  const v = val ?? 4;
  rows.value = v;
  emitLayout();
}
function emitFolders() {
  commit({ localFolders: deepToRaw(folders.value) });
}
function emitLayout() {
  commit({ layout: { columns: columns.value, rows: rows.value, gap: 12 } });
}
</script>

<template>
  <div class="folder-config-block config-stack">
    <!-- 文件来源 -->
    <div class="config-row">
      <span class="config-label">文件来源：</span>
      <NRadioGroup :value="source" @update:value="onSource">
        <NRadio value="api">接口数据</NRadio>
        <NRadio value="local">本地上传</NRadio>
      </NRadioGroup>
    </div>

    <!-- 行列配置 -->
    <div class="config-row">
      <span class="config-label">每行：</span>
      <NInputNumber :value="columns" :min="1" :max="10" size="small" class="num-input" @update:value="onColumns" />
      <span class="unit">列</span>
      <span class="config-label" style="margin-left: 16px">每列：</span>
      <NInputNumber :value="rows" :min="1" :max="20" size="small" class="num-input" @update:value="onRows" />
      <span class="unit">行</span>
    </div>

    <!-- 接口数据模式 -->
    <template v-if="source === 'api'">
      <div class="config-row">
        <span class="config-label">选择文件夹：</span>
        <NSelect
          :value="folderIds"
          :options="folderOptions"
          placeholder="选择文件夹(可多选)"
          size="small"
          class="flex-1"
          multiple
          @update:value="val => commit({ folderIds: val })"
        />
      </div>
    </template>

    <!-- 本地上传模式 -->
    <template v-if="source === 'local'">
      <div class="config-row">
        <span class="config-label"></span>
        <NButton type="primary" size="small" @click="addFolder">新建文件夹</NButton>
      </div>

      <!-- 文件夹管理列表 -->
      <div class="folder-table">
        <div v-for="(f, i) in folders" :key="f.id ?? i" class="folder-row">
          <div class="folder-cell name-cell">
            <NInput
              :value="f.name ?? ''"
              size="small"
              placeholder="输入文件夹名称"
              @update:value="val => updateFolderName(i, val)"
            />
          </div>
          <div class="folder-cell name-cell">
            <NInput
              :value="f.secondaryFolderName ?? ''"
              size="small"
              placeholder="二级文件夹（可选）"
              @update:value="val => updateSecondaryName(i, val)"
            />
          </div>
          <div class="folder-cell upload-cell">
            <label class="file-upload">
              <input type="file" multiple class="is-hidden" @change="onFileUpload($event, i)" />
              <NButton type="primary" size="small">点击上传</NButton>
            </label>
            <span v-if="f.items && f.items.length > 0" class="file-count">({{ f.items.length }}个文件)</span>
          </div>
          <div class="folder-cell action-cell">
            <NButton type="error" size="small" text @click="removeFolder(i)">删除</NButton>
          </div>
        </div>
      </div>

      <!-- 已上传文件列表 -->
      <div v-if="folders.some(f => f.items && f.items.length > 0)" class="uploaded-files">
        <div class="section-title">已上传文件</div>
        <div v-for="(folder, folderIndex) in folders" :key="folder.id" class="folder-files">
          <template v-if="folder.items && folder.items.length > 0">
            <div class="folder-path">
              {{ folder.name || '未命名文件夹' }}
              <template v-if="folder.secondaryFolderName">
                <span class="path-separator">&gt;</span>
                {{ folder.secondaryFolderName }}
              </template>
            </div>
            <div class="file-list">
              <div v-for="(item, fi) in folder.items" :key="item.id" class="file-item">
                <span class="file-icon">{{ item.type === 'folder' ? '📁' : '📄' }}</span>
                <span class="file-name">{{ item.name }}</span>
                <NButton type="error" size="small" text @click="removeFile(folderIndex, fi)">✕</NButton>
              </div>
            </div>
          </template>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.folder-table {
  margin-bottom: 16px;
}
.folder-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  padding: 6px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
}
.folder-cell {
  min-width: 0;
}
.name-cell {
  width: 160px;
}
.upload-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
}
.action-cell {
  flex-shrink: 0;
}
.file-upload {
  display: inline-flex;
  cursor: pointer;
}
.file-count {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.is-hidden {
  display: none;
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
}
.folder-files:last-child {
  margin-bottom: 0;
}
.folder-path {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2, rgb(102, 102, 102));
  margin-bottom: 8px;
}
.path-separator {
  color: var(--text-3, rgb(136, 136, 136));
  margin: 0 4px;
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
