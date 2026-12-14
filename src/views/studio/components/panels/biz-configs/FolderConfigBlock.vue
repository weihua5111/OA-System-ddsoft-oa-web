<!--
  20261214-chenweihua
  FolderConfigBlock — 「文件」素材设置块
  配置项与【工作台设置】(/svc/basic?menu=workbench) 的「常用资料」完全同口径：
  · 选择文件/文件夹 → 复用文件系统 FileSelector（可选目录、可多选），资料标识存 folder:<id> / file:<id>；
  · 已选资料以可关闭标签回显名称（名称走文件系统接口现取，取不到落回显示原始标识）；
  · 默认布局 列表/宫格 → materialView，与工作台的卡片视图切换一致。
  20261214：原先的「本地上传/手工录入文件夹」整块废弃 —— 预览要和工作台的常用资料长得一样、
  数据也要真能点开，本地假数据既对不上样式也对不上口径。
-->
<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { NButton, NRadio, NRadioGroup, NTag } from 'naive-ui';
// 与工作台设置同一个选择器（弹窗内部自带目录钻取与多选）
import { fileDetail, fileFolders, fileList } from '@/service/api/filemanager';
import FileSelector from '@/views/_business/filemanager/filemanager/components/FileSelector.vue';
import type { FileListItem, FolderItem } from '@/types/api/filemanager';
import type { BusinessComponentConfig } from '../../../types/business';
import './config-block.css';

interface FolderLike {
  /** 资料标识：folder:<文件夹id> / file:<文件id> */
  materials?: unknown;
  /** 默认布局：list / grid */
  materialView?: unknown;
}

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

const cfg = computed(() => props.config as unknown as FolderLike);

/** 已选资料标识（归一化：只认 folder:/file: 前缀、去重、保持顺序） */
const materials = computed<string[]>(() => {
  const raw = cfg.value.materials;
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const list: string[] = [];
  raw.forEach(item => {
    if (typeof item !== 'string') return;
    if (!item.startsWith('folder:') && !item.startsWith('file:')) return;
    if (seen.has(item)) return;
    seen.add(item);
    list.push(item);
  });
  return list;
});

const materialView = computed<'list' | 'grid'>(() => (cfg.value.materialView === 'grid' ? 'grid' : 'list'));

/* ── 资料名称回显 ── */

/** 标识 → 展示名；接口查不到的（历史数据/已删除）落回显示原始标识 */
const nameMap = ref<Record<string, string>>({});
/** 已单独查过详情的标识：查不到也不重复发请求 */
const queried = new Set<string>();

/**
 * 雪花 id 一律按字符串处理：后端是 Long，Number() 超安全整数会丢精度，
 * 拼出来的标识和渲染侧对不上（同名资料会被当成两条）。
 */
function keyOf(id: unknown): string {
  return id === null || id === undefined ? '' : String(id);
}

function nameOf(key: string): string {
  return nameMap.value[key] || key;
}

/**
 * 名称补全：先批量回查（文件夹全量 + 文件首页大分页，与工作台设置同一口径），
 * 剩下的（多在子目录里，首页取不到）逐个查详情 —— 已选资料通常只有几条，请求量可控。
 */
async function fillNames(): Promise<void> {
  const missing = materials.value.filter(k => !nameMap.value[k] && !queried.has(k));
  if (!missing.length) return;
  missing.forEach(k => queried.add(k));
  try {
    const [folderRes, fileRes] = await Promise.all([fileFolders(), fileList({ pageNo: 1, pageSize: 500 })]);
    const map: Record<string, string> = {};
    ((folderRes.data || []) as FolderItem[]).forEach(f => {
      const id = keyOf(f?.id);
      if (id && f.fileName) map[`folder:${id}`] = f.fileName;
    });
    ((fileRes.data?.list || []) as FileListItem[]).forEach(f => {
      const id = keyOf(f?.id);
      if (id && f.fileName && f.fileType !== 'folder' && f.fileType !== 'dir') map[`file:${id}`] = f.fileName;
    });
    // 选择器确认时已即时回显的名称优先，不被接口旧数据覆盖
    Object.keys(map).forEach(k => {
      if (!nameMap.value[k]) nameMap.value[k] = map[k];
    });
  } catch {
    // 批量回查失败不阻断设置，未命中的继续走详情
  }
  const rest = missing.filter(k => !nameMap.value[k]);
  await Promise.all(
    rest.map(async key => {
      const id = key.slice(key.indexOf(':') + 1);
      if (!id) return;
      const { data } = await fileDetail(id);
      if (data?.fileName) nameMap.value[key] = data.fileName;
    })
  );
}

onMounted(() => {
  void fillNames();
});
// 复制节点/撤销重做带进来新标识时补齐名称
watch(
  () => materials.value.join('|'),
  () => void fillNames()
);

/* ── 写回 ── */

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

const showFileSelector = ref(false);

/** 选择器确认：按 fileType 区分目录/文件拼标识，追加到已有配置后去重 */
function onMaterialConfirm(files: FileListItem[]) {
  const keys = new Set(materials.value);
  files.forEach(f => {
    const id = keyOf(f?.id);
    if (!id) return;
    const isFolder = f.fileType === 'folder' || f.fileType === 'dir';
    const key = `${isFolder ? 'folder' : 'file'}:${id}`;
    keys.add(key);
    if (f.fileName) {
      nameMap.value[key] = f.fileName;
      queried.add(key);
    }
  });
  commit({ materials: Array.from(keys) });
}

function removeMaterial(key: string) {
  commit({ materials: materials.value.filter(k => k !== key) });
}

function clearMaterials() {
  commit({ materials: [] });
}

function onViewChange(val: 'list' | 'grid') {
  commit({ materialView: val });
}
</script>

<template>
  <div class="folder-config-block config-panel">
    <div class="config-row wide">
      <span class="config-label">常用资料：</span>
      <NButton size="small" @click="showFileSelector = true">选择文件/文件夹</NButton>
      <NButton v-if="materials.length" size="small" text type="error" @click="clearMaterials">清空</NButton>
    </div>

    <div v-if="materials.length" class="config-row wide">
      <span class="config-label"></span>
      <div class="fcb-tags">
        <NTag v-for="key in materials" :key="key" size="small" closable :title="key" @close="removeMaterial(key)">
          {{ nameOf(key) }}
        </NTag>
      </div>
    </div>

    <div class="config-row">
      <span class="config-label">默认布局：</span>
      <NRadioGroup :value="materialView" size="small" @update:value="onViewChange">
        <NRadio value="list">列表</NRadio>
        <NRadio value="grid">宫格</NRadio>
      </NRadioGroup>
    </div>

    <p class="config-hint">
      与【工作台设置-常用资料】同一份数据口径：这里留空时，预览直接跟随工作台已配置的资料与布局。
    </p>

    <!--
      20261215-chenweihua：必须显式抬高层级。本设置弹窗（.studio-cheat-sheet）overlay 是 z-index 12000，
      naive-ui 弹窗默认层级远低于它，选择文件框会被压在设置弹窗下面完全点不到；
      取 12500 —— 高于设置弹窗、低于 config-block.css 里抬到 13000 的下拉/取色面板，
      保证选择框内部的「文件类型」下拉与分页选择仍能被点开。
    -->
    <FileSelector
      v-model="showFileSelector"
      title="选择常用资料"
      :allow-folder="true"
      :allow-multiple="true"
      :z-index="12500"
      @confirm="onMaterialConfirm"
    />
  </div>
</template>

<style scoped>
/* 标签容器（.config-* 布局类一律走 config-block.css，这里只加自有前缀类） */
.fcb-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}
</style>
