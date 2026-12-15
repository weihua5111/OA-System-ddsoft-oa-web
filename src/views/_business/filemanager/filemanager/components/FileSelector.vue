<script setup lang="ts">
/**
 * 20261109-chenweihua：文件管理模块的文件选择器。
 *
 * <p>本组件此前只被同目录的 FileSelectorDemo 引用，且从未真正工作过：
 * ① loadFileList 判的是 `res.code === 200`，但 request 层 transform 已把 R 外壳剥掉，
 *    拿到的就是业务载荷本身，`res.code` 恒为 undefined ⇒ 列表永远为空；
 * ② 选中态靠 `row.selected`，而 NDataTable 的 selection 列由组件内部维护 checkedKeys，
 *    并不回写 row.selected ⇒ selectedFiles 永远为空 ⇒ 点「确认」永远提示"请选择文件"；
 * ③ 目录翻页传的是 `parentId`，后端字段名是 `fileParentId`。</p>
 *
 * <p>本次一并修好，并接入流程步骤配置的「在线文档→选择模板」场景。</p>
 */
import { computed, h, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { Search } from '@element-plus/icons-vue';
import * as fileApi from '@/service/api/filemanager';
import { formatSize } from '@/utils/format-size';
import { formatCellTime } from '@/utils/format';
import type { FileListItem, FolderItem } from '@/types/api/filemanager';
import { $t } from '@/locales';
import FileIcons from './FileIcons.vue';
import type { FileIconType } from './fileIconType';

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    /** 是否允许选择文件夹 */
    allowFolder?: boolean;
    /** 是否允许多选 */
    allowMultiple?: boolean;
    /** 弹窗标题 */
    title?: string;
    /**
     * 20261215-chenweihua：弹层层级。默认不传，沿用 naive-ui 自己的层级；
     * 仅当宿主本身是高层级浮层（如页面设计器悬浮工作条的设置弹窗 z-index 12000）时需要显式抬高，
     * 否则本弹窗会被宿主浮层盖住、点不了。
     */
    zIndex?: number;
  }>(),
  {
    allowFolder: false,
    allowMultiple: false,
    title: '',
    zIndex: undefined
  }
);

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  confirm: [files: FileListItem[]];
}>();

const message = useMessage();

const dialogVisible = computed({
  get: () => props.modelValue,
  set: val => emit('update:modelValue', val)
});

const dialogTitle = computed(() => props.title || $t('filemanager.selector.dialogTitle'));

const fileList = ref<FileListItem[]>([]);
const searchKeyword = ref('');
const filterType = ref<string | null>(null);
const viewMode = ref<'list' | 'grid'>('list');
const currentPage = ref(1);
const pageSize = ref(20);
const totalCount = ref(0);
const currentFolderId = ref<number | null>(null);
const breadcrumbList = ref<{ id: number | null; name: string }[]>([{ id: null, name: '' }]);
const loading = ref(false);

/**
 * 20261109-chenweihua：目录类型判定统一入口。
 *
 * <p>为什么必须兼容两种取值：库里目录现在存的是 {@code folder}，但旧系统遗留数据存的是
 * {@code dir}（文件管理主页 filemanager/index.vue 里的 FOLDER_FILE_TYPES 就是这么兼容的）。
 * 本组件原先只判 {@code fileType === 'folder'}，后果是：
 * ① 老数据的目录双击/单击进不去 —— 用户被卡在根目录，无法选到子目录里的文件；
 * ② 老数据的目录在选择列里<b>可以被打勾</b> —— 用户选中后点确认，后端拒绝复制，
 *    前端只能报一句"复制失败"，用户完全不知道为什么。</p>
 */
const FOLDER_FILE_TYPES = ['dir', 'folder'];
const isFolderItem = (item?: { fileType?: string } | null) =>
  Boolean(item) && FOLDER_FILE_TYPES.includes(item?.fileType ?? '');

/**
 * 选中态用 checkedRowKeys 承载（naive-ui 表格/单选列的官方口径），
 * 不再依赖 row.selected —— 那个字段表格组件不会回写，导致「确认」拿不到任何选中项。
 */
const checkedRowKeys = ref<Array<string | number>>([]);

