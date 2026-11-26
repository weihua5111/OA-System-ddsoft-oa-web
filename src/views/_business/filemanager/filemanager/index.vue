<script setup lang="ts">
// 20260903-方案A：显式命名组件。script setup 匿名组件的 name 会被推断为文件名 "index"，
// 与其他页面全部撞名，KeepAlive 的 include/exclude 按组件名匹配时行为不可控；
// 显式声明后名称稳定唯一，缓存/排除逻辑（如 resetRouteCache）可精准命中本页
import { computed, h, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
// 20261110-chenweihua：通知消息跳转 /filemanager/filemanager?menu=share-to-me 时直接落在「分享给我的」
import { useRoute } from 'vue-router';
import {
  type DropdownOption,
  NBadge,
  NBreadcrumb,
  NBreadcrumbItem,
  NButton,
  NButtonGroup,
  NDataTable,
  NDatePicker,
  NDivider,
  NDrawer,
  NDrawerContent,
  NDropdown,
  NEmpty,
  NForm,
  NFormItem,
  NFormItemRow,
  NIcon,
  NImage,
  NInput,
  NMenu,
  NModal,
  NPagination,
  NRadio,
  NRadioGroup,
  NSpin,
  NSwitch,
  NTag,
  NTree,
  useDialog,
  useMessage,
  useNotification
} from 'naive-ui';
import {
  AddOutline,
  ArrowDownOutline,
  ArrowUpOutline,
  BookmarkOutline,
  CheckmarkOutline,
  ChevronDownOutline,
  CloseOutline,
  CloudUploadOutline,
  CopyOutline,
  CreateOutline,
  CutOutline,
  Document,
  DocumentTextOutline,
  DocumentsOutline,
  DownloadOutline,
  FolderOpenOutline,
  FolderOutline,
  GitNetworkOutline,
  GridOutline,
  KeyOutline,
  ListOutline,
  PersonOutline,
  PricetagOutline,
  RefreshOutline,
  SearchOutline,
  SendOutline,
  ShareSocialOutline,
  StarOutline,
  SwapVerticalOutline,
  TimeOutline,
  TrashBinOutline,
  TrashOutline
} from '@vicons/ionicons5';
import {
  // 20261111-chenweihua：删掉 fileList 的 import —— 本页从未调用该接口，
  // 且下方已有同名本地 ref（列表数据源），import 被本地声明遮蔽，
  // 既属死代码又触发 TS2440（Import declaration conflicts with local declaration）。
  fileRoot,
  fileChildren,
  fileDetail,
  createFolder,
  fileUpload,
  moveToRecycle,
  restoreFromRecycle,
  permanentDelete,
  // 20261115-chenweihua：P0-09 清空回收站走后端全量端点，不再只删当前页
  emptyRecycleAll,
  recycleList,
  moveFile,
  // 20261115-chenweihua：P3-10 批量移动（后端单事务）
  batchMoveFiles,
  renameFile,
  fileFolders,
  // 20261114-chenweihua：目录树里的文件节点（与 fileFolders 成对拉取，供侧栏在本地构树）
  fileTreeFiles,
  fileRecently,
  // 20261026-陈伟华：记录本人对文件的一次操作（访问/编辑/分享/下载），用于累计「最近使用」次数
  fileAccessRecord,
  // 20261026-陈伟华：侧栏各入口数量（「全部文件(43)」）
  fileManagerSidebarCounts,
  fileCommonUse,
  fileFavorite,
  fileFavoriteAdd,
  fileFavoriteRemove,
  fileFavoriteIds,
  fileCommonUseAdd,
  fileCommonUseRemove,
  fileCommonUseIds,
  fileShareCreate,
  fileShareDelete,
  fileShareRead,
  // 20261115-chenweihua：P1-09 批量权限（替代逐文件 fileAuth，消除 N+1）
  fileAuthCheckBatch,
  // ✅ 20260604-新增：日志相关API
  getLogsPage,
  getLogTypes,
  // ✅ 20260604-100%对齐：旧系统API路径（P2待迁移）
  fileManagerShareToUser,
  // ✅ 20261005-陈伟华：修复"分享给我的"页签未读数加载（此前未 import 导致运行时 ReferenceError）
  fileShareToMe,
  // ✅ 20260910-陈伟华：P1回退：旧版分享API（新版API只返回分享记录，不包含文件详情）
  fileManagerGetMeShareFile,
  fileManagerGetToMeShare,
  updateSortOrder,
  // ✅ 20260910-新增：物理文件扫描API
  scanPhysicalFiles,
  // ✅ 20261005-陈伟华：全局文件搜索API（服务端搜索，含 userId 权限过滤）
  // 20261115-chenweihua：P1-10 高级筛选搜索（类型/时间/大小/排序），替代 fileManagerSearchAll
  fileManagerSearchAdvanced,
  // 20261110-chenweihua：预览前按 ID 取原始字节（绕开历史 fileHref 口径问题，见 API 注释）
  fileContentBlob,
  // 20261115-chenweihua：P1-04 批量/文件夹 zip 打包下载（替代逐个直链）
  fileBatchDownloadZip,
  fileFolderDownloadZip
} from '@/service/api/filemanager';
// 20261115-chenweihua：P1-10 高级筛选条件类型
import type { FileAdvancedFilter } from '@/service/api/filemanager';
import { fetchCopyFile } from '@/service/api/file';
// 20261026-陈伟华：双引擎接入（新建空白 Office 走 mini/create；标签读写走 mini/tags*）
import {
  fetchMiniCreate,
  fetchMiniSaveDocument,
  fetchMiniTagFiles,
  fetchMiniTags,
  fetchMiniUpdateTags
} from '@/service/api/office/mini';
import type { MiniTagItem } from '@/service/api/office/mini';
import { uploadFile as uploadUnifiedFile } from '@/service/api/system/personal-setting';
import { useThemeStore } from '@/store/modules/theme';
import { useAuthStore } from '@/store/modules/auth';
import { useSubmitGuard } from '@/composables/useSubmitGuard';
import { $t } from '@/locales';
import TableSiderLayout from '@/components/advanced/table-sider-layout.vue';
import {
  isFileTooLargeForOnlinePreview,
  isMindMapFile,
  openFilePreview,
  openOfficeDocument,
  tryOpenFilePreviewWindow
} from '@/components/file-viewer';
// 20261110-chenweihua：分享给用户直接复用统一人员选择器（旧版 UserSelectorModal 已删除）
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import type { AuthFlag, FolderItem, FolderTreeFile, ShareUser } from '@/types/api/filemanager';
import FileIcons from './components/FileIcons.vue';
import FileIntegrityCheck from './components/FileIntegrityCheck.vue';
import TransferCenter from './components/TransferCenter.vue';
import SideNav from './components/SideNav.vue';
import CommandBar from './components/CommandBar.vue';
import SelectionBar from './components/SelectionBar.vue';
import StatusBar from './components/StatusBar.vue';
import GalleryView from './components/GalleryView.vue';
// 20261115-chenweihua：P1-06 属性面板激活——以抽屉承载 Inspector（不改主区三栏布局，低风险）
import Inspector from './components/Inspector.vue';
// ✅ 20260909-P2：引导式空状态
import EmptyState from './components/EmptyState.vue';
// ✅ 20260604-100%对齐：8 Tab权限设置对话框
import FileAuthDialog from './components/FileAuthDialog.vue';
// 20261115-chenweihua：P1-01 历史版本对话框
import VersionHistoryDialog from './components/VersionHistoryDialog.vue';
// 20261115-chenweihua：P2-07 文件评论抽屉
import FileCommentDrawer from './components/FileCommentDrawer.vue';
// 20261115-chenweihua：P2-12 管理控制台（管理员）
import FileAdminConsole from './components/FileAdminConsole.vue';
// 20261115-chenweihua：P1-10 高级筛选面板
import FileFilterPanel from './components/FileFilterPanel.vue';
// 20261115-chenweihua：P1-12 权限继承对话框
import FileInheritDialog from './components/FileInheritDialog.vue';
// ✅ 20260909-P2：视图/密度/排序偏好本地记忆
import {
  type FileDensity,
  type FileSortField,
  type FileSortOrder,
  type FileViewMode,
  useViewPrefs
} from './components/composables/useViewPrefs';
// ✅ 20260909-P2：快捷键系统
import { useShortcuts } from './components/composables/useShortcuts';
// ✅ 20260909-P3：统一权限检查 Hook（消除 currentPageAuth 魔法下标）
import { usePermission } from './components/composables/usePermission';
// ✅ 20260909-陈伟华：上传相关逻辑抽取到 useUpload composable
import { useUpload } from './components/composables/useUpload';
// ✅ 20261005-陈伟华：框选逻辑抽取到 useBoxSelect composable
import { useBoxSelect } from './components/composables/useBoxSelect';
// ✅ 20261110-陈伟华：缩略图统一取图（带鉴权拿 Blob + 模块级缓存），网格视图与画廊视图共用
import { useFileThumb } from './components/composables/useFileThumb';
// ✅ 20261005-陈伟华：分享操作开关的取值类型（后端以 '0' / '1' 字符串存储）
// ✅ 20260604-新增：复制文件和Office文档创建API
// ✅ 20260604-新增：用户、角色列表API
// 统一附件上传：复用 personal-setting 提供的 uploadFile（见 docs/20260812-统一附件上传使用指南.md）
// ✅ 20260909-新增：分片上传工具

// 页面底色：用户设置了系统背景时让位给系统背景，否则统一走 --fm-bg-page 令牌
// （亮色 #f0f2f5 与 global.css 同源，暗色取系统 layout 色，见 styles/theme.css）。
// 左右两张白卡（.sider-layout-card / .file-content）不受影响，始终是卡片色。

// ✅ 20261025-chenweihua：文件夹类型判定统一入口。
// 库里目录实际存的是 'folder'，而旧代码各处只认 'dir'（旧系统遗留值），
// 导致「文件夹置顶」不生效、目录树图标显示成文件图标、右键菜单里没有「粘贴到文件夹」。
// 这里集中兼容两种取值，页面内不再散落 fileType === 'dir' 的硬判断。
const FOLDER_FILE_TYPES = ['dir', 'folder'];
const isFolderItem = (item: any) => FOLDER_FILE_TYPES.includes(item?.fileType);

/**
 * 20261026-陈伟华：记录型列表（最近使用 / 常用 / 收藏）的行归一。
 *
 * <p><b>为什么必须归一</b>：这三个接口读的是 fe_file_user_record 记录表，
 * 返回行的 id 是「记录主键」，文件真实 ID 在 fileId 字段里。
 * 而后续所有操作（预览、下载、收藏、移动、删除）一律按 row.id 传给后端，
 * 不归一就等于拿记录 ID 当文件 ID 查 —— 后端查不到文件，用户看到的是「文件不存在」。
 * 放到一个函数里，避免三个分支各写一遍再漏掉某一个。</p>
 */
function normalizeRecordRows(rows: any[] | undefined): any[] {
  return (rows || []).map((item: any) => {
    const row = item.fileManager ? { ...item.fileManager } : { ...item };
    // 记录行没有嵌套 fileManager 时，id 是记录主键，真正的文件 ID 在 fileId 上
    if (!item.fileManager && row.fileId !== null && row.fileId !== undefined) {
      row.id = row.fileId;
    }
    return row;
  });
}

/**
 * 20261026-陈伟华：从「ids 接口」的返回里取出文件 ID 数组。
 *
 * <p><b>为什么需要兜多种形态</b>：请求层对 R 的拆壳规则是按响应体形状判断的 ——
 * 直接是数组时返回数组本身，`{rows:[...]}` 时可能返回 {rows} 也可能返回整个 R。
 * 各 ids 接口恰好两种都有，调用处各自猜结构的结果就是：收藏状态永远显示「未收藏」。
 * 统一在这里收口，后续再新增 ids 接口也不用再改解析代码。</p>
 */
// 20261111-chenweihua：返回值统一成 string[]，不再 Number(id)。
// 后端把 Long 序列化成字符串，row.id 到手就是 "1234567890123456789"；
// 原先 Number(id) 带来两个必现 bug：① 与 isFavorite(row.id) 的严格比对永远不相等，
// 收藏/常用星标永远不亮；② 雪花 ID 超出 Number.MAX_SAFE_INTEGER，转换直接丢精度。
function extractIdList(res: any): string[] {
  const payload = Array.isArray(res) ? res : (res?.rows ?? res?.data?.rows ?? res?.data ?? []);
  return Array.isArray(payload) ? payload.map((id: any) => String(id)) : [];
}

defineOptions({
  name: 'FileManager'
});
const themeStore = useThemeStore();
const authStore = useAuthStore();

// 判断是否为管理员：后端角色键为 roleKey（系统超级管理员 superadmin，租户管理员 admin），
// 与后端 LoginHelper.isSuperAdmin/isTenantAdmin 的判定口径保持一致，不再硬编码放行。
// 2026-10-05 chenweihua：修复 P0-1，移除测试期 return true，改为按登录用户角色数据驱动。
const isAdmin = computed(() => {
  const roles = authStore.userInfo.roles ?? [];
  return roles.includes('superadmin') || roles.includes('admin');
});

const pageBgStyle = computed(() => {
  if (themeStore.hasCustomBackground) return undefined;
  // 20261022-chenweihua：亮/暗都交给 --fm-bg-page 令牌决定，
  // 暗色不再靠「不设内联背景」来碰运气 —— 页面底色与阴影的暗色值集中维护在 styles/theme.css。
  return { backgroundColor: 'var(--fm-bg-page)' };
});

// ✅ 20260604-替换为Naive UI：Message, Dialog, Notification
const message = useMessage();
const dialog = useDialog();
const notification = useNotification();

const activeMenu = ref('all');
// 20261113-chenweihua：左侧栏收起状态。trigger bar 收起后只剩一条细线，不好找，
// 所以把状态提到页面这一层：TableSiderLayout 变更时同步进来，面包屑左侧的展开
// 按钮直接改写它来反向展开（详见 components/advanced/table-sider-layout.vue 的 collapsed）。
// 20261118-chenweihua：与其它业务页统一默认收起，需要时经面包屑左侧按钮或 trigger bar 展开
// 20261126-chenweihua：按需求改为进入文件管理页默认展开左侧栏（等同点「展开侧栏」按钮），
// 仍可随时经面包屑左侧按钮或 trigger bar 收起；其它业务页不受影响
const siderCollapsed = ref(false);
// 20261026-陈伟华：标签视图（对齐 mini-office 门户六入口）。
// activeMenu 用 `tag:<标签名>` 形态承载当前选中标签；侧栏标签组数据来自后端聚合接口
const tagCloud = ref<MiniTagItem[]>([]);
const loadTagCloud = async () => {
  try {
    const { data } = await fetchMiniTags();
    tagCloud.value = data ?? [];
  } catch (error) {
    // 标签是弱功能：拉取失败只清空入口，不打扰用户
    console.error('加载标签聚合失败', error);
    tagCloud.value = [];
  }
};
// 20261026-陈伟华：视图模式对齐 Windows（大图标/中图标/小图标/列表/详细信息/平铺/内容）+ 画廊。
// details 用表格承载，gallery 用 GalleryView，其余共用同一套图标 DOM（见模板与样式）。
const viewMode = ref<FileViewMode>('details');

// 图标尺寸随视图模式变化：同一份模板只换尺寸，避免 6 套重复的条目 DOM 与拖拽处理器
const ICON_SIZE_BY_MODE: Partial<Record<FileViewMode, number>> = {
  'large-icons': 72,
  'medium-icons': 48,
  'small-icons': 28,
  list: 20,
  content: 20,
  tiles: 40
};
const itemIconSize = computed(() => ICON_SIZE_BY_MODE[viewMode.value] ?? 48);

// 密度：直接决定列表行高，是「专属工作区」体感的关键开关（紧凑 36 / 标准 44 / 宽松 56）
// 类型来自 useViewPrefs（FileDensity），保证偏好记忆与状态声明共用同一份合法取值
const density = ref<FileDensity>('standard');

// ⚠️ 20260909-陈伟华：Inspector 右侧检查器面板已停用，折叠态变量一并注释避免未使用
// const inspectorCollapsed = ref(false);
const searchKeyword = ref('');
const currentPage = ref(1);
const pageSize = ref(20);
// 20261114-chenweihua：列表容器的 DOM 引用，用于按真实可视区推算每页条数（见 applyVisiblePageSize）
const fileListContainerRef = ref<HTMLElement | null>(null);
// 20261114-chenweihua：用户在状态栏手动选过每页条数后，加载完成时不再自动放大回去（切换视图后失效）
const manualPageSize = ref(false);
const total = ref(0);
const loading = ref(false);
// ✅ 20260604-100%对齐：加载状态标志（与旧系统一致）
const listLoadingFlag = ref(false);

// ✅ 20261005-陈伟华：框选功能状态已抽出到 useBoxSelect composable，
// 这里是组合式函数的解包结果，供模板直接绑定矩形样式

// ✅ 20260909-P2：拖拽移动功能状态
const draggedFiles = ref<any[]>([]);
const isDragging = ref(false);

// ✅ 20260909-P2：拖拽排序功能状态
const isSorting = ref(false);
const originalPositions = ref<Map<number, number>>(new Map());

// ✅ 20260909-P2：列自定义与列宽记忆
// 20261111-chenweihua：显式声明为 Record<string, ...>。
// 列宽拖拽与「列显示」开关都按字符串 key 动态索引（columnConfig.value[columnKey]），
// 原先由字面量推断出的类型只有 5 个固定 key，动态索引会被判成隐式 any（TS7053）。
const columnConfig = ref<Record<string, { visible: boolean; width: number }>>({
  fileName: { visible: true, width: 300 },
  fileSize: { visible: true, width: 100 },
  fileType: { visible: true, width: 100 },
  // 20261026-陈伟华：修改时间列改为展示格式化时间（YYYY-MM-DD HH:mm），
  // 180px 足够 19 字符单行完整显示，不再需要旧版为原始 ISO 串预留的宽列
  updateTime: { visible: true, width: 180 },
  operator: { visible: false, width: 120 }
});

// 加载列配置
function loadColumnConfig() {
  const saved = localStorage.getItem('filemanager-column-config');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      // 20261026-陈伟华：老版本保存的修改时间列宽是旧默认值 160px（当时显示原始 ISO 串）。
      // 仅在等于旧默认值时升级为新宽度，用户手动拖拽过的宽度保持不动。
      if (parsed.updateTime?.width === 160) {
        parsed.updateTime.width = 180;
      }
      columnConfig.value = parsed;
    } catch (e) {
      console.error('Failed to load column config:', e);
    }
  }
}

// 保存列配置
function saveColumnConfig() {
  localStorage.setItem('filemanager-column-config', JSON.stringify(columnConfig.value));
}

// 切换列可见性
function toggleColumnVisibility(columnKey: string) {
  if (columnConfig.value[columnKey]) {
    columnConfig.value[columnKey].visible = !columnConfig.value[columnKey].visible;
    saveColumnConfig();
  }
}

// 处理列宽变化：Naive DataTable 通过非稳定事件 unstable-column-resize 回调
// （resizedWidth, limitedWidth, column, getColumnWidth），此处只取「列 key + 拖完的最终宽」落库。
function handleColumnResize(resizedWidth: number, _limitedWidth: number, column: any) {
  const columnKey = column?.key;
  if (columnKey && columnConfig.value[columnKey]) {
    columnConfig.value[columnKey].width = resizedWidth;
    saveColumnConfig();
  }
}

// ✅ 20260604-100%对齐：选中文件列表（用于批量操作）
// ✅ 20260909-P2：selectedIds 是唯一选中真相，checkedList 由它从当前列表派生，
// 消除「表格勾选 / 右键 / 快捷键 / 批量条」四处状态各自维护导致的漂移 bug。
// computed 惰性求值，声明可先于 fileList/selectedIds，首次访问时它们已初始化。
const checkedList = computed<any[]>(() => {
  const ids = new Set(selectedIds.value);
  return sortedFileList.value.filter(f => ids.has(f.id));
});

// ✅ 20260604-已对齐：分享相关状态
const unReadCount = ref(0); // 分享给我的未读数量
const unReadDirList = ref<any[]>([]); // 分享给我的未读文件夹列表

// ✅ 20260604-新增：排序相关状态（updateDate 修改时间 / createDate 创建时间 / fileShowName 名称）
const sortField = ref<FileSortField>('updateDate');
const sortOrder = ref<FileSortOrder>('desc'); // asc 升序, desc 降序

// ✅ 20260604-新增：排序标签计算
const currentSortLabel = computed(() => {
  const labels: Record<string, string> = {
    updateDate: $t('filemanager.sort.byUpdateTime'),
    createDate: $t('filemanager.sort.byCreateTime'),
    fileShowName: $t('filemanager.sort.byName')
  };
  return labels[sortField.value] || $t('filemanager.sort.byUpdateTime');
});

// ✅ 20260604-新增：权限状态
// currentPageAuth: [read, down, edit, del, create, owner, log]
const currentPageAuth = ref<number[]>([1, 1, 1, 1, 1, 1, 1]);
const fileAuths = ref<Record<number, any>>({}); // 文件ID -> 权限信息

// 权限检查统一收敛到 usePermission：页面权限下标语义与回退规则见 composables/usePermission.ts。
// hasCreatePermission 为 computed（模板 v-if 直接使用），其余为按文件判断的函数（调用时传 file）。
const {
  hasCreatePermission,
  hasDownloadPermission,
  hasEditPermission,
  hasDeletePermission,
  hasLogPermission,
  hasOwnerPermission,
  hasSharePermission
} = usePermission({ pageAuth: currentPageAuth, fileAuths });

const fileList = ref<any[]>([]);
// 20261111-chenweihua：选中集合的键必须与 row-key 同源同型，一律不做 Number() 转换。
// 后端全局把数字序列化成字符串（application.yml 的 write-numbers-as-strings=true
// + JacksonConfig 的 NumberAsStringSerializer，handledType=Number 覆盖所有 Number 子类），
// 所以 row.id 到手就是 "123"。原先 handleCheckedKeysChange 里 keys.map(Number) 把它变成 123，
// NDataTable 用严格相等比对 rowKey，123 !== "123" 直接判定「该行未选中」——
// 表现就是行首复选框点一下、勾刚出现就自己弹回去。
// 类型放开成 string | number 而不是 string[]：row.id 的实际形态由接口决定，前端不猜也不改写。
const selectedIds = ref<Array<string | number>>([]);
// 20261111-chenweihua：收藏/常用 ID 集合按字符串存（与 selectedIds 同一口径），
// 读写两侧都走 String() 归一，避免「列表里是数字、比的是字符串」的永远不匹配。
const favoriteIds = ref<string[]>([]);
const commonUseIds = ref<string[]>([]);
const currentParentId = ref<number | null>(null);
/**
 * 20261114-chenweihua：新建导图后「待自动打开」的目标文件名。
 *
 * <p>导图是前端生成 File 走分片上传落盘，上传接口不直接回 fileId，
 * 所以记下文件名，等 onUploadComplete 刷新列表后按名字找回该文件、以 edit 模式打开 ——
 * 与 Office 的「新建即编辑」对齐：建完直接进编辑器，而不是只往列表里丢一个文件。</p>
 */
const pendingMindmapOpenName = ref('');
const breadcrumbList = ref<{ id: number | null; name: string }[]>([{ id: null, name: '' }]);
// 先过滤空项再渲染，避免在 <template v-for> 上挂 key（vue/no-v-for-template-key）
// 根节点名称由 activeMenu 实时推导，保证语言切换后面包屑同步更新
const breadcrumbItems = computed(() =>
  breadcrumbList.value
    .filter(Boolean)
    .map((item, index) => (index === 0 ? { ...item, name: getMenuName(activeMenu.value) } : item))
);
const folderTree = ref<any[]>([]);

// ✅ 20260604-新增：剪贴板状态（复制/剪切）
const clipboardFiles = ref<any[]>([]);
const clipboardType = ref<'copy' | 'cut'>('copy');

