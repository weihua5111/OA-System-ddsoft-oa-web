<script setup lang="ts">
// 20260903-方案A：显式命名组件。script setup 匿名组件的 name 会被推断为文件名 "index"，
// 与其他页面全部撞名，KeepAlive 的 include/exclude 按组件名匹配时行为不可控；
// 显式声明后名称稳定唯一，缓存/排除逻辑（如 resetRouteCache）可精准命中本页
import { computed, h, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue';
import {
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
  NSelect,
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
  GridOutline,
  KeyOutline,
  ListOutline,
  PersonOutline,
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
  fileList,
  fileRoot,
  fileChildren,
  fileDetail,
  createFolder,
  fileUpload,
  moveToRecycle,
  restoreFromRecycle,
  permanentDelete,
  recycleList,
  moveFile,
  renameFile,
  fileFolders,
  fileRecently,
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
  fileAuth,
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
  fileManagerSearchAll
} from '@/service/api/filemanager';
import { fetchCopyFile, fetchCreateDoc } from '@/service/api/file';
import { fetchGetUserList as fetchUserList } from '@/service/api/system/user';
import { uploadFile as uploadUnifiedFile } from '@/service/api/system/personal-setting';
import { useThemeStore } from '@/store/modules/theme';
import { useAuthStore } from '@/store/modules/auth';
import { $t } from '@/locales';
import TableSiderLayout from '@/components/advanced/table-sider-layout.vue';
import { openFilePreview } from '@/components/file-viewer';
import type { AuthFlag } from '@/types/api/filemanager';
import FileIcons from './components/FileIcons.vue';
import FileIntegrityCheck from './components/FileIntegrityCheck.vue';
import TransferCenter from './components/TransferCenter.vue';
import SideNav from './components/SideNav.vue';
import CommandBar from './components/CommandBar.vue';
import SelectionBar from './components/SelectionBar.vue';
import StatusBar from './components/StatusBar.vue';
import GalleryView from './components/GalleryView.vue';
// ⚠️ 20260909-陈伟华：Inspector 右侧检查器面板已停用（见模板注释），import 一并注释避免未使用
// import Inspector from './components/Inspector.vue';
// ✅ 20260909-P2：引导式空状态
import EmptyState from './components/EmptyState.vue';
// ✅ 20260604-100%对齐：8 Tab权限设置对话框
import FileAuthDialog from './components/FileAuthDialog.vue';
// ✅ 20260909-P2：视图/密度/排序偏好本地记忆
import {
  type FileDensity,
  type FileSortField,
  type FileSortOrder,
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
// 三视图：列表 / 网格 / 画廊。画廊视图由 GalleryView 组件承载（P1 三视图补齐）
const viewMode = ref<'list' | 'grid' | 'gallery'>('list');

// 密度：直接决定列表行高，是「专属工作区」体感的关键开关（紧凑 36 / 标准 44 / 宽松 56）
// 类型来自 useViewPrefs（FileDensity），保证偏好记忆与状态声明共用同一份合法取值
const density = ref<FileDensity>('standard');

// ⚠️ 20260909-陈伟华：Inspector 右侧检查器面板已停用，折叠态变量一并注释避免未使用
// const inspectorCollapsed = ref(false);
const searchKeyword = ref('');
const currentPage = ref(1);
const pageSize = ref(20);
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
const columnConfig = ref({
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
const selectedIds = ref<number[]>([]);
const favoriteIds = ref<number[]>([]);
const commonUseIds = ref<number[]>([]);
const currentParentId = ref<number | null>(null);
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
const logTypes = ref<Record<number, string>>({});

// ✅ 20260604-新增：分享给用户对话框状态
const userList = ref<any[]>([]);

// ✅ 20260604-100%对齐：权限设置相关状态（8个Tab对话框）
const fileAuthDialogVisible = ref(false);
// 完整性检查是独立面板而非文件视图，选中侧栏入口时以弹窗承载
const integrityDialogVisible = ref(false);
const fileAuthFileId = ref<number | null>(null);
const fileAuthFileName = ref('');
const fileAuthFileHref = ref('');

// ✅ 20260604-新增：新建Office文档状态
const createOfficeDialogVisible = ref(false);
const officeForm = reactive({
  fileName: '',
  fileType: '' as 'docx' | 'xlsx' | 'pptx' | ''
});
// 标题由 fileType 派生，computed 保证语言切换后标题同步更新
const officeDialogTitle = computed(() => {
  const typeNames: Record<string, string> = {
    docx: $t('filemanager.office.newWordDoc'),
    xlsx: $t('filemanager.office.newExcelSheet'),
    pptx: $t('filemanager.office.newPptPresentation')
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
    loadFileList();
  }
});

// 右键菜单
const contextMenuVisible = ref(false);
const contextMenuX = ref(0);
const contextMenuY = ref(0);
const contextMenuFile = ref<any>(null);
const contextMenuRef = ref<HTMLElement | null>(null);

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
  expireTime: Date | null;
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
const shareToUserDialogVisible = ref(false);
const shareToUserForm = reactive({
  users: [] as number[]
});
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
  } else {
    handleCreateOffice(key);
  }
}

// ✅ 20260604-替换为Naive UI：用户选项
const userOptions = computed(() =>
  userList.value.map((user: any) => ({
    label: user.userName,
    value: user.userId
  }))
);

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
              } else {
                handleFilePreview(row);
              }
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
        const moreOptions: any[] = [];
        // 20261026-陈伟华：编辑入口 —— 文件可编辑（文件夹除外），回收站中的不提供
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

        // 20261026-陈伟华：日志 —— 文件与文件夹都要能查（谁在什么时间做了什么）
        if (hasLogPermission(row)) {
          moreOptions.push({ label: $t('filemanager.contextMenu.log'), key: 'log' });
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

// ⚠️ 20260909-陈伟华：Inspector 右侧检查器面板已停用，选中文件定位变量一并注释避免未使用。
// 原逻辑：仅在选中「恰好一个」时定位该文件；多选或空选时退化为目录统计（Inspector 内部处理）。
// const inspectorFile = computed(() => {
//   if (selectedIds.value.length !== 1) return null;
//   return sortedFileList.value.find(f => f.id === selectedIds.value[0]) || null;
// });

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
  }
]);