/**
 * 20261109-chenweihua：已选文件对象缓存（id → 行数据）。
 *
 * <p>为什么需要它：原先 selectedFiles 是从「当前页的 fileList」里回查的，
 * 于是翻页时必须清空 checkedRowKeys（否则拿到的是不在当前页的行），
 * 用户在第 1 页勾好文件翻到第 2 页再翻回来，选中的东西就没了 ——
 * 选择器理应允许跨页累计选择。</p>
 *
 * <p>现在改成：checkedRowKeys 存"选了哪些 id"（权威），本缓存存"这些 id 对应哪一行"
 * （跨页保留），两者合起来才能还原出完整的选中项。</p>
 */
const selectedFileCache = ref<Record<string, FileListItem>>({});

/**
 * 文件类型筛选的取值必须与后端 {@code guessFileType} 的词表一致：
 * folder / image / video / audio / pdf / word / excel / ppt / text / zip / other。
 *
 * <p>20261109-chenweihua 修 bug：原先「文档」筛选用的是 {@code 'doc'}，
 * 而后端从来不会写出 'doc'（doc/docx 一律归为 'word'）⇒ 该筛选<b>永远筛不出任何行</b>，
 * 用户选「文档」后列表直接空掉，看起来像功能坏了。</p>
 */
const filterTypeOptions = computed(() => [
  { label: $t('common.all'), value: '' },
  { label: $t('filemanager.selector.filterImage'), value: 'image' },
  { label: $t('filemanager.selector.filterDoc'), value: 'word' },
  { label: $t('filemanager.selector.filterVideo'), value: 'video' },
  { label: $t('filemanager.selector.filterZip'), value: 'zip' }
]);

/**
 * 文件图标类型 / 颜色的映射表。
 * 用查表代替长 switch —— switch 每个 case 都算一个分支，复杂度会随类型增长而爆掉。
 *
 *  图标 key 必须落在 FileIconType 字面量联合内（见 fileIconType.ts），
 * 直接写 Record<string, string> 会让 vue-tsc 报「string 不能赋给字面量联合」。
 */
const FILE_ICON_TYPE_MAP: Record<string, FileIconType> = {
  folder: 'folder',
  dir: 'folder',
  image: 'image',
  jpg: 'image',
  jpeg: 'image',
  png: 'image',
  gif: 'image',
  video: 'video',
  mp4: 'video',
  avi: 'video',
  mov: 'video',
  audio: 'audio',
  mp3: 'audio',
  wav: 'audio',
  aac: 'audio',
  zip: 'zip',
  rar: 'zip',
  '7z': 'zip',
  pdf: 'pdf',
  doc: 'word',
  docx: 'word',
  xls: 'excel',
  xlsx: 'excel',
  ppt: 'ppt',
  pptx: 'ppt',
  text: 'text',
  txt: 'text'
};

const FILE_ICON_COLOR_MAP: Record<string, string> = {
  folder: '#FBBF24',
  dir: '#FBBF24',
  image: '#10B981',
  jpg: '#10B981',
  jpeg: '#10B981',
  png: '#10B981',
  gif: '#10B981',
  video: '#8B5CF6',
  mp4: '#8B5CF6',
  avi: '#8B5CF6',
  mov: '#8B5CF6',
  audio: '#EC4899',
  mp3: '#EC4899',
  wav: '#EC4899',
  aac: '#EC4899',
  zip: '#3B82F6',
  rar: '#3B82F6',
  '7z': '#3B82F6',
  doc: '#3B82F6',
  docx: '#3B82F6',
  xls: '#22C55E',
  xlsx: '#22C55E',
  ppt: '#F97316',
  pptx: '#F97316',
  pdf: '#EF4444',
  text: '#6B7280',
  txt: '#6B7280'
};

/** 文件图标类型（按后端 fileType 归类） */
const getFileIconType = (type?: string): FileIconType => FILE_ICON_TYPE_MAP[type ?? ''] ?? 'file';

/** 文件图标颜色 */
const getFileIconColor = (type?: string) => FILE_ICON_COLOR_MAP[type ?? ''] ?? '#6B7280';

