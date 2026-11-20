<!--
  20261006-chenweihua
  FolderViewer — 文件目录
  支持两种数据形态：
    A. design 兼容（config.localFolders）：
       一级文件夹 Tab（同名自动合并+计数）→ 二级文件夹 → 分页网格
       columns×rows 决定每页数量，文件按扩展名映射图标，点击打开附件
    B. 树形（config.rootFolder，studio 原有）：
       面包屑导航进入任意层级，文件同样图标映射 + 打开
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * FolderViewer — 文件目录
 * design 兼容：一级文件夹 Tab 合并 + 二级文件夹 + 分页 + 扩展名图标 + 附件打开
 */
import { computed, ref, watch } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { FolderConfig, FolderItem } from '../../../types/business';
import { resolveImStaticUrl } from '../../../composables/biz/useFetchGuard';
import { resolveBizList } from '../../../core/data/bizData';

interface DisplayItem extends FolderItem {
  isSecondaryFolder?: boolean;
  items?: FolderItem[];
}

interface MergedFolder {
  name: string;
  items: FolderItem[];
  secondaryFolders: { name: string; items: FolderItem[] }[];
}

interface Props {
  config: FolderConfig;
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), {
  width: 400,
  height: 400
});

defineEmits<{
  (e: 'more', action: unknown): void;
}>();

const isDesignMode = computed(() => Array.isArray(props.config.localFolders) && props.config.localFolders.length > 0);

const containerStyle = computed(() => ({
  width: props.width ? `${props.width}px` : '100%',
  height: props.height ? `${props.height}px` : '100%'
}));

/** 文件类型图标映射（studio 规范小写图标集 /icons/file-types/） */
const FILE_ICONS: Record<string, string> = {
  doc: 'word',
  docx: 'word',
  rtf: 'word',
  xls: 'excel',
  xlsx: 'excel',
  csv: 'excel',
  ppt: 'ppt',
  pptx: 'ppt',
  pdf: 'pdf',
  txt: 'txt',
  jpg: 'image',
  jpeg: 'image',
  png: 'image',
  gif: 'image',
  svg: 'image',
  bmp: 'image',
  webp: 'image',
  zip: 'zip',
  rar: 'zip',
  '7z': 'zip'
};

/** 按扩展名取文件图标：未识别扩展名回退 default.svg */
function getFileIconSrc(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  return `/icons/file-types/${FILE_ICONS[ext] || 'default'}.svg`;
}

/** 打开附件：统一静态资源地址解析，无地址不跳转 */
function openFile(item: FolderItem): void {
  const href = resolveImStaticUrl(item.url || '') || item.url || '';
  if (href) window.open(href, '_blank', 'noopener,noreferrer');
}

function formatSize(size: number | string): string {
  return typeof size === 'number' && size > 0 ? `${size}KB` : String(size);
}

/* ============ design 模式：Tab 合并 / 二级文件夹 / 分页 ============ */

const activeTabIndex = ref(0);
const currentSecondaryFolder = ref('');
const currentPage = ref(1);

/** 同名一级文件夹合并，二级文件夹同名合并 */
const displayFolders = computed<MergedFolder[]>(() => {
  const merged = new Map<string, { items: FolderItem[]; secondary: Map<string, FolderItem[]> }>();
  // 20261013-chenweihua：带类型守卫，配置写坏时不再把非数组丢给 forEach。
  resolveBizList<FolderItem>(props.config, 'localFolders').forEach(folder => {
    if (!folder.name) return;
    let entry = merged.get(folder.name);
    if (!entry) {
      entry = { items: [], secondary: new Map() };
      merged.set(folder.name, entry);
    }
    if (folder.secondaryFolderName) {
      const list = entry.secondary.get(folder.secondaryFolderName) || [];
      list.push(...(folder.items || []));
      entry.secondary.set(folder.secondaryFolderName, list);
    } else {
      entry.items.push(...(folder.items || []));
    }
  });
  return Array.from(merged.entries()).map(([name, entry]) => ({
    name,
    items: entry.items,
    secondaryFolders: Array.from(entry.secondary.entries()).map(([n, items]) => ({ name: n, items }))
  }));
});

/** 一级文件夹项数（含二级文件夹内文件） */
function getFolderCount(folder: MergedFolder): number {
  return folder.items.length + folder.secondaryFolders.reduce((sum, s) => sum + s.items.length, 0);
}

function switchTab(index: number): void {
  activeTabIndex.value = index;
  currentSecondaryFolder.value = '';
  currentPage.value = 1;
}

function goBack(): void {
  currentSecondaryFolder.value = '';
  currentPage.value = 1;
}

const activeFolder = computed(() => displayFolders.value[activeTabIndex.value] || null);