// ✅ 20260604-新增：日志相关状态
const logDrawerVisible = ref(false);
const logLoading = ref(false);
const logList = ref<any[]>([]);
// 20261115-chenweihua：P0-10 日志分页独立状态。原实现把日志 total 写进文件列表共享的
// total.value，打开日志抽屉会污染文件列表分页条；日志也固定 pageSize=100 无翻页。
const logTotal = ref(0);
const logPageNo = ref(1);
const LOG_PAGE_SIZE = 20;
const logTypes = ref<Record<number, string>>({});

// ✅ 20260604-100%对齐：权限设置相关状态（8个Tab对话框）
const fileAuthDialogVisible = ref(false);
// 完整性检查是独立面板而非文件视图，选中侧栏入口时以弹窗承载
const integrityDialogVisible = ref(false);
const fileAuthFileId = ref<number | null>(null);
const fileAuthFileName = ref('');
const fileAuthFileHref = ref('');

// 20261115-chenweihua：P1-01 历史版本对话框状态
const versionDialogVisible = ref(false);
const versionFileId = ref<number | string | null>(null);
const versionFileName = ref('');
// 20261115-chenweihua：P2-07 文件评论抽屉状态
const commentDrawerVisible = ref(false);
const commentFileId = ref<number | string | null>(null);
const commentFileName = ref('');
const handleShowComment = (file: any) => {
  commentFileId.value = file.id;
  commentFileName.value = file.fileName || file.fileShowName || '';
  commentDrawerVisible.value = true;
};
// 20261115-chenweihua：P2-12 管理控制台（管理员）
const adminConsoleVisible = ref(false);
const handleShowAdminConsole = () => {
  adminConsoleVisible.value = true;
};
// 20261115-chenweihua：P1-10 高级筛选状态。activeFilter 为当前生效筛选；
// isFilterActive 判定是否有非默认筛选（用于无关键词时也触发服务端筛选搜索 + 入口激活态）。
const showFilter = ref(false);
const activeFilter = ref<FileAdvancedFilter>({});
const isFilterActive = computed(() => {
  const f = activeFilter.value;
  return Boolean(
    f.fileType || f.createTimeStart || f.createTimeEnd || f.sizeMin != null || f.sizeMax != null || f.sortField
  );
});
const handleApplyFilter = (f: FileAdvancedFilter) => {
  activeFilter.value = f;
  currentPage.value = 1;
  loadFileList();
};
// 20261115-chenweihua：P1-12 权限继承对话框状态
const inheritDialogVisible = ref(false);
const inheritFileId = ref<number | string | null>(null);
const inheritFileName = ref('');
const handleShowInherit = (file: any) => {
  inheritFileId.value = file.id;
  inheritFileName.value = file.fileName || file.fileShowName || '';
  inheritDialogVisible.value = true;
};

// ✅ 20260604-新增：新建Office文档状态
const createOfficeDialogVisible = ref(false);
const officeForm = reactive({
  fileName: '',
  fileType: '' as 'docx' | 'xlsx' | 'pptx' | 'mindmap' | ''
});
// 标题由 fileType 派生，computed 保证语言切换后标题同步更新
const officeDialogTitle = computed(() => {
  const typeNames: Record<string, string> = {
    docx: $t('filemanager.office.newWordDoc'),
    xlsx: $t('filemanager.office.newExcelSheet'),
    pptx: $t('filemanager.office.newPptPresentation'),
    mindmap: $t('filemanager.mindmap.newMindmap')
  };
  return typeNames[officeForm.fileType] || $t('filemanager.office.newDocument');
});

// 20260909-陈伟华：使用 useUpload composable 替代原有上传逻辑
const {
  uploadTasks,
  filePickerInput,
  folderPickerInput,
  isDragOver,
  uploadOptions,
  triggerFilePicker,
  triggerFolderPicker,
  onFilePickerChange,
  // 20261026-陈伟华：拖到文件夹上传需要按目标目录入队
  enqueueFiles,
  handleDragOver,
  handleDragLeave,
  handleDrop,
  pauseUpload,
  resumeUpload,
  cancelUpload,
  retryUpload,
  clearCompletedTasks
} = useUpload({
  currentParentId,
  onUploadComplete: () => {
    // 20261025-chenweihua：新文件按时间倒序排在列表最前，停在其它页码就看不到它
    currentPage.value = 1;
    // 20261114-chenweihua：列表刷新后再判断要不要自动打开新导图（必须在刷新完成后按名字找回 fileId）
    loadFileList().then(() => {
      const targetName = pendingMindmapOpenName.value;
      if (!targetName) return;
      openPendingMindmap(targetName, 0);
    });
  }
});

// 20261110-chenweihua：用于接收通知消息跳转参数（menu=share-to-me）
const route = useRoute();

// 20261110-chenweihua：当前预览的 blob 地址。
// 统一预览弹层是单例，同一时刻只会显示一份文件，所以只保留最近一次的地址；
// 下一次预览、或页面卸载时释放，避免整份文件字节长期驻留内存。
let previewObjectUrl = '';
// 20261110-chenweihua：预览请求序号。连续点多个文件时，先发出的慢请求可能后返回，
// 只让最后一次请求真正打开弹层，否则会把后点的文件顶掉。
let previewRequestSeq = 0;

// 右键菜单
const contextMenuVisible = ref(false);
const contextMenuX = ref(0);
const contextMenuY = ref(0);
const contextMenuFile = ref<any>(null);
const contextMenuRef = ref<HTMLElement | null>(null);

// 20261026-陈伟华：空白区域右键菜单（Windows 风格：查看/排序方式/新建…）。
// 与文件菜单分两套状态：文件菜单条目随权限、文件类型动态增删，手写 DOM 更直观；
// 空白菜单是固定的多级结构，交给 NDropdown 的 children 级联，省掉自维护二级弹层的定位与关闭。
const blankMenuVisible = ref(false);
const blankMenuX = ref(0);
const blankMenuY = ref(0);

/**
 * 20261104-chenweihua：文件管理写操作的「按钮级」防重提交。
 *
 * 为什么不用请求层判重：全局拦截器只比对 url + 请求体，而本模块的写接口几乎都把
 * 参数放在 query 上（folder/create?folderName=xxx、file/rename?oldName=&newName=…），
 * 请求体是空的，于是 5 秒内连着做两次同类操作（先建 A 再建 B、连续重命名两个文件）
 * 第二次会被前端自己拦下，用户只看到一条无谓的报错。真正需要防的只有「上一条请求
 * 还没回来又点了一次确定」，所以用共用的 useSubmitGuard 做页面级在途互斥。
 *
 * 用法：写操作的处理器一律用 guard() 包一层，submitting 绑到对应确定按钮的 loading。
 */
const { submitting, guard } = useSubmitGuard();

// 20261104-chenweihua：回收站三个写入口各自一份在途互斥（请求层的防重提交已整体删除，只能在点击这一层拦）。
// 右键菜单项是 div、清空回收站由 CommandBar emit 上来，都没有可绑 loading 的 NButton，所以只做入口互斥。
const { guard: guardRestore } = useSubmitGuard();
const { guard: guardPermanentDelete } = useSubmitGuard();
const { guard: guardClearRecycle } = useSubmitGuard();

// 对话框
const createFolderDialogVisible = ref(false);
const newFolderName = ref('');
const renameDialogVisible = ref(false);
const newFileName = ref('');
const moveDialogVisible = ref(false);
const copyDialogVisible = ref(false);
const targetFolderId = ref<number | null>(null);
const shareDialogVisible = ref(false);
// ✅ 20261005-陈伟华：btnDown / btnEdit 显式标注为 AuthFlag。
// reactive 对字面量属性会推断成 string，赋给后端 DTO 的 '0' | '1' 联合类型会报 TS2322。
const shareForm = reactive<{
  shareType: string;
  /**
   * 20261111-chenweihua：NDatePicker（type=datetime）的 v-model 值是毫秒时间戳，不是 Date。
   * 原先声明成 Date|null 只是看着顺眼，实际一选日期就变成 number，
   * 于是 formatShareExpireTime 里 date.getFullYear() 直接 TypeError ——
   * 只有「设了过期时间再分享」才会触发，平时留空不选所以一直没暴露。
   */
  expireTime: number | null;
  password: string;
  btnDown: AuthFlag;
  btnEdit: AuthFlag;
}>({
  shareType: '1',
  expireTime: null,
  password: '',
  btnDown: '1',
  btnEdit: '0'
});

// 文件预览：全站统一 openFilePreview

// ✅ 20260604-100%对齐：分享给用户相关状态
// 20261110-chenweihua：不再自建「下拉多选 + 确认」弹框，直接弹统一人员选择器（命令式）。
// 选择器 ref 由模板持有，handleShowShareToUser / handleBatchShare 调 show() 打开。
const shareUserSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

// 20261111-chenweihua：分享弹窗内的「选择人员」（内部分享的收受人，暂存到点确认分享才提交）。
// 必须与上面的 shareUserSelectorRef 分开：那条链路选人即直接 fileManagerShareToUser 提交，
// 这里的选人只是填 shareUsers，两者 confirm 回调语义不同，共用一个实例会串台。
const shareFormUserSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const shareFormUsers = ref<ShareUser[]>([]);

// 20261111-chenweihua：外部分享创建成功后展示的免登录链接
const shareLinkVisible = ref(false);
const shareLinkUrl = ref('');
const shareLinkFileName = ref('');
const shareLinkCanDownload = ref(false);
const shareLinkHasPassword = ref(false);
const shareLinkExpire = ref('');
const shareToUserFile = ref<any>(null);
// 分享链接当前操作的文件：handleShare 先赋值再打开分享对话框，confirmShare 读取其 id 创建分享。
// 2026-10-05 chenweihua：修复 P0-2，shareFile 此前未声明导致进分享对话框即抛 ReferenceError（与 shareToUserFile 是两个独立状态，不可复用）。
const shareFile = ref<any>(null);
// 批量共享时记录全部目标文件；单个共享时为空数组，回退到 shareToUserFile
const batchShareIds = ref<number[]>([]);

// 侧栏底部统计：后端暂未提供容量接口，先按当前列表汇总，不虚构配额数字
const currentTotalSize = computed(() =>
  sortedFileList.value.reduce((sum, file) => sum + (Number(file.fileSize) || 0), 0)
);

// ✅ 20260604-替换为Naive UI：排序选项
const sortOptions = computed(() => [
  {
    label: () =>
      h('span', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
        $t('filemanager.sort.byUpdateTime'),
        sortField.value === 'updateDate' ? h(NIcon, null, { default: () => h(CheckmarkOutline) }) : null
      ]),
    key: '{ "field": "updateDate" }'
  },
  {
    label: () =>
      h('span', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
        $t('filemanager.sort.byCreateTime'),
        sortField.value === 'createDate' ? h(NIcon, null, { default: () => h(CheckmarkOutline) }) : null
      ]),
    key: '{ "field": "createDate" }'
  },
  {
    label: () =>
      h('span', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
        $t('filemanager.sort.byName'),
        sortField.value === 'fileShowName' ? h(NIcon, null, { default: () => h(CheckmarkOutline) }) : null
      ]),
    key: '{ "field": "fileShowName" }'
  }
]);

/**
 * 新建下拉：把「新建文件夹 + 三种 Office 文档」收进一个次级按钮。
 * 原实现把「新建文件夹」「新建文档」「上传」三个实心主按钮并排，视觉层级完全塌方。
 */
const newOptions = computed(() => [
  {
    label: () =>
      h('span', { style: 'display: flex; align-items: center; gap: 8px' }, [
        h(NIcon, null, { default: () => h(FolderOutline) }),
        $t('filemanager.commandBar.newFolder')
      ]),
    key: 'folder'
  },
  {
    label: () =>
      h('span', { style: 'display: flex; align-items: center; gap: 8px' }, [
        h(NIcon, null, { default: () => h(DocumentTextOutline) }),
        $t('filemanager.commandBar.wordDoc')
      ]),
    key: 'docx'
  },
  {
    label: () =>
      h('span', { style: 'display: flex; align-items: center; gap: 8px' }, [
        h(NIcon, null, { default: () => h(GridOutline) }),
        $t('filemanager.commandBar.excelSheet')
      ]),
    key: 'xlsx'
  },
  {
    label: () =>
      h('span', { style: 'display: flex; align-items: center; gap: 8px' }, [
        h(NIcon, null, { default: () => h(DocumentsOutline) }),
        $t('filemanager.commandBar.pptPresentation')
      ]),
    key: 'pptx'
  },
  {
    label: () =>
      h('span', { style: 'display: flex; align-items: center; gap: 8px' }, [
        h(NIcon, null, { default: () => h(GitNetworkOutline) }),
        $t('filemanager.mindmap.newMindmap')
      ]),
    key: 'mindmap'
  }
]);

function handleUploadCommand(key: string) {
  if (key === 'folder') {
    if (folderPickerInput.value) {
      folderPickerInput.value.click();
    }
  } else {
    triggerFilePicker();
  }
}

function handleCreateCommand(key: string) {
  if (key === 'folder') {
    handleCreateFolder();
  } else if (key === 'mindmap') {
    handleCreateMindmap();
  } else {
    handleCreateOffice(key);
  }
}

// ✅ 20260604-替换为Naive UI：表格列定义
// ✅ 20260909-P2：列自定义与列宽记忆
const tableColumns = computed(() => {
  const columns: any[] = [
    {
      type: 'selection',
      width: 50
    }
  ];

  // 文件名列
  if (columnConfig.value.fileName.visible) {
    columns.push({
      title: $t('filemanager.column.fileName'),
      key: 'fileName',
      minWidth: columnConfig.value.fileName.width,
      resizable: true,
      render(row: any) {
        // 直接在这里判断文件是否存在
        const fileExists = row.fileExists !== false;
        // 判断是否为文件夹（支持多种文件夹类型标识）
        const isFolder = isFolderItem(row);
        return h(
          'div',
          {
            class: `file-name-cell ${isFolder ? 'is-folder' : ''}`,
            style: {
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              cursor: fileExists ? 'pointer' : 'not-allowed',
              opacity: fileExists ? 1 : 0.5
            },
            onClick: (e: MouseEvent) => {
              e.stopPropagation();
              e.preventDefault();
              if (!fileExists) {
                message.warning($t('filemanager.table.fileNotExist'));
                return;
              }
              if (isFolder) {
                handleFolderClick(row);
                return;
              }
              // 20261106-chenweihua：双击的第二下不再重复开新窗口（第一次单击已经打开预览）
              if (e.detail > 1) return;
              handleFilePreview(row);
            }
          },
          [
            h(FileIcons, { type: getFileIcon(row), size: 20, class: `file-icon-${row.fileType}` }),
            h(
              'span',
              {
                style: {
                  flex: 1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  color: fileExists ? undefined : 'var(--fm-text-inherit-muted)'
                }
              },
              row.fileName
            ),
            row.recycleFlag === '1'
              ? h(NTag, { type: 'error', size: 'small' }, { default: () => $t('filemanager.table.deleted') })
              : null
          ]
        );
      }
    });
  }

  // 大小列
  if (columnConfig.value.fileSize.visible) {
    columns.push({
      title: $t('filemanager.column.fileSize'),
      key: 'fileSize',
      width: columnConfig.value.fileSize.width,
      resizable: true,
      render(row: any) {
        return formatFileSize(row.fileSize);
      }
    });
  }

  // 类型列
  if (columnConfig.value.fileType.visible) {
    columns.push({
      title: $t('filemanager.column.fileType'),
      key: 'fileType',
      width: columnConfig.value.fileType.width,
      resizable: true,
      render(row: any) {
        return getFileTypeName(row.fileType);
      }
    });
  }

  // 修改时间列
  if (columnConfig.value.updateTime.visible) {
    columns.push({
      title: $t('filemanager.column.updateTime'),
      key: 'updateTime',
      width: columnConfig.value.updateTime.width,
      resizable: true,
      // 20261026-陈伟华：接口返回的是 ISO 原始串（2026-10-25T17:00:00.062Z），
      // 直接展示既不好读又占宽，统一格式化成「YYYY-MM-DD HH:mm」
      render(row: any) {
        return formatDateTime(row.updateTime);
      }
    });
  }

  // 20261115-chenweihua：P1-01 从操作列 render 抽出「更多」菜单构建，降低 render 复杂度。
  // 选项口径与原内联实现完全一致（编辑/重命名/移动/复制/收藏/常用/分享/日志/版本/删除/还原）。
  function buildMoreOptions(row: any): any[] {
    const moreOptions: any[] = [];
    // 编辑入口 —— 文件可编辑（文件夹除外），回收站中的不提供
    if (hasEditPermission(row) && !isFolderItem(row) && row.recycleFlag !== '1') {
      moreOptions.push({ label: $t('filemanager.contextMenu.edit'), key: 'edit' });
    }
    if (hasEditPermission(row)) {
      moreOptions.push({ label: $t('filemanager.table.rename'), key: 'rename' });
      moreOptions.push({ label: $t('filemanager.table.move'), key: 'move' });
      moreOptions.push({ label: $t('common.copy'), key: 'copy' });
    }
    moreOptions.push({
      label:
        activeMenu.value !== 'favorite'
          ? isFavorite(row.id)
            ? $t('filemanager.table.unfavorite')
            : $t('filemanager.table.favorite')
          : '',
      key: 'favorite'
    });
    moreOptions.push({
      label:
        activeMenu.value !== 'common'
          ? isCommonUse(row.id)
            ? $t('filemanager.table.unsetCommon')
            : $t('filemanager.table.setCommon')
          : '',
      key: 'commonUse'
    });
    if (activeMenu.value === 'share-my') {
      moreOptions.push({ label: $t('filemanager.table.cancelShare'), key: 'cancelShare' });
    }
    if (activeMenu.value === 'share-to-me' && row.shareFileType === 'dir') {
      moreOptions.push({ label: $t('filemanager.table.markRead'), key: 'markRead' });
    }
    // 日志 —— 文件与文件夹都要能查（谁在什么时间做了什么）
    if (hasLogPermission(row)) {
      moreOptions.push({ label: $t('filemanager.contextMenu.log'), key: 'log' });
    }
    // 历史版本 —— 仅非回收站的文件（文件夹无版本）
    if (row.recycleFlag !== '1' && !isFolderItem(row)) {
      moreOptions.push({ label: $t('filemanager.contextMenu.version'), key: 'version' });
    }
    // 20261115-chenweihua：P1-06 属性/详情（抽屉承载 Inspector）
    moreOptions.push({ label: $t('filemanager.contextMenu.inspector'), key: 'inspector' });
    // 20261115-chenweihua：P2-07 评论（楼中楼 + @提及）
    if (row.recycleFlag !== '1') {
      moreOptions.push({ label: $t('filemanager.contextMenu.comment'), key: 'comment' });
    }
    // 20261115-chenweihua：P1-12 权限继承（文件夹的继承链/打断/批量应用）
    if (row.recycleFlag !== '1' && isFolderItem(row)) {
      moreOptions.push({ label: $t('filemanager.contextMenu.inherit'), key: 'inherit' });
    }
    if (row.recycleFlag !== '1' && hasDeletePermission(row)) {
      moreOptions.push({ label: $t('common.delete'), key: 'delete' });
    }
    if (row.recycleFlag === '1') {
      moreOptions.push({ label: $t('filemanager.table.restore'), key: 'restore' });
    }
    if (row.recycleFlag === '1' && hasDeletePermission(row)) {
      moreOptions.push({ label: $t('filemanager.table.permanentDelete'), key: 'permanentDelete' });
    }
    return moreOptions;
  }

  // 操作列
  columns.push({
    title: $t('common.operate'),
    key: 'actions',
    // 20261026-陈伟华：操作列只放三个纯文字按钮（下载 / 分享 / 更多+箭头），
    // 原 250px 留白过多，150px 刚好贴合内容再留一点余量
    width: 150,
    render(row: any) {
      const actions: any[] = [];

      if (hasDownloadPermission(row)) {
        actions.push(
          h(
            NButton,
            {
              text: true,
              type: 'primary',
              onClick: (e: MouseEvent) => {
                e.stopPropagation();
                handleDownload(row);
              }
            },
            { default: () => $t('common.download') }
          )
        );
      }
      if (hasEditPermission(row)) {
        actions.push(
          h(
            NButton,
            {
              text: true,
              type: 'primary',
              onClick: (e: MouseEvent) => {
                e.stopPropagation();
                handleShare(row);
              }
            },
            { default: () => $t('filemanager.table.share') }
          )
        );
      }

      // 更多操作下拉（性能优化：仅在需要时创建）
      // 20261026-陈伟华：加入「日志」入口后，只有日志权限的用户也需要这个下拉
      if (hasEditPermission(row) || hasDeletePermission(row) || hasLogPermission(row)) {
        const moreOptions = buildMoreOptions(row);

        actions.push(
          h(
            NDropdown,
            {
              onSelect: (key: string) => handleMoreCommand(key, row),
              trigger: 'click',
              options: moreOptions
            },
            {
              default: () =>
                h(
                  NButton,
                  { text: true, type: 'primary' },
                  {
                    default: () => [
                      h('span', $t('common.ariaLabel.more')),
                      h(NIcon, null, { default: () => h(ChevronDownOutline) })
                    ]
                  }
                )
            }
          )
        );
      }

      return h('div', { style: 'display: flex; align-items: center; gap: 4px; flex-wrap: nowrap;' }, actions);
    }
  });

  return columns;
});

// ✅ 20260604-替换为Naive UI：日志表格列
const logTableColumns = computed(() => [
  {
    title: $t('filemanager.log.operationType'),
    key: 'logType',
    width: 100,
    render(row: any) {
      return getLogTypeName(row.logType);
    }
  },
  { title: $t('filemanager.log.description'), key: 'description', minWidth: 150 },
  { title: $t('filemanager.log.operator'), key: 'userName', width: 100 },
  { title: $t('filemanager.log.operationTime'), key: 'createTime', width: 180 },
  { title: $t('filemanager.log.ipAddress'), key: 'ip', width: 130 }
]);

// ✅ 20260604-替换为Naive UI：树形控件渲染
const renderTreeLabel = (option: any) => {
  return h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
    h(FileIcons, { type: isFolderItem(option) ? 'folder' : 'file', size: 16 }),
    h('span', option.fileName)
  ]);
};

// ✅ 20260604-替换为Naive UI：日期禁用
const disabledDate = (timestamp: number) => {
  return timestamp < Date.now();
};

// ✅ 20260604-100%对齐：排序后的文件列表
const sortedFileList = computed(() => {
  const list = [...fileList.value];

  // ✅ 20260604-100%对齐：最近使用时跳过排序
  if (activeMenu.value === 'recent') {
    return list;
  }

  // ✅ 20260604-100%对齐：分离文件夹和文件
  const folders = list.filter(isFolderItem);
  const files = list.filter(item => !isFolderItem(item));

  // 排序函数
  // ✅ 20261025-chenweihua：排序键改用列表接口真实返回的字段。
  // 原用 updateDate/createDate/fileShowName，接口一个都不返回（列表只给 createTime），
  // 比较结果恒为 0，「按修改时间/按创建时间/按名称」三个排序选项等于没生效。
  // fileShowName 在表里无对应列，按文件名排。
  const sortFn = (a: any, b: any) => {
    let result = 0;
    if (sortField.value === 'updateDate') {
      result = new Date(a.updateTime || 0).getTime() - new Date(b.updateTime || 0).getTime();
    } else if (sortField.value === 'createDate') {
      result = new Date(a.createTime || 0).getTime() - new Date(b.createTime || 0).getTime();
    } else if (sortField.value === 'fileShowName') {
      result = String(a.fileName || '').localeCompare(String(b.fileName || ''));
    } else if (sortField.value === 'sortOrder') {
      // 20261115-chenweihua：P3-11 自定义（拖拽）排序按 sortOrder 升序，拖拽结果才能真正显示并持久
      result = (a.sortOrder || 0) - (b.sortOrder || 0);
    }
    // 升序/降序
    return sortOrder.value === 'asc' ? result : -result;
  };

  // 分别排序
  folders.sort(sortFn);
  files.sort(sortFn);

  // 文件夹排在前面
  return [...folders, ...files];
});

// 20261115-chenweihua：P1-06 属性面板（抽屉承载 Inspector）。inspectorTarget 为当前查看的文件，
// 由右键「属性」入口设置；空选时 Inspector 内部退化为目录统计，不塌陷。
const inspectorDrawerVisible = ref(false);
const inspectorTarget = ref<any>(null);
const handleShowInspector = (file: any) => {
  inspectorTarget.value = file;
  inspectorDrawerVisible.value = true;
};