const tableColumns = computed<DataTableColumns<FileListItem>>(() => [
  {
    // naive-ui 2.45 的 DataTable 只有 'selection' / 'expand' 两种内置列类型，没有 radio。
    // 单选靠 @update:checked-row-keys 里裁剪（只保留最后勾上的那个）来实现，
    // 而不是依赖表格组件自己的单选语义。
    type: 'selection',
    width: 50,
    disabled: (row: FileListItem) => isFolderItem(row) && !props.allowFolder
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
    // 20261215-chenweihua：目录一律给 '-'。原先只判 'folder'，dir（文库栏目）会显示成 0 B，
    // 而这里补进来的目录行 fileSize 本来就是 0，显示 0 B 会让人以为是个空文件。
    render: row => (isFolderItem(row) ? '-' : formatSize(row.fileSize))
  },
  {
    title: $t('filemanager.column.updateTime'),
    key: 'createTime',
    width: 180,
    // 20261215-chenweihua：后端给的是 ISO 带 Z 的 UTC 串（2026-12-15T03:31:49.883Z），
    // 原样渲染既露 T/Z 又比本地时间早 8 小时，统一走 formatCellTime。
    render: row => formatCellTime(row.createTime)
  }
]);

/** 当前选中的文件对象（按 checkedRowKeys 回查跨页缓存） */
const selectedFiles = computed(() => {
  return checkedRowKeys.value
    .map(key => selectedFileCache.value[String(key)])
    .filter((item): item is FileListItem => Boolean(item));
});

/** 从 request 的 { data, error } 二元组里取业务载荷（兼容直接返回载荷的旧写法） */
function unwrapPayload(res: any): any {
  if (res && typeof res === 'object' && 'data' in res) return res.data;
  return res;
}

/** 全局搜索：关键词非空时走服务端搜索 */
async function fetchSearchResult(keyword: string) {
  const res: any = await fileApi.fileManagerSearchAll(keyword, currentPage.value, pageSize.value);
  return unwrapPayload(res);
}

/** 根目录列表 */
async function fetchRootResult() {
  const res: any = await fileApi.fileRoot('0', currentPage.value, pageSize.value);
  return unwrapPayload(res);
}

/** 子目录列表 */
async function fetchChildrenResult(parentId: number) {
  const res: any = await fileApi.fileChildren(parentId, '0', currentPage.value, pageSize.value);
  return unwrapPayload(res);
}

/**
 * 20261215-chenweihua：目录清单（前端按层级切分后补进列表）。
 *
 * <p>为什么明明有 /root、/children 还要再拉一次 /folders：这两条列表 SQL 取目录的硬条件是
 * {@code file_parent_id IS NULL}（FeFileManagerMapper.xml 的 selectRootFilesPage），而库里存在
 * parent 写成 0 的目录（旧系统迁移数据、以及早期「新建文件夹」把根传成 0 的遗留），
 * 它们既不出现在根目录列表里，又没有别的入口能点进去 —— 于是弹框里一个文件夹都看不到，
 * 只能选文件。/folders 是文件管理左侧目录树的同源接口（selectAllFolders），SQL 里没有这个
 * NULL 限制，能看到的所有目录都在里面，所以由它来兜底，前端再按当前层级自己切一刀。</p>
 *
 * <p>开销可控：只在 allowFolder=true 时才请求，一次打开内缓存复用（翻页、钻取都不重发），
 * 只挑文件的调用方（流程模板、菜单图标、应用封面）一个多余字节都不拉。</p>
 */
const allFolders = ref<FolderItem[]>([]);
let foldersFetched = false;

/** 父级归一：null / undefined / '' / 0 / '0' 一律视为根目录，兼容两种历史写法 */
function normalizeParentId(value: unknown): string {
  return value === null || value === undefined || value === '' || String(value) === '0' ? '0' : String(value);
}

/** 拉取目录清单（失败不置位，下次进列表会重试） */
async function ensureFoldersLoaded(): Promise<void> {
  if (foldersFetched) return;
  try {
    const res: any = await fileApi.fileFolders();
    const payload = unwrapPayload(res);
    const rows = Array.isArray(payload) ? payload : payload?.list;
    // 没拿到数组就不置位，下次进列表还会重试（接口偶发失败不该让目录整轮都看不见）
    if (Array.isArray(rows)) {
      allFolders.value = rows;
      foldersFetched = true;
    }
  } catch {
    allFolders.value = [];
  }
}