/** 当前视图全部项（未分页）：二级文件夹在前，一级文件在后 */
const currentViewItems = computed<DisplayItem[]>(() => {
  if (!activeFolder.value) return [];
  if (currentSecondaryFolder.value) {
    const sec = activeFolder.value.secondaryFolders.find(s => s.name === currentSecondaryFolder.value);
    return sec ? sec.items : [];
  }
  const items: DisplayItem[] = activeFolder.value.secondaryFolders.map(sec => ({
    id: `folder_${sec.name}`,
    name: sec.name,
    type: 'folder',
    isSecondaryFolder: true,
    items: sec.items
  }));
  items.push(...activeFolder.value.items);
  return items;
});

const pageSize = computed(() => {
  const { columns = 3, rows = 4 } = props.config.layout || {};
  return Math.max(1, Number(columns) * Number(rows));
});

const totalPages = computed(() => Math.max(1, Math.ceil(currentViewItems.value.length / pageSize.value)));

const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  return currentViewItems.value.slice(start, start + pageSize.value);
});

const gridStyle = computed(() => {
  const { columns = 3, gap = 12 } = props.config.layout || {};
  return {
    gridTemplateColumns: `repeat(${Number(columns) || 3}, 1fr)`,
    gap: `${Number(gap) || 12}px`
  };
});

function changePage(page: number): void {
  if (page >= 1 && page <= totalPages.value) currentPage.value = page;
}

function handleItemClick(item: DisplayItem): void {
  if (item.isSecondaryFolder) {
    currentSecondaryFolder.value = item.name;
    currentPage.value = 1;
    return;
  }
  if (item.type === 'file') openFile(item);
}

/** 配置变更后重置导航状态 */
watch(
  () => props.config.localFolders,
  () => {
    activeTabIndex.value = 0;
    currentSecondaryFolder.value = '';
    currentPage.value = 1;
  },
  { deep: true }
);

/* ============ 树形模式（studio 原有）：面包屑导航 ============ */

const currentFolder = ref<FolderItem | null>(null);
const breadcrumbs = ref<FolderItem[]>([]);

const rootFolder = computed(() => props.config.rootFolder);

const treeItems = computed(() => {
  if (currentFolder.value) return currentFolder.value.children || [];
  return rootFolder.value ? [rootFolder.value] : [];
});

function isFolderItem(item: FolderItem): boolean {
  return item.type === 'file' || !item.children;
}

function handleTreeClick(item: FolderItem): void {
  if (item.type === 'folder' || item.children) {
    currentFolder.value = item;
    breadcrumbs.value.push(item);
  } else {
    openFile(item);
  }
}

function navigateTo(index: number): void {
  breadcrumbs.value = breadcrumbs.value.slice(0, index + 1);
  currentFolder.value = breadcrumbs.value[index] || null;
}

// 初始化
if (rootFolder.value) {
  breadcrumbs.value = [rootFolder.value];
}
</script>

<template>
  <div class="folder-viewer" :style="containerStyle">
    <PanelHeader
      :title="config.title"
      :show-title="config.showBuiltinTitle"
      :more="config.builtinMore"
      @more="$emit('more', $event)"
    />

    <template v-if="isDesignMode">
      <!-- 一级文件夹 Tab + 面包屑/分页控制区 -->
      <div v-if="displayFolders.length" class="folder-header">
        <div class="folder-tabs">
          <button
            v-for="(folder, index) in displayFolders"
            :key="folder.name"
            type="button"
            class="folder-tab"
            :class="{ 'is-active': activeTabIndex === index }"
            @click="switchTab(index)"
          >
            {{ folder.name }}({{ getFolderCount(folder) }})
          </button>
        </div>
        <div class="header-controls">
          <button v-if="currentSecondaryFolder" type="button" class="breadcrumb-back" @click="goBack">
            返回上一级
          </button>
          <div v-if="totalPages > 1" class="folder-pagination">
            <button
              type="button"
              class="page-btn"
              :disabled="currentPage <= 1"
              aria-label="上一页"
              @click="changePage(currentPage - 1)"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
              </svg>
            </button>
            <span class="page-info">{{ currentPage }} / {{ totalPages }}</span>
            <button
              type="button"
              class="page-btn"
              :disabled="currentPage >= totalPages"
              aria-label="下一页"
              @click="changePage(currentPage + 1)"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <!-- 分页网格 -->
      <div v-if="displayFolders.length" class="folder-grid" :style="gridStyle">
        <button
          v-for="item in paginatedItems"
          :key="item.id || item.name"
          type="button"
          class="folder-item"
          @click="handleItemClick(item)"
        >
          <span class="item-icon">
            <svg
              v-if="item.type === 'folder' || item.isSecondaryFolder"
              viewBox="0 0 24 24"
              fill="#f5a623"
              class="icon-svg"
            >
              <path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
            </svg>
            <img v-else :src="getFileIconSrc(item.name)" class="icon-img" alt="file" />
          </span>
          <span class="item-name" :title="item.name">
            {{ item.name }}
            <span v-if="item.isSecondaryFolder && item.items?.length" class="item-count">
              ({{ item.items.length }})
            </span>
          </span>
        </button>
      </div>
      <div v-else class="folder-empty">暂无文件夹数据</div>
    </template>

    <!-- 树形导航模式（studio 原有能力） -->
    <template v-else>
      <nav v-if="breadcrumbs.length > 1" class="folder-viewer__breadcrumb">
        <button v-for="(crumb, i) in breadcrumbs" :key="crumb.id" type="button" @click="navigateTo(i)">
          {{ crumb.name }}
          <span v-if="i < breadcrumbs.length - 1">/</span>
        </button>
      </nav>

      <div class="folder-viewer__list">
        <button
          v-for="item in treeItems"
          :key="item.id"
          type="button"
          class="folder-viewer__item"
          @click="handleTreeClick(item)"
        >
          <img v-if="isFolderItem(item)" :src="getFileIconSrc(item.name)" class="folder-viewer__file-icon" alt="file" />
          <i v-else class="folder-viewer__icon i-lucide-folder" />
          <span class="folder-viewer__name">{{ item.name }}</span>
          <span v-if="item.size" class="folder-viewer__size">{{ formatSize(item.size) }}</span>
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* ===== 容器（design 模式与树形模式共用） ===== */
.folder-viewer {
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
}