// ✅ 20260909-P2：视图偏好记忆。setup 顶层即注册 watch——任一偏好 ref 变更自动落盘；
// load() 延迟到 onMounted 执行，保证在首个列表请求前用本地记忆覆盖默认值。
const { load: loadViewPrefs } = useViewPrefs({
  viewMode,
  density,
  sortField,
  sortOrder,
  pageSize
});

// ✅ 20260909-P2：快捷键。action 闭包只在按键时执行，故即便引用了其后声明的函数也安全。
// 破坏性键（Delete）在内部按 activeMenu/选中数再判，避免误删。
useShortcuts([
  { combo: 'f5', action: () => loadFileList() },
  {
    combo: 'escape',
    action: () => {
      hideContextMenu();
      clearSelection();
    }
  },
  { combo: 'ctrl+a', action: () => selectAllFiles() },
  {
    combo: 'delete',
    action: () => {
      // 回收站视图里的 Delete 语义是「彻底删除」，风险高，不在此绑定，避免误删
      if (activeMenu.value === 'recycle') return;
      if (selectedIds.value.length > 0) void handleBatchDelete();
    }
  },
  {
    combo: 'f2',
    action: () => {
      if (selectedIds.value.length !== 1) return;
      const f = sortedFileList.value.find(x => x.id === selectedIds.value[0]);
      if (f) handleRename(f);
    }
  },
  {
    combo: 'enter',
    action: () => {
      if (selectedIds.value.length !== 1) return;
      const f = sortedFileList.value.find(x => x.id === selectedIds.value[0]);
      if (f) handleOpen(f);
    }
  },
  // 20261115-chenweihua：P3-05 剪贴板快捷键 Ctrl+C/X/V（多选复制/剪切，粘贴到当前目录）
  {
    combo: 'ctrl+c',
    action: () => {
      const f = sortedFileList.value.find(x => x.id === selectedIds.value[0]);
      if (f || selectedIds.value.length > 1) handleCopy(f);
    }
  },
  {
    combo: 'ctrl+x',
    action: () => {
      if (activeMenu.value === 'recycle') return;
      const f = sortedFileList.value.find(x => x.id === selectedIds.value[0]);
      if (f || selectedIds.value.length > 1) handleCut(f);
    }
  },
  {
    combo: 'ctrl+v',
    action: () => {
      void handlePasteToCurrent();
    }
  }
]);

/**
 * 20261026-陈伟华：预览弹窗里双击文件名改名成功后，把列表里的旧名字就地换掉。
 *
 * <p><b>为什么用 window 事件</b>：预览弹窗是全站自动拦截打开的（见 file-preview-auto.ts），
 * 页面并不知道自己「被打开了」，也没有回调上下文可传；弹窗改名成功后广播一个事件，
 * 这里按 fileId 换名字即可。不重新请求列表 —— 改名只影响名字本身，
 * 排序是 computed 依赖，改完自动重排。</p>
 */
const handlePreviewRenamed = (event: Event) => {
  const detail = (event as CustomEvent<{ fileId: number | string; fileName: string }>).detail;
  if (!detail?.fileName) return;
  const row = fileList.value.find((item: any) => String(item.id) === String(detail.fileId));
  if (row) row.fileName = detail.fileName;
};

onMounted(() => {
  loadViewPrefs();
  loadColumnConfig();
  // 20261110-chenweihua：通知消息带 menu=share-to-me 进来时，直接落在「分享给我的」列表；
  // handleMenuSelect 内部会触发 loadFileList，所以这里二选一，避免重复请求
  if (route.query.menu === 'share-to-me') {
    handleMenuSelect('share-to-me');
  } else {
    loadFileList();
  }
  loadFavoriteIds();
  loadCommonUseIds();
  loadLogTypes();
  // 20261026-陈伟华：标签云进页面就拉一次，侧栏标签组才不会出现「点了标签才有入口」的怪圈
  loadTagCloud();
  document.addEventListener('click', hideContextMenu);
  document.addEventListener('contextmenu', handleGlobalContextMenu);
  window.addEventListener('file-preview:renamed', handlePreviewRenamed);
  // 20261114-chenweihua：窗口尺寸变化后重算每页条数（内部已防抖）
  window.addEventListener('resize', handlePageSizeResize);
});

onUnmounted(() => {
  document.removeEventListener('click', hideContextMenu);
  document.removeEventListener('contextmenu', handleGlobalContextMenu);
  window.removeEventListener('file-preview:renamed', handlePreviewRenamed);
  // 20261114-chenweihua：移除窗口缩放监听并清掉未执行的防抖定时器
  window.removeEventListener('resize', handlePageSizeResize);
  if (pageSizeResizeTimer) {
    clearTimeout(pageSizeResizeTimer);
    pageSizeResizeTimer = null;
  }
  // 20261110-chenweihua：离开页面时释放预览用的 blob 地址，避免文件字节常驻内存
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = '';
  }
});

// ✅ 20260604-新增：全局右键菜单处理
const handleGlobalContextMenu = (e: MouseEvent) => {
  const target = e.target as HTMLElement | null;
  // 20261026-陈伟华：列表容器内的右键由容器/文件自身的处理器负责（文件项已 stopPropagation）。
  // 这个 document 监听在冒泡末端执行，若对容器内右键也隐藏，会把刚打开的空白菜单立刻关掉。
  if (target?.closest('.file-list-container')) return;
  hideContextMenu();
};

// ✅ 20260604-新增：加载日志类型
const loadLogTypes = async () => {
  try {
    const res = await getLogTypes();
    logTypes.value = res.data || {};
  } catch (error) {
    console.error('加载日志类型失败', error);
  }
};

// ✅ 20260604-新增：获取日志类型名称
const getLogTypeName = (type: number) => {
  const typeNames: Record<number, string> = {
    1: $t('filemanager.logType.read'),
    2: $t('filemanager.logType.download'),
    3: $t('filemanager.logType.create'),
    4: $t('filemanager.logType.edit'),
    5: $t('filemanager.logType.permissionUpdate'),
    6: $t('filemanager.logType.move'),
    7: $t('filemanager.logType.delete'),
    8: $t('filemanager.logType.share'),
    9: $t('filemanager.logType.rename'),
    10: $t('filemanager.logType.copy'),
    11: $t('filemanager.logType.preview'),
    12: $t('filemanager.logType.favorite'),
    13: $t('filemanager.logType.unfavorite')
  };
  return typeNames[type] || logTypes.value[type] || $t('common.unknown');
};

// ✅ 20260604-新增：排序切换
// 下拉项的 key 是 JSON 字符串（历史遗留写法）。旧实现直接把字符串当对象取 .field，
// 取到 undefined 后排序始终不生效，这里改为解析后再赋值。
const handleSortChange = (key: string) => {
  try {
    const parsed = JSON.parse(key);
    if (parsed && parsed.field) {
      sortField.value = parsed.field;
    }
  } catch {
    // key 非 JSON 时视为无效排序项，保持当前排序不变
  }
};

const toggleSortOrder = () => {
  sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
};

// 20261026-陈伟华：侧栏各入口计数，key 与 SideNav 的 item.key 一致
const sidebarCounts = ref<Record<string, number>>({});
// 计数刷新节流：翻页/搜索都会走 loadFileList，没必要每次都打 7 个 COUNT
let sidebarCountsLoadedAt = 0;
const SIDEBAR_COUNTS_TTL = 2000;
/**
 * 20261030-陈伟华：记录型视图（最近使用/常用/收藏）—— 无分页，一次性返回全部可见记录。
 * 这三类的侧栏数字必须与列表严格一致，故加载完列表后强制刷新计数（绕过节流）。
 */
const RECORD_MENU_KEYS = new Set(['recent', 'common', 'favorite']);

/**
 * 20261026-陈伟华：拉取侧栏计数。
 * 计数是辅助信息 —— 失败时保持上一次结果，绝不能影响文件列表的主流程。
 */
const loadSidebarCounts = async (force = false) => {
  const now = Date.now();
  if (!force && now - sidebarCountsLoadedAt < SIDEBAR_COUNTS_TTL) return;
  sidebarCountsLoadedAt = now;
  try {
    const res: any = await fileManagerSidebarCounts();
    // 拦截器会剥掉 R 外壳，这里兼容「已剥层」与「完整 R」两种形态（与 loadFileList 同口径）
    const data: any = res && res.data ? res.data : res;
    sidebarCounts.value = data && typeof data === 'object' ? (data as Record<string, number>) : {};
  } catch (error) {
    console.error('加载侧栏计数失败', error);
  }
};

/**
 * 20261111-chenweihua：侧栏「全部文件」文件夹树的数据源。
 *
 * <p>一次拉全（/fe/file-manager/folders 返回当前用户可见目录的扁平列表），
 * 父子归组与逐层展开都交给 SideNav 本地完成。不走「展开一层调一次 children」：
 * children 是分页接口，目录里文件一多就会把子目录挤出首页，树上就会出现
 * 「明明有下一级却不显示」的缺枝，且每次展开都要等一次网络往返。</p>
 *
 * <p>20261114-chenweihua：文件节点（/tree-files）与目录同时拉取 ——
 * 目录树展开后既要子目录也要文件，两份扁平列表同一次往返并行取回，
 * 侧栏本地归组即可，展开层级不再发请求。两者都失败才保留旧数据。</p>
 *
 * <p>刷新时机与节流沿用侧栏计数那一套：挂在 loadFileList 的 finally 里，
 * 新建/重命名/移动/删除目录之后自然会被带到，不必在每个操作函数里补调用；
 * TTL 保证翻页、搜索连打时不会重复请求。</p>
 */
const folderNav = ref<FolderItem[]>([]);
/** 目录树里的文件节点，与 folderNav 同一口径、同一刷新周期 */
const folderNavFiles = ref<FolderTreeFile[]>([]);
let folderNavLoadedAt = 0;
const FOLDER_NAV_TTL = 2000;

const loadFolderNav = async (force = false) => {
  const now = Date.now();
  if (!force && now - folderNavLoadedAt < FOLDER_NAV_TTL) return;
  folderNavLoadedAt = now;
  try {
    const [folderRes, fileRes] = await Promise.all([fileFolders(), fileTreeFiles()]);
    folderNav.value = folderRes.data ?? [];
    folderNavFiles.value = fileRes.data ?? [];
  } catch (error) {
    // 目录树是辅助导航：失败保留上一次结果，不打扰用户
    console.error('加载侧栏目录树失败', error);
  }
};

/** 只有「全部文件」视图才把当前目录交给侧栏高亮，其它入口（最近/收藏/回收站）不落在树上 */
const treeActiveFolderId = computed(() => (activeMenu.value === 'all' ? currentParentId.value : null));

/**
 * 20261111-chenweihua：点侧栏目录树进入某个目录。
 * 上抛的是「根 → 目标目录」完整链路，所以面包屑整条重建，不会残留上一次浏览的路径；
 * 目录 ID 一律保持后端原样（运行态是字符串），不做 Number() 转换 ——
 * 雪花 ID 超出安全整数范围会被改值，列表与 row-key 的比对也会失配。
 */
const handleTreeOpenFolder = (path: Array<{ id: number; name: string }>) => {
  const leaf = path[path.length - 1];
  if (!leaf) return;
  activeMenu.value = 'all';
  currentParentId.value = leaf.id;
  breadcrumbList.value = [{ id: null, name: getMenuName('all') }, ...path];
  currentPage.value = 1;
  // 树导航与搜索态互斥，残留关键词会把目标目录筛成空白
  searchKeyword.value = '';
  selectedIds.value = [];
  fileList.value = [];
  loadFileList();
};

/**
 * 20261026-陈伟华：上报一次文件操作（访问/编辑/下载/分享）。
 * 上报是「顺手记账」，失败不弹错误、不阻塞主流程，因此不 await。
 */
const reportFileAccess = (file: any) => {
  if (!file?.id) return;
  fileAccessRecord(file.id).catch(() => {
    // 静默：主操作已成功，记账失败不影响用户
  });
};

const loadFileList = async () => {
  // ✅ 20260604-100%对齐：设置加载状态
  listLoadingFlag.value = true;
  loading.value = true;
  try {
    let res: any;
    // ✅ 20260604-100%对齐：使用旧系统API路径
    // ✅ 20260902-修复：request 拦截器 transform 会把 R 响应的外层 code/msg 剥掉，
    // 所以这里拿到的 res 可能是「剥层后的 data」或「完整 R 对象」两种形态，
    // 统一用 unify 兜底：优先取 res.data（完整 R），否则取 res 本身（已剥层）。
    if (activeMenu.value.startsWith('tag:')) {
      // 20261026-陈伟华：标签视图（mini-office 门户六入口的最后一块）。
      // 后端把 tags 存为逗号分隔串，方案 A 零建表：按标签 LIKE 过滤本人正常文件
      const tagName = activeMenu.value.slice(4);
      const rows = await fetchMiniTagFiles(tagName, currentPage.value, pageSize.value);
      const list = rows.data ?? [];
      fileList.value = Array.isArray(list) ? list : [];
      total.value = fileList.value.length; // 后端该接口未提供总数，按当页封顶显示
      await loadFileAuths(fileList.value);
    } else if (activeMenu.value === 'all') {
      // ✅ 20261005-陈伟华：搜索落地——keyword 非空时优先走服务端全局搜索（已按 userId 过滤权限）
      // 20261115-chenweihua：P1-10 关键词或高级筛选激活时走 advanced 搜索（类型/时间/大小/排序）
      const keyword = searchKeyword.value.trim();
      if (keyword || isFilterActive.value) {
        res = await fileManagerSearchAdvanced(keyword, activeFilter.value, {
          pageNo: currentPage.value,
          pageSize: pageSize.value
        });
        const data: any = res && res.data ? res.data : res;
        if (data && Array.isArray(data.list)) {
          fileList.value = data.list;
          total.value = Number(data.total) || 0;
          // 搜索结果可能跨父目录，仍需按 file.id 加载权限标签
          await loadFileAuths(data.list);
        }
      } else if (currentParentId.value === null) {
        // ✅ 20260910-陈伟华：P1迁移：使用新版API fileRoot获取根目录
        // ✅ 20261005-陈伟华：P1 分页——后端已改为 {list,total,pageNo,pageSize} 结构
        res = await fileRoot('0', currentPage.value, pageSize.value);
        const data: any = res && res.data ? res.data : res;
        if (data && Array.isArray(data.list)) {
          fileList.value = data.list;
          total.value = Number(data.total) || 0;
          // ✅ 20260910-陈伟华：新版API暂不返回权限信息，需从其他接口获取
          // 页面权限将在后续通过 fileAuth 接口查询
        }
      } else {
        // ✅ 20260910-陈伟华：P1迁移：使用新版API fileChildren获取文件夹内容
        // ✅ 20261005-陈伟华：P1 分页——后端已改为 {list,total,pageNo,pageSize} 结构
        res = await fileChildren(currentParentId.value, '0', currentPage.value, pageSize.value);
        const data: any = res && res.data ? res.data : res;
        if (data && Array.isArray(data.list)) {
          fileList.value = data.list;
          total.value = Number(data.total) || 0;
          // ✅ 20260910-陈伟华：加载文件权限
          await loadFileAuths(data.list);
        }
      }
    } else if (activeMenu.value === 'recent') {
      // ✅ 20260604-100%对齐：最近使用（使用rows结构）
      res = await fileRecently();
      const data: any = res && res.data && typeof res.data === 'object' && 'rows' in res.data ? res.data : res;
      if (data && (data.rows || (res && (res.code === 200 || res.code === '0' || res.code === 0)))) {
        // 20261026-陈伟华：记录行归一（id ← fileId），否则预览/下载会拿记录主键当文件 ID
        fileList.value = normalizeRecordRows(data.rows);
      }
    } else if (activeMenu.value === 'common') {
      // ✅ 20260604-100%对齐：常用文件（使用rows结构）
      res = await fileCommonUse();
      const data: any = res && res.data && typeof res.data === 'object' && 'rows' in res.data ? res.data : res;
      if (data && (data.rows || (res && (res.code === 200 || res.code === '0' || res.code === 0)))) {
        // 20261026-陈伟华：同上，常用文件也是记录表结构（否则打开报「文件不存在」）
        fileList.value = normalizeRecordRows(data.rows);
      }
    } else if (activeMenu.value === 'favorite') {
      // ✅ 20260604-100%对齐：我的收藏（使用rows结构）
      res = await fileFavorite();
      const data: any = res && res.data && typeof res.data === 'object' && 'rows' in res.data ? res.data : res;
      if (data && (data.rows || (res && (res.code === 200 || res.code === '0' || res.code === 0)))) {
        // 20261026-陈伟华：同上，收藏同样是记录表结构
        fileList.value = normalizeRecordRows(data.rows);
      }
    } else if (activeMenu.value === 'recycle') {
      // ✅ 20260910-陈伟华：P0迁移：使用新版API recycleList
      res = await recycleList({ pageNo: currentPage.value, pageSize: pageSize.value });
      /*
       * 20261114-chenweihua：后端已改为分页结构 {list,total,pageNo,pageSize}，
       * transform 解包后 res.data 就是这个对象，不再可能是裸数组。
       * 旧代码只认数组（Array.isArray(recycleData) ? recycleData : []），
       * 结果「侧栏写着回收站(16)、点进去一片空白」；
       * 这里兼容分页对象与裸数组两种形态，并同步 total，否则分页条还停留在上一个视图的页数。
       */
      const recycleData: any = res && res.data ? res.data : res;
      const rows = Array.isArray(recycleData) ? recycleData : (recycleData?.list ?? []);
      fileList.value = Array.isArray(rows) ? rows : [];
      total.value = Array.isArray(recycleData)
        ? fileList.value.length
        : Number(recycleData?.total) || fileList.value.length;
    } else if (activeMenu.value === 'share-my') {
      // ✅ 20260910-陈伟华：P1回退：使用旧版API fileManagerGetMeShareFile
      // 新版API只返回分享记录（shareCode, fileId等），不包含文件详情
      // 旧版API返回完整文件详情，更符合前端需求
      res = await fileManagerGetMeShareFile();
      const data: any = res && res.data && typeof res.data === 'object' && 'fileDatas' in res.data ? res.data : res;
      if (data && (data.fileDatas || (res && (res.code === 200 || res.code === '0' || res.code === 0)))) {
        fileList.value = (data.fileDatas || []).map((item: any) => {
          return item.fileManager ? { ...item.fileManager } : { ...item };
        });
      }
    } else if (activeMenu.value === 'share-to-me') {
      // ✅ 20260910-陈伟华：P1回退：使用旧版API fileManagerGetToMeShare
      // 新版API只返回分享记录，不包含文件详情
      // 旧版API返回完整文件详情和未读状态
      res = await fileManagerGetToMeShare();
      const data: any = res && res.data && typeof res.data === 'object' && 'fileDatas' in res.data ? res.data : res;
      if (data && (data.fileDatas || (res && (res.code === 200 || res.code === '0' || res.code === 0)))) {
        const list = data.fileDatas || [];
        fileList.value = list.map((item: any) => {
          return item.fileManager ? { ...item.fileManager } : { ...item };
        });
        // 分离未读文件夹并更新未读数量
        unReadDirList.value = [];
        list.forEach((item: any) => {
          // read_flag 是 char('0'/'1')，而 JS 里非空字符串都为真，
          // 用 !item.readFlag 判断会把未读('0')也判成已读；null 视为未读。
          const isUnRead = item.readFlag !== '1';
          if (item.shareFileType === 'dir' && isUnRead) {
            unReadDirList.value.push(item);
          }
        });
        // hasUnRead 后端返回的是布尔值（Map#put("hasUnRead", boolean)），
        // 原先按字符串 'true' 比较，条件恒为 false，未读角标永远是 0。
        unReadCount.value = data.hasUnRead ? unReadDirList.value.length : 0;
      }
    }
  } catch (error: any) {
    message.error(error.message || $t('filemanager.list.loadFailed'));
  } finally {
    // ✅ 20260604-100%对齐：清除加载状态
    listLoadingFlag.value = false;
    loading.value = false;
    // 20261114-chenweihua：等列表渲染完，按真实可视区补足每页条数
    // （只放大不缩小，避免「滚动条出现/消失」引起的容量来回抖动；
    //   手动选过条数时 applyVisiblePageSize 内部会直接跳过）
    await nextTick();
    applyVisiblePageSize(false);
    // 20261026-陈伟华：列表变化（切换入口/上传成功/删除/分享）后同步侧栏数字
    // 20261030-陈伟华：记录视图传 force —— 后端在处理这三个列表时才会把「磁盘上已被手动删除」
    // 的文件回写 file_exists=0（自愈），本次列表响应之后计数口径才是新的；
    // 若仍走 2s 节流，同一次访问里数字会停留在旧值，出现「侧栏 5、列表空白」。
    void loadSidebarCounts(RECORD_MENU_KEYS.has(activeMenu.value));
    // 20261111-chenweihua：侧栏目录树与计数同一时机刷新（新建/重命名/移动/删除目录后自然带上）
    void loadFolderNav();
  }
};

// ✅ 20260604-新增：加载文件权限
// 20261115-chenweihua：P1-09 改走批量端点，一次取回整页文件的当前用户权限位，
// 消除原逐文件 fileAuth 的 N+1 请求（200 条/页=200 请求 → 1 请求，规范 §3.1）。
const loadFileAuths = async (files: any[]) => {
  if (!files || files.length === 0) return;
  try {
    const res = await fileAuthCheckBatch(files.map(f => f.id));
    const batch = res.data || {};
    for (const file of files) {
      const bits = batch[String(file.id)];
      if (bits) {
        fileAuths.value[file.id] = bits;
      }
    }
  } catch (error) {
    console.error('批量加载文件权限失败', error);
  }
};

const loadFavoriteIds = async () => {
  try {
    // 20261026-陈伟华：接口直接返回 ID 数组（不是 {rows}），原来的 res.data 永远取不到值，
    // 导致右键菜单的「收藏/取消收藏」始终显示成未收藏。
    const res = await fileFavoriteIds();
    favoriteIds.value = extractIdList(res);
  } catch (error) {
    console.error('加载收藏列表失败', error);
  }
};

const loadCommonUseIds = async () => {
  try {
    // 20261026-陈伟华：改用专门的 ids 接口。原来拿列表接口的 f.id 当文件 ID，
    // 但那个接口返回的是记录行，id 是记录主键 —— 「加入常用/取消常用」的状态判断一直是错的。
    const res = await fileCommonUseIds();
    commonUseIds.value = extractIdList(res);
  } catch (error) {
    console.error('加载常用列表失败', error);
  }
};

const handleMenuSelect = (index: string) => {
  // 完整性检查不是文件视图，打开独立面板即可，不重置列表也不触发加载
  // 20261026-陈伟华：入口已在 SideNav 按 isAdmin 隐藏；这里再兜一层，防止缓存/快捷键绕过
  if (index === 'integrity') {
    if (!isAdmin.value) return;
    integrityDialogVisible.value = true;
    return;
  }
  // 20261115-chenweihua：P2-12 管理控制台（管理员），打开抽屉不重置列表
  if (index === 'adminConsole') {
    if (!isAdmin.value) return;
    handleShowAdminConsole();
    return;
  }
  activeMenu.value = index;
  currentParentId.value = null;
  breadcrumbList.value = [{ id: null, name: getMenuName(index) }];
  currentPage.value = 1;
  // ✅ 20261005-陈伟华：切换菜单时清空搜索词，避免搜索态残留
  searchKeyword.value = '';
  fileList.value = [];
  // ✅ 20260604-100%对齐：清空选中列表（checkedList 由 selectedIds 派生，无需单独清）
  selectedIds.value = [];
  // 20261026-陈伟华：进入标签视图时刷新标签云，保证侧栏计数与刚发生的标签编辑一致
  if (index.startsWith('tag:')) {
    loadTagCloud();
  }
  // ✅ 20260604-已对齐：切换到分享给我的菜单时加载未读数量
  if (index === 'share-to-me') {
    loadShareToMeUnreadCount();
  }
  loadFileList();
};