/**
 * 当前层级下、接口列表没返回的目录行。
 * 已经由 /root 或 /children 返回的目录（按 id 比对）不重复补，避免一个目录出两行。
 *
 * <p>根层级还要额外捞「孤儿目录」：/folders 是按可见性过滤的（创建者 / 公开 / 授权），
 * 子目录可见而父目录不可见（父目录被删了、或没授权给当前用户）时，这个子目录按 parent
 * 匹配在任何一层都落不进来 —— 不在根上抬一手就永远没有入口，和没修之前一个表现。
 * 库里 parent 指向已删除目录的历史数据同理。</p>
 */
function buildMissingFolderRows(parentId: number | null, existed: Set<string>): FileListItem[] {
  const key = normalizeParentId(parentId);
  // 清单里已知的目录 id：父级不在其中 = 这层挂不上去，只能在根上显示
  const knownIds = new Set(allFolders.value.map(f => String(f.id)));
  return allFolders.value
    .filter(f => {
      const parentKey = normalizeParentId(f.fileParentId);
      const hitCurrentLevel = parentKey === key || (key === '0' && !knownIds.has(parentKey));
      return hitCurrentLevel && !existed.has(String(f.id));
    })
    .map(
      f =>
        ({
          id: f.id,
          fileName: f.fileName,
          // 保留 dir（文库栏目）与 folder 的区别，图标/颜色按后端原值走
          fileType: f.fileType === 'dir' ? 'dir' : 'folder',
          fileSize: 0,
          createTime: f.createTime ?? ''
        }) as FileListItem
    );
}

/** 搜索词为空时走目录浏览，非空时走服务端全局搜索 */
const loadFileList = async () => {
  loading.value = true;
  try {
    const keyword = searchKeyword.value.trim();
    let payload: any;

    if (keyword) {
      // 20261005-chenweihua：全局搜索接口已按 userId 过滤权限
      payload = await fetchSearchResult(keyword);
    } else if (currentFolderId.value === null) {
      payload = await fetchRootResult();
    } else {
      payload = await fetchChildrenResult(currentFolderId.value);
    }

    let list: FileListItem[] = Array.isArray(payload?.list) ? payload.list : [];
    const total = Number(payload?.total) || list.length;

    if (filterType.value) {
      // 注意：根目录/子目录接口不接受 fileType 参数，只能在已取回的当页数据里过滤。
      // 因此筛选生效时页码要按"当前页筛完剩多少"来算 —— 否则分页器会翻出
      // 一堆"翻过去发现是空的"页（总数仍是后端的未筛选总数）。
      list = list.filter(f => f.fileType === filterType.value);
    }

    // 20261215-chenweihua：允许选目录时补齐当前层级的目录行（原因见 allFolders 处的注释）。
    // 只在「浏览」态补：搜索态返回的是全库文件，不属于当前层级，混进来双击进不去、面包屑也对不上。
    // 目录置顶，和后端 ORDER BY file_type IN ('folder','dir') DESC 的排序保持同一手感。
    if (props.allowFolder && !keyword && (!filterType.value || filterType.value === 'folder')) {
      await ensureFoldersLoaded();
      const existed = new Set(list.map(f => String(f.id)));
      const extra = buildMissingFolderRows(currentFolderId.value, existed);
      if (extra.length > 0) list = [...extra, ...list];
    }

    fileList.value = list;
    totalCount.value = filterType.value ? list.length : total;
    // 20261109-chenweihua：把本页数据并入"已选文件缓存"，
    // 这样翻页/换目录后仍能还原之前选中的行（跨页累计选择）。
    // 这里<b>不清空</b> checkedRowKeys —— 翻页清空选中是反直觉的。
    const cache = { ...selectedFileCache.value };
    list.forEach(item => {
      if (item?.id !== undefined && item?.id !== null) {
        cache[String(item.id)] = item;
      }
    });
    selectedFileCache.value = cache;
  } catch (error: any) {
    message.error($t('filemanager.selector.loadFailed', { reason: error.message }));
    fileList.value = [];
    totalCount.value = 0;
  } finally {
    loading.value = false;
  }
};

const enterFolder = (folder: FileListItem) => {
  breadcrumbList.value.push({ id: folder.id, name: folder.fileName });
  currentFolderId.value = folder.id;
  currentPage.value = 1;
  loadFileList();
};

