<!--
  20261214-chenweihua
  FolderViewer — 「文件」素材，渲染成工作台 /wecom/workbench 的「常用资料」卡片
  · 观感：列表 / 宫格双视图 + 右上角视图切换 + 文件夹面包屑钻取 + 底部翻页，
    尺寸与配色逐条照搬 wecom-workbench 的 .material-* 规则；
  · 行为：文件夹进入下一级（fileChildren），文件走全站统一预览 openFilePreview，与文件系统一致；
  · 数据：config.materials 存 `folder:<id>` / `file:<id>`（与【工作台设置】同一口径），
    节点没单独配置时回落 getWorkbenchCardConfig()，所以「在工作台设置里配过 → 预览直接生效」；
  · 外观：卡片外壳（背景 / 圆角 / 描边 / 阴影）不在这里写死 —— 节点的 studio-node__body
    已套用右侧【样式】面板设置的填充、圆角、描边、阴影（core/paint.ts 的 nodeVisualStyle），
    Viewer 再画一层会和节点圆角打架出现「双圆角」，且用户改背景也看不到效果。这里只留内边距与纵向布局。
-->
<script setup lang="ts">
/**
 * 20261214-chenweihua
 * FolderViewer — 常用资料（列表/宫格）
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { fileChildren, fileFolders, fileList } from '@/service/api/filemanager';
import FileIcons from '@/views/_business/filemanager/filemanager/components/FileIcons.vue';
import {
  type FileIconType,
  normalizeFileIcon
} from '@/views/_business/filemanager/filemanager/components/fileIconType';
// 直连轻模块，不走 @/components/file-viewer 桶文件：桶文件静态 re-export 十几个预览弹层，这里只用一个函数
import { openFilePreview } from '@/components/file-viewer/open-file-preview';
import type { FileListItem, FolderItem } from '@/types/api/filemanager';
import WecomIcon from '@/views/wecom/components/WecomIcon.vue';
import { ensureWorkbenchConfig, getWorkbenchCardConfig } from '@/views/wecom/components/workbench-config';
import type { MoreAction } from '../shared/PanelHeader.vue';
import type { FolderConfig } from '../../../types/business';

/** 展示行：与工作台的 MaterialRow 同构，差别只在 fileId 保持字符串（雪花 ID 禁止 Number 化） */
interface MaterialRow {
  /** 列表 key：配置项 folder:<id>/file:<id>，文件夹内子项 child:<id>（同层唯一即可） */
  id: string;
  /** 文件系统主键（字符串），用于 fileChildren / openFilePreview */
  fileId: string;
  name: string;
  /** 类型中文标签（已含 folder→文件夹 映射），列表视图的副标题 */
  type: string;
  size: string;
  /** 文件夹：点击进入下一级；文件：点击预览 */
  isFolder: boolean;
  /** 传给 FileIcons 的图标类型，与文件系统同一套归一化规则 */
  iconType: FileIconType;
  /** 原始项：预览要用的 fileHref / fileSize 都在上面 */
  raw: FileListItem;
}

/** 面包屑层级：钻进某个文件夹后压入一层，缓存该层条目，回跳不重复请求 */
interface MaterialCrumb {
  id: string;
  name: string;
  rows: MaterialRow[];
}