// ✅ 20260604-新增：获取菜单名称
// 20261025-chenweihua：用函数声明而非 const 箭头函数 —— 面包屑 computed 位于本函数之前，
// const 箭头函数会被 no-use-before-define 判定为「变量先用后定义」
function getMenuName(index: string) {
  // 20261026-陈伟华：标签视图的面包屑直接显示标签名（tag:xxx → xxx）
  if (index.startsWith('tag:')) {
    return index.slice(4);
  }
  const names: Record<string, string> = {
    all: $t('filemanager.sideNav.allFiles'),
    recent: $t('filemanager.sideNav.recent'),
    common: $t('filemanager.sideNav.commonFiles'),
    favorite: $t('filemanager.sideNav.myFavorites'),
    recycle: $t('filemanager.sideNav.recycleBin'),
    'share-my': $t('filemanager.sideNav.myShares'),
    'share-to-me': $t('filemanager.sideNav.sharedWithMe')
  };
  return names[index] || $t('filemanager.sideNav.allFiles');
}

// ✅ 20261005-陈伟华：搜索防抖 300ms，避免每次击键触发服务端查询
let searchTimer: ReturnType<typeof setTimeout> | null = null;
const handleSearch = () => {
  if (searchTimer) {
    clearTimeout(searchTimer);
  }
  searchTimer = setTimeout(() => {
    currentPage.value = 1;
    loadFileList();
  }, 300);
};

/**
 * 20261114-chenweihua：分页事件必须使用事件参数里的目标值。
 *
 * <p>旧实现是无参的 `() => loadFileList()`：点击页码只按当前 currentPage 重新请求，
 * 而 currentPage 从未被更新，所以永远停在第 1 页 —— 表现为「点下一页没反应」。
 * 现在分别处理两个事件：翻页写回 page；切换每页条数写回 pageSize 并回到第 1 页
 * （与所有筛选/搜索重置页码的口径一致）。</p>
 */
const handlePageChange = (page: number) => {
  if (currentPage.value === page) return; // 同一页重复触发（如切换条数后 naive-ui 回落页码）不重复请求
  currentPage.value = page;
  loadFileList();
};

const handlePageSizeChange = (size: number) => {
  if (pageSize.value === size) return;
  // 手动选过条数：后续加载完成时不再自动放大（否则用户刚选的 50 会被立刻改回去）
  manualPageSize.value = true;
  pageSize.value = size;
  currentPage.value = 1;
  loadFileList();
};

/**
 * 20261114-chenweihua：按「当前视图 + 容器真实尺寸」计算一屏能放下多少条。
 *
 * 为什么不能继续用固定 20：各视图单条高度差一个数量级 —— 列表视图一屏能放 100+ 条、
 * 大图标一屏 30 条左右。固定 20 条时可视区下半截是空的，用户会误以为「没加载完就翻页了」。
 *
 * 这里直接量 DOM（容器与网格的 padding/gap、首个条目的实际宽高、表格真实行高），
 * 不复制样式里的尺寸常量，CSS 调整后容量自动跟着变。
 * 拿不到容器或条目（加载中/空目录）时返回 null，调用方保持原值。
 */
const MIN_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 200;

const computeVisibleCount = (): number | null => {
  const container = fileListContainerRef.value;
  if (!container) return null;

  const containerStyle = getComputedStyle(container);
  const innerWidth =
    container.clientWidth -
    Number.parseFloat(containerStyle.paddingLeft) -
    Number.parseFloat(containerStyle.paddingRight);
  const innerHeight =
    container.clientHeight -
    Number.parseFloat(containerStyle.paddingTop) -
    Number.parseFloat(containerStyle.paddingBottom);
  if (innerWidth <= 0 || innerHeight <= 0) return null;

  // 详细信息：表格行之间没有间距，按真实行高直接除
  if (viewMode.value === 'details') {
    const row = container.querySelector<HTMLElement>('.n-data-table-tbody .n-data-table-tr');
    return Math.floor(innerHeight / (row?.offsetHeight || 38));
  }

  // 画廊是独立组件（.file-gallery/.gallery-card），其余 6 种视图共用 .file-grid/.file-grid-item
  const isGallery = viewMode.value === 'gallery';
  const grid = container.querySelector<HTMLElement>(isGallery ? '.file-gallery' : '.file-grid');
  const item = grid?.querySelector<HTMLElement>(isGallery ? '.gallery-card' : '.file-grid-item');
  if (!grid || !item || !item.offsetWidth || !item.offsetHeight) return null;

  const gridStyle = getComputedStyle(grid);
  const gapX = Number.parseFloat(gridStyle.columnGap) || 0;
  const gapY = Number.parseFloat(gridStyle.rowGap) || 0;
  const availableWidth =
    innerWidth - Number.parseFloat(gridStyle.paddingLeft) - Number.parseFloat(gridStyle.paddingRight);
  const availableHeight =
    innerHeight - Number.parseFloat(gridStyle.paddingTop) - Number.parseFloat(gridStyle.paddingBottom);
  const columns = Math.max(1, Math.floor((availableWidth + gapX) / (item.offsetWidth + gapX)));
  const rows = Math.max(1, Math.floor((availableHeight + gapY) / (item.offsetHeight + gapY)));
  return columns * rows;
};

/**
 * 20261114-chenweihua：把每页条数调到「刚好填满可视区」。
 *
 * allowShrink=false 表示只放大、不缩小，用于每次数据加载完成之后：
 * 若允许缩小会出现来回抖动 —— 一页装下后没有纵向滚动条，量出的列数偏多；
 * 请求更多条目后滚动条出现、列数变少，又缩回去，形成无限请求。
 * 视图/密度切换、窗口缩放属于用户明确改变布局的时机，允许双向调整。
 */
const applyVisiblePageSize = (allowShrink = true) => {
  // 手动选过条数时，加载完成不自动放大；切换视图会清掉这个标记
  if (!allowShrink && manualPageSize.value) return;
  // 当前一页已装下全部条目时不必调整（同时避免空目录/少量文件时多打一次请求）
  if (total.value <= pageSize.value) return;

  const capacity = computeVisibleCount();
  if (!capacity) return;

  const next = Math.min(MAX_PAGE_SIZE, Math.max(MIN_PAGE_SIZE, capacity));
  if (next === pageSize.value) return;
  if (!allowShrink && next < pageSize.value) return;

  pageSize.value = next;
  currentPage.value = 1;
  loadFileList();
};

// 视图/密度切换：DOM 尺寸变了，等渲染完重新量一次（允许缩小）
watch([viewMode, density], async () => {
  manualPageSize.value = false;
  await nextTick();
  applyVisiblePageSize();
});

// 窗口缩放：防抖 200ms 后再量，避免拖拽窗口过程中连续触发请求
let pageSizeResizeTimer: ReturnType<typeof setTimeout> | null = null;
const handlePageSizeResize = () => {
  if (pageSizeResizeTimer) clearTimeout(pageSizeResizeTimer);
  pageSizeResizeTimer = setTimeout(() => {
    pageSizeResizeTimer = null;
    applyVisiblePageSize();
  }, 200);
};

const handleFolderClick = (row: any) => {
  // ✅ 20260604-100%对齐：使用 isFolderItem 判断文件夹
  if (isFolderItem(row)) {
    clearSelection(); // 进入前清空上层选中，见 openGridEntry 注释
    currentParentId.value = row.id;
    breadcrumbList.value.push({ id: row.id, name: row.fileName || row.fileShowName });
    // ✅ 20260604-100%对齐：分享给我的页面进入文件夹时自动标记已读
    if (activeMenu.value === 'share-to-me' && row.shareId) {
      handleMarkShareRead(row);
    }
    loadFileList();
  }
};

const handleRowClick = (row: any) => {
  if (isFolderItem(row)) {
    handleFolderClick(row);
  } else {
    handleFilePreview(row);
  }
};

const handleGridClick = (file: any, event?: MouseEvent) => {
  // ✅ 20260909-P2：Ctrl/Shift 修饰单击 = 多选操作，不触发进入/预览
  if (event && (event.ctrlKey || event.metaKey)) {
    toggleSelect(file);
    lastSelectAnchorId.value = file.id;
    return;
  }
  if (event && event.shiftKey) {
    selectRangeFromAnchor(file);
    lastSelectAnchorId.value = file.id;
    return;
  }
  // 20261106-chenweihua：单击文件 = 预览，改为新窗口打开（与原来弹框的触发方式保持一致）；
  // event.detail > 1 是双击里的第二下，直接忽略，避免一次双击开出两个窗口。
  // 文件夹仍保持「单击选中、双击进入目录」。
  if (!isFolderItem(file)) {
    if (!event || event.detail <= 1) handleFilePreview(file);
    return;
  }
  // 普通单击：选中文件（与列表/画廊视图保持一致）
  lastSelectAnchorId.value = file.id;
  selectedIds.value = [file.id];
};

// 网格视图双击：只有文件夹需要「进入目录」。
// 20261106-chenweihua：文件的单击已经开了新窗口预览，双击再走一次 handleOpen 会重复弹窗口，
// 所以这里只对文件夹放行。
const handleGridDblClick = (file: any) => {
  if (isFolderItem(file)) handleOpen(file);
};

// 画廊视图单击 = 选中（双击才打开，与 Finder 画廊一致，避免单击/双击语义打架）
const handleGallerySelect = (file: any, event?: MouseEvent) => {
  if (event && (event.ctrlKey || event.metaKey)) {
    toggleSelect(file);
    lastSelectAnchorId.value = file.id;
    return;
  }
  if (event && event.shiftKey) {
    selectRangeFromAnchor(file);
    lastSelectAnchorId.value = file.id;
    return;
  }
  lastSelectAnchorId.value = file.id;
  selectedIds.value = [file.id];
};

/**
 * 20261110-chenweihua：按文件 ID 拉原始字节，转成 blob: 地址给预览引擎。
 *
 * <p>为什么不能直接用 fileHref：切片上传写入的是 /fe/file/download/...（后端无此路由），
 * 拷贝/模板文件落在 /tmp，dev 下 /fe 也不在 Vite 代理里，三种情况都拿不到真实字节，
 * 弹层里就是空白/「暂不支持预览」。走 /fe/file-manager/download/byId/{id} 后，
 * 后端按库里的 filePath 找物理文件，历史数据和新数据一视同仁。</p>
 *
 * @returns blob 地址；取不到时返回空串，由调用方回退到原 fileHref
 */
async function fetchPreviewObjectUrl(file: any): Promise<string> {
  const id = file?.id;
  if (id === null || id === undefined || id === '') return '';
  try {
    const res = await fileContentBlob(id);
    const blob = res?.data;
    if (!(blob instanceof Blob) || blob.size === 0) return '';
    return URL.createObjectURL(blob);
  } catch {
    // 无下载权限、文件物理丢失等：静默回退，保持与改造前一致的兜底行为
    return '';
  }
}

// 处理文件预览 — 全站统一服务
// 20261026-陈伟华：增加 mode 参数，'edit' 进入可编辑模式（具体用 OnlyOffice 还是 mini-office
// 由后端 /fe/file/office/open 按配置决定），默认仍是只读预览
// 20261106-chenweihua：预览和编辑都改到新窗口打开（用户要求，含右键「编辑」）。
// 新窗口 / 弹层兜底的判定已收口到 openFilePreview，这里不再自己拼 URL，
// 否则全站每个业务都要各写一份路由地址与兜底逻辑。
/**
 * 20261114-chenweihua：脑图保存 —— 按 fileId 覆盖写回原文件。
 *
 * <p>原先的「另存为带时间戳副本」是因为当时没找到覆盖通道；现已确认后端
 * PUT /fe/file/office/mini/document/{fileId} 就是与文件类型无关的文档字节覆盖接口
 * （编辑权限校验、版本号+1、旧内容归档 fe_file_version、清缓存、记 EDIT 日志），
 * 因此保存直接写回原文件，目录里不再堆同名副本。</p>
 *
 * <p>格式由编辑器决定：.xmind 重新打包成 zip，其余写 simple-mind-map JSON，
 * 保证「存回去的文件下次还能用同一种解析器打开」。</p>
 */
async function saveMindMapInPlace(fileId: string | number, blob: Blob) {
  const { data, error } = await fetchMiniSaveDocument(fileId, blob, '在线编辑脑图');
  if (error) {
    // 抛出交给 FilePreviewHost 统一提示；不静默吞掉，否则用户以为已保存
    throw new Error(error.message || '保存失败');
  }
  message.success(`已保存到原文件${data?.versionNum ? `（版本 ${data.versionNum}）` : ''}`);
  // 覆盖保存会改大小与修改时间，列表里的旧值会让人以为没存上，静默刷一次
  loadFileList();
}

/**
 * 20261114-chenweihua：脑图「另存为副本」。
 *
 * <p>与覆盖保存是两件事：另存为要把当前内容变成目录里的<b>新文件</b>，
 * 因此复用文件管理器既有的分片上传通道（enqueueFiles），不为此新增后端接口。
 * 文件名带时间戳 —— 否则同名上传只会并列成两行，用户分不清哪份是最新的。</p>
 */
async function saveMindMapCopy(fileName: string, blob: Blob) {
  const now = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = `${p(now.getMonth() + 1)}-${p(now.getDate())} ${p(now.getHours())}${p(now.getMinutes())}`;
  const ext = (fileName.match(/\.(xmind|smm|mind|mm)$/i) || ['.mind'])[0];
  const base = (fileName || $t('filemanager.mindmap.fallbackName')).replace(/\.(xmind|smm|mind|mm)$/i, '');
  const newName = `${base}(${stamp})${ext}`;
  await enqueueFiles([new File([blob], newName, { type: blob.type || 'application/json' })]);
  message.success($t('filemanager.mindmap.saveAs', { name: newName }));
}

/**
 * 20261114-chenweihua：新建导图后自动进入编辑器。
 *
 * <p>上传完成到列表里出现这个文件之间有延迟，只查一次列表容易落空，因此按 500ms
 * 节奏重试几轮；命中后也要再等一拍 —— 上传面板和 toast 正在收尾，弹层与它们
 * 的点击事件同时到达会被当场关掉，用户看到的就是「弹了一下就没了」。</p>
 */
async function openPendingMindmap(name: string, tries: number) {
  if (tries > 6) {
    pendingMindmapOpenName.value = '';
    message.warning($t('filemanager.mindmap.createdOpenLater'));
    return;
  }
  const target = sortedFileList.value.find((f: any) => (f.fileName || f.fileShowName || f.file_name || '') === name);
  if (target) {
    pendingMindmapOpenName.value = '';
    setTimeout(() => handleFilePreview(target, 'edit'), 300);
    return;
  }
  setTimeout(async () => {
    await loadFileList();
    openPendingMindmap(name, tries + 1);
  }, 500);
}

// 20261126-chenweihua：预览/编辑一律新浏览器标签页打开（用户要求：不盖住当前页）；
// 弹窗被拦截时才回退「按 ID 取字节 + 站内弹层」，保证任何情况点了都有反应。
const handleFilePreview = async (file: any, mode: 'view' | 'edit' = 'view') => {
  if (!file) return;
  // 20261026-陈伟华：预览/编辑都计入本人操作次数（满 3 次进【最近使用】）
  reportFileAccess(file);
  const name = file.fileName || file.fileShowName || file.file_name || '';
  const size = file.fileSize ?? file.size ?? null;
  // 20261113-chenweihua：Office 文档进「编辑主区页」（openOfficeDocument 内部已改为新标签页打开）。
  // 放在取字节之前：编辑页自己按 fileId 取文档，这里再拉一份 blob 纯属白下载一次（大文档能到几十 MB）。
  if (openOfficeDocument({ fileId: file.id, fileName: name, mode })) return;
  const opts = {
    fileId: file.id,
    fileName: name || $t('filemanager.fileType.file'),
    fileHref: file.fileHref || file.fileUrl || '',
    fileSize: size,
    mode,
    // 20261126-chenweihua：历史 fileHref 口径不一（切片上传的下载地址 404、拷贝/模板在 /tmp），
    // 让独立预览页自己按 fileId 走鉴权下载接口取真实字节，本页不再预拉 blob（blob: 跨标签页无效）
    contentById: true,
    // 20261114-chenweihua：脑图保存回调。函数跨标签页传不过去 —— 新标签页里由独立预览页
    // 按 fileId 走同一条覆盖接口落盘；这两个回调只在弹窗被拦截、回退站内弹层时生效。
    onSaveMindMap: isMindMapFile(name) ? (blob: Blob) => saveMindMapInPlace(file.id, blob) : undefined,
    onSaveMindMapAs: isMindMapFile(name) ? (blob: Blob) => saveMindMapCopy(name, blob) : undefined
  };
  // 20261126-chenweihua：只有 Office 会在这里开新标签页（须在点击手势的同步调用栈里开窗）；
  // 图片/PDF 等非 Office 类型恒返回 false，走下面的站内弹层，不另开标签页
  if (tryOpenFilePreviewWindow(opts)) return;
  // 非 Office 类型与弹窗被拦截时走这里：原「按 ID 取字节（blob:）+ 站内弹层」通道，脑图回调完整可用
  const seq = ++previewRequestSeq;
  // 超大文件在 openFilePreview 内部直接转下载提示，这里不再白拉整份字节
  const objectUrl = isFileTooLargeForOnlinePreview(size) ? '' : await fetchPreviewObjectUrl(file);
  // 等待期间用户又点了别的文件：本次结果作废，顺带释放刚创建但用不上的地址
  if (seq !== previewRequestSeq) {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    return;
  }
  if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
  previewObjectUrl = objectUrl;
  // 取到字节就用 blob:（弹层在本页内，地址有效），取不到再退回原地址（保留旧兜底）
  openFilePreview({ ...opts, fileHref: objectUrl || opts.fileHref });
};

const handleBreadcrumbClick = (index: number) => {
  if (index < breadcrumbList.value.length - 1) {
    clearSelection(); // 面包屑回跳目录，清空当前层选中
    currentParentId.value = breadcrumbList.value[index].id;
    breadcrumbList.value = breadcrumbList.value.slice(0, index + 1);
    loadFileList();
  }
};

const handleCheckedKeysChange = (keys: Array<string | number>) => {
  // ✅ 20260909-P2：列表行首 checkbox / 表头全选触发，回写 selectedIds 唯一真相
  // 20261111-chenweihua：原样回写，不再 Number()。NDataTable 回传的 key 就是 row-key 本身
  // （即后端下发的 row.id 原值），与 checked-row-keys 必须同型才能比对上；
  // 之前的 keys.map(Number) 把字符串 ID 转成数字，勾上即被表格判定为未选中而弹回。
  // selectedIds 类型已放开为 string|number[]，签名与 @update:checked-row-keys 天然兼容。
  selectedIds.value = keys;
};

const handleContextMenu = (event: MouseEvent, row?: any) => {
  // 打开文件菜单前先关掉空白菜单，两者不能同时存在
  blankMenuVisible.value = false;
  contextMenuFile.value = row;
  calculateMenuPosition(event.clientX, event.clientY);
  contextMenuVisible.value = true;
};

// ✅ 20260909-新增：容器空白区域右键菜单
const handleContainerContextMenu = (event: MouseEvent) => {
  // 20261026-陈伟华：空白区不再复用文件菜单。菜单内容完全不同（没有打开/复制/删除），
  // 这里直接按鼠标坐标打开 Windows 风格的空白菜单。
  contextMenuVisible.value = false;
  contextMenuFile.value = null;
  blankMenuX.value = event.clientX;
  blankMenuY.value = event.clientY;
  blankMenuVisible.value = true;
};

// ✅ 20260909-新增：智能计算菜单位置
const calculateMenuPosition = (x: number, y: number) => {
  const padding = 10; // 边距
  const estimatedMenuHeight = 500; // 预估菜单高度（包含所有菜单项）
  const estimatedMenuWidth = 180; // 预估菜单宽度

  // 检查是否超出底部，如果是则向上显示
  if (y + estimatedMenuHeight > window.innerHeight - padding) {
    // 向上显示
    contextMenuY.value = Math.max(padding, y - estimatedMenuHeight);
  } else {
    // 向下显示
    contextMenuY.value = y;
  }

  // 检查是否超出右侧，如果是则向左显示
  if (x + estimatedMenuWidth > window.innerWidth - padding) {
    // 向左显示
    contextMenuX.value = Math.max(padding, x - estimatedMenuWidth);
  } else {
    // 向右显示
    contextMenuX.value = x;
  }
};

const hideContextMenu = () => {
  contextMenuVisible.value = false;
  blankMenuVisible.value = false;
};

/**
 * 20261026-陈伟华：菜单项「左文字 + 右侧打勾」渲染（Windows 勾选式菜单的通用样式）。
 * 查看与排序两个子菜单同款，抽出来避免两段几乎相同的 h() 代码各自漂移。
 */
function checkedMenuLabel(label: string, checked: boolean) {
  return () =>
    h('span', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' } }, [
      label,
      checked ? h(NIcon, null, { default: () => h(CheckmarkOutline) }) : null
    ]);
}

/** 空白菜单「查看」子项：8 种视图模式，当前模式打勾 */
const blankViewOptions = computed<DropdownOption[]>(() => {
  const modes: Array<[FileViewMode, string]> = [
    ['large-icons', $t('filemanager.commandBar.viewLargeIcons')],
    ['medium-icons', $t('filemanager.commandBar.viewMediumIcons')],
    ['small-icons', $t('filemanager.commandBar.viewSmallIcons')],
    ['list', $t('filemanager.commandBar.viewList')],
    ['details', $t('filemanager.commandBar.viewDetails')],
    ['tiles', $t('filemanager.commandBar.viewTiles')],
    ['content', $t('filemanager.commandBar.viewContent')],
    ['gallery', $t('filemanager.commandBar.viewGallery')]
  ];
  return modes.map(([mode, label]) => ({
    label: checkedMenuLabel(label, viewMode.value === mode),
    key: `view:${mode}`
  }));
});

/** 空白菜单「排序方式」子项：复用 CommandBar 的三种字段 + 升降序切换 */
const blankSortOptions = computed<DropdownOption[]>(() => [
  ...sortOptions.value.map(item => {
    // sortOptions 的 key 是历史遗留的 JSON 串，这里解析出字段名再包一层前缀，
    // 让空白菜单的 key 与 CommandBar 的 JSON key 互不干扰，分发逻辑只需看前缀
    const field = (JSON.parse(item.key) as { field: FileSortField }).field;
    return { label: item.label, key: `sort:${field}` };
  }),
  { type: 'divider', key: 'sort-order-divider' },
  {
    label: () =>
      h('span', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
        h(NIcon, null, { default: () => h(sortOrder.value === 'asc' ? ArrowUpOutline : ArrowDownOutline) }),
        sortOrder.value === 'asc' ? $t('filemanager.commandBar.sortAsc') : $t('filemanager.commandBar.sortDesc')
      ]),
    key: 'sort:order'
  }
]);

/**
 * 20261026-陈伟华：空白区域右键菜单，对齐 Windows 11 空白区菜单的实用子集。
 * 「分组依据 / 撤销删除 / 属性」当前没有对应能力，不放置假入口，避免点了没反应。
 */
const blankMenuOptions = computed<DropdownOption[]>(() => [
  {
    label: $t('common.view'),
    key: 'view',
    icon: () => h(NIcon, null, { default: () => h(GridOutline) }),
    children: blankViewOptions.value
  },
  {
    label: $t('filemanager.commandBar.sortBy'),
    key: 'sort',
    icon: () => h(NIcon, null, { default: () => h(SwapVerticalOutline) }),
    children: blankSortOptions.value
  },
  { type: 'divider', key: 'blank-menu-divider-1' },
  {
    label: $t('filemanager.commandBar.create'),
    key: 'create',
    icon: () => h(NIcon, null, { default: () => h(AddOutline) }),
    // 无新建权限时整组置灰（Windows 同样保留入口但置灰），而不是直接隐藏
    disabled: !hasCreatePermission.value,
    children: newOptions.value.map(item => ({
      label: item.label,
      key: `create:${item.key}`,
      disabled: !hasCreatePermission.value
    }))
  },
  {
    label: $t('filemanager.contextMenu.paste'),
    key: 'paste',
    icon: () => h(NIcon, null, { default: () => h(CopyOutline) }),
    disabled: clipboardFiles.value.length === 0
  },
  { type: 'divider', key: 'blank-menu-divider-2' },
  {
    label: $t('common.selectAll'),
    key: 'select-all',
    icon: () => h(NIcon, null, { default: () => h(CheckmarkOutline) }),
    disabled: sortedFileList.value.length === 0
  },
  {
    label: $t('common.refresh'),
    key: 'refresh',
    icon: () => h(NIcon, null, { default: () => h(RefreshOutline) })
  }
]);