/**
 * 20261109-chenweihua：搜索输入防抖。
 *
 * <p>原先 @input 直接打接口，用户每敲一个字就发一次全库搜索请求，
 * 一次中文输入（联想候选）能打 3~5 次，键盘不离手就先把后端打满了。
 * 300ms 是"停止输入才搜"的常规手感。</p>
 */
let searchTimer: ReturnType<typeof setTimeout> | null = null;
const handleSearch = () => {
  currentPage.value = 1;
  if (searchTimer) {
    clearTimeout(searchTimer);
  }
  searchTimer = setTimeout(() => {
    searchTimer = null;
    loadFileList();
  }, 300);
};

/**
 * 20261215-chenweihua：判断点击是否落在「勾选列」的单元格里。
 *
 * <p>row-props 的 onClick 挂在 <tr> 上，点复选框时事件同样会冒泡到行。复选框自己已经把选中
 * 态切了一次，行处理再切一次等于没切 —— 表现即「点了没反应」。这里把勾选列整列排除掉，
 * 复选框只负责选中，行的单击/双击按下面的 handleRowClick 走。</p>
 *
 * <p>选择器用 `data-table-td--selection` 而不是写死 `.n-`：naive-ui 的类名前缀可被配置改掉，
 * 前缀一变硬编码就静默失效（又回到选不了文件夹）。</p>
 */
function isSelectionCellClick(event?: MouseEvent | null): boolean {
  const el = event?.target;
  return el instanceof Element && Boolean(el.closest('[class*="data-table-td--selection"]'));
}

/** 网格视图的勾选：与表格列共享 checkedRowKeys */
const isChecked = (file: FileListItem) => checkedRowKeys.value.some(k => String(k) === String(file.id));

/**
 * 切换某一行的选中态（表格行、网格格、键盘 Enter/Space 共用这一个入口）。
 * 单选时把选中项裁到只剩刚点的那个，与 handleCheckedRowKeys 的口径一致。
 */
const toggleChecked = (file: FileListItem) => {
  const id = file.id;
  if (isChecked(file)) {
    checkedRowKeys.value = checkedRowKeys.value.filter(k => String(k) !== String(id));
    // 取消勾选时同步移除缓存，避免"已取消但仍能还原出来"
    const cache = { ...selectedFileCache.value };
    Reflect.deleteProperty(cache, String(id));
    selectedFileCache.value = cache;
    return;
  }
  if (props.allowMultiple) {
    checkedRowKeys.value = [...checkedRowKeys.value, id];
  } else {
    checkedRowKeys.value = [id];
  }
  // 网格视图勾选的行也要进缓存（表格视图的行在 loadFileList 时已经进过了）
  selectedFileCache.value = { ...selectedFileCache.value, [String(id)]: file };
};

/**
 * 20261215-chenweihua：单击=选中（文件、文件夹同一口径），双击=进目录。
 *
 * <p>原来文件夹行单击直接 enterFolder，选中只能去点最左边那颗很小的复选框，而文件行单击就
 * 能选中 —— 用户感知即「只能选文件、选不了文件夹」。改成与文件完全一致的「点一下就选中」，
 * 目录钻取交给双击（资源管理器的通用手感）。</p>
 *
 * <p>allowFolder=false 的调用方（只挑文件，目录本就不可选）行为原样保留：目录行单击不动，
 * 双击进目录，跟改动前一致。</p>
 */
const handleRowClick = (row: FileListItem, event?: MouseEvent) => {
  // 勾选列里的点击由 naive-ui 的复选框自己处理，行这里再切一次等于没切
  if (isSelectionCellClick(event)) return;
  // 不让选目录的调用方（只要挑文件）：目录行单击不动，进目录交给双击
  if (isFolderItem(row) && !props.allowFolder) return;
  toggleChecked(row);
};

/** 双击目录行 = 进入该目录（列表/网格共用，与是否允许选目录无关） */
const handleRowDblClick = (row: FileListItem) => {
  if (isFolderItem(row)) {
    enterFolder(row);
  }
};

const navigateTo = (index: number) => {
  if (index === breadcrumbList.value.length - 1) return;

  const target = breadcrumbList.value[index];
  breadcrumbList.value = breadcrumbList.value.slice(0, index + 1);
  currentFolderId.value = target.id;
  currentPage.value = 1;
  loadFileList();
};