const props = withDefaults(
  defineProps<{
    config: FolderConfig;
    interactive?: boolean;
  }>(),
  { interactive: false }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

/* ── 标题 / 更多：沿用【设置-标题】里的既有开关，未配置就是工作台的默认标题 ── */

const title = computed(() => props.config?.title || '常用资料');
/** 总开关关掉时整条标题文字隐藏（与 PanelHeader 同语义），视图切换按钮仍留在标题行右侧 */
const showTitle = computed(() => props.config?.showBuiltinTitle !== false);

/** 「更多」入口：config.more（高级配置）优先，否则取标题 Tab 的内置开关 */
const moreAction = computed<MoreAction | null>(() => {
  const cfg = props.config as unknown as Record<string, unknown>;
  const action = (cfg.more ?? cfg.builtinMore) as MoreAction | undefined;
  return action?.enabled ? action : null;
});

/* ── 资料标识：节点配置优先，未配置回落工作台全局配置 ── */

/** 雪花 id 统一字符串化：null/undefined 视为无效项 */
function keyOf(id: unknown): string {
  return id === null || id === undefined ? '' : String(id);
}

/** 归一化标识列表：只认 folder:/file: 前缀、按原顺序去重，配置被写坏时不会渲染出半截 key */
function normalizeKeys(raw: unknown): string[] {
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
}

/** 工作台全局常用资料配置（节点未单独配置时兜底） */
const globalCfg = ref(getWorkbenchCardConfig());

const nodeKeys = computed(() => normalizeKeys(props.config?.materials));
const activeKeys = computed(() => (nodeKeys.value.length ? nodeKeys.value : normalizeKeys(globalCfg.value.materials)));

/** 生效视图：节点配置优先，其次工作台全局配置，都没有按列表 */
const configuredView = computed<'list' | 'grid'>(() => {
  const local = props.config?.materialView;
  if (local === 'list' || local === 'grid') return local;
  return globalCfg.value.materialView === 'grid' ? 'grid' : 'list';
});
/** 当前视图：可被右上角切换按钮改写，配置变化时同步回来 */
const viewMode = ref<'list' | 'grid'>(configuredView.value);
watch(configuredView, val => {
  viewMode.value = val;
});

onMounted(() => {
  // 只在依赖全局配置时才回源拉一次（已缓存则立即 resolve），失败保持默认值不打断编辑
  if (nodeKeys.value.length) return;
  ensureWorkbenchConfig()
    .then(cfg => {
      globalCfg.value = cfg;
    })
    .catch(() => undefined);
});

/* ── 文件系统解析：口径与 wecom-workbench 完全一致 ── */

/** 资料类型中文标签（后端 fileSuffix 归一化后查表，未知后缀显示大写后缀名） */
const materialTypeLabels: Record<string, string> = {
  folder: '文件夹',
  html: 'HTML',
  css: 'CSS',
  doc: 'Word',
  docx: 'Word',
  xls: 'EXCEL',
  xlsx: 'EXCEL',
  pdf: 'PDF'
};

/** 后缀 → FileIcons 图标类型（历史数据 fileType 可能是后缀也可能为空，兜底再查这张表） */
const SUFFIX_ICON: Record<string, FileIconType> = {
  jpg: 'image',
  jpeg: 'image',
  png: 'image',
  gif: 'image',
  webp: 'image',
  bmp: 'image',
  svg: 'image',
  mp4: 'video',
  avi: 'video',
  mov: 'video',
  mkv: 'video',
  mp3: 'audio',
  wav: 'audio',
  flac: 'audio',
  m4a: 'audio',
  pdf: 'pdf',
  doc: 'word',
  docx: 'word',
  rtf: 'word',
  xls: 'excel',
  xlsx: 'excel',
  csv: 'excel',
  ppt: 'ppt',
  pptx: 'ppt',
  txt: 'text',
  md: 'text',
  log: 'text',
  zip: 'zip',
  rar: 'zip',
  '7z': 'zip',
  tar: 'zip',
  gz: 'zip'
};

/** 取小写、去前置点号的后缀 */
function fileSuffixOf(item: FileListItem): string {
  return (item.fileSuffix || '').toLowerCase().replace(/^\./, '');
}

/** 文件夹判定：配置 key 前缀优先，其次后端 fileType（dir 是文库栏目的历史值） */
function isFolderItem(item: FileListItem, key: string): boolean {
  return key.startsWith('folder:') || item.fileType === 'folder' || item.fileType === 'dir';
}

/** 图标类型：文件夹恒 folder；文件先按 fileType 归一化，落不到再按后缀推断 */
function resolveMaterialIcon(item: FileListItem, folder: boolean): FileIconType {
  if (folder) return 'folder';
  const byType = normalizeFileIcon(item.fileType ?? '');
  // normalizeFileIcon 未命中统一回落 'file'，此时才有必要再查后缀表
  if (byType !== 'file') return byType;
  return SUFFIX_ICON[fileSuffixOf(item)] ?? 'file';
}

/** 文件大小（字节）→ 展示文本；未知/文件夹显示占位 */
function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '--';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** FileListItem → 展示行（folder:/file: 复合 key 与配置存储格式一致） */
function toMaterialRow(item: FileListItem, key: string): MaterialRow {
  const folder = isFolderItem(item, key);
  const ext = folder ? 'folder' : fileSuffixOf(item);
  return {
    id: key,
    fileId: keyOf(item.id),
    name: item.fileName || '',
    type: materialTypeLabels[ext] || (ext ? ext.toUpperCase() : 'FILE'),
    size: folder ? '--' : formatFileSize(item.fileSize),
    isFolder: folder,
    iconType: resolveMaterialIcon(item, folder),
    raw: item
  };
}

/** 单次取条目的上限（配置回查与目录钻取共用，卡片一屏放不下就走前端分页/滚动） */
const QUERY_LIMIT = 200;

/** 配置勾选解析出的资料列表（加载前/失败为空） */
const materialRows = ref<MaterialRow[]>([]);
/** 面包屑栈：空=在「配置勾选的资料」这一层 */
const crumbs = ref<MaterialCrumb[]>([]);
/** 取数进行中：防连点重复入栈，同时驱动空态文案 */
const loading = ref(false);
/** 宫格当前页码（声明在取数逻辑之前，watch immediate 回调会重置它） */
const page = ref(1);

/** 当前层数据源：钻取中取栈顶目录，否则取配置解析出的资料列表 */
const materialSource = computed<MaterialRow[]>(() => {
  const stack = crumbs.value;
  return stack.length ? stack[stack.length - 1].rows : materialRows.value;
});

/**
 * 按标识回查文件系统：文件夹取 fileFolders()、文件取 fileList() 首页大分页，
 * 再按配置顺序组装（回查不到的失效项直接跳过，不会渲染出空白格子）。
 */
async function loadMaterials(keys: string[]): Promise<void> {
  crumbs.value = [];
  page.value = 1;
  if (!keys.length) {
    materialRows.value = [];
    return;
  }
  loading.value = true;
  try {
    const [folderRes, fileRes] = await Promise.all([fileFolders(), fileList({ pageNo: 1, pageSize: QUERY_LIMIT })]);
    const byKey = new Map<string, FileListItem>();
    ((folderRes.data || []) as FolderItem[]).forEach(f => {
      const id = keyOf(f?.id);
      if (id) byKey.set(`folder:${id}`, f as unknown as FileListItem);
    });
    ((fileRes.data?.list || []) as FileListItem[]).forEach(f => {
      const id = keyOf(f?.id);
      if (id && f.fileType !== 'folder' && f.fileType !== 'dir') byKey.set(`file:${id}`, f);
    });
    materialRows.value = keys.filter(k => byKey.has(k)).map(k => toMaterialRow(byKey.get(k)!, k));
  } catch (err) {
    // eslint-disable-next-line no-console -- 画布取数失败需留痕，不弹错误打断编辑
    console.error('[FolderViewer] 常用资料加载失败:', err);
    materialRows.value = [];
  } finally {
    loading.value = false;
  }
}

/**
 * 设置里改选资料要立刻重取。比对拼接串而不是数组引用：
 * config 每改一次都会生成新数组，直接 watch 数组会导致重复请求。
 */
watch(
  () => activeKeys.value.join('|'),
  () => void loadMaterials(activeKeys.value),
  { immediate: true }
);

/** 进入文件夹（与文件管理页同一接口，一页取满后前端分页） */
async function enterMaterialFolder(row: MaterialRow): Promise<void> {
  if (loading.value) return;
  loading.value = true;
  try {
    const { data } = await fileChildren(row.fileId, '0', 1, QUERY_LIMIT);
    const rows = ((data?.list || []) as FileListItem[]).map(f => toMaterialRow(f, `child:${keyOf(f.id)}`));
    crumbs.value = [...crumbs.value, { id: row.fileId, name: row.name, rows }];
    page.value = 1;
  } catch (err) {
    // eslint-disable-next-line no-console -- 目录取数失败需留痕，不弹错误打断编辑
    console.error('[FolderViewer] 资料目录加载失败:', err);
  } finally {
    loading.value = false;
  }
}

/** 资料条点击：文件夹→进入下一级，文件→与文件系统同款预览；编辑态不响应（节点仍可拖动） */
function openMaterial(row: MaterialRow): void {
  if (!props.interactive) return;
  if (row.isFolder) {
    void enterMaterialFolder(row);
    return;
  }
  openFilePreview({
    fileId: row.fileId,
    fileName: row.name,
    fileHref: row.raw.fileHref || '',
    fileSize: row.raw.fileSize ?? null
  });
}

/** 面包屑跳转：index=-1 回到资料层（清空栈），否则截断到第 index 层 */
function goMaterialCrumb(index: number): void {
  // 末级就是当前所在目录，点了没意义，短路掉避免重复拉同一级数据
  if (index >= crumbs.value.length - 1) return;
  crumbs.value = index < 0 ? [] : crumbs.value.slice(0, index + 1);
  page.value = 1;
}

/* ── 分页：宫格按节点实测尺寸反推行列，列表整层滚动（与工作台的展示口径一致） ── */

/** 宫格最小列宽 / 间隙，必须与 CSS 里 .material-grid 的 minmax + gap 严格一致，否则算出的行列数会偏差一格 */
const GRID_MIN_COL = 120;
const GRID_GAP = 6;
/**
 * 宫格单格基准高度 = 上下内边距 20 + 图标盒 36 + 间距 6 + 名称两行 32 = 94
 * 20261215-chenweihua：名称放开到最多两行（见 CSS .material-grid-name 的行钳制）后，
 * 基准必须按两行取 —— 按一行算会把行数多算一行，行高再被 minmax(0,1fr) 均摊掉，
 * 第二行直接裁没，等于白改。CSS 调字号/内边距时这个值要跟着重算。
 */
const GRID_ITEM_H = 94;

/** 宫格元素（v-if 切视图时模板 ref 会跟着换） */
const gridEl = ref<HTMLElement | null>(null);
/** 实测列数 / 行数（首帧未测量时先按 1，避免闪空白） */
const gridCols = ref(1);
const gridRowCount = ref(1);

/**
 * 按网格元素的实测宽高反推行列数。
 * 列宽有 120px 下限，多塞一列资料名就挤断了，所以用 floor；
 * 行数用 round 不用 floor —— floor 会留下最多一整行的空带，
 * round 之后行高由 minmax(0, 1fr) 等分掉整块高度，既不空着也只比基准高一点。
 * 这里量的是网格自身（已排除卡片 18px 左右内边距），与工作台量卡片再减 36 等价。
 */
function measureGrid() {
  const el = gridEl.value;
  if (!el || el.clientWidth <= 0) return;
  const minSpan = GRID_MIN_COL + GRID_GAP;
  gridCols.value = Math.max(1, Math.floor((el.clientWidth + GRID_GAP) / minSpan));
  gridRowCount.value = Math.max(1, Math.round((el.clientHeight + GRID_GAP) / (GRID_ITEM_H + GRID_GAP)));
}

/** 节点在画布上随时可被拖动缩放、列表/宫格又是两个不同的 DOM，按 ref 变化统一挂/摘观察 */
let resizeObserver: ResizeObserver | null = null;
watch(gridEl, el => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (el && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(measureGrid);
    resizeObserver.observe(el);
  }
  measureGrid();
});
onMounted(() => {
  nextTick(measureGrid);
});
onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});