/**
 * 20261026-陈伟华：键盘 Enter/Space 等价于点击（可访问性）。
 * 模板里直接写 $event.currentTarget.click() 会报 TS2339（EventTarget 上没有 click），
 * 且 currentTarget 可能为 null，统一收敛到这里断言并兜空。
 */
function activateOnKeyboard(event: KeyboardEvent) {
  const target = event.currentTarget as HTMLElement | null;
  target?.click();
}

const handleCreateFolder = () => {
  newFolderName.value = $t('filemanager.commandBar.newFolder');
  createFolderDialogVisible.value = true;
};

// ✅ 20260604-新增：创建Office文档
const handleCreateOffice = (type: string) => {
  officeForm.fileName = '';
  officeForm.fileType = type as 'docx' | 'xlsx' | 'pptx';
  createOfficeDialogVisible.value = true;
};

/**
 * 20261114-chenweihua：新建思维导图。
 *
 * <p>后端 /mini/create 只支持 docx/xlsx/pptx，导图不在其列，因此不走它：
 * 前端生成一份 simple-mind-map 原生空白数据，构造 .mind 文件，复用文件管理器的
 * 分片上传（enqueueFiles）落到当前目录。上传完成由 onUploadComplete 刷新列表，
 * 用户点新文件即用 MindMapPreview 打开。</p>
 */
const handleCreateMindmap = () => {
  officeForm.fileName = $t('filemanager.mindmap.defaultName');
  officeForm.fileType = 'mindmap';
  createOfficeDialogVisible.value = true;
};

/**
 * 确认新建导图：生成空白脑图文件并上传到当前目录。
 *
 * <p>【为什么不加 guard】入口由 confirmCreateOffice 分流进来，那一层 guard 已经把
 * submitting 置为 true 了；这里再包一层 guard，进来第一句就是
 * 「submitting 为真 → 直接 return」，表现为点了创建按钮毫无反应（什么都不发生）。
 * 防重入由外层那一个 guard 负责即可。</p>
 */
async function confirmCreateMindmap() {
  const rawName = officeForm.fileName.trim().replace(/\.mind$/i, '');
  if (!rawName) {
    message.warning($t('filemanager.mindmap.nameRequired'));
    return;
  }
  // simple-mind-map 原生数据格式（getData(true) 的结果）
  const data = {
    root: { data: { text: rawName, expand: true }, children: [] },
    layout: 'logicalStructure',
    theme: { template: 'default', config: {} },
    view: {}
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const file = new File([blob], `${rawName}.mind`, { type: 'application/json' });
  createOfficeDialogVisible.value = false;
  // 20261114-chenweihua：上传完成后由 onUploadComplete 找回该文件并直接以 edit 模式打开，
  // 对齐 Office「新建即编辑」；否则用户只看到一个文件进了列表，像"上传了一个文件"而不是"新建了导图"。
  pendingMindmapOpenName.value = file.name;
  await enqueueFiles([file]);
  message.success($t('filemanager.mindmap.created'));
}

// ✅ 20260604-新增：确认创建Office文档
// 20261026-陈伟华：改走双引擎新建接口 /fe/file/office/mini/create（旧 create-doc 的模板资源
// 在本仓并不存在，落库的空白文件不可信）。创建成功后**自动打开**：打开仍统一走
// openFilePreview → 级联弹窗按后端 /office/route 决定 OnlyOffice / mini-office ——
// 新建即编辑（对齐 WPS/腾讯文档行为），且引擎选择不在此处写死。
const confirmCreateOffice = guard(async () => {
  // 20261114-chenweihua：导图不走后端 mini/create，前端生成空白文件上传。
  // 放在最前，让导图自己的「请输入导图名称」提示生效，不串到 Office 的文案。
  if (officeForm.fileType === 'mindmap') {
    return confirmCreateMindmap();
  }
  if (!officeForm.fileName.trim()) {
    message.warning($t('filemanager.office.enterFileName'));
    return;
  }
  try {
    const { data } = await fetchMiniCreate({
      type: officeForm.fileType,
      name: officeForm.fileName,
      parentId: currentParentId.value || undefined
    });
    if (!data || !data.fileId) {
      message.error($t('filemanager.office.createFailedNoId'));
      return;
    }
    message.success($t('filemanager.office.createSuccess'));
    createOfficeDialogVisible.value = false;
    await loadFileList();
    const created = {
      id: data.fileId,
      fileName: data.fileName,
      fileHref: '',
      fileSize: null
    };
    handleFilePreview(created, 'edit');
  } catch (error: any) {
    message.error(error?.message || error?.msg || $t('filemanager.office.createFailed'));
  }
});

const confirmCreateFolder = guard(async () => {
  try {
    // ✅ 20260910-陈伟华：P0迁移：使用新版API createFolder
    await createFolder(newFolderName.value, currentParentId.value || undefined);
    message.success($t('filemanager.folder.createSuccess'));
    createFolderDialogVisible.value = false;
    loadFileList();
  } catch (error: any) {
    message.error(
      $t('filemanager.folder.createFailed', {
        reason: error?.message || error?.msg || $t('common.unknown')
      })
    );
  }
});

const beforeUpload = (file: File) => {
  const maxSize = 10 * 1024 * 1024 * 1024; // 10GB - 支持大文件上传
  if (file.size > maxSize) {
    message.error($t('filemanager.upload.fileTooLarge'));
    return false;
  }
  return true;
};

// 20260909-陈伟华：以下上传相关函数已抽取到 useUpload composable
// filePickerInput, triggerFilePicker, onFilePickerChange, enqueueFiles
// handleDragOver, handleDragLeave, handleDrop, beforeUpload
// pauseUpload, resumeUpload, cancelUpload, retryUpload, clearCompletedTasks

// —— 20261005-陈伟华：框选功能已抽为 useBoxSelect composable ——
// 状态与三个鼠标处理器由组合式函数提供，模板绑定 isBoxSelecting / boxSelectionRect。
const { isBoxSelecting, boxSelectionRect, handleMouseDown, handleMouseMove, handleMouseUp } = useBoxSelect({
  viewMode,
  selectedIds
});

// —— ✅ 20260909-P2：拖拽移动功能 ——
const dropTargetId = ref<number | null>(null);

function handleDragStart(event: DragEvent, file: any): void {
  // 检查编辑权限
  if (!hasEditPermission(file)) {
    event.preventDefault();
    message.warning($t('filemanager.drag.noMovePermission'));
    return;
  }

  // 如果已经选中多个文件，则拖拽所有选中的文件
  if (selectedIds.value.includes(file.id) && selectedIds.value.length > 1) {
    // 检查所有选中文件的权限
    const hasAllPermission = selectedIds.value.every(id => {
      const f = sortedFileList.value.find(item => item.id === id);
      return f && hasEditPermission(f);
    });

    if (!hasAllPermission) {
      event.preventDefault();
      message.warning($t('filemanager.drag.noMovePartialPermission'));
      return;
    }

    draggedFiles.value = sortedFileList.value.filter(f => selectedIds.value.includes(f.id));
  } else {
    draggedFiles.value = [file];
  }

  isDragging.value = true;

  // 设置拖拽数据
  if (event.dataTransfer) {
    event.dataTransfer.setData(
      'text/plain',
      JSON.stringify({
        fileIds: draggedFiles.value.map(f => f.id),
        sourceParentId: currentParentId.value
      })
    );
  }

  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
  }
}

function handleDragEnd(): void {
  isDragging.value = false;
  draggedFiles.value = [];
  dropTargetId.value = null;
}

function handleItemDragOver(event: DragEvent, targetFile: any): void {
  const dt = event.dataTransfer;
  if (!dt) return;

  // 20261026-陈伟华：外部文件（资源管理器/桌面拖入）与列表内拖拽是两套语义，必须分开：
  // · 外部文件只能「复制上传」，拖到文件夹上就上传进该文件夹；
  // · 列表内条目是「移动/排序」。
  // 用 dataTransfer.types 区分：外部文件一定带 'Files'，内部拖拽只有 text/plain。
  if (dt.types.includes('Files')) {
    dt.dropEffect = 'copy';
    // 只有可写的文件夹才高亮成放置目标，普通文件不给出误导性的落点提示
    dropTargetId.value = isFolderItem(targetFile) && hasEditPermission(targetFile) ? targetFile.id : null;
    return;
  }

  // 允许拖拽到任何文件（文件夹用于移动，其他文件用于排序）
  dt.dropEffect = 'move';
  dropTargetId.value = targetFile.id;
}

function handleItemDragLeave(): void {
  dropTargetId.value = null;
}

function handleItemDrop(event: DragEvent, targetFile: any): void {
  event.preventDefault();
  event.stopPropagation();

  dropTargetId.value = null;

  if (!targetFile) return;

  // 20261026-陈伟华：外部文件拖到条目上 —— 落点是文件夹就上传进该文件夹（第 7 项），
  // 落点是普通文件则等同拖到空白处（上传到当前目录），避免用户拖上去毫无反应。
  const droppedFiles = event.dataTransfer?.files;
  if (droppedFiles && droppedFiles.length > 0) {
    if (isFolderItem(targetFile)) {
      if (!hasEditPermission(targetFile)) {
        message.warning($t('filemanager.drag.noMoveIntoFolderPermission'));
        return;
      }
      void enqueueFiles(Array.from(droppedFiles), targetFile.id);
    } else {
      void enqueueFiles(Array.from(droppedFiles));
    }
    return;
  }

  try {
    const dataStr = event.dataTransfer && event.dataTransfer.getData('text/plain');
    const data = JSON.parse(dataStr || '{}');
    const fileIds = data.fileIds as number[];

    if (fileIds && fileIds.length > 0) {
      // 如果目标是文件夹，则移动文件
      if (isFolderItem(targetFile)) {
        // 检查目标文件夹的写入权限
        if (!hasEditPermission(targetFile)) {
          message.warning($t('filemanager.drag.noMoveIntoFolderPermission'));
          return;
        }
        void moveFilesToFolder(fileIds, targetFile.id);
      } else {
        // 否则执行排序
        if (fileIds.length === 1) {
          void reorderFiles(fileIds[0], targetFile.id);
          message.success($t('filemanager.drag.positionAdjusted'));
        }
      }
    }
  } catch (e) {
    console.error('Failed to parse drag data:', e);
  }
}

async function moveFilesToFolder(fileIds: number[], targetFolderId: number): Promise<void> {
  try {
    // 记录原始位置（用于恢复）
    fileIds.forEach(id => {
      const index = sortedFileList.value.findIndex(f => f.id === id);
      if (index !== -1) {
        originalPositions.value.set(id, index);
      }
    });

    // 20261115-chenweihua：P3-10 批量移动走后端单事务端点（任一失败整体回滚，替代逐文件循环）
    await batchMoveFiles({ fileIds, targetParentId: targetFolderId });

    message.success($t('filemanager.drag.movedToFolder', { n: fileIds.length }));
    clearSelection();
    loadFileList();
  } catch (error) {
    message.error($t('filemanager.drag.moveFailed'));
    console.error('Move files error:', error);
  }
}

// 拖拽排序：更新文件在列表中的位置
async function reorderFiles(draggedFileId: number, targetFileId: number): Promise<void> {
  // 防止自拖拽
  if (draggedFileId === targetFileId) return;

  // 20261115-chenweihua：P3-11 在临时副本上推算位置，绝不 splice computed 本身
  const working = [...sortedFileList.value];
  const draggedIndex = working.findIndex(f => f.id === draggedFileId);
  const targetIndex = working.findIndex(f => f.id === targetFileId);
  if (draggedIndex === -1 || targetIndex === -1) return;

  // 记录原始位置
  originalPositions.value.set(draggedFileId, draggedIndex);

  // 移动文件到新位置（仅临时副本，用于推算相邻 sortOrder）
  const [movedFile] = working.splice(draggedIndex, 1);
  working.splice(targetIndex, 0, movedFile);

  isSorting.value = true;

  // 调用后端API持久化排序
  try {
    // 改进的排序值计算：获取目标位置及其相邻文件的sortOrder，插入中间值
    const prevSortOrder = targetIndex > 0 ? working[targetIndex - 1].sortOrder || 0 : 0;
    const nextSortOrder =
      targetIndex < working.length - 1
        ? working[targetIndex + 1].sortOrder || prevSortOrder + 100
        : prevSortOrder + 100;
    const newSortOrder = Math.floor((prevSortOrder + nextSortOrder) / 2);

    await updateSortOrder(draggedFileId, newSortOrder);

    // 20261115-chenweihua：P3-11 写回源头 fileList（而非 computed 副本），重算/翻页/刷新不丢；
    // 并切到自定义排序视图，让拖拽结果真正可见且与后端 sortOrder 一致
    const source = fileList.value.find(f => f.id === draggedFileId);
    if (source) source.sortOrder = newSortOrder;
    sortField.value = 'sortOrder';
    sortOrder.value = 'asc';
  } catch (error) {
    console.error('更新排序失败:', error);
    message.error($t('filemanager.drag.updateSortFailed'));

    // 清除原始位置记录（未写回源头，无需回滚列表数据）
    const nextPositions = new Map(originalPositions.value);
    nextPositions.delete(draggedFileId);
    originalPositions.value = nextPositions;

    // 如果没有更多需要恢复的文件，重置排序状态
    if (originalPositions.value.size === 0) {
      isSorting.value = false;
    }
  }
}

// 恢复文件到原始位置
async function handleRestorePosition(file: any): Promise<void> {
  const originalIndex = originalPositions.value.get(file.id);
  if (originalIndex === undefined) return;

  // 20261115-chenweihua：P3-11 临时副本推算位置，写回源头 fileList
  const working = [...sortedFileList.value];
  const currentIndex = working.findIndex(f => f.id === file.id);
  if (currentIndex === -1) return;

  const [movedFile] = working.splice(currentIndex, 1);
  working.splice(originalIndex, 0, movedFile);

  // 调用后端API持久化恢复操作
  try {
    // 使用与reorderFiles相同的排序值计算逻辑
    const prevSortOrder = originalIndex > 0 ? working[originalIndex - 1].sortOrder || 0 : 0;
    const nextSortOrder =
      originalIndex < working.length - 1
        ? working[originalIndex + 1].sortOrder || prevSortOrder + 100
        : prevSortOrder + 100;
    const restoredSortOrder = Math.floor((prevSortOrder + nextSortOrder) / 2);

    await updateSortOrder(file.id, restoredSortOrder);

    // 写回源头 fileList，保证重算/刷新后不丢
    const source = fileList.value.find(f => f.id === file.id);
    if (source) source.sortOrder = restoredSortOrder;
    sortField.value = 'sortOrder';
    sortOrder.value = 'asc';

    message.success($t('filemanager.drag.positionRestored'));
  } catch (error) {
    console.error('恢复位置失败:', error);
    message.error($t('filemanager.drag.restoreFailed'));
    return;
  }

  // 清除该文件的原始位置记录
  const nextPositions = new Map(originalPositions.value);
  nextPositions.delete(file.id);
  originalPositions.value = nextPositions;

  // 如果没有更多需要恢复的文件，重置排序状态
  if (originalPositions.value.size === 0) {
    isSorting.value = false;
  }
}

// 网格视图容器点击处理
function handleGridContainerClick(event: MouseEvent): void {
  // 点击空白区域取消选中
  const target = event.target as HTMLElement;
  const gridItem = target.closest('.file-grid-item');
  if (!gridItem) {
    clearSelection();
  }
}

function isDropTarget(fileId: number): boolean {
  return dropTargetId.value === fileId;
}

// 20260909-陈伟华：上传控制函数已抽取到 useUpload composable
// pauseUpload, resumeUpload, cancelUpload, retryUpload, clearCompletedTasks

const handleDownload = (file: any) => {
  if (!file) return;

  // ✅ 20260910-陈伟华：改进下载体验，添加确认提示
  // ✅ 20261002-陈伟华：P1-7 修复——原 /fe/file/download/${file.filePath} 拼的是数据库
  // 绝对物理路径（含盘符反斜杠），后端无对应路由必然 404；统一改走真实下载端点
  // /fe/file-manager/download/byId/{id}（FeFileManagerController 提供，安全校验后输出文件流）。
  // a[href] 为浏览器直连不走 axios，须预拼 /dev-api 前缀经 vite proxy 去前缀转发，
  // 否则 dev 下该 URL 无代理匹配返回 404。
  const downloadUrl = `/dev-api/fe/file-manager/download/byId/${file.id}`;

  // 使用隐藏的a标签下载，避免浏览器拦截
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = file.fileName || file.fileShowName || 'download';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  message.success($t('filemanager.download.started'));
  // 20261026-陈伟华：下载也是一次操作，计入【最近使用】次数
  reportFileAccess(file);

  // 只在右键菜单场景下隐藏菜单
  if (contextMenuVisible.value) {
    hideContextMenu();
  }
};

// ✅ 20260909-新增：打开文件/文件夹
const handleOpen = (file: any) => {
  if (!file) return;

  // 文件夹：进入文件夹
  if (isFolderItem(file)) {
    clearSelection(); // 进入前清空上层选中
    currentParentId.value = file.id;
    breadcrumbList.value.push({ id: file.id, name: file.fileName || file.fileShowName });
    currentPage.value = 1;
    loadFileList();
  } else {
    // ✅ 20260910-陈伟华：文件改为预览，不再直接下载
    handleFilePreview(file);
  }
  hideContextMenu();
};

// 20261026-陈伟华：编辑入口。文件夹不可编辑，直接忽略；
// 具体编辑器（OnlyOffice / mini-office）由后端按配置选择，前端只负责请求 edit 模式
const handleEditFile = (file: any) => {
  if (!file || isFolderItem(file)) return;
  hideContextMenu();
  handleFilePreview(file, 'edit');
};

const handleShare = (file: any) => {
  shareFile.value = file;
  shareForm.shareType = '1';
  shareForm.expireTime = null;
  shareForm.password = '';
  shareForm.btnDown = '1';
  shareForm.btnEdit = '0';
  // 20261111-chenweihua：每次打开分享弹窗都清空上一次的收受人，避免把上次选的人分享给这个文件
  shareFormUsers.value = [];
  shareDialogVisible.value = true;
  hideContextMenu();
};

// 20261111-chenweihua：分享弹窗内点「选择人员」——和右键「分享给用户」一样弹统一人员选择器
const openShareFormUserSelector = () => {
  shareFormUserSelectorRef.value?.show();
};

/**
 * 20261111-chenweihua：分享弹窗选人确认。
 * 按 userId 去重合并（重复打开选择器再选同一批人不应出现两枚标签，
 * 服务端也会按 share_id + user_id 落库，重了就是重复通知）。
 */
const onShareFormUsersPicked = (users: Array<{ id: number | string; name: string }>) => {
  const merged = new Map(shareFormUsers.value.map(u => [String(u.userId), u]));
  (users ?? []).forEach(user => {
    const id = user?.id;
    if (id === null || id === undefined || id === '') return;
    merged.set(String(id), { userId: String(id), userName: user.name, userType: 'user' });
  });
  shareFormUsers.value = Array.from(merged.values());
};

// 20261111-chenweihua：形参放开成 string|number —— ShareUser.userId 的类型就是 number|string，
// NTag 的 close 事件把 user.userId 原样传回来，写成 string 会在模板里报 TS2345。
const removeShareFormUser = (userId: string | number) => {
  shareFormUsers.value = shareFormUsers.value.filter(u => String(u.userId) !== String(userId));
};

// ✅ 20260604-新增：分享给用户（共享功能）
// 20261110-chenweihua：右键「分享给用户」直接弹人员选择器，选中后确认即完成分享，不再多一层弹框
const handleShowShareToUser = (file: any) => {
  shareToUserFile.value = file;
  batchShareIds.value = [];
  hideContextMenu();
  shareUserSelectorRef.value?.show();
};

// ✅ 20260604-新增：确认分享给用户（共享功能）
// 被共享人有和新建人一样的功能，只有新建人才能共享
// 20261110-chenweihua：入参来自统一人员选择器的 confirm 事件；ID 保持后端返回的原始类型
// （可能是雪花字符串），不做 Number 转换，避免丢精度分享到错误的人
const confirmShareToUser = guard(async (users: Array<{ id: number | string }>) => {
  const userIds = (users ?? []).map(user => user.id).filter(id => id !== null && id !== undefined && id !== '');
  if (userIds.length === 0) {
    message.warning($t('filemanager.share.selectUser'));
    return;
  }
  const ids = batchShareIds.value.length > 0 ? batchShareIds.value : [shareToUserFile.value?.id];
  if (ids.length === 0 || !ids[0]) return;
  try {
    // 后端 ShareToUserRequest 的字段名是 users（此前误传 userIds 会直接 400）
    await Promise.all(ids.map(fileId => fileManagerShareToUser({ fileId, users: userIds })));
    message.success($t('filemanager.share.toUserSuccess'));
    // 20261026-陈伟华：分享成功才算一次有效的本人操作（含批量分享的每个文件）
    ids.forEach(id => {
      if (id) fileAccessRecord(id).catch(() => {});
    });
    batchShareIds.value = [];
    loadFileList();
  } catch (error: any) {
    message.error(error.message || $t('filemanager.share.toUserFailed'));
  }
});

// 20261106-后端 FeFileAuthShareService#parseDateTime 只认 'yyyy-MM-dd HH:mm:ss'，
// 传 toISOString()（2026-11-13T05:59:12.010Z）会抛 DateTimeParseException，创建分享直接 500。
const formatShareExpireTime = (timestamp: number | null) => {
  if (!timestamp) return undefined;
  const date = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

const confirmShare = guard(async () => {
  const isInternal = shareForm.shareType === '1';
  // 内部分享没选人 = 谁都不会收到，点了等于白点，前端先拦住，省下一条没人认领的记录
  if (isInternal && shareFormUsers.value.length === 0) {
    message.warning($t('filemanager.share.selectUser'));
    return;
  }

  // createFlatRequest 不抛异常，失败在返回的 error 上（此前的 try/catch 拦不住业务失败，
  // 创建失败也会弹「分享创建成功」），这里改成显式判 error。
  const { data: shareCode, error } = await fileShareCreate({
    fileId: shareFile.value.id,
    shareType: shareForm.shareType,
    expireTime: formatShareExpireTime(shareForm.expireTime),
    password: shareForm.password,
    btnDown: shareForm.btnDown,
    btnEdit: shareForm.btnEdit,
    // 内部分享的收受人：服务端据此写 fe_file_manager_share_user 并逐人发站内通知
    shareUsers: isInternal ? shareFormUsers.value : undefined
  });

  if (error || !shareCode) {
    message.error(error?.message || $t('filemanager.share.createFailed'));
    return;
  }

  message.success($t('filemanager.share.createSuccess'));
  // 20261026-陈伟华：分享成功才算一次本人操作
  reportFileAccess(shareFile.value);
  shareDialogVisible.value = false;
  shareFormUsers.value = [];

  // 外部分享：后端只给 12 位 shareCode，链接由前端拼，再弹一个框让操作人复制出去
  if (!isInternal) {
    shareLinkFileName.value = shareFile.value?.fileName || shareFile.value?.name || '';
    shareLinkCanDownload.value = shareForm.btnDown === '1';
    shareLinkHasPassword.value = Boolean(shareForm.password);
    shareLinkExpire.value = formatShareExpireTime(shareForm.expireTime) ?? '';
    shareLinkUrl.value = `${window.location.origin}/filemanager/share/${shareCode}`;
    shareLinkVisible.value = true;
  }
});

/** 复制免登录链接：安全上下文走 Clipboard API，http 站点退回临时 textarea */
const copyShareLink = async () => {
  const text = shareLinkUrl.value;
  if (!text) return;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.top = '-999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    message.success($t('filemanager.shareLink.linkCopied'));
  } catch {
    message.error($t('filemanager.shareLink.copyFailed'));
  }
};