/**
 * 表格选中项变化。
 * 单选时只保留最后勾上的那一个（naive-ui 的 selection 列在单选语义下仍能勾多行，
 * 必须由我们自己裁剪），多选时全量保留。
 */
const handleCheckedRowKeys = (keys: Array<string | number>) => {
  if (props.allowMultiple) {
    checkedRowKeys.value = keys;
    return;
  }
  checkedRowKeys.value = keys.length > 0 ? [keys[keys.length - 1]] : [];
};

const handleGridClick = (file: FileListItem) => {
  // 20261215-chenweihua：与列表视图同口径 —— 允许选目录时单击文件夹=选中（进目录交给双击），
  // 不允许选目录时保持原样（目录格点了不选中）。
  if (isFolderItem(file)) {
    if (!props.allowFolder) return;
    toggleChecked(file);
    return;
  }
  // 20261109-chenweihua：网格视图点文件即选中。
  // 原来只有点左上角那个小复选框才会选中，文件本体点了没反应 ——
  // 用户在网格里点文件名却发现没反应，只能去够那个很小的勾选框。
  toggleChecked(file);
};

const clearSelection = () => {
  checkedRowKeys.value = [];
  selectedFileCache.value = {};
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

watch(dialogVisible, val => {
  if (val) {
    searchKeyword.value = '';
    filterType.value = null;
    currentPage.value = 1;
    currentFolderId.value = null;
    breadcrumbList.value = [{ id: null, name: $t('filemanager.sideNav.allFiles') }];
    checkedRowKeys.value = [];
    selectedFileCache.value = {};
    // 20261215-chenweihua：目录清单按打开重取，别让用户新建的目录还得刷新页面才看得到
    allFolders.value = [];
    foldersFetched = false;
    loadFileList();
  }
});
</script>

<template>
  <NModal
    v-model:show="dialogVisible"
    preset="dialog"
    :title="dialogTitle"
    style="width: 900px"
    :mask-closable="false"
    :z-index="props.zIndex"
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
        @update:value="loadFileList"
      />
    </div>

    <!-- 路径导航 -->
    <div class="path-nav">
      <NBreadcrumb separator="/">
        <template v-for="(folder, index) in breadcrumbList" :key="`${index}-${folder.id}`">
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
        :columns="tableColumns"
        :data="fileList"
        :loading="loading"
        :pagination="false"
        :row-key="(row: FileListItem) => row.id"
        :checked-row-keys="checkedRowKeys"
        :row-props="
          (row: FileListItem) => ({
            onClick: (e: MouseEvent) => handleRowClick(row, e),
            onDblclick: () => handleRowDblClick(row)
          })
        "
        @update:checked-row-keys="handleCheckedRowKeys"
      />

      <!-- 网格视图 -->
      <div v-else class="grid-view">
        <div
          v-for="file in fileList"
          :key="file.id"
          class="file-grid-item"
          :class="{ selected: isChecked(file) }"
          role="button"
          tabindex="0"
          @click="handleGridClick(file)"
          @dblclick="handleRowDblClick(file)"
          @keydown.enter.prevent="toggleChecked(file)"
          @keydown.space.prevent="toggleChecked(file)"
        >
          <div class="grid-checkbox" @click.stop="toggleChecked(file)">
            <NCheckbox :checked="isChecked(file)" :disabled="isFolderItem(file) && !allowFolder" />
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
        <NTag v-for="file in selectedFiles" :key="file.id" closable @close="toggleChecked(file)">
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

/*
 * 20261112-chenweihua：这三条规则必须用 :deep() 穿透。
 *
 * 「文件名」列由 tableColumns 里的 render 用 h() 产出，这类渲染函数节点拿不到
 * <style scoped> 注入的 data-v-xxx 属性；写成普通选择器时 Vue 会把规则编译成
 * `.file-name-cell[data-v-xxx]`，结果一条都不命中 —— 表现为图标与文件名上下堆叠、
 * 长文件名把单元格撑开。与本文件 `.selected-list :deep(.n-tag)` 同一约定。
 */
:deep(.file-name-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
  /* 让长文件名在单元格内单行省略，而不是把单元格撑开或折行 */
  min-width: 0;
}

:deep(.file-icon) {
  font-size: 20px;
  flex: none;
}

:deep(.file-name) {
  flex: 1 1 auto;
  min-width: 0;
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
  align-items: center;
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
