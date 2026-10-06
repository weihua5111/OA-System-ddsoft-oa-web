<!--
  2026-10-06 chenweihua
  FolderConfigBlock — 文件组件设置块
  对齐 design/editor FolderConfig.vue 全量配置项：
    文件来源(接口/本地) / 本地文件夹列表(多级，增删) / 每页行列数
  用 studio 原生控件极简实现；上传复用统一附件 uploadDesignAsset
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';

type FileItemLike = { id?: string; name?: string; size?: number; url?: string };

type FolderLike = {
  source?: 'api' | 'local';
  localFolders?: Array<{
    id?: string;
    name?: string;
    secondaryFolderName?: string;
    items?: FileItemLike[];
  }>;
  layout?: { columns?: number; rows?: number; gap?: number };
};

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

const cfg = () => props.config as unknown as FolderLike;

const source = ref<'api' | 'local'>(cfg().source ?? 'local');
const folders = ref<NonNullable<FolderLike['localFolders']>>(structuredClone(cfg().localFolders ?? []));
const columns = ref(cfg().layout?.columns ?? 3);
const rows = ref(cfg().layout?.rows ?? 4);

watch(cfg, val => {
  source.value = val.source ?? 'local';
  folders.value = structuredClone(val.localFolders ?? []);
  columns.value = val.layout?.columns ?? 3;
  rows.value = val.layout?.rows ?? 4;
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
  folders.value.push({ id: genId(), name: `一级文件夹${folders.value.length + 1}`, items: [] });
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

async function onFileUpload(e: Event, i: number) {
  const files = (e.target as HTMLInputElement).files;
  if (!files || files.length === 0) return;
  try {
    const { uploadDesignAsset } = await import('@/views/design/api/file');
    const uploaded = await Promise.all(
      Array.from(files, file =>
        uploadDesignAsset(file).then(url => ({ id: genId(), name: file.name, size: file.size, url }))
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

function onColumns(val: number) {
  columns.value = val;
  emitLayout();
}
function onRows(val: number) {
  rows.value = val;
  emitLayout();
}
function emitFolders() {
  commit({ localFolders: structuredClone(folders.value) });
}
function emitLayout() {
  commit({ layout: { columns: columns.value, rows: rows.value, gap: 12 } });
}
</script>

<template>
  <div class="folder-config-block">
    <!-- 文件来源 -->
    <div class="bcfg-field">
      <label class="bcfg-label">文件来源</label>
      <div class="bcfg-radio-group">
        <label class="bcfg-radio" :class="{ 'is-active': source === 'api' }">
          <input type="radio" value="api" :checked="source === 'api'" @change="onSource('api')" />
          <span>接口</span>
        </label>
        <label class="bcfg-radio" :class="{ 'is-active': source === 'local' }">
          <input type="radio" value="local" :checked="source === 'local'" @change="onSource('local')" />
          <span>本地</span>
        </label>
      </div>
    </div>

    <!-- 布局行列数 -->
    <div class="bcfg-field">
      <label class="bcfg-label">布局</label>
      <div class="bcfg-row">
        <input
          type="number"
          class="bcfg-input"
          :value="columns"
          min="1"
          max="10"
          placeholder="列数"
          @input="onColumns(Number(($event.target as HTMLInputElement).value) || 3)"
        />
        <span class="bcfg-hint" style="margin: 0">列</span>
        <input
          type="number"
          class="bcfg-input"
          :value="rows"
          min="1"
          max="10"
          placeholder="行数"
          @input="onRows(Number(($event.target as HTMLInputElement).value) || 4)"
        />
        <span class="bcfg-hint" style="margin: 0">行/页</span>
      </div>
    </div>

    <!-- 本地文件夹列表 -->
    <div v-if="source === 'local'" class="bcfg-field">
      <label class="bcfg-label">文件夹列表</label>
      <div v-if="folders.length === 0" class="bcfg-hint">暂无文件夹</div>
      <div v-for="(f, i) in folders" :key="f.id ?? i" class="folder-config-block__folder">
        <div class="bcfg-row">
          <input
            type="text"
            class="bcfg-input"
            :value="f.name ?? ''"
            placeholder="文件夹名称"
            @input="updateFolderName(i, ($event.target as HTMLInputElement).value)"
          />
          <button type="button" class="bcfg-list-action" @click="removeFolder(i)">删除</button>
        </div>
        <div v-if="f.items && f.items.length" class="folder-config-block__files">
          <span v-for="(file, fi) in f.items" :key="file.id ?? fi" class="folder-config-block__file">
            {{ file.name }}
            <button type="button" class="folder-config-block__file-del" @click="removeFile(i, fi)">×</button>
          </span>
        </div>
        <label class="folder-config-block__upload">
          <input type="file" multiple style="display: none" @change="onFileUpload($event, i)" />
          <span>上传文件到「{{ f.name || '未命名' }}」</span>
        </label>
      </div>
      <button type="button" class="bcfg-list-add" @click="addFolder">+ 添加文件夹</button>
    </div>
  </div>
</template>

<style scoped>
.folder-config-block__folder {
  margin-bottom: 8px;
  padding: 8px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
}
.folder-config-block__files {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}
.folder-config-block__file {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  font-size: 12px;
  color: #374151;
  background: #eef2ff;
  border-radius: 4px;
}
.folder-config-block__file-del {
  border: none;
  background: none;
  color: #6b7280;
  cursor: pointer;
  font-size: 13px;
  line-height: 1;
}
.folder-config-block__upload {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 6px;
  padding: 8px;
  font-size: 12px;
  color: #2563eb;
  background: #eff6ff;
  border: 1px dashed #93c5fd;
  border-radius: 6px;
  cursor: pointer;
}
</style>