// ✅ 20260604-新增：复制文件
// 20261115-chenweihua：P3-05 剪贴板目标取「多选集合」或「单个右键目标」
const selectionOrTarget = (file: any): any[] => {
  if (selectedIds.value.length > 1) {
    return sortedFileList.value.filter(f => selectedIds.value.includes(f.id));
  }
  return file ? [file] : [];
};

const handleCopy = (file: any) => {
  // 20261115-chenweihua：P3-05 多选时复制全部选中项，否则复制右键目标
  clipboardFiles.value = selectionOrTarget(file);
  clipboardType.value = 'copy';
  message.success($t('filemanager.clipboard.copied'));
  hideContextMenu();
};

// ✅ 20260604-新增：剪切文件
const handleCut = (file: any) => {
  clipboardFiles.value = selectionOrTarget(file);
  clipboardType.value = 'cut';
  message.success($t('filemanager.clipboard.cut'));
  hideContextMenu();
};

// ✅ 20260604-新增：粘贴文件
const handlePaste = async () => {
  if (clipboardFiles.value.length === 0) return;

  try {
    if (clipboardType.value === 'copy') {
      await fetchCopyFile({
        sourceIds: clipboardFiles.value.map(f => f.id),
        targetParentId: contextMenuFile.value?.id || currentParentId.value || 0
      });
      message.success($t('common.copySuccess'));
    } else {
      // 20261115-chenweihua：P3-05 剪切粘贴移动全部剪贴板文件（原仅移动首个）
      const target = contextMenuFile.value?.id || currentParentId.value || undefined;
      await Promise.all(clipboardFiles.value.map(f => moveFile(f.id, target)));
      message.success($t('filemanager.clipboard.moveSuccess'));
    }
    clipboardFiles.value = [];
    loadFileList();
  } catch (error: any) {
    message.error(error.message || $t('common.operateError'));
  }
  hideContextMenu();
};

// ✅ 20260909-新增：粘贴到当前目录（空白区域右键）
const handlePasteToCurrent = async () => {
  if (clipboardFiles.value.length === 0) return;

  try {
    if (clipboardType.value === 'copy') {
      await fetchCopyFile({
        sourceIds: clipboardFiles.value.map(f => f.id),
        targetParentId: currentParentId.value || 0
      });
      message.success($t('common.copySuccess'));
    } else {
      // 20261115-chenweihua：P3-05 剪切粘贴移动全部剪贴板文件（原仅移动首个）
      await Promise.all(clipboardFiles.value.map(f => moveFile(f.id, currentParentId.value || undefined)));
      message.success($t('filemanager.clipboard.moveSuccess'));
    }
    clipboardFiles.value = [];
    loadFileList();
  } catch (error: any) {
    message.error(error.message || $t('common.operateError'));
  }
  hideContextMenu();
};

const handleMoreCommand = async (command: string, file: any) => {
  switch (command) {
    // 20261026-陈伟华：编辑 / 日志
    case 'edit':
      handleEditFile(file);
      break;
    case 'log':
      await handleShowLog(file);
      break;
    case 'version':
      handleShowVersion(file);
      break;
    case 'inspector':
      handleShowInspector(file);
      break;
    case 'comment':
      handleShowComment(file);
      break;
    case 'inherit':
      handleShowInherit(file);
      break;
    case 'rename':
      handleRename(file);
      break;
    case 'move':
      handleMove(file);
      break;
    case 'copy':
      handleCopy(file);
      break;
    case 'favorite':
      await handleFavorite(file);
      break;
    case 'commonUse':
      await handleCommonUse(file);
      break;
    case 'delete':
      await handleDelete(file);
      break;
    case 'restore':
      await handleRestore(file);
      break;
    case 'permanentDelete':
      await handlePermanentDelete(file);
      break;
    // ✅ 20260604-已对齐：更多操作-取消分享
    case 'cancelShare':
      await handleCancelShare(file);
      break;
    // ✅ 20260604-已对齐：更多操作-标记已读
    case 'markRead':
      await handleMarkShareRead(file);
      break;
  }
};

const handleRename = (file: any) => {
  newFileName.value = file.fileName;
  contextMenuFile.value = file;
  renameDialogVisible.value = true;
  hideContextMenu();
};

const confirmRename = guard(async () => {
  try {
    // ✅ 20260910-陈伟华：P0迁移：使用新版API renameFile
    await renameFile(contextMenuFile.value.id, newFileName.value);
    message.success($t('filemanager.rename.success'));
    renameDialogVisible.value = false;
    loadFileList();
  } catch (error: any) {
    message.error(error.message || $t('filemanager.rename.failed'));
  }
});

const handleMove = async (file: any) => {
  contextMenuFile.value = file;
  await openFolderPicker('move');
  hideContextMenu();
};

/**
 * 打开目录选择弹窗。移动与复制共用同一棵树，只有最终打开的弹窗不同。
 */
const openFolderPicker = async (mode: 'move' | 'copy') => {
  const res = await fileFolders();
  folderTree.value = res.data || [];
  targetFolderId.value = null;
  if (mode === 'move') {
    moveDialogVisible.value = true;
  } else {
    copyDialogVisible.value = true;
  }
};

const handleFolderSelect = (data: any) => {
  targetFolderId.value = data.id;
};

/**
 * 待操作的文件 ID 集合：多选时以选中项为准，否则退回右键命中的那一项。
 * 移动与复制都走这条路径，保证单个与批量行为一致。
 */
const resolveTargetIds = () => {
  if (selectedIds.value.length > 1) return [...selectedIds.value];
  return contextMenuFile.value?.id != null ? [contextMenuFile.value.id] : [];
};

const confirmMove = guard(async () => {
  const ids = resolveTargetIds();
  if (ids.length === 0) return;
  try {
    // 20261115-chenweihua：P3-10 批量移动走后端单事务端点（替代 Promise.all 逐文件）
    await batchMoveFiles({ fileIds: ids, targetParentId: targetFolderId.value || undefined });
    message.success(
      ids.length > 1 ? $t('filemanager.move.movedItems', { n: ids.length }) : $t('filemanager.move.success')
    );
    moveDialogVisible.value = false;
    clearSelection();
    loadFileList();
  } catch (error: any) {
    message.error(error.message || $t('filemanager.move.failed'));
  }
});

// ✅ 20260604-新增：复制确认
const confirmCopy = guard(async () => {
  const ids = resolveTargetIds();
  if (ids.length === 0) return;
  try {
    await fetchCopyFile({
      sourceIds: ids,
      targetParentId: targetFolderId.value || 0
    });
    message.success(ids.length > 1 ? $t('filemanager.copy.copiedItems', { n: ids.length }) : $t('common.copySuccess'));
    copyDialogVisible.value = false;
    clearSelection();
    loadFileList();
  } catch (error: any) {
    message.error(error.message || $t('filemanager.copy.failed'));
  }
});

/**
 * 批量操作：选中多项后由命令栏右侧的批量操作条触发。
 * selectedIds 为唯一真相；清空后 checkedList（派生）随之为空，
 * 批量条与「已选 N 项」计数自动保持一致。
 */
const clearSelection = () => {
  selectedIds.value = [];
};

// —— ✅ 20260909-P2：选中模型统一辅助，供列表 checkbox / 网格卡片 / 快捷键共用 ——

/** 只保留当前文件为选中（单选，普通单击进入前用于锚点记录，避免 Shift 区间丢失起点） */
function selectOnly(file: any): void {
  selectedIds.value = [file.id];
}

/** Ctrl+A：全选当前列表（文件夹亦纳入，与主流网盘一致）。回收站/分享等只读视图不区分权限 */
function selectAllFiles(): void {
  if (sortedFileList.value.length === 0) return;
  selectedIds.value = sortedFileList.value.map(f => f.id);
}

/**
 * 20261026-陈伟华：空白菜单分发。
 * key 统一用 `分组:标识`（view:list / sort:updateDate / create:docx），
 * 一个前缀判断就能分流，不必为每类菜单各写一个 @select 回调。
 */
function handleBlankMenuSelect(key: string) {
  // 有子菜单的父项只负责展开下一级，不执行动作也不关闭菜单
  if (key === 'view' || key === 'sort' || key === 'create') return;
  blankMenuVisible.value = false;
  if (key.startsWith('view:')) {
    viewMode.value = key.slice('view:'.length) as FileViewMode;
  } else if (key.startsWith('sort:')) {
    const action = key.slice('sort:'.length);
    if (action === 'order') {
      toggleSortOrder();
    } else {
      sortField.value = action as FileSortField;
    }
  } else if (key.startsWith('create:')) {
    handleCreateCommand(key.slice('create:'.length));
  } else if (key === 'paste') {
    handlePasteToCurrent();
  } else if (key === 'select-all') {
    selectAllFiles();
  } else if (key === 'refresh') {
    loadFileList();
  }
}

/** 在选中集合上追加/剔除单个文件，供 Ctrl/Shift 修饰单击调用 */
function toggleSelect(file: any): void {
  const id = file.id;
  selectedIds.value = selectedIds.value.includes(id)
    ? selectedIds.value.filter(x => x !== id)
    : [...selectedIds.value, id];
}

/** Shift+单击：从锚点到最后一次点击之间的区间全部选中 */
function selectRangeFromAnchor(file: any): void {
  const anchor = lastSelectAnchorId.value;
  const list = sortedFileList.value;
  if (anchor == null) {
    selectOnly(file);
    return;
  }
  const start = list.findIndex(f => f.id === anchor);
  const end = list.findIndex(f => f.id === file.id);
  if (start === -1 || end === -1) {
    selectOnly(file);
    return;
  }
  const [lo, hi] = start < end ? [start, end] : [end, start];
  const ids: Array<string | number> = [];
  for (let i = lo; i <= hi; i++) ids.push(list[i].id);
  selectedIds.value = ids;
}

/** Shift 区间选择锚点：每次非 Shift 单击选中后更新，供下一次 Shift 区间取起点 */
const lastSelectAnchorId = ref<string | number | null>(null);