onMounted(() => {
  loadViewPrefs();
  loadColumnConfig();
  loadFileList();
  loadFavoriteIds();
  loadCommonUseIds();
  loadLogTypes();
  loadUserList();
  document.addEventListener('click', hideContextMenu);
  document.addEventListener('contextmenu', handleGlobalContextMenu);
});

onUnmounted(() => {
  document.removeEventListener('click', hideContextMenu);
  document.removeEventListener('contextmenu', handleGlobalContextMenu);
});

// ✅ 20260604-新增：全局右键菜单处理
const handleGlobalContextMenu = (e: MouseEvent) => {
  // 如果点击的是文件区域外，隐藏右键菜单
  const target = e.target as HTMLElement;
  if (!target.closest('.file-grid-item') && !target.closest('.el-table__row')) {
    hideContextMenu();
  }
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

// ✅ 20260604-新增：加载用户列表
const loadUserList = async () => {
  try {
    const res = await fetchUserList();
    userList.value = res.rows || [];
  } catch (error) {
    console.error('加载用户列表失败', error);
  }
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
    if (activeMenu.value === 'all') {
      // ✅ 20261005-陈伟华：搜索落地——keyword 非空时优先走服务端全局搜索（已按 userId 过滤权限）
      const keyword = searchKeyword.value.trim();
      if (keyword) {
        res = await fileManagerSearchAll(keyword, currentPage.value, pageSize.value);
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
        fileList.value = (data.rows || []).map((item: any) => {
          return item.fileManager ? { ...item.fileManager } : { ...item };
        });
      }
    } else if (activeMenu.value === 'common') {
      // ✅ 20260604-100%对齐：常用文件（使用rows结构）
      res = await fileCommonUse();
      const data: any = res && res.data && typeof res.data === 'object' && 'rows' in res.data ? res.data : res;
      if (data && (data.rows || (res && (res.code === 200 || res.code === '0' || res.code === 0)))) {
        fileList.value = (data.rows || []).map((item: any) => {
          return item.fileManager ? { ...item.fileManager } : { ...item };
        });
      }
    } else if (activeMenu.value === 'favorite') {
      // ✅ 20260604-100%对齐：我的收藏（使用rows结构）
      res = await fileFavorite();
      const data: any = res && res.data && typeof res.data === 'object' && 'rows' in res.data ? res.data : res;
      if (data && (data.rows || (res && (res.code === 200 || res.code === '0' || res.code === 0)))) {
        fileList.value = (data.rows || []).map((item: any) => {
          return item.fileManager ? { ...item.fileManager } : { ...item };
        });
      }
    } else if (activeMenu.value === 'recycle') {
      // ✅ 20260910-陈伟华：P0迁移：使用新版API recycleList
      res = await recycleList();
      // 回收站接口返回 R.ok(ListOutline)，transform 剥层后 res 本身就是数组
      const recycleData: any = res && res.data ? res.data : res;
      fileList.value = Array.isArray(recycleData) ? recycleData : [];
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
  }
};

// ✅ 20260604-新增：加载文件权限（性能优化：批量加载）
const loadFileAuths = async (files: any[]) => {
  if (!files || files.length === 0) return;

  // 性能优化：批量并行加载权限
  const authPromises = files.map(async file => {
    try {
      const res = await fileAuth(file.id);
      if (res.data) {
        fileAuths.value[file.id] = res.data;
      }
    } catch (error) {
      console.error(`加载文件权限失败: ${file.id}`, error);
    }
  });

  await Promise.allSettled(authPromises);
};

const loadFavoriteIds = async () => {
  try {
    const res = await fileFavoriteIds();
    if (res.data) {
      favoriteIds.value = res.data || [];
    }
  } catch (error) {
    console.error('加载收藏列表失败', error);
  }
};

const loadCommonUseIds = async () => {
  try {
    const res = await fileCommonUse(1, 100);
    if (res.data && (res.data.list || res.data.records)) {
      const list = res.data.list || res.data.records;
      commonUseIds.value = list.map((f: any) => f.id);
    }
  } catch (error) {
    console.error('加载常用列表失败', error);
  }
};

const handleMenuSelect = (index: string) => {
  // 完整性检查不是文件视图，打开独立面板即可，不重置列表也不触发加载
  if (index === 'integrity') {
    integrityDialogVisible.value = true;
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

const handlePageChange = () => {
  loadFileList();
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
  // 普通单击：选中文件（与列表/画廊视图保持一致）
  lastSelectAnchorId.value = file.id;
  selectedIds.value = [file.id];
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

// 处理文件预览 — 全站统一服务
// 20261026-陈伟华：增加 mode 参数，'edit' 进入可编辑模式（具体用 OnlyOffice 还是 mini-office
// 由后端 /fe/file/office/open 按配置决定），默认仍是只读预览
const handleFilePreview = (file: any, mode: 'view' | 'edit' = 'view') => {
  if (!file) return;
  const name = file.fileName || file.fileShowName || file.file_name || '';
  openFilePreview({
    fileId: file.id,
    fileName: name || $t('filemanager.fileType.file'),
    fileHref: file.fileHref || file.fileUrl || '',
    fileSize: file.fileSize ?? file.size ?? null,
    mode
  });
};

const handleBreadcrumbClick = (index: number) => {
  if (index < breadcrumbList.value.length - 1) {
    clearSelection(); // 面包屑回跳目录，清空当前层选中
    currentParentId.value = breadcrumbList.value[index].id;
    breadcrumbList.value = breadcrumbList.value.slice(0, index + 1);
    loadFileList();
  }
};

const handleCheckedKeysChange = (keys: number[]) => {
  // ✅ 20260909-P2：列表行首 checkbox / 表头全选触发，回写 selectedIds 唯一真相
  selectedIds.value = keys;
};

const handleContextMenu = (event: MouseEvent, row?: any) => {
  contextMenuFile.value = row;
  calculateMenuPosition(event.clientX, event.clientY);
  contextMenuVisible.value = true;
};

// ✅ 20260909-新增：容器空白区域右键菜单
const handleContainerContextMenu = (event: MouseEvent) => {
  contextMenuFile.value = null; // 空白区域，没有选中文件
  calculateMenuPosition(event.clientX, event.clientY);
  contextMenuVisible.value = true;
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
};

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

// ✅ 20260604-新增：确认创建Office文档
const confirmCreateOffice = async () => {
  if (!officeForm.fileName.trim()) {
    message.warning($t('filemanager.office.enterFileName'));
    return;
  }
  try {
    const res = await fetchCreateDoc({
      fileName: officeForm.fileName,
      parentId: currentParentId.value || undefined,
      fileType: officeForm.fileType as 'docx' | 'xlsx' | 'pptx' | 'txt'
    });
    // ✅ 20260902-修复：新建文档返回未校验。后端 create-doc 返回 R.ok({id})，失败会走 catch，
    // 这里拿到返回即视为成功，但仍校验一下非空以防后端返回异常结构。
    const docId =
      (res as any) && (res as any).id ? (res as any).id : (res as any) && (res as any).data && (res as any).data.id;
    if (docId == null) {
      message.error($t('filemanager.office.createFailedNoId'));
      return;
    }
    message.success($t('filemanager.office.createSuccess'));
    createOfficeDialogVisible.value = false;
    loadFileList();
  } catch (error: any) {
    message.error(error?.message || error?.msg || $t('filemanager.office.createFailed'));
  }
};

const confirmCreateFolder = async () => {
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
};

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
  // 允许拖拽到任何文件（文件夹用于移动，其他文件用于排序）
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }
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

    // 批量移动文件
    for (const fileId of fileIds) {
      await moveFile(fileId, targetFolderId);
    }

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
  const draggedIndex = sortedFileList.value.findIndex(f => f.id === draggedFileId);
  const targetIndex = sortedFileList.value.findIndex(f => f.id === targetFileId);

  if (draggedIndex === -1 || targetIndex === -1) return;

  // 防止自拖拽
  if (draggedFileId === targetFileId) return;

  // 记录原始位置
  originalPositions.value.set(draggedFileId, draggedIndex);

  // 移动文件到新位置
  const [movedFile] = sortedFileList.value.splice(draggedIndex, 1);
  sortedFileList.value.splice(targetIndex, 0, movedFile);

  isSorting.value = true;

  // 调用后端API持久化排序
  try {
    // 改进的排序值计算：获取目标位置及其相邻文件的sortOrder，插入中间值
    const prevSortOrder = targetIndex > 0 ? sortedFileList.value[targetIndex - 1].sortOrder || 0 : 0;
    const nextSortOrder =
      targetIndex < sortedFileList.value.length - 1
        ? sortedFileList.value[targetIndex + 1].sortOrder || prevSortOrder + 100
        : prevSortOrder + 100;
    const newSortOrder = Math.floor((prevSortOrder + nextSortOrder) / 2);

    await updateSortOrder(draggedFileId, newSortOrder);

    // 更新本地数据
    if (movedFile) {
      movedFile.sortOrder = newSortOrder;
    }
  } catch (error) {
    console.error('更新排序失败:', error);
    message.error($t('filemanager.drag.updateSortFailed'));

    // 回滚本地状态
    const rollbackIndex = sortedFileList.value.findIndex(f => f.id === draggedFileId);
    if (rollbackIndex !== -1) {
      const [rollbackFile] = sortedFileList.value.splice(rollbackIndex, 1);
      sortedFileList.value.splice(draggedIndex, 0, rollbackFile);
    }

    // 清除原始位置记录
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

  const currentIndex = sortedFileList.value.findIndex(f => f.id === file.id);
  if (currentIndex === -1) return;

  // 移回原始位置
  const [movedFile] = sortedFileList.value.splice(currentIndex, 1);
  sortedFileList.value.splice(originalIndex, 0, movedFile);

  // 调用后端API持久化恢复操作
  try {
    // 使用与reorderFiles相同的排序值计算逻辑
    const prevSortOrder = originalIndex > 0 ? sortedFileList.value[originalIndex - 1].sortOrder || 0 : 0;
    const nextSortOrder =
      originalIndex < sortedFileList.value.length - 1
        ? sortedFileList.value[originalIndex + 1].sortOrder || prevSortOrder + 100
        : prevSortOrder + 100;
    const restoredSortOrder = Math.floor((prevSortOrder + nextSortOrder) / 2);

    await updateSortOrder(file.id, restoredSortOrder);

    // 更新本地数据
    if (movedFile) {
      movedFile.sortOrder = restoredSortOrder;
    }

    message.success($t('filemanager.drag.positionRestored'));
  } catch (error) {
    console.error('恢复位置失败:', error);
    message.error($t('filemanager.drag.restoreFailed'));

    // 回滚本地状态
    const rollbackIndex = sortedFileList.value.findIndex(f => f.id === file.id);
    if (rollbackIndex !== -1) {
      const [rollbackFile] = sortedFileList.value.splice(rollbackIndex, 1);
      sortedFileList.value.splice(currentIndex, 0, rollbackFile);
    }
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
  shareDialogVisible.value = true;
  hideContextMenu();
};

// ✅ 20260604-新增：分享给用户（共享功能）
const handleShowShareToUser = (file: any) => {
  shareToUserFile.value = file;
  batchShareIds.value = [];
  shareToUserForm.users = [];
  shareToUserDialogVisible.value = true;
  hideContextMenu();
};

// ✅ 20260604-新增：确认分享给用户（共享功能）
// 被共享人有和新建人一样的功能，只有新建人才能共享
const confirmShareToUser = async () => {
  if (shareToUserForm.users.length === 0) {
    message.warning($t('filemanager.share.selectUser'));
    return;
  }
  const ids = batchShareIds.value.length > 0 ? batchShareIds.value : [shareToUserFile.value?.id];
  try {
    await Promise.all(ids.map(fileId => fileManagerShareToUser({ fileId, userIds: shareToUserForm.users })));
    message.success($t('filemanager.share.toUserSuccess'));
    shareToUserDialogVisible.value = false;
    batchShareIds.value = [];
    loadFileList();
  } catch (error: any) {
    message.error(error.message || $t('filemanager.share.toUserFailed'));
  }
};

const confirmShare = async () => {
  try {
    await fileShareCreate({
      fileId: shareFile.value.id,
      shareType: shareForm.shareType,
      expireTime: shareForm.expireTime?.toISOString(),
      password: shareForm.password,
      btnDown: shareForm.btnDown,
      btnEdit: shareForm.btnEdit
    });
    message.success($t('filemanager.share.createSuccess'));
    shareDialogVisible.value = false;
  } catch (error: any) {
    message.error(error.message || $t('filemanager.share.createFailed'));
  }
};

// ✅ 20260604-新增：复制文件
const handleCopy = (file: any) => {
  clipboardFiles.value = [file];
  clipboardType.value = 'copy';
  message.success($t('filemanager.clipboard.copied'));
  hideContextMenu();
};

// ✅ 20260604-新增：剪切文件
const handleCut = (file: any) => {
  clipboardFiles.value = [file];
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
      await moveFile(clipboardFiles.value[0].id, contextMenuFile.value?.id || currentParentId.value || undefined);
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
      await moveFile(clipboardFiles.value[0].id, currentParentId.value || undefined);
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

const confirmRename = async () => {
  try {
    // ✅ 20260910-陈伟华：P0迁移：使用新版API renameFile
    await renameFile(contextMenuFile.value.id, newFileName.value);
    message.success($t('filemanager.rename.success'));
    renameDialogVisible.value = false;
    loadFileList();
  } catch (error: any) {
    message.error(error.message || $t('filemanager.rename.failed'));
  }
};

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

const confirmMove = async () => {
  const ids = resolveTargetIds();
  if (ids.length === 0) return;
  try {
    await Promise.all(ids.map(id => moveFile(id, targetFolderId.value || undefined)));
    message.success(
      ids.length > 1 ? $t('filemanager.move.movedItems', { n: ids.length }) : $t('filemanager.move.success')
    );
    moveDialogVisible.value = false;
    clearSelection();
    loadFileList();
  } catch (error: any) {
    message.error(error.message || $t('filemanager.move.failed'));
  }
};

// ✅ 20260604-新增：复制确认
const confirmCopy = async () => {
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
};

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
  const ids: number[] = [];
  for (let i = lo; i <= hi; i++) ids.push(list[i].id);
  selectedIds.value = ids;
}

/** Shift 区间选择锚点：每次非 Shift 单击选中后更新，供下一次 Shift 区间取起点 */
const lastSelectAnchorId = ref<number | null>(null);

const handleBatchDownload = () => {
  if (checkedList.value.length === 0) {
    message.warning($t('filemanager.download.selectFirst'));
    return;
  }

  // ✅ 20260910-陈伟华：改进批量下载，添加进度提示
  message.info($t('filemanager.download.batchStarted', { n: checkedList.value.length }));

  // 依次下载文件（避免浏览器同时下载过多被拦截）
  let downloadedCount = 0;
  const total = checkedList.value.length;

  const downloadNext = (index: number) => {
    if (index >= total) {
      message.success($t('filemanager.download.batchCompleted', { n: total }));
      clearSelection();
      return;
    }

    const file = checkedList.value[index];
    // ✅ 20261002-陈伟华：P1-7 修复，与 handleDownload 统一走真实下载端点，
    // 不再拼接物理绝对路径 filePath（后端无 /fe/file/download/{filePath} 路由）。
    // a[href] 浏览器直连须预拼 /dev-api 前缀经 vite proxy 去前缀转发，否则 404。
    const downloadUrl = `/dev-api/fe/file-manager/download/byId/${file.id}`;

    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = file.fileName || file.fileShowName || 'download';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    downloadedCount++;

    // 延迟下载下一个文件，避免浏览器拦截
    setTimeout(() => {
      downloadNext(index + 1);
    }, 300);
  };

  downloadNext(0);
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
  shareToUserForm.users = [];
  shareToUserDialogVisible.value = true;
};

const handleBatchDelete = async () => {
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
};

const handleFavorite = async (file: any) => {
  try {
    if (isFavorite(file.id)) {
      await fileFavoriteRemove(file.id);
      favoriteIds.value = favoriteIds.value.filter(id => id !== file.id);
      message.success($t('filemanager.favorite.removed'));
    } else {
      await fileFavoriteAdd(file.id);
      favoriteIds.value.push(file.id);
      message.success($t('filemanager.favorite.added'));
    }
  } catch (error: any) {
    message.error(error.message || $t('common.operateError'));
  }
};

const handleCommonUse = async (file: any) => {
  try {
    if (isCommonUse(file.id)) {
      await fileCommonUseRemove(file.id);
      commonUseIds.value = commonUseIds.value.filter(id => id !== file.id);
      message.success($t('filemanager.commonUse.removed'));
    } else {
      await fileCommonUseAdd(file.id);
      commonUseIds.value.push(file.id);
      message.success($t('filemanager.commonUse.added'));
    }
  } catch (error: any) {
    message.error(error.message || $t('common.operateError'));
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

const handleRestore = async (file: any) => {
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
};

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
    onPositiveClick: async () => {
      try {
        // ✅ 20260910-陈伟华：P0迁移：使用新版API permanentDelete
        await permanentDelete(ids);
        message.success($t('filemanager.recycle.permanentlyDeleted'));
        loadFileList();
      } catch (error: any) {
        message.error(error.message || $t('common.deleteFailed'));
      }
    }
  });
  hideContextMenu();
};

// ✅ 20260604-100%对齐：清空回收站
const handleClearRecycle = () => {
  // ✅ 20260604-100%对齐：旧系统确认弹窗文案
  dialog.warning({
    title: $t('filemanager.dialog.clearRecycleTitle'),
    content: $t('filemanager.dialog.permanentDeleteContent', { n: fileList.value.length }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      // ✅ 20260910-陈伟华：P0迁移：使用新版API permanentDelete
      // 清空所有回收站文件
      const allRecycleIds = fileList.value.map(f => f.id);
      if (allRecycleIds.length > 0) {
        try {
          await permanentDelete(allRecycleIds);
          message.success($t('filemanager.recycle.cleared'));
          loadFileList();
        } catch (error: any) {
          message.error(error.message || $t('filemanager.recycle.clearFailed'));
        }
      }
    }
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
  logLoading.value = true;
  logList.value = [];

  try {
    const res = await getLogsPage({
      fileId: file.id,
      pageNo: 1,
      pageSize: 100
    });
    logList.value = res.data && res.data.rows ? res.data.rows : [];
    total.value = res.data && res.data.total ? res.data.total : 0;
  } catch (error: any) {
    message.error(error.message || $t('filemanager.log.loadFailed'));
  } finally {
    logLoading.value = false;
  }
  hideContextMenu();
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

const isFavorite = (fileId: number) => favoriteIds.value.includes(fileId);
const isCommonUse = (fileId: number) => commonUseIds.value.includes(fileId);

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

// —— ✅ 20260909-P2-5：真实缩略图（图片且有可访问地址才尝试；失败记入集合回退图标）——
// 用 Set 记录加载失败的图片 id，失败后该行彻底退化为类型图标，避免每次渲染都重试裂图。
const thumbFailed = ref<Set<number | string>>(new Set());

function canThumbImage(file: any): boolean {
  // 图片类型缩略图
  if (file.fileType === 'image' && file.fileHref) {
    return !thumbFailed.value.has(file.id);
  }

  // Office 文件缩略图（如果后端提供了缩略图URL）
  const officeTypes = ['docx', 'xlsx', 'pptx', 'doc', 'xls', 'ppt'];
  if (officeTypes.includes(file.fileType) && file.thumbHref) {
    return !thumbFailed.value.has(file.id);
  }

  return false;
}

function onThumbError(file: any): void {
  const next = new Set(thumbFailed.value);
  next.add(file.id);
  thumbFailed.value = next;
}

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
    <TableSiderLayout :sider-width="220">
      <!-- 左侧导航：按「文件 / 共享 / 快速访问 / 工具」分组 -->
      <template #sider>
        <SideNav
          :active-key="activeMenu"
          :unread-count="unReadCount"
          :item-count="sortedFileList.length"
          :total-size="currentTotalSize"
          @select="handleMenuSelect"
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
            :is-admin="isAdmin"
            @navigate="handleBreadcrumbClick"
            @update:search-keyword="searchKeyword = $event"
            @search="handleSearch"
            @select-sort="handleSortChange"
            @toggle-sort-order="toggleSortOrder"
            @refresh="loadFileList"
            @update:view-mode="viewMode = $event"
            @toggle-column="toggleColumnVisibility"
            @create="handleCreateCommand"
            @upload="handleUploadCommand"
            @clear-recycle="handleClearRecycle"
            @scan-files="handleScanFiles"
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
            <!-- 列表视图 -->
            <NDataTable
              v-if="viewMode === 'list'"
              :columns="tableColumns"
              :data="sortedFileList"
              :row-key="(row: any) => row.id"
              :checked-row-keys="selectedIds"
              :row-props="
                (row: any) => ({
                  onContextmenu: (e: MouseEvent) => {
                    e.stopPropagation();
                    e.preventDefault();
                    handleContextMenu(e, row);
                  }
                })
              "
              :row-class-name="() => 'file-table-row'"
              :pagination="false"
              @update:checked-row-keys="handleCheckedKeysChange"
              @unstable-column-resize="handleColumnResize"
            />

            <!-- 网格视图 -->
            <div v-else-if="viewMode === 'grid'" class="file-grid" :class="density" @click="handleGridContainerClick">
              <div
                v-for="file in sortedFileList"
                :key="file.id"
                class="file-grid-item"
                :class="{
                  selected: selectedIds.includes(file.id),
                  dragging: isDragging && draggedFiles.includes(file.id),
                  'drop-target': isDropTarget(file.id)
                }"
                :data-file-id="file.id"
                :draggable="hasEditPermission(file)"
                role="button"
                tabindex="0"
                @click="(e: MouseEvent) => handleGridClick(file, e)"
                @dblclick="handleOpen(file)"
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
                @keydown.enter.prevent="$event.currentTarget && $event.currentTarget.click()"
                @keydown.space.prevent="$event.currentTarget && $event.currentTarget.click()"
              >
                <div class="file-grid-icon">
                  <!-- P2-5：图片且带可访问地址时渲染真实缩略图，失败/无地址回退到类型图标 -->
                  <!-- ✅ 20261005-陈伟华-P1-3：图片缩略图优先走后端缩略图端点（thumbHref），原图仅在无缩略图时兜底 -->
                  <template v-if="canThumbImage(file)">
                    <img
                      :src="file.thumbHref || file.fileHref"
                      class="grid-thumb"
                      alt=""
                      loading="lazy"
                      @error="onThumbError(file)"
                    />
                  </template>
                  <!-- Office 文件缩略图 -->
                  <template v-else-if="file.thumbHref">
                    <img :src="file.thumbHref" class="grid-thumb" alt="" loading="lazy" @error="onThumbError(file)" />
                  </template>
                  <FileIcons v-else :type="getFileIcon(file)" :size="48" :class="'file-icon-' + file.fileType" />
                </div>
                <div class="file-grid-name">{{ file.fileName }}</div>
                <div v-if="!isFolderItem(file)" class="file-grid-size">
                  {{ formatFileSize(file.fileSize) }}
                </div>
              </div>
            </div>

            <!-- 画廊视图 -->
            <GalleryView
              v-else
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

            <!-- 空状态：仅「全部文件」目录树支持新建/上传；收藏/分享/回收站等只读视图只做引导性提示 -->
            <EmptyState
              v-if="sortedFileList.length === 0"
              :allow-create="activeMenu === 'all'"
              @upload="handleUploadCommand('file')"
              @create-folder="handleCreateFolder"
            />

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
            @update:page-size="handlePageChange"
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
            <!-- 空白区域菜单 -->
            <template v-else>
              <!-- 新建文件夹 -->
              <div v-if="hasCreatePermission" class="context-menu-item" @click="handleCreateFolder">
                <NIcon aria-hidden="true"><FolderOutline /></NIcon>
                {{ $t('filemanager.commandBar.newFolder') }}
              </div>
              <!-- 粘贴（有复制/剪切内容时显示） -->
              <div v-if="clipboardFiles.length > 0" class="context-menu-item" @click="handlePasteToCurrent">
                <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
                {{ $t('filemanager.contextMenu.paste') }}
              </div>
              <!-- 刷新 -->
              <div class="context-menu-item" @click="loadFileList">
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
                {{ $t('common.refresh') }}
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
              @keydown.enter.prevent="$event.currentTarget && $event.currentTarget.click()"
              @keydown.space.prevent="$event.currentTarget && $event.currentTarget.click()"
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
              @keydown.enter.prevent="$event.currentTarget && $event.currentTarget.click()"
              @keydown.space.prevent="$event.currentTarget && $event.currentTarget.click()"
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
              @keydown.enter.prevent="$event.currentTarget && $event.currentTarget.click()"
              @keydown.space.prevent="$event.currentTarget && $event.currentTarget.click()"
            >
              <NIcon aria-hidden="true"><TrashBinOutline /></NIcon>
              {{ $t('filemanager.table.permanentDelete') }}
            </div>
          </div>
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
            <NButton type="primary" @click="confirmCreateFolder">{{ $t('common.confirm') }}</NButton>
          </template>
        </NModal>

        <!-- ✅ 20260604-已对齐：新建Office文档对话框 -->
        <NModal v-model:show="createOfficeDialogVisible" preset="dialog" :title="officeDialogTitle">
          <NForm :model="officeForm" label-placement="left" label-width="80px">
            <NFormItem :label="$t('filemanager.office.fileName')">
              <NInput v-model:value="officeForm.fileName" :placeholder="$t('filemanager.office.fileNamePlaceholder')" />
            </NFormItem>
            <NFormItem :label="$t('filemanager.office.fileType')">
              <NTag>{{ officeForm.fileType }}</NTag>
            </NFormItem>
          </NForm>
          <template #action>
            <NButton @click="createOfficeDialogVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton type="primary" @click="confirmCreateOffice">{{ $t('filemanager.office.create') }}</NButton>
          </template>
        </NModal>

        <!-- 重命名对话框 -->
        <NModal v-model:show="renameDialogVisible" preset="dialog" :title="$t('filemanager.contextMenu.rename')">
          <NInput v-model:value="newFileName" :placeholder="$t('filemanager.rename.placeholder')" />
          <template #action>
            <NButton @click="renameDialogVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton type="primary" @click="confirmRename">{{ $t('common.confirm') }}</NButton>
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
            <NButton type="primary" @click="confirmMove">{{ $t('common.confirm') }}</NButton>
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
            <NButton type="primary" @click="confirmCopy">{{ $t('common.confirm') }}</NButton>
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
          </NForm>
          <template #action>
            <NButton @click="shareDialogVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton type="primary" @click="confirmShare">{{ $t('filemanager.share.confirmShare') }}</NButton>
          </template>
        </NModal>

        <!-- ✅ 20260604-100%对齐：分享给用户对话框 -->
        <NModal
          v-model:show="shareToUserDialogVisible"
          preset="dialog"
          :title="$t('filemanager.share.shareToUser')"
          style="width: 500px"
        >
          <NForm :model="shareToUserForm" label-placement="left" label-width="80px">
            <NFormItem :label="$t('filemanager.share.selectUserLabel')">
              <NSelect
                v-model:value="shareToUserForm.users"
                multiple
                filterable
                :placeholder="$t('filemanager.share.selectUserPlaceholder')"
                :options="userOptions"
                style="width: 100%"
              />
            </NFormItem>
            <NFormItem :label="$t('filemanager.share.fileName')">
              <span>
                {{
                  (shareToUserFile && shareToUserFile.fileName) || (shareToUserFile && shareToUserFile.file_name) || '-'
                }}
              </span>
            </NFormItem>
          </NForm>
          <template #action>
            <NButton @click="shareToUserDialogVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton type="primary" @click="confirmShareToUser">{{ $t('filemanager.share.confirmShare') }}</NButton>
          </template>
        </NModal>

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

  // 拖拽上传时容器整体淡蓝提示（P2）
  &.drag-over {
    background: var(--fm-primary-tint-soft);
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

.file-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
  gap: 4px;
  padding: 4px 16px 0 16px;
  // 20260909-陈伟华：禁止行被拉伸填满容器高度，否则格子高度会随平屏高度变化；
  // 配合 .file-grid-item 固定 height，保证所有格子高度一致
  align-content: start;

  &.compact {
    grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
    gap: 2px;
    padding: 2px 16px 0 16px;
  }

  &.standard {
    grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
    gap: 4px;
    padding: 4px 16px 0 16px;
  }

  &.spacious {
    grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
    gap: 6px;
    padding: 6px 16px 0 16px;
  }
}

.file-grid-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  // 20260909-陈伟华：底部内边距归零，名称/size 下方不再留任何空间
  padding: 6px 4px 0 4px;
  // 20260909-陈伟华：固定格子高度，不随内容/平屏高度变化。
  // 高度构成：上内边距 6 + 图标 48 + 图标下距 2 + 名称 12 + 大小 11 = 79，取 80 容错
  height: 80px;
  border: 1px solid transparent;
  border-radius: 8px;
  cursor: pointer;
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
    margin-bottom: 2px;
    display: flex;
    align-items: center;
    justify-content: center;

    .grid-thumb {
      width: 48px;
      height: 48px;
      object-fit: cover;
      border-radius: 6px;
    }
  }

  .file-grid-name {
    width: 100%;
    font-size: 12px;
    text-align: center;
    word-break: break-all;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    // 20260909-陈伟华：行高收紧为 1，去除名称下方多余空间
    line-height: 1;
  }

  .file-grid-size {
    font-size: 11px;
    color: var(--fm-text-3);
    // 20260909-陈伟华：去除名称与大小之间的间距，行高收紧为 1，完全不留空间
    margin-top: 0;
    line-height: 1;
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
  color: #6b7280;
}
.file-icon-zip {
  color: #8b5cf6;
}
.file-icon-file {
  color: #6b7280;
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

.authority-content {
  min-height: 300px;

  .authority-footer {
    margin-top: 16px;
    text-align: right;
  }
}
</style>