/** 宫格行高交给实测行数等分，覆盖 CSS 里按内容成行的缺省值 */
const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${gridCols.value}, minmax(0, 1fr))`,
  gridTemplateRows: `repeat(${gridRowCount.value}, minmax(0, 1fr))`
}));

/**
 * 每页条数：
 * · 宫格 = 实测列数 × 行数，节点摆得下就不出现分页条；
 * · 列表 = 当前层全部条目（.material-list 自身 overflow-y: auto 滚动），与工作台一致不分页。
 */
const pageSize = computed(() =>
  viewMode.value === 'grid'
    ? Math.max(1, gridCols.value * gridRowCount.value)
    : Math.max(1, materialSource.value.length)
);
const totalPages = computed(() => Math.max(1, Math.ceil(materialSource.value.length / pageSize.value)));
const pagedMaterialList = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return materialSource.value.slice(start, start + pageSize.value);
});
/** 节点变大/切回资料层后每页容量上升，当前页可能越界，回落到最后一页 */
watch(totalPages, n => {
  if (page.value > n) page.value = n;
});
/** 超过一页才出现分页控件 */
const showPager = computed(() => viewMode.value === 'grid' && materialSource.value.length > pageSize.value);

/** 上一页 */
function materialPrevPage(): void {
  if (page.value > 1) page.value -= 1;
}
/** 下一页 */
function materialNextPage(): void {
  if (page.value < totalPages.value) page.value += 1;
}
</script>

<template>
  <div class="folder-viewer" :class="{ 'folder-viewer--interactive': interactive }">
    <!-- 卡片头：标题（或钻取面包屑） + 视图切换 + 更多，排布同工作台 .material-card .card-header -->
    <div class="material-header">
      <div class="material-title">
        <!-- 第 0 级固定是「常用资料」本身，点它退出钻取；末级是当前目录，纯文本不可点 -->
        <div v-if="crumbs.length" class="material-breadcrumb">
          <span class="material-crumb" role="button" tabindex="0" @click="goMaterialCrumb(-1)">
            <WecomIcon name="chevron-left" :size="14" color="rgb(var(--text-3))" />
            {{ title }}
          </span>
          <span v-for="(crumb, i) in crumbs" :key="crumb.id" class="material-crumb-group">
            <span class="material-crumb-sep">/</span>
            <span
              class="material-crumb"
              :class="{ 'is-current': i === crumbs.length - 1 }"
              :role="i === crumbs.length - 1 ? undefined : 'button'"
              :tabindex="i === crumbs.length - 1 ? undefined : 0"
              @click="goMaterialCrumb(i)"
            >
              {{ crumb.name }}
            </span>
          </span>
        </div>
        <span v-else-if="showTitle" class="material-title-text">
          <!-- 与工作台一致：folder-open 线性图标 + 主色文字，不加粗 -->
          <WecomIcon name="folder-open" :size="14" color="rgb(var(--primary-color))" />
          <span>{{ title }}</span>
        </span>
      </div>
      <div class="material-header-right">
        <div class="view-toggle">
          <button
            type="button"
            class="view-toggle-btn"
            :class="{ active: viewMode === 'list' }"
            title="列表"
            @click="viewMode = 'list'"
          >
            <WecomIcon
              name="list"
              :size="14"
              :color="viewMode === 'list' ? 'rgb(var(--primary-color))' : 'rgb(var(--text-3))'"
            />
          </button>
          <button
            type="button"
            class="view-toggle-btn"
            :class="{ active: viewMode === 'grid' }"
            title="宫格"
            @click="viewMode = 'grid'"
          >
            <WecomIcon
              name="grid"
              :size="14"
              :color="viewMode === 'grid' ? 'rgb(var(--primary-color))' : 'rgb(var(--text-3))'"
            />
          </button>
        </div>
        <span v-if="moreAction" class="material-more" @click="emit('more', moreAction)">更多</span>
      </div>
    </div>

    <!-- 空态：占满内容区居中，避免渲染一个空白卡片体（资料被删/目录里没有子项） -->
    <div v-if="!pagedMaterialList.length" class="material-empty">
      {{ loading ? '加载中…' : '暂无数据' }}
    </div>

    <!-- ── 列表视图：多列网格，列数由 CSS 按宽度自适应，条目多时在卡片内滚动 ── -->
    <div v-else-if="viewMode === 'list'" class="material-list">
      <div
        v-for="item in pagedMaterialList"
        :key="item.id"
        class="material-list-item"
        role="button"
        :tabindex="loading ? -1 : 0"
        :title="item.isFolder ? '进入文件夹' : '预览文件'"
        @click="openMaterial(item)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="material-list-icon">
          <FileIcons :type="item.iconType" :size="28" />
        </div>
        <div class="material-list-main">
          <span class="material-list-name">{{ item.name }}</span>
          <span class="material-list-meta">
            {{ item.type }}
            <template v-if="item.size">· {{ item.size }}</template>
          </span>
        </div>
      </div>
    </div>

    <!-- ── 宫格视图：行列数按节点实测尺寸反推，摆不下的走底部分页 ── -->
    <div v-else ref="gridEl" class="material-grid" :style="gridStyle">
      <div
        v-for="item in pagedMaterialList"
        :key="item.id"
        class="material-grid-item"
        role="button"
        :tabindex="loading ? -1 : 0"
        :title="item.isFolder ? '进入文件夹' : '预览文件'"
        @click="openMaterial(item)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="material-grid-icon">
          <FileIcons :type="item.iconType" :size="32" />
        </div>
        <span class="material-grid-name">{{ item.name }}</span>
      </div>
    </div>

    <!-- 分页控件（当前层条数超过一屏时显示） -->
    <div v-if="showPager" class="material-pagination">
      <button type="button" class="material-page-btn" :disabled="page === 1" @click="materialPrevPage">
        <WecomIcon name="chevron-left" :size="14" color="rgb(var(--text-2))" />
      </button>
      <span class="material-page-info">{{ page }} / {{ totalPages }}</span>
      <button type="button" class="material-page-btn" :disabled="page === totalPages" @click="materialNextPage">
        <WecomIcon name="chevron-right" :size="14" color="rgb(var(--text-2))" />
      </button>
    </div>
  </div>
</template>

<style scoped>
/* 卡片外壳（背景/圆角/描边/阴影）由节点承载，见文件头说明；这里只有内边距与纵向布局 */
.folder-viewer {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
  padding: 16px 18px;
  /* 编辑态不接指针（节点仍可拖拽/选中），预览态由 --interactive 打开 */
  pointer-events: none;
}
.folder-viewer--interactive {
  pointer-events: auto;
}

.material-header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.material-title {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  color: rgb(var(--primary-color));
}
/* 标题：工作台是真·NTabs 的选中态 tab（.card-title-btn + .wecom-tab-label，见 wecom-tabs.css:84），
   这里不引组件、只用 CSS 复刻同一个外观：主色 14px 不加粗 + 底部 2px 主色下划线。 */
.material-title-text {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 0;
  border-bottom: 2px solid rgb(var(--primary-color));
  font-weight: 400;
}
.material-header-right {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12px;
}

/* 视图切换按钮组（工作台 .view-toggle 同款：灰底轨道 + 选中白底带阴影） */
.view-toggle {
  display: flex;
  gap: 4px;
  padding: 3px;
  background: var(--fill-2);
  border-radius: 8px;
}
.view-toggle-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
  transition:
    background 0.2s,
    box-shadow 0.2s;
}
.view-toggle-btn:hover {
  background: var(--hover-strong);
}
.view-toggle-btn.active {
  background: rgb(var(--container-bg-color));
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}
.material-more {
  margin-left: 12px;
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s;
}
.material-more:hover {
  color: rgb(var(--primary-color));
}

/* 面包屑：钻进文件夹后直接占标题位（工作台 .material-breadcrumb 同款） */
.material-breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px;
  font-size: 14px;
  color: var(--text-3);
}
.material-crumb-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
.material-crumb {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 4px;
  border-radius: 4px;
  cursor: pointer;
}
.material-crumb:hover {
  color: rgb(var(--primary-color));
}
.material-crumb.is-current {
  color: var(--text-1);
  cursor: default;
}
.material-crumb-sep {
  color: var(--text-3);
}

/* ── 列表视图（尺寸照搬工作台 .material-list / .material-list-item） ── */
.material-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 8px;
  /* 必须顶格：grid 默认 align-content:stretch，条目少时会自动行被均摊拉高，
     出现一条条巨大的空壳（工作台同规则也带这一行） */
  align-content: start;
  flex: 1;
  min-height: 0;
  /* 多列排布后一屏基本看得全，条目超出再在卡片内滚动，不叠前端分页 */
  overflow-y: auto;
}
.material-list-item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 8px 10px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease;
}
/* hover 观感（浅主色底 + 上浮 + 轻阴影 + 文字转主色）与工作台逐条一致 */
.material-list-item:hover {
  background: color-mix(in srgb, rgb(var(--primary-color)) 8%, var(--mix-base));
  transform: translateY(-2px);
  box-shadow: 0 4px 10px color-mix(in srgb, rgb(var(--primary-color)) 10%, transparent);
}
.material-list-item:hover .material-list-name {
  color: rgb(var(--primary-color));
}
.material-list-item:hover .material-list-meta {
  color: rgb(var(--primary-color));
  opacity: 0.8;
}
.material-list-icon {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  /* 图标自身已带白底圆角，容器不再叠背景，只作尺寸约束 */
  overflow: hidden;
}
.material-list-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.material-list-name {
  min-width: 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  /* 20261215-chenweihua：与工作台同规则 —— 名称可换行，最多两行后打省略号 */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow-wrap: anywhere;
  overflow: hidden;
}
.material-list-meta {
  font-size: 11px;
  color: var(--text-3);
}

/* ── 宫格视图（尺寸照搬工作台 .material-grid / .material-grid-item） ──
   列宽/行高由 measureGrid() 按节点实测尺寸算出后用行内样式写死，
   CSS 这里只留 auto-fill 的兜底值（首帧未测量时不至于挤成一列）。 */
.material-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 6px;
  flex: 1;
  min-height: 0;
  align-content: start;
  overflow: hidden;
}
.material-grid-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  min-height: 0;
  /*
    20261215-chenweihua：行高由 measureGrid() 算出的行数均摊，节点摆得矮时均摊结果会不足两行，
    这里自己裁掉，免得第二行名称溢出格子压到下一行上面。
  */
  overflow: hidden;
  padding: 10px 6px;
  border-radius: 10px;
  cursor: pointer;
  transition: background 0.15s;
}
.material-grid-item:hover {
  background: var(--fill-2);
}
.material-grid-icon {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.material-grid-name {
  font-size: 12px;
  color: var(--text-1);
  max-width: 100%;
  /* 换行后第二行要接着居中，与工作台 .material-grid-name 一致（原先单行不换行，居中靠的是块居中） */
  text-align: center;
  /* 20261215-chenweihua：同工作台 —— 名称可换行，最多两行后打省略号 */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow-wrap: anywhere;
  overflow: hidden;
}

.material-empty {
  display: flex;
  flex: 1;
  min-height: 0;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--text-3);
}

/* 分页控件（工作台 .material-pagination 同款），贴住内容区下沿，不额外撑高 */
.material-pagination {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding-top: 8px;
}
.material-page-btn {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--divider-base);
  background: rgb(var(--container-bg-color));
  border-radius: 6px;
  cursor: pointer;
  transition:
    border-color 0.15s,
    color 0.15s,
    opacity 0.15s;
}
.material-page-btn:hover:not(:disabled) {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}
.material-page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.material-page-info {
  min-width: 50px;
  font-size: 12px;
  color: var(--text-2);
  text-align: center;
}
</style>