const handleBatchDownload = async () => {
  if (checkedList.value.length === 0) {
    message.warning($t('filemanager.download.selectFirst'));
    return;
  }

  // 20261115-chenweihua：P1-04 改走后端流式 zip 打包（原逐个 a 标签直链：无文件夹下载、
  // 大量文件被浏览器拦截、且直链不带鉴权头）。单选文件夹走递归打包，其余走批量打包。
  message.info($t('filemanager.download.batchStarted', { n: checkedList.value.length }));
  try {
    const onlyFolder = checkedList.value.length === 1 && isFolderItem(checkedList.value[0]);
    const res = onlyFolder
      ? await fileFolderDownloadZip(checkedList.value[0].id)
      : await fileBatchDownloadZip(checkedList.value.map(f => f.id));
    const blob = res.data;
    if (!blob) {
      message.error($t('filemanager.download.batchFailed'));
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = onlyFolder ? `${checkedList.value[0].fileName || 'folder'}.zip` : 'batch-download.zip';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    message.success($t('filemanager.download.batchCompleted', { n: checkedList.value.length }));
    clearSelection();
  } catch (error: any) {
    message.error(error?.message || $t('filemanager.download.batchFailed'));
  }
};

const handleBatchMove = () => {
  if (checkedList.value[0]) contextMenuFile.value = checkedList.value[0];
  void openFolderPicker('move');
};

const handleBatchCopy = () => {
  if (checkedList.value[0]) contextMenuFile.value = checkedList.value[0];
  void openFolderPicker('copy');
};

const handleBatchShare = () => {
  if (checkedList.value.length === 0) return;
  batchShareIds.value = checkedList.value.map(file => file.id);
  shareToUserFile.value = checkedList.value[0];
  // 20261110-chenweihua：批量分享同样直接弹人员选择器
  shareUserSelectorRef.value?.show();
};

const handleBatchDelete = guard(async () => {
  const ids = checkedList.value.map(file => file.id);
  if (ids.length === 0) return;
  try {
    // ✅ 20260910-陈伟华：P0迁移：使用新版API moveToRecycle
    await moveToRecycle(ids);
    message.success($t('filemanager.recycle.movedToBin', { n: ids.length }));
    clearSelection();
    loadFileList();
  } catch (error: any) {
    message.error(error.message || $t('common.deleteFailed'));
  }
});

const handleFavorite = async (file: any) => {
  try {
    // 本地集合与 row.id 都按字符串维护，写回时同样 String()，否则「取消收藏」删不掉、「收藏」加了又不亮
    const fileId = String(file.id);
    if (isFavorite(fileId)) {
      await fileFavoriteRemove(file.id);
      favoriteIds.value = favoriteIds.value.filter(id => id !== fileId);
      message.success($t('filemanager.favorite.removed'));
    } else {
      await fileFavoriteAdd(file.id);
      favoriteIds.value.push(fileId);
      message.success($t('filemanager.favorite.added'));
    }
  } catch (error: any) {
    message.error(error.message || $t('common.operateError'));
  }
};

const handleCommonUse = async (file: any) => {
  try {
    // 同 handleFavorite：状态判定与本地集合统一按字符串比对
    const fileId = String(file.id);
    if (isCommonUse(fileId)) {
      await fileCommonUseRemove(file.id);
      commonUseIds.value = commonUseIds.value.filter(id => id !== fileId);
      message.success($t('filemanager.commonUse.removed'));
    } else {
      await fileCommonUseAdd(file.id);
      commonUseIds.value.push(fileId);
      message.success($t('filemanager.commonUse.added'));
    }
  } catch (error: any) {
    message.error(error.message || $t('common.operateError'));
  }
};

// ===== 20261026-陈伟华：标签编辑（对齐 mini-office 门户的标签入口，方案 A 零建表） =====
const tagEditorVisible = ref(false);
const tagEditorFile = ref<any>(null);
const tagEditorValue = ref('');
const tagEditorSaving = ref(false);

const openTagEditor = (file: any) => {
  if (!file) return;
  hideContextMenu();
  tagEditorFile.value = file;
  tagEditorValue.value = file.tags || '';
  tagEditorVisible.value = true;
};

const confirmTagEditor = async () => {
  const file = tagEditorFile.value;
  if (!file || tagEditorSaving.value) return;
  tagEditorSaving.value = true;
  try {
    const { error } = await fetchMiniUpdateTags(file.id, tagEditorValue.value);
    if (error) {
      message.error(error.message || $t('common.operateError'));
      return;
    }
    // 就地更新行内 tags：列表里其他文件行不受影响，无需整表重拉
    file.tags = tagEditorValue.value;
    tagEditorVisible.value = false;
    message.success($t('filemanager.tags.saved'));
    // 标签云计数随之变化（可能新增/删除标签），刷新侧栏
    loadTagCloud();
  } finally {
    tagEditorSaving.value = false;
  }
};

const handleDelete = async (file: any) => {
  try {
    // ✅ 20260910-陈伟华：P0迁移：使用新版API moveToRecycle
    await moveToRecycle([file.id]);
    message.success($t('filemanager.recycle.movedToBinSingle'));
    loadFileList();
  } catch (error: any) {
    message.error(error.message || $t('common.deleteFailed'));
  }
  hideContextMenu();
};

const handleRestore = guardRestore(async (file: any) => {
  try {
    // ✅ 20260910-陈伟华：P0迁移：使用新版API restoreFromRecycle
    let ids: number[] = [];
    if (checkedList.value.length > 0) {
      // 批量还原
      ids = checkedList.value.map(f => f.id);
    } else {
      // 单个还原
      ids = [file.id];
    }
    // 新版API需要fileId作为string[]
    await restoreFromRecycle({ fileId: ids.map(String) });
    message.success($t('filemanager.recycle.restored'));
    loadFileList();
  } catch (error: any) {
    message.error(error.message || $t('filemanager.recycle.restoreFailed'));
  }
  hideContextMenu();
});

const handlePermanentDelete = async (file: any) => {
  // ✅ 20260604-100%对齐：批量删除支持
  let ids: number[] = [];
  if (checkedList.value.length > 0) {
    // 批量删除
    ids = checkedList.value.map(f => f.id);
  } else {
    // 单个删除
    ids = [file.id];
  }
  // ✅ 20260604-100%对齐：旧系统确认弹窗文案
  dialog.warning({
    title: $t('filemanager.dialog.deleteFileTitle'),
    content: $t('filemanager.dialog.permanentDeleteContent', { n: ids.length }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    // 20261104-chenweihua：互斥只包住确认后真正发出的彻底删除请求（打开确认框不是写操作）
    onPositiveClick: guardPermanentDelete(async () => {
      try {
        // ✅ 20260910-陈伟华：P0迁移：使用新版API permanentDelete
        await permanentDelete(ids);
        message.success($t('filemanager.recycle.permanentlyDeleted'));
        loadFileList();
      } catch (error: any) {
        message.error(error.message || $t('common.deleteFailed'));
      }
    })
  });
  hideContextMenu();
};

// ✅ 20260604-100%对齐：清空回收站
const handleClearRecycle = () => {
  // 20261115-chenweihua：P0-09 原实现只提交当前页 fileList 的 ID，回收站分页时多页清不干净。
  // 改走后端全量清空端点（按用户/管理员全量，后端分批删物理文件），前端不再枚举 ID。
  dialog.warning({
    title: $t('filemanager.dialog.clearRecycleTitle'),
    content: $t('filemanager.dialog.clearRecycleContent'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    // 20261104-chenweihua：清空回收站是一次性批量删除，确认后在途时忽略重复提交
    onPositiveClick: guardClearRecycle(async () => {
      try {
        await emptyRecycleAll();
        message.success($t('filemanager.recycle.cleared'));
        loadFileList();
      } catch (error: any) {
        message.error(error.message || $t('filemanager.recycle.clearFailed'));
      }
    })
  });
};

// ✅ 20260910-扫描物理文件
const handleScanFiles = async () => {
  dialog.info({
    title: $t('filemanager.dialog.scanFilesTitle'),
    content: $t('filemanager.dialog.scanFilesContent'),
    positiveText: $t('filemanager.dialog.startScan'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      try {
        message.loading($t('filemanager.dialog.scanning'), { duration: 0 });
        await scanPhysicalFiles();
        message.destroyAll();
        message.success($t('filemanager.dialog.scanCompleted'));
        loadFileList();
      } catch (error: any) {
        message.destroyAll();
        message.error(error.message || $t('filemanager.dialog.scanFailed'));
      }
    }
  });
};

// ✅ 20260604-新增：查看日志
const handleShowLog = async (file: any) => {
  contextMenuFile.value = file;
  logDrawerVisible.value = true;
  logPageNo.value = 1;
  await loadLogPage(file.id, 1);
  hideContextMenu();
};

// 20261115-chenweihua：P1-01 查看历史版本（仅文件，文件夹无版本）
const handleShowVersion = (file: any) => {
  versionFileId.value = file.id;
  versionFileName.value = file.fileName || file.fileShowName || '';
  versionDialogVisible.value = true;
  hideContextMenu();
};

// 20261115-chenweihua：P0-10 日志分页加载，total 只写 logTotal，不碰文件列表分页
const loadLogPage = async (fileId: number | string, pageNo: number) => {
  logLoading.value = true;
  try {
    const res = await getLogsPage({
      fileId: Number(fileId),
      pageNo,
      pageSize: LOG_PAGE_SIZE
    });
    logList.value = res.data && res.data.rows ? res.data.rows : [];
    logTotal.value = res.data && res.data.total ? res.data.total : 0;
    logPageNo.value = pageNo;
  } catch (error: any) {
    message.error(error.message || $t('filemanager.log.loadFailed'));
  } finally {
    logLoading.value = false;
  }
};

const handleLogPageChange = (page: number) => {
  if (contextMenuFile.value) {
    loadLogPage(contextMenuFile.value.id, page);
  }
};

// ✅ 20260604-100%对齐：设置权限（打开8个Tab对话框）
const handleShowAuthority = async (file: any) => {
  contextMenuFile.value = file;
  // ✅ 20260604-100%对齐：传递fileId, fileName, fileHref给FileAuthDialog
  fileAuthFileId.value = file.id;
  fileAuthFileName.value = file.fileName || file.fileShowName;
  fileAuthFileHref.value = file.fileHref || '';
  fileAuthDialogVisible.value = true;
  hideContextMenu();
};

// ✅ 20260604-100%对齐：权限设置成功回调
const handleFileAuthSuccess = () => {
  loadFileList();
};

const isFavorite = (fileId: string | number) => favoriteIds.value.includes(String(fileId));
const isCommonUse = (fileId: string | number) => commonUseIds.value.includes(String(fileId));

// ✅ 20260604-已对齐：取消分享功能
const handleCancelShare = async (file: any) => {
  dialog.warning({
    title: $t('common.tip'),
    content: $t('filemanager.dialog.cancelShareContent'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      try {
        await fileShareDelete(file.shareCode);
        message.success($t('filemanager.share.cancelled'));
        loadFileList();
      } catch (error: any) {
        message.error(error.message || $t('filemanager.share.cancelFailed'));
      }
    }
  });
};

// ✅ 20260604-已对齐：标记分享文件夹已读
const handleMarkShareRead = async (file: any) => {
  try {
    if (file.shareId) {
      await fileShareRead(file.shareId);
      // 更新本地未读列表
      unReadDirList.value = unReadDirList.value.filter(item => item.shareId !== file.shareId);
      unReadCount.value = unReadDirList.value.length;
      loadFileList();
    }
  } catch (error) {
    console.error('标记已读失败', error);
  }
};

// ✅ 20260604-已对齐：加载分享给我的未读数量
const loadShareToMeUnreadCount = async () => {
  try {
    // 未读数由后端 countUnReadToMeShare 统计（read_flag='0'），全量而非当前页。
    // 早前这里读的是后端从不返回的 unReadCount，退化成用 list.length 顶替，
    // 侧栏角标实际显示的是「分享记录总数」，翻页与标记已读后都不准确。
    const res = await fileShareToMe(1, 1);
    const data: any = res && res.data ? res.data : res;
    unReadCount.value = Number(data?.unReadCount) || 0;
  } catch (error) {
    console.error('加载未读数量失败', error);
  }
};

const getFileIcon = (file: any) => {
  // ✅ 20260604-100%对齐：处理旧系统的 'dir' 文件类型
  const fileType = file.fileType || 'folder';
  // 旧系统使用 'dir' 表示文件夹
  if (fileType === 'dir') return 'folder';
  return fileType;
};

// —— 20261110-chenweihua：真实缩略图改走 useFileThumb（带鉴权取 Blob，网格/画廊共用一套）——
// 原本这里把接口给的裸地址 /fe/file-manager/thumbnail/{id} 直接挂到 <img :src>：dev 下 Vite 只代理
// /dev-api，裸路径会被 SPA fallback 兜成 index.html，端点要求的 Authorization 头 <img> 又带不上，
// 所以缩略图从来没画出来过；而给 docx/pdf 也挂 <img :src="fileHref"> 那半段，等于每张卡片都白下载
// 一份原文件字节再必然触发 error。现在 thumbSrc 只对图片发起取图，返回空串（未就绪/取不到）时
// v-if 不成立，直接显示类型图标，图到位后同一条目自动换成缩略图。
const { thumbSrc, onThumbError } = useFileThumb();

const formatFileSize = (size: number) => {
  if (!size) return '-';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(2)} MB`;
  return `${(size / 1024 / 1024 / 1024).toFixed(2)} GB`;
};

// 20261026-陈伟华：列表「修改时间」格式化。
// 接口给的是 ISO 串（含 T/Z/毫秒），这里按本地时区转成「YYYY-MM-DD HH:mm」，
// 与文件库其它列表（FileList.vue / FileIntegrityCheck.vue）的展示口径一致。
const formatDateTime = (dateStr?: string) => {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const getFileTypeName = (type: string) => {
  const fileType = type || 'folder';
  const typeMap: Record<string, string> = {
    folder: $t('filemanager.fileType.folder'),
    image: $t('filemanager.fileType.image'),
    video: $t('filemanager.fileType.video'),
    audio: $t('filemanager.fileType.audio'),
    pdf: 'PDF',
    word: 'Word',
    excel: 'Excel',
    ppt: 'PPT',
    text: $t('filemanager.fileType.text'),
    zip: $t('filemanager.fileType.zip'),
    other: $t('filemanager.fileType.other')
  };
  return typeMap[fileType] || $t('filemanager.fileType.other');
};
</script>

<template>
  <!-- .file-page 命名空间用于在 global.css 中精准限定本页面样式，不影响其他 TableSiderLayout 业务页 -->
  <div class="file-page h-full" :style="pageBgStyle">
    <!-- 20261026-陈伟华：左侧栏收窄到 220px；不再传 sider-title，标题行与下边框一并去掉 -->
    <TableSiderLayout :sider-width="220" :collapsed="siderCollapsed" @update:collapsed="siderCollapsed = $event">
      <!-- 左侧导航：按「文件 / 共享 / 快速访问 / 工具」分组 -->
      <template #sider>
        <SideNav
          :active-key="activeMenu"
          :unread-count="unReadCount"
          :item-count="sortedFileList.length"
          :total-size="currentTotalSize"
          :tags="tagCloud"
          :is-admin="isAdmin"
          :counts="sidebarCounts"
          :folders="folderNav"
          :files="folderNavFiles"
          :active-folder-id="treeActiveFolderId"
          @select="handleMenuSelect"
          @open-folder="handleTreeOpenFolder"
          @open-file="handleFilePreview"
          @create="handleCreateCommand"
          @upload="handleUploadCommand"
          @scan-files="handleScanFiles"
        />
      </template>

      <!-- 右侧主内容 -->
      <div class="file-content">
        <div class="file-main">
          <!--
 命令栏：面包屑、搜索与操作合并为一行。
           原实现工具栏、面包屑、上传面板各占一行，列表可视区被压到 6~8 行 
-->
          <CommandBar
            :breadcrumbs="breadcrumbItems"
            :search-keyword="searchKeyword"
            :sort-label="currentSortLabel"
            :sort-order="sortOrder"
            :sort-options="sortOptions"
            :view-mode="viewMode"
            :show-clear-recycle="activeMenu === 'recycle' && fileList.length > 0"
            :selection-mode="selectedIds.length > 0"
            :sider-collapsed="siderCollapsed"
            :filter-active="isFilterActive"
            @expand-sider="siderCollapsed = false"
            @navigate="handleBreadcrumbClick"
            @update:search-keyword="searchKeyword = $event"
            @search="handleSearch"
            @open-filter="showFilter = true"
            @select-sort="handleSortChange"
            @toggle-sort-order="toggleSortOrder"
            @refresh="loadFileList"
            @update:view-mode="viewMode = $event"
            @toggle-column="toggleColumnVisibility"
            @clear-recycle="handleClearRecycle"
          >
            <template #selection>
              <SelectionBar
                :count="selectedIds.length"
                @download="handleBatchDownload"
                @move="handleBatchMove"
                @copy="handleBatchCopy"
                @share="handleBatchShare"
                @delete="handleBatchDelete"
                @clear="clearSelection"
              />
            </template>
          </CommandBar>
          <!--
 隐藏的 file input：按钮回调里主动 .click() 调起系统选择器。
           绕开 n-upload 在 :custom-request + slot 组合下偶发点不开 input 的问题。 
-->
          <input ref="filePickerInput" type="file" multiple class="file-picker-input" @change="onFilePickerChange" />
          <!-- 文件夹上传需要 webkitdirectory，无法与多选文件共用同一个 input -->
          <input
            ref="folderPickerInput"
            type="file"
            webkitdirectory
            class="file-picker-input"
            @change="onFilePickerChange"
          />

          <!-- 加载状态：骨架屏（P2），取代整行 spinner，避免加载时的空白跳变 -->
          <!-- ✅ 20260604-100%对齐：使用listLoadingFlag加载状态 -->
          <div
            v-if="listLoadingFlag"
            class="file-skeleton"
            aria-busy="true"
            :aria-label="$t('filemanager.page.loadingFiles')"
          >
            <div v-for="i in 8" :key="i" class="skeleton-row">
              <span class="sk sk-icon" />
              <span class="sk sk-name" :style="{ width: 30 + ((i * 13) % 40) + '%' }" />
              <span class="sk sk-meta" />
            </div>
          </div>

          <!-- 文件列表 -->
          <!-- 文件列表：整容器即 drop zone，支持把系统文件直接拖入上传（P2） -->
          <div
            v-else
            ref="fileListContainerRef"
            class="file-list-container"
            :class="[viewMode, density, { 'drag-over': isDragOver }]"
            @contextmenu.prevent="handleContainerContextMenu($event)"
            @dragover.prevent="handleDragOver"
            @dragleave="handleDragLeave"
            @drop.prevent="handleDrop"
            @mousedown="handleMouseDown"
            @mousemove="handleMouseMove"
            @mouseup="handleMouseUp"
          >
            <!--
              20261026-陈伟华：空列表只渲染一个引导式空状态（第 6 项）。
              原实现里 NDataTable 自带「无数据」提示、外层又渲染 EmptyState，
              两套空状态同时出现；现在空数据时视图整体不渲染，只留引导空态。
            -->
            <EmptyState
              v-if="sortedFileList.length === 0"
              :allow-create="activeMenu === 'all'"
              @upload="handleUploadCommand('file')"
              @create-folder="handleCreateFolder"
            />

            <template v-else>
              <!-- 详细信息：表格视图 -->
              <NDataTable
                v-if="viewMode === 'details'"
                :columns="tableColumns"
                :data="sortedFileList"
                :row-key="(row: any) => row.id"
                :checked-row-keys="selectedIds"
                virtual-scroll
                flex-height
                :row-props="
                  (row: any) => ({
                    onContextmenu: (e: MouseEvent) => {
                      e.stopPropagation();
                      e.preventDefault();
                      handleContextMenu(e, row);
                    },
                    // 20261026-陈伟华：表格行同样支持「把外部文件拖到文件夹行上上传」（第 7 项）
                    onDragover: (e: DragEvent) => handleItemDragOver(e, row),
                    onDragleave: () => handleItemDragLeave(),
                    onDrop: (e: DragEvent) => handleItemDrop(e, row)
                  })
                "
                :row-class-name="() => 'file-table-row'"
                :pagination="false"
                @update:checked-row-keys="handleCheckedKeysChange"
                @unstable-column-resize="handleColumnResize"
              />

              <!-- 画廊视图 -->
              <GalleryView
                v-else-if="viewMode === 'gallery'"
                :files="sortedFileList"
                :selected-ids="selectedIds"
                @open="handleOpen"
                @select="(file: any, event: MouseEvent) => handleGallerySelect(file, event)"
                @contextmenu="
                  (e: MouseEvent, file: any) => {
                    e.stopPropagation();
                    e.preventDefault();
                    handleContextMenu(e, file);
                  }
                "
                @container-click="clearSelection"
              />

              <!--
                20261026-陈伟华：其余 6 种视图（大/中/小图标、列表、平铺、内容）共用同一套条目 DOM。
                各模式只通过 view-* 类名切换图标尺寸、排布方向与信息密度，避免复制 6 份拖拽/点击处理器。
              -->
              <div v-else class="file-grid" :class="[`view-${viewMode}`, density]" @click="handleGridContainerClick">
                <!--
                  20261026-陈伟华：全站自动预览会按 data-file-id 捕获单击，这里必须给出干净的文件名/地址/大小，
                  否则它会把整行文本（类型＋文件名＋大小＋时间）当文件名，所有预览引擎都判不出类型。
                  20261106-chenweihua：现在整页统一打上 data-no-file-preview，交给本页自己处理点击 ——
                  文件单击改为新窗口预览（handleFilePreview → openFilePreview 统一开新窗口），
                  文件夹单击选中、双击进入。若继续让全站捕获，点文件会先被弹框抢走，看不到新窗口效果。
                -->
                <div
                  v-for="file in sortedFileList"
                  :key="file.id"
                  class="file-grid-item"
                  :class="{
                    selected: selectedIds.includes(file.id),
                    dragging: isDragging && draggedFiles.some(f => f.id === file.id),
                    'drop-target': isDropTarget(file.id)
                  }"
                  :data-file-id="file.id"
                  :data-file-name="file.fileName || file.fileShowName || ''"
                  :data-file-href="file.fileHref || file.fileUrl || ''"
                  :data-file-size="file.fileSize ?? undefined"
                  data-no-file-preview=""
                  :draggable="hasEditPermission(file)"
                  role="button"
                  tabindex="0"
                  @click="(e: MouseEvent) => handleGridClick(file, e)"
                  @dblclick="handleGridDblClick(file)"
                  @contextmenu="
                    (e: MouseEvent) => {
                      e.stopPropagation();
                      e.preventDefault();
                      handleContextMenu(e, file);
                    }
                  "
                  @dragstart="handleDragStart($event, file)"
                  @dragend="handleDragEnd"
                  @dragover.prevent="handleItemDragOver($event, file)"
                  @dragleave="handleItemDragLeave"
                  @drop.prevent="handleItemDrop($event, file)"
                  @keydown.enter.prevent="activateOnKeyboard"
                  @keydown.space.prevent="activateOnKeyboard"
                >
                  <div class="file-grid-icon">
                    <!--
                      20261110-chenweihua：缩略图只认 thumbSrc（内部带鉴权取 Blob 并缓存）。
                      删掉「office 有 thumbHref 也挂一次」的分支：后端只对图片类型出缩略图，
                      该分支永远拿不到图，留下的只是一次必然失败的请求和一个裂图占位。
                    -->
                    <img
                      v-if="thumbSrc(file)"
                      :src="thumbSrc(file)"
                      class="grid-thumb"
                      alt=""
                      loading="lazy"
                      @error="onThumbError(file)"
                    />
                    <!-- 图标尺寸随视图模式变化（大/中/小图标等） -->
                    <FileIcons
                      v-else
                      :type="getFileIcon(file)"
                      :size="itemIconSize"
                      :class="'file-icon-' + file.fileType"
                    />
                  </div>
                  <div class="file-grid-text">
                    <div class="file-grid-name">{{ file.fileName }}</div>
                    <div class="file-grid-meta">
                      <span v-if="!isFolderItem(file)">{{ formatFileSize(file.fileSize) }}</span>
                      <span class="file-grid-time">{{ formatDateTime(file.updateDate) }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </template>

            <!-- 拖拽上传高亮浮层：dragover 期间覆盖容器，提示松手上传（P2） -->
            <div v-if="isDragOver" class="drop-overlay" aria-hidden="true">
              <div class="drop-overlay-inner">
                <NIcon size="40"><CloudUploadOutline /></NIcon>
                <p>{{ $t('filemanager.page.dropToUpload') }}</p>
              </div>
            </div>

            <!-- 框选浮层：鼠标拖拽时显示选择矩形 -->
            <div
              v-if="isBoxSelecting"
              class="box-selection-overlay"
              :style="{
                left: boxSelectionRect.left + 'px',
                top: boxSelectionRect.top + 'px',
                width: boxSelectionRect.width + 'px',
                height: boxSelectionRect.height + 'px'
              }"
              aria-hidden="true"
            />
          </div>

          <!-- 状态栏：统计 + 密度切换 + 分页，统一由 StatusBar 组件承载 -->
          <StatusBar
            :total="total"
            :page-size="pageSize"
            :current-page="currentPage"
            :item-count="sortedFileList.length"
            :selected-count="selectedIds.length"
            :density="density"
            @update:page="handlePageChange"
            @update:page-size="handlePageSizeChange"
            @update:density="density = $event"
          />

          <!-- ✅ 20260604-已对齐：右键菜单（完整功能） -->
          <div
            v-if="contextMenuVisible"
            ref="contextMenuRef"
            class="context-menu"
            :style="{ left: contextMenuX + 'px', top: contextMenuY + 'px' }"
          >
            <!-- 选中文件时的菜单 -->
            <template v-if="contextMenuFile">
              <!-- 打开 -->
              <div class="context-menu-item" @click="handleOpen(contextMenuFile)">
                <NIcon aria-hidden="true"><FolderOpenOutline /></NIcon>
                {{ $t('filemanager.contextMenu.open') }}
              </div>
              <!-- 20261026-陈伟华：编辑（仅文件；文件夹不可编辑，回收站中的不提供） -->
              <div
                v-if="
                  !isFolderItem(contextMenuFile) &&
                  contextMenuFile.recycleFlag !== '1' &&
                  hasEditPermission(contextMenuFile)
                "
                class="context-menu-item"
                @click="handleEditFile(contextMenuFile)"
              >
                <NIcon aria-hidden="true"><CreateOutline /></NIcon>
                {{ $t('filemanager.contextMenu.edit') }}
              </div>
              <!-- 下载 -->
              <div
                v-if="hasDownloadPermission(contextMenuFile)"
                class="context-menu-item"
                @click="handleDownload(contextMenuFile)"
              >
                <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
                {{ $t('common.download') }}
              </div>
              <!-- 复制 -->
              <div
                v-if="hasEditPermission(contextMenuFile)"
                class="context-menu-item"
                @click="handleCopy(contextMenuFile)"
              >
                <NIcon aria-hidden="true"><CopyOutline /></NIcon>
                {{ $t('common.copy') }}
              </div>
              <!-- 剪切 -->
              <div
                v-if="hasEditPermission(contextMenuFile)"
                class="context-menu-item"
                @click="handleCut(contextMenuFile)"
              >
                <NIcon aria-hidden="true"><CutOutline /></NIcon>
                {{ $t('filemanager.contextMenu.cut') }}
              </div>
              <!-- 粘贴（有复制/剪切内容时显示） -->
              <!-- ✅ 20260604-100%对齐：使用 isFolderItem 判断文件夹 -->
              <div
                v-if="clipboardFiles.length > 0 && contextMenuFile && isFolderItem(contextMenuFile)"
                class="context-menu-item"
                @click="handlePaste"
              >
                <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
                {{ $t('filemanager.contextMenu.paste') }}
              </div>
              <NDivider style="margin: 4px 0" />
              <!-- 重命名 -->
              <div
                v-if="hasEditPermission(contextMenuFile)"
                class="context-menu-item"
                @click="handleRename(contextMenuFile)"
              >
                <NIcon aria-hidden="true"><CreateOutline /></NIcon>
                {{ $t('filemanager.contextMenu.rename') }}
              </div>
              <!-- ✅ 20260604-已对齐：日志（文件 / 文件夹的完整操作记录） -->
              <div
                v-if="hasLogPermission(contextMenuFile)"
                class="context-menu-item"
                @click="handleShowLog(contextMenuFile)"
              >
                <NIcon aria-hidden="true"><DocumentsOutline /></NIcon>
                {{ $t('filemanager.contextMenu.log') }}
              </div>
              <!-- ✅ 20260604-已对齐：设置权限 -->
              <div
                v-if="hasOwnerPermission(contextMenuFile)"
                class="context-menu-item"
                @click="handleShowAuthority(contextMenuFile)"
              >
                <NIcon aria-hidden="true"><KeyOutline /></NIcon>
                {{ $t('filemanager.contextMenu.setPermission') }}
              </div>
              <!-- 分享 -->
              <div
                v-if="hasEditPermission(contextMenuFile)"
                class="context-menu-item"
                @click="handleShare(contextMenuFile)"
              >
                <NIcon aria-hidden="true"><ShareSocialOutline /></NIcon>
                {{ $t('filemanager.contextMenu.share') }}
              </div>
              <!-- ✅ 20260909-共享（只有所有者才能共享） -->
              <div
                v-if="hasSharePermission(contextMenuFile)"
                class="context-menu-item"
                @click="handleShowShareToUser(contextMenuFile)"
              >
                <NIcon aria-hidden="true"><PersonOutline /></NIcon>
                {{ $t('filemanager.contextMenu.shareTo') }}
              </div>
              <!-- 移动到 -->
              <div
                v-if="hasEditPermission(contextMenuFile)"
                class="context-menu-item"
                @click="handleMove(contextMenuFile)"
              >
                <NIcon aria-hidden="true"><FolderOpenOutline /></NIcon>
                {{ $t('filemanager.contextMenu.moveTo') }}
              </div>
            </template>
            <!-- 收藏/取消收藏（仅选中文件时显示） -->
            <template v-if="contextMenuFile">
              <div class="context-menu-item" @click="handleFavorite(contextMenuFile)">
                <NIcon aria-hidden="true"><StarOutline /></NIcon>
                {{
                  isFavorite(contextMenuFile && contextMenuFile.id)
                    ? $t('filemanager.table.unfavorite')
                    : $t('filemanager.table.favorite')
                }}
              </div>
              <!-- 常用文件 -->
              <div class="context-menu-item" @click="handleCommonUse(contextMenuFile)">
                <NIcon aria-hidden="true"><BookmarkOutline /></NIcon>
                {{
                  isCommonUse(contextMenuFile && contextMenuFile.id)
                    ? $t('filemanager.table.unsetCommon')
                    : $t('filemanager.table.setCommon')
                }}
              </div>
              <!-- 20261026-陈伟华：设置标签（mini-office 门户六入口的写侧入口） -->
              <div class="context-menu-item" @click="openTagEditor(contextMenuFile)">
                <NIcon aria-hidden="true"><PricetagOutline /></NIcon>
                {{ $t('filemanager.tags.edit') }}
              </div>
              <!-- 恢复位置 -->
              <div
                v-if="isSorting && originalPositions.has(contextMenuFile && contextMenuFile.id)"
                class="context-menu-item"
                @click="
                  () => {
                    if (contextMenuFile) void handleRestorePosition(contextMenuFile);
                  }
                "
              >
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
                {{ $t('filemanager.contextMenu.restorePosition') }}
              </div>
              <!-- ✅ 20260604-已对齐：右键菜单-我分享的-取消分享 -->
              <div
                v-if="activeMenu === 'share-my'"
                class="context-menu-item"
                @click="handleCancelShare(contextMenuFile)"
              >
                <NIcon aria-hidden="true"><ShareSocialOutline /></NIcon>
                {{ $t('filemanager.table.cancelShare') }}
              </div>
              <!-- ✅ 20260604-已对齐：右键菜单-分享给我的-标记已读 -->
              <div
                v-if="activeMenu === 'share-to-me' && contextMenuFile && contextMenuFile.shareFileType === 'dir'"
                class="context-menu-item"
                @click="handleMarkShareRead(contextMenuFile)"
              >
                <NIcon aria-hidden="true"><CheckmarkOutline /></NIcon>
                {{ $t('filemanager.table.markRead') }}
              </div>
            </template>
            <NDivider style="margin: 4px 0" />
            <!-- 删除（正常视图） -->
            <div
              v-if="contextMenuFile && contextMenuFile.recycleFlag !== '1' && hasDeletePermission(contextMenuFile)"
              class="context-menu-item"
              role="button"
              tabindex="0"
              @click="handleDelete(contextMenuFile)"
              @keydown.enter.prevent="activateOnKeyboard"
              @keydown.space.prevent="activateOnKeyboard"
            >
              <NIcon aria-hidden="true"><TrashOutline /></NIcon>
              {{ $t('common.delete') }}
            </div>
            <!-- ✅ 20260604-已对齐：还原（回收站视图） -->
            <div
              v-if="contextMenuFile && contextMenuFile.recycleFlag === '1'"
              class="context-menu-item"
              role="button"
              tabindex="0"
              @click="handleRestore(contextMenuFile)"
              @keydown.enter.prevent="activateOnKeyboard"
              @keydown.space.prevent="activateOnKeyboard"
            >
              <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              {{ $t('filemanager.table.restore') }}
            </div>
            <!-- ✅ 20260604-已对齐：彻底删除（回收站视图） -->
            <div
              v-if="contextMenuFile && contextMenuFile.recycleFlag === '1' && hasDeletePermission(contextMenuFile)"
              class="context-menu-item danger"
              role="button"
              tabindex="0"
              @click="handlePermanentDelete(contextMenuFile)"
              @keydown.enter.prevent="activateOnKeyboard"
              @keydown.space.prevent="activateOnKeyboard"
            >
              <NIcon aria-hidden="true"><TrashBinOutline /></NIcon>
              {{ $t('filemanager.table.permanentDelete') }}
            </div>
          </div>

          <!--
            20261026-陈伟华：空白区域右键菜单（Windows 风格）。
            手写 div 做多级子菜单要自己维护二级弹层的定位、越界翻转与关闭，
            交给 NDropdown 的 children 级联即可；x/y 用鼠标坐标，随触发器位置弹出。
          -->
          <NDropdown
            trigger="manual"
            placement="bottom-start"
            :show="blankMenuVisible"
            :x="blankMenuX"
            :y="blankMenuY"
            :options="blankMenuOptions"
            @select="handleBlankMenuSelect"
            @clickoutside="blankMenuVisible = false"
          />
        </div>

        <!--
    ⚠️ 20260909-陈伟华：右侧检查器面板（Inspector / “当前目录” aside）暂时停用。
    当前文件管理器主区已满足浏览需求，此面板不再展示。
    如需恢复：取消本注释，并同步放开下方三处注释
    （import Inspector、inspectorCollapsed、inspectorFile）。
  -->
        <!--
 <Inspector
    v-if="!inspectorCollapsed"
    :file="inspectorFile"
    :item-count="sortedFileList.length"
    :total-size="currentTotalSize"
    @close="inspectorCollapsed = true"
    @open="inspectorFile && handleOpen(inspectorFile)"
    @download="inspectorFile && handleDownload(inspectorFile)"
    @share="inspectorFile && handleShare(inspectorFile)"
    @authority="inspectorFile && handleShowAuthority(inspectorFile)"
    @log="inspectorFile && handleShowLog(inspectorFile)"
  /> 
-->

        <!-- 新建文件夹对话框 -->
        <NModal
          v-model:show="createFolderDialogVisible"
          preset="dialog"
          :title="$t('filemanager.commandBar.newFolder')"
        >
          <NInput
            v-model:value="newFolderName"
            :placeholder="$t('filemanager.folder.namePlaceholder')"
            @keyup.enter="confirmCreateFolder"
          />
          <template #action>
            <NButton @click="createFolderDialogVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton type="primary" :loading="submitting" @click="confirmCreateFolder">
              {{ $t('common.confirm') }}
            </NButton>
          </template>
        </NModal>

        <!-- ✅ 20260604-已对齐：新建Office文档对话框 -->
        <NModal v-model:show="createOfficeDialogVisible" preset="dialog" :title="officeDialogTitle">
          <NForm :model="officeForm" label-placement="left" label-width="80px">
            <NFormItem :label="$t('filemanager.office.fileName')">
              <NInput v-model:value="officeForm.fileName" :placeholder="$t('filemanager.office.fileNamePlaceholder')" />
            </NFormItem>
            <NFormItem :label="$t('filemanager.office.fileType')">
              <NTag>
                {{ officeForm.fileType === 'mindmap' ? $t('filemanager.mindmap.mindmapLabel') : officeForm.fileType }}
              </NTag>
            </NFormItem>
          </NForm>
          <template #action>
            <NButton @click="createOfficeDialogVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton type="primary" :loading="submitting" @click="confirmCreateOffice">
              {{ $t('filemanager.office.create') }}
            </NButton>
          </template>
        </NModal>

        <!-- 重命名对话框 -->
        <NModal v-model:show="renameDialogVisible" preset="dialog" :title="$t('filemanager.contextMenu.rename')">
          <NInput v-model:value="newFileName" :placeholder="$t('filemanager.rename.placeholder')" />
          <template #action>
            <NButton @click="renameDialogVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton type="primary" :loading="submitting" @click="confirmRename">
              {{ $t('common.confirm') }}
            </NButton>
          </template>
        </NModal>

        <!-- 20261026-陈伟华：标签编辑对话框（逗号分隔，与后端 tags 存储形态一致） -->
        <NModal v-model:show="tagEditorVisible" preset="dialog" :title="$t('filemanager.tags.edit')">
          <NInput
            v-model:value="tagEditorValue"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 4 }"
            :placeholder="$t('filemanager.tags.placeholder')"
          />
          <template #action>
            <NButton @click="tagEditorVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton type="primary" :loading="tagEditorSaving" @click="confirmTagEditor">
              {{ $t('common.confirm') }}
            </NButton>
          </template>
        </NModal>

        <!-- 移动文件对话框 -->
        <NModal
          v-model:show="moveDialogVisible"
          preset="dialog"
          :title="$t('filemanager.contextMenu.moveTo')"
          style="width: 500px"
        >
          <NTree
            :data="folderTree"
            :render-label="renderTreeLabel"
            block-line
            expand-on-click
            :default-expanded-keys="[folderTree[0] && folderTree[0].id]"
            @update:selected-keys="handleFolderSelect"
          />
          <template #action>
            <NButton @click="moveDialogVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton type="primary" :loading="submitting" @click="confirmMove">
              {{ $t('common.confirm') }}
            </NButton>
          </template>
        </NModal>

        <!-- 复制文件对话框 -->
        <NModal
          v-model:show="copyDialogVisible"
          preset="dialog"
          :title="$t('filemanager.copy.copyTo')"
          style="width: 500px"
        >
          <NTree
            :data="folderTree"
            :render-label="renderTreeLabel"
            block-line
            expand-on-click
            :default-expanded-keys="[folderTree[0] && folderTree[0].id]"
            @update:selected-keys="handleFolderSelect"
          />
          <template #action>
            <NButton @click="copyDialogVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton type="primary" :loading="submitting" @click="confirmCopy">
              {{ $t('common.confirm') }}
            </NButton>
          </template>
        </NModal>

        <!-- 分享对话框 -->
        <NModal
          v-model:show="shareDialogVisible"
          preset="dialog"
          :title="$t('filemanager.share.shareFile')"
          style="width: 500px"
        >
          <NForm :model="shareForm" label-placement="left" label-width="80px">
            <NFormItem :label="$t('filemanager.share.shareType')">
              <NRadioGroup v-model:value="shareForm.shareType">
                <NRadio value="1">{{ $t('filemanager.share.internal') }}</NRadio>
                <NRadio value="2">{{ $t('filemanager.share.external') }}</NRadio>
              </NRadioGroup>
            </NFormItem>
            <NFormItem :label="$t('filemanager.share.expiry')">
              <NDatePicker
                v-model:value="shareForm.expireTime"
                type="datetime"
                :placeholder="$t('filemanager.share.expiryPlaceholder')"
                :is-date-disabled="disabledDate"
                style="width: 100%"
              />
            </NFormItem>
            <NFormItem :label="$t('filemanager.share.password')">
              <NInput
                v-model:value="shareForm.password"
                type="password"
                :placeholder="$t('filemanager.share.passwordPlaceholder')"
                show-password-on="mousedown"
              />
            </NFormItem>
            <NFormItem :label="$t('filemanager.share.downloadPermission')">
              <NSwitch v-model:value="shareForm.btnDown" checked-value="1" unchecked-value="0" />
            </NFormItem>
            <NFormItem :label="$t('filemanager.share.editPermission')">
              <NSwitch v-model:value="shareForm.btnEdit" checked-value="1" unchecked-value="0" />
            </NFormItem>
            <!--
              20261111-chenweihua：内部分享必须在弹窗里选收受人。
              此前这个弹窗只往 fe_file_manager_share 插一条记录，收受人一张都不写
              （fe_file_manager_share_user 为空），于是既不出现在对方的「发给我的共享」里，
              也没有任何通知，等于分享完没人知道。现在选人随 createShare 一起提交，
              服务端 insertBatch 到 share_user 并逐人发站内通知。
              外部分享走免登录链接、不需要收受人，所以只对「内部分享」显示。
            -->
            <NFormItem v-if="shareForm.shareType === '1'" :label="$t('filemanager.share.selectUserLabel')">
              <div class="share-users-row">
                <NButton size="small" @click="openShareFormUserSelector">
                  {{ shareFormUsers.length ? '重新选择' : $t('filemanager.share.selectUserLabel') }}
                </NButton>
                <NTag
                  v-for="user in shareFormUsers"
                  :key="user.userId"
                  size="small"
                  type="info"
                  closable
                  @close="removeShareFormUser(user.userId)"
                >
                  {{ user.userName }}
                </NTag>
              </div>
            </NFormItem>
          </NForm>
          <template #action>
            <NButton @click="shareDialogVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton type="primary" :loading="submitting" @click="confirmShare">
              {{ $t('filemanager.share.confirmShare') }}
            </NButton>
          </template>
        </NModal>

        <!--
          20261111-chenweihua：外部分享创建成功后弹出免登录访问链接。
          后端 createShare 只返回 12 位 shareCode，链接由前端按当前站点 origin 拼，
          落地页是 builtin 常量路由 /filemanager/share/:shareCode（未登录可访问）。
          提取密码不进 URL —— 由访客在落地页输入，避免落进浏览器历史和代理日志。
        -->
        <NModal
          v-model:show="shareLinkVisible"
          preset="dialog"
          title="免登录访问链接"
          style="width: 560px"
          :show-icon="false"
        >
          <div class="share-link-body">
            <div class="share-link-name">{{ shareLinkFileName }}</div>
            <NInput v-model:value="shareLinkUrl" readonly />
            <div class="share-link-tip">
              未登录打开即可查看
              {{ shareLinkCanDownload ? '并下载' : '（分享时未开放下载，只能查看）' }}
              <template v-if="shareLinkHasPassword">；该分享设置了提取密码，需一并告知访客</template>
              <template v-if="shareLinkExpire">；有效期至 {{ shareLinkExpire }}</template>
              <template v-else>；长期有效</template>
            </div>
          </div>
          <template #action>
            <NButton @click="shareLinkVisible = false">{{ $t('common.close') }}</NButton>
            <NButton type="primary" @click="copyShareLink">{{ $t('filemanager.shareLink.copyLink') }}</NButton>
          </template>
        </NModal>

        <!-- 20261111-chenweihua：分享弹窗内的选人（只暂存，随「确认分享」提交） -->
        <UserSelector ref="shareFormUserSelectorRef" @confirm="onShareFormUsersPicked" />

        <!-- 20261110-chenweihua：分享给用户改为统一人员选择器，选完点确定即分享 -->
        <UserSelector ref="shareUserSelectorRef" @confirm="confirmShareToUser" />

        <!-- ✅ 20260604-已对齐：日志查看抽屉 -->
        <NDrawer v-model:show="logDrawerVisible" :width="600" placement="right">
          <NDrawerContent :title="$t('filemanager.log.title')">
            <template #header>
              <span>{{ $t('filemanager.log.title') }}</span>
            </template>
            <div v-if="logLoading" class="log-content">
              <NSpin />
            </div>
            <div v-else class="log-content">
              <NDataTable
                v-if="logList.length > 0"
                :columns="logTableColumns"
                :data="logList"
                :pagination="false"
                :bordered="true"
              />
              <NEmpty v-if="logList.length === 0" :description="$t('filemanager.log.noRecords')" />
              <NPagination
                v-if="logTotal > LOG_PAGE_SIZE"
                :page="logPageNo"
                :page-size="LOG_PAGE_SIZE"
                :item-count="logTotal"
                class="log-pagination"
                @update:page="handleLogPageChange"
              />
            </div>
          </NDrawerContent>
        </NDrawer>

        <!-- ✅ 20260604-100%对齐：权限设置对话框（8个Tab页） -->
        <FileAuthDialog
          v-model:visible="fileAuthDialogVisible"
          :file-id="fileAuthFileId"
          :file-name="fileAuthFileName"
          :file-href="fileAuthFileHref"
          @success="handleFileAuthSuccess"
        />

        <!-- 20261115-chenweihua：P1-01 历史版本对话框（列表/回滚/下载） -->
        <VersionHistoryDialog
          v-model="versionDialogVisible"
          :file-id="versionFileId"
          :file-name="versionFileName"
          @restored="loadFileList"
        />

        <!-- 20261115-chenweihua：P1-06 属性面板（抽屉承载 Inspector，不改主区布局） -->
        <NDrawer
          :show="inspectorDrawerVisible"
          :width="340"
          placement="right"
          @update:show="inspectorDrawerVisible = $event"
        >
          <NDrawerContent :title="$t('filemanager.contextMenu.inspector')" closable>
            <Inspector
              :file="inspectorTarget"
              :item-count="sortedFileList.length"
              :total-size="currentTotalSize"
              @close="inspectorDrawerVisible = false"
              @open="inspectorTarget && handleOpen(inspectorTarget)"
              @download="inspectorTarget && handleDownload(inspectorTarget)"
              @share="inspectorTarget && handleShare(inspectorTarget)"
              @authority="inspectorTarget && handleShowAuthority(inspectorTarget)"
              @log="inspectorTarget && handleShowLog(inspectorTarget)"
            />
          </NDrawerContent>
        </NDrawer>

        <!-- 20261115-chenweihua：P2-07 文件评论抽屉（楼中楼 + @提及） -->
        <FileCommentDrawer v-model="commentDrawerVisible" :file-id="commentFileId" :file-name="commentFileName" />

        <!-- 20261115-chenweihua：P2-12 管理控制台（管理员） -->
        <FileAdminConsole v-model="adminConsoleVisible" />

        <!-- 20261115-chenweihua：P1-10 高级筛选面板 -->
        <FileFilterPanel v-model="showFilter" :filter="activeFilter" @apply="handleApplyFilter" />

        <!-- 20261115-chenweihua：P1-12 权限继承对话框 -->
        <FileInheritDialog
          v-model="inheritDialogVisible"
          :file-id="inheritFileId"
          :file-name="inheritFileName"
          @changed="loadFileList"
        />

        <!-- 完整性检查：复用既有组件，避免在文件视图里再堆一套表格 -->
        <NModal
          v-model:show="integrityDialogVisible"
          preset="card"
          :title="$t('filemanager.integrity.title')"
          style="width: 960px"
        >
          <FileIntegrityCheck />
        </NModal>

        <!-- 传输中心：悬浮在右下角，不占据列表空间 -->
        <TransferCenter
          :tasks="uploadTasks"
          @pause="pauseUpload"
          @resume="resumeUpload"
          @cancel="cancelUpload"
          @retry="retryUpload"
          @clear="clearCompletedTasks"
        />
      </div>
    </TableSiderLayout>
  </div>
</template>

<style scoped lang="scss">
/*
 * 颜色一律走 Naive 主题变量（带降级值），不再写死 Element 色板。
 * 原实现把 #e4e7ed / #909399 / #409eff 等写死在几十处，暗色主题下必然失真。
 * 仅两类色值保留字面量：文件类型品牌色板（.file-icon-*，明暗通用）、页面底色（改由 --fm-bg-page 令牌接管）。
 *
 * 20261022-chenweihua：页面底色与阴影迁到 styles/theme.css 的 --fm-* 令牌，
 * 暗色取值集中在那里维护，避免 html.dark 规则写进 scoped 样式后失效。
 */

// 与 /workflow/workflow/approval 页面一致：右栏白卡直接填充 NLayoutContent，
// 四周留白由 GlobalContent 的 p-16px 提供、左右中缝由 n-layout-content padding-left:24px 提供，
// 因此这里不再加 margin，否则会与页面内边距叠加导致上下左右间距错乱。
.file-content {
  flex: 1;
  height: 100%;
  display: flex;
  flex-direction: row;
  overflow: hidden;
  background: rgb(var(--container-bg-color, 255 255 255));
  /* 20261026-陈伟华：圆角与左侧栏卡片保持同一令牌。原写法用 --n-border-radius，
     该变量在本页面子树没有定义，实际解析为 0，右卡是直角、左卡是圆角，视觉上明显不一致 */
  border-radius: var(--app-radius, 8px);
  box-shadow: var(--fm-shadow-card);
}

// 中栏：命令栏 + 列表 + 状态栏纵向堆叠；min-width:0 防止内部表格把整栏撑宽、
// 把右侧 300px 检查器挤出可视区
.file-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

// 命令栏：面包屑、搜索、操作合并为一行（48px），把省下的纵向空间还给列表
.file-commandbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 48px;
  padding: 0 16px;
  border-bottom: 1px solid var(--fm-line-1);

  .commandbar-left {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    overflow: hidden;
  }

  .commandbar-right {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .commandbar-search {
    width: 180px;
  }
}

// 骨架屏（P2-6）：列表加载占位，丝滑 shimmer，避免加载时内容区空白跳变
.file-skeleton {
  padding: 12px 4px;

  .skeleton-row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 8px;
    min-height: 44px;
    border-radius: 6px;

    .sk {
      display: inline-block;
      height: 14px;
      border-radius: 4px;
      background: linear-gradient(90deg, var(--fm-hover-bg) 25%, var(--fm-line-2) 37%, var(--fm-hover-bg) 63%);
      background-size: 400% 100%;
      animation: sk-shimmer 1.4s ease infinite;
    }

    .sk-icon {
      width: 20px;
      height: 20px;
      flex-shrink: 0;
      border-radius: 6px;
    }

    .sk-name {
      flex: 0 1 auto;
    }

    .sk-meta {
      width: 90px;
      margin-left: auto;
      flex-shrink: 0;
    }
  }
}

@keyframes sk-shimmer {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}

.file-list-container {
  position: relative; // 供拖拽浮层 absolute 覆盖
  flex: 1;
  overflow-y: auto;
  padding: 8px 16px;

  // 20261115-chenweihua：P3-01 详细信息视图启用虚拟滚动——容器改为 flex 列、自身不滚，
  // 由 NDataTable(flex-height+virtual-scroll) 内部滚动，万级行不卡顿。其余视图仍走容器滚动。
  &.details {
    display: flex;
    flex-direction: column;
    overflow: hidden;

    :deep(.n-data-table) {
      flex: 1;
      min-height: 0;
    }
  }

  // 拖拽上传时容器整体淡蓝提示（P2）
  &.drag-over {
    background: var(--fm-primary-tint-soft);
  }

  // 20261111-chenweihua：小图标视图左右 16px → 8px —— 这一档卡片窄、列数多，
  // 外层再留 16px 会让首列离左边缘过远。其余视图（含「详细信息」表格）仍是 16px。
  &.small-icons {
    padding-right: 8px;
    padding-left: 8px;
  }

  // 密度仅作用于列表视图行高；网格/画廊以卡片间距为主，行高无意义
  &.compact :deep(.n-data-table-td) {
    padding-top: 6px;
    padding-bottom: 6px;
  }

  &.spacious :deep(.n-data-table-td) {
    padding-top: 14px;
    padding-bottom: 14px;
  }
}

// 拖拽上传浮层：覆盖整个列表容器，居中提示「松手上传」
.drop-overlay {
  position: absolute;
  inset: 8px 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none; // 不拦截文件拖拽目标
  background: var(--fm-primary-tint);
  border: 1.5px dashed var(--fm-primary-outline);
  border-radius: 12px;
  backdrop-filter: blur(1px);
  color: var(--fm-primary-alt);

  .drop-overlay-inner {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    font-weight: 500;
    padding: 16px 24px;
    border-radius: 8px;
    background: rgb(var(--container-bg-color, 255 255 255) / 85%);

    p {
      margin: 0;
    }
  }
}

// 框选浮层：显示用户拖拽的选择矩形
.box-selection-overlay {
  position: absolute;
  pointer-events: none;
  background: var(--fm-primary-tint-strong);
  border: 1px solid var(--fm-primary-outline);
  border-radius: 2px;
  z-index: 10;
}

// 拖拽移动视觉反馈
.file-grid-item {
  &.dragging {
    opacity: 0.5;
  }

  &.drop-target {
    background: var(--fm-primary-tint);
    border-color: var(--fm-primary-current);
  }
}

// 20261026-陈伟华：图标类视图统一容器。
// 大/中/小图标、列表、平铺、内容共用同一份 DOM，差异只用 CSS 表达：
// --item-icon-size 控制图标（含缩略图）尺寸，grid-template-columns 控制列宽与排布方向。
.file-grid {
  display: grid;
  gap: 4px;
  padding: 4px 16px 0 16px;
  --item-icon-size: 48px;
  // 20260909-陈伟华：禁止行被拉伸填满容器高度，否则格子高度会随屏幕高度变化；
  // 配合 .file-grid-item 固定 height，保证所有格子高度一致
  align-content: start;

  &.compact {
    gap: 2px;
    padding: 2px 16px 0 16px;
  }

  &.spacious {
    gap: 6px;
    padding: 6px 16px 0 16px;
  }
}

// 各视图模式的列宽与图标尺寸（对齐 Windows 资源管理器的七种视图）
.file-grid.view-large-icons {
  grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
  --item-icon-size: 72px;
}

.file-grid.view-medium-icons {
  grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
  --item-icon-size: 48px;
  // 20261111-chenweihua：左右 16px → 8px，与平铺同一档（外层 .file-list-container 已有 16px）
  padding-right: 8px;
  padding-left: 8px;
}

.file-grid.view-small-icons {
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  --item-icon-size: 28px;
  // 20261111-chenweihua：外层 .file-list-container.small-icons 已收到 8px，内层同取 8px，
  // 首列总左留白 16px —— 与平铺一致。纵向 padding 不变。
  padding-right: 8px;
  padding-left: 8px;
}

// Windows 的「列表」是窄列、单行、只显示名称
.file-grid.view-list {
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  --item-icon-size: 20px;
  // 20261111-chenweihua：列表视图左右压到 4px —— 外层 .file-list-container 已给 16px，
  // 这里再叠 16px 会把单行名称整体推离左边缘 32px，看着像少了半列。
  // 只写 left/right，纵向 padding（基线 4px / compact 2px / spacious 6px）保持原样。
  padding-right: 4px;
  padding-left: 4px;
}

// 「平铺」：中等图标在左，名称/大小/时间在右
.file-grid.view-tiles {
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  --item-icon-size: 40px;
  // 20261111-chenweihua：平铺左右归零 —— 外层 .file-list-container 已给 16px，
  // 这一档卡片宽（minmax 220px），再叠内边距会让首列明显偏右。纵向 padding 不变。
  padding-right: 0;
  padding-left: 0;
}

// 「内容」：单列铺满，名称靠左、大小与时间靠右
.file-grid.view-content {
  grid-template-columns: 1fr;
  --item-icon-size: 20px;
}

.file-grid-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  // 20260909-陈伟华：底部内边距归零，名称/size 下方不再留任何空间
  padding: 6px 4px 4px 4px;
  // 中图标为基准高度（上内边距 6 + 图标 48 + 名称/大小 ≈ 26），其它视图在下方按模式覆盖
  height: 80px;
  border: 1px solid transparent;
  border-radius: 8px;
  cursor: pointer;
  overflow: hidden;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    box-shadow 0.15s ease;

  &:hover {
    background: var(--fm-hover-bg);
  }

  &.selected {
    border-color: var(--fm-primary-current);
    background: var(--fm-selected-bg);
  }

  .file-grid-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;

    // 缩略图尺寸跟随视图模式，与同视图的文件图标一致
    .grid-thumb {
      width: var(--item-icon-size);
      height: var(--item-icon-size);
      object-fit: cover;
      border-radius: 6px;
    }
  }

  .file-grid-text {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1px;
    width: 100%;
    min-width: 0;
  }

  .file-grid-name {
    width: 100%;
    font-size: 12px;
    text-align: center;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    line-height: 1.2;
  }

  .file-grid-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    font-size: 11px;
    color: var(--fm-text-3);
    line-height: 1;
  }

  // 时间默认不显示（图标视图与资源管理器一致），平铺/内容视图单独打开
  .file-grid-time {
    display: none;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

// 大图标：只显示名称，格子随 72px 图标加高
.file-grid.view-large-icons .file-grid-item {
  height: 104px;

  .file-grid-meta {
    display: none;
  }
}

// 小图标：只显示名称，行高最紧凑
.file-grid.view-small-icons .file-grid-item {
  height: 56px;
  gap: 1px;

  .file-grid-name {
    font-size: 11px;
  }

  .file-grid-meta {
    display: none;
  }
}

// 列表：横向单行，只显示名称
.file-grid.view-list .file-grid-item {
  flex-direction: row;
  justify-content: flex-start;
  gap: 6px;
  height: 30px;
  padding: 0 6px;

  .file-grid-text {
    align-items: flex-start;
  }

  .file-grid-name {
    text-align: left;
  }

  .file-grid-meta {
    display: none;
  }
}

// 平铺：图标在左，名称 + 大小 + 时间在右
.file-grid.view-tiles .file-grid-item {
  flex-direction: row;
  align-items: center;
  gap: 8px;
  height: 56px;
  padding: 4px 8px;

  .file-grid-text {
    align-items: flex-start;
  }

  .file-grid-name {
    text-align: left;
  }

  .file-grid-time {
    display: inline;
  }
}

// 内容：单列铺满，名称在左，大小与时间贴右
.file-grid.view-content .file-grid-item {
  flex-direction: row;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 8px;

  .file-grid-text {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }

  .file-grid-name {
    flex: 1;
    text-align: left;
  }

  .file-grid-meta {
    flex-shrink: 0;
    gap: 16px;
  }

  .file-grid-time {
    display: inline;
  }
}

.file-name-cell {
  display: flex;
  align-items: center;
  gap: 8px;

  span {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &.is-folder {
    cursor: pointer;
    color: var(--fm-primary-inherit);

    &:hover {
      text-decoration: underline;
    }
  }
}

// 状态栏：统计与分页同处一行，取消原「已全部加载」这种与分页矛盾的文案
.file-statusbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 32px;
  padding: 4px 16px;
  font-size: 12px;
  color: var(--fm-text-3);
  border-top: 1px solid var(--fm-line-1);

  .statusbar-left {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .statusbar-selected {
    color: var(--fm-primary-inherit);
  }
}

.context-menu {
  position: fixed;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--fm-line-2);
  border-radius: 8px;
  box-shadow: var(--fm-shadow-menu);
  padding: 4px 0;
  z-index: 9999;
  min-width: 168px;
  max-height: 75vh;
  overflow-y: auto;
  overflow-x: hidden;

  .context-menu-item {
    display: flex;
    align-items: center;
    padding: 8px 12px;
    cursor: pointer;
    font-size: 13px;
    white-space: nowrap;
    gap: 8px;

    &:hover {
      background: var(--fm-hover-bg);
    }

    &.danger {
      color: var(--fm-error);
    }

    .n-icon {
      margin-right: 8px;
    }
  }
}

// 文件类型色板：品牌识别色，明暗主题通用，故保留固定值集中维护
.file-icon-folder {
  color: #fbbf24;
}
.file-icon-image {
  color: #10b981;
}
.file-icon-video {
  color: #8b5cf6;
}
.file-icon-audio {
  color: #ec4899;
}
.file-icon-pdf {
  color: #ef4444;
}
.file-icon-word {
  color: #3b82f6;
}
.file-icon-excel {
  color: #22c55e;
}
.file-icon-ppt {
  color: #f97316;
}
.file-icon-text {
  color: var(--text-2);
}
.file-icon-zip {
  color: #8b5cf6;
}
.file-icon-file {
  color: var(--text-2);
}

// ✅ 20260910-陈伟华：文件预览对话框样式
.preview-container {
  min-height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;

  .preview-loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    color: var(--fm-text-inherit-muted);

    .n-icon {
      font-size: 32px;
    }
  }

  .preview-unsupported {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    color: var(--fm-text-inherit-muted);
    padding: 40px;

    .n-icon {
      color: var(--fm-text-inherit-regular);
    }

    p {
      margin: 0;
      font-size: 16px;
    }

    .preview-tip {
      font-size: 14px;
      color: var(--fm-text-inherit-muted);
      margin-top: -8px;
    }
  }

  // 全屏幕预览样式
  &.fullscreen {
    min-height: calc(100vh - 100px);
    height: calc(100vh - 100px);
    width: 100%;

    .preview-loading {
      .n-icon {
        font-size: 48px;
      }

      span {
        font-size: 16px;
      }
    }
  }
}

.log-content {
  min-height: 200px;
}

.log-pagination {
  margin-top: 12px;
  justify-content: flex-end;
}

.authority-content {
  min-height: 300px;

  .authority-footer {
    margin-top: 16px;
    text-align: right;
  }
}

/* 20261111-chenweihua：分享弹窗「选择人员」——按钮在前，已选人员标签横向流式跟在后面 */
.share-users-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

/* 20261111-chenweihua：外部分享创建后的免登录链接框 */
.share-link-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 4px 0 8px;

  .share-link-name {
    font-size: 14px;
    font-weight: 500;
    color: #1f2329;
    word-break: break-all;
  }

  .share-link-tip {
    font-size: 12px;
    line-height: 1.6;
    color: #8a919f;
  }
}
</style>