/* ===== design 模式 ===== */
.folder-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
  padding: 0 12px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  flex-shrink: 0;
  gap: 8px;
}

.folder-tabs {
  display: flex;
  flex-wrap: wrap;
  min-width: 0;
}

.folder-tab {
  padding: 0 16px;
  font-size: 14px;
  font-family: inherit;
  color: var(--text-2, rgb(102, 102, 102));
  background: none;
  border: none;
  cursor: pointer;
  position: relative;
  white-space: nowrap;
  line-height: 44px;
  transition: color 0.2s;

  &:hover {
    color: #409eff;
  }

  &.is-active {
    color: #409eff;
    font-weight: 500;

    &::after {
      content: '';
      position: absolute;
      bottom: -1px;
      left: 16px;
      right: 16px;
      height: 2px;
      background: #409eff;
    }
  }
}

.header-controls {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: auto;
  flex-shrink: 0;
}

.breadcrumb-back {
  font-size: 13px;
  font-family: inherit;
  color: #409eff;
  background: none;
  border: none;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.folder-pagination {
  display: flex;
  align-items: center;
  gap: 8px;
}

.page-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 4px;
  background: var(--fill-2, rgb(247, 248, 250));
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
  transition: all 0.2s;

  &:hover:not(:disabled) {
    background: #ecf5ff;
    color: #409eff;
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
}

.page-info {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  min-width: 32px;
  text-align: center;
}

.folder-grid {
  flex: 1;
  display: grid;
  align-content: start;
  padding: 12px;
  overflow: auto;
}

.folder-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 8px;
  border: none;
  background: none;
  font-family: inherit;
  cursor: pointer;
  height: max-content;
  transition: background 0.2s;

  &:hover {
    background: var(--fill-2, rgb(247, 248, 250));
  }
}

.item-icon {
  width: 48px;
  height: 48px;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-svg,
.icon-img {
  width: 100%;
  height: 100%;
}

.icon-img {
  object-fit: contain;
}

.item-name {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  text-align: center;
  word-break: break-all;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  max-width: 100%;
  line-height: 1.4;
}

.item-count {
  color: var(--text-3, rgb(136, 136, 136));
}

.folder-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3, rgb(136, 136, 136));
  font-size: 14px;
}

/* ===== 树形模式（studio 原有） ===== */
.folder-viewer__breadcrumb {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 16px;
  font-size: 12px;
  color: #6b7280;
  border-bottom: 1px solid #f3f4f6;
}

.folder-viewer__breadcrumb button {
  padding: 2px 4px;
  background: none;
  border: none;
  color: #2563eb;
  cursor: pointer;
  font-size: 12px;
  font-family: inherit;

  &:hover {
    text-decoration: underline;
  }
}

.folder-viewer__list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}

.folder-viewer__item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  border: none;
  border-radius: 6px;
  background: none;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.15s;

  &:hover {
    background: #f9fafb;
  }
}

.folder-viewer__icon {
  width: 20px;
  height: 20px;
  color: #f59e0b;
}

.folder-viewer__file-icon {
  width: 20px;
  height: 20px;
  object-fit: contain;
}

.folder-viewer__name {
  flex: 1;
  font-size: 14px;
  color: #374151;
  text-align: left;
}

.folder-viewer__size {
  font-size: 12px;
  color: #9ca3af;
}
</style>
