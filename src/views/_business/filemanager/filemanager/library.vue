<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { Document, Folder, Loading, MoreFilled, Plus, Search, UploadFilled } from '@element-plus/icons-vue';
import * as libraryApi from '@/service/api/filemanager';
import { useSubmitGuard } from '@/composables/useSubmitGuard';
import { formatSize } from '@/utils/format-size';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import { openFilePreview, openOfficeDocument } from '@/components/file-viewer';
import { $t } from '@/locales';

const message = useMessage();
const dialog = useDialog();

/**
 * 历史文库页面按 R 统一信封（code/msg/data）读取响应；当前 request 为 flat 信封
 * （{ data, error, response }），部分 API 泛型声明为内层载荷。仅在 await 边界做类型
 * 收敛：函数原样返回同一个 Promise，不改变运行时访问路径。
 */
type LegacyEnvelope<T = any> = {
  code: number;
  msg?: string;
  data?: T;
  rows?: any[];
  total?: number;
  successCount?: number;
};
function asLegacyEnvelope<T = any>(p: Promise<unknown>): Promise<LegacyEnvelope<T>> {
  return p as unknown as Promise<LegacyEnvelope<T>>;
}

const libraryList = ref<any[]>([]);
const columnList = ref<any[]>([]);
const libraryFiles = ref<any[]>([]);

const showCreateDialog = ref(false);
const showColumnDialog = ref(false);
const showColumnCreate = ref(false);
const showIntegrityDialog = ref(false);
const showDetailDrawer = ref(false);

// 权限相关状态
const showLibraryAuthDialog = ref(false);
const showAddAuthDialog = ref(false);
const libraryAuthList = ref<any[]>([]);
const authForm = ref({
  authType: 'user',
  targetId: 0,
  permissions: [] as string[]
});

// 搜索相关状态
const searchKeyword = ref('');
const searchResult = ref<any[]>([]);

// 上传相关状态
const uploadRef = ref();
const uploadColumnId = ref<number>();
// 20261002-陈伟华：P2-9 修复——原 /fe/file-manager/library/upload 后端无此端点（404）；
// 后端真实上传端点为 /fe/file-manager/upload（FeFileManagerController，支持 libraryId 参数）。
// el-upload 的 action 直连浏览器不走 axios 封装，dev 环境需预拼接 /dev-api 前缀（经 proxy rewrite 转发），
// 生产构建时 /dev-api 由网关/nginx 同规则处理，保持一致。
const uploadUrl = '/dev-api/fe/file-manager/upload';
const uploading = ref(false);
const uploadProgress = ref(0);

const editingLibrary = ref<any>(null);
const editingColumn = ref<any>(null);
const selectedLibrary = ref<any>(null);

/** NUpload 的 data 仅接受 string/Blob 值；历史对象含 number/undefined，边界断言、运行时对象不变。
 *  置于相关 ref 声明之后，避免 no-use-before-define（函数提升不影响调用时机，运行时语义不变）。 */
function getUploadData(): Record<string, string | Blob> {
  return {
    libraryId: selectedLibrary.value?.id,
    columnId: uploadColumnId.value
  } as unknown as Record<string, string | Blob>;
}

const libraryForm = ref({
  fileName: '',
  description: ''
});

const columnForm = ref({
  fileName: ''
});

const integrityResult = ref<any>(null);
const checking = ref(false);

/**
 * 20261104-chenweihua：文库写操作的「按钮级」防重提交。
 *
 * 为什么在这里做：请求层那个「url + 请求体相同即拦下」的判重已整体删除（本模块写接口
 * 参数都在 query 上，请求体恒为空，正常连续操作也会被误拦），防重只能下沉到点击这一层。
 * 一个提交入口一份在途互斥：请求在途时同类操作直接忽略，同时把状态绑到按钮 loading。
 * 注意必须解构出 ref —— 模板只对 setup 顶层绑定做自动解包，写成 obj.submitting 会永久转圈。
 */
const { submitting: savingLibrarySubmitting, guard: guardSavingLibrary } = useSubmitGuard();
const { guard: guardDeletingLibrary } = useSubmitGuard();
const { submitting: savingColumnSubmitting, guard: guardSavingColumn } = useSubmitGuard();
const { submitting: deletingColumnSubmitting, guard: guardDeletingColumn } = useSubmitGuard();
const { submitting: deletingFileSubmitting, guard: guardDeletingFile } = useSubmitGuard();
const { submitting: addingAuthSubmitting, guard: guardAddingAuth } = useSubmitGuard();
const { submitting: removingAuthSubmitting, guard: guardRemovingAuth } = useSubmitGuard();
const { submitting: deletingMissingSubmitting, guard: guardDeletingMissing } = useSubmitGuard();
const { submitting: cleaningOrphanedSubmitting, guard: guardCleaningOrphaned } = useSubmitGuard();

const drawerWidth = computed(() => {
  return window.innerWidth * 0.85;
});

// 下拉菜单处理
const handleDropdownSelect = (key: any, lib: any) => {
  switch (key) {
    case 'edit':
      editLibrary(lib);
      break;
    case 'manage':
      manageColumns(lib);
      break;
    case 'auth':
      showLibraryAuth(lib);
      break;
    case 'delete':
      deleteLibrary(lib);
      break;
  }
};

// 栏目表格列定义
const columnTableColumns = computed(() => [
  { title: 'ID', key: 'id', width: 80 },
  { title: $t('filemanager.library.columnName'), key: 'fileName' },
  {
    title: $t('filemanager.integrity.createTime'),
    key: 'createTime',
    width: 180,
    // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime
    render: (row: any) => formatCellTime(row.createTime)
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 150,
    render(row: any) {
      return [
        h(
          'n-button',
          { size: 'small', type: 'primary', onClick: () => editColumn(row), style: 'margin-right: 8px' },
          { default: () => $t('common.edit') }
        ),
        h(
          'n-button',
          {
            size: 'small',
            type: 'error',
            loading: deletingColumnSubmitting.value,
            onClick: () => deleteColumn(row)
          },
          { default: () => $t('common.delete') }
        )
      ];
    }
  }
]);

// 权限表格列定义
const authTableColumns = computed(() => [
  {
    title: $t('filemanager.library.authType'),
    key: 'authType',
    width: 120,
    render(row: any) {
      return row.authType === 'user'
        ? $t('filemanager.library.authTypeUser')
        : row.authType === 'dept'
          ? $t('filemanager.library.authTypeDept')
          : $t('filemanager.library.authTypeRole');
    }
  },
  { title: $t('filemanager.library.authTarget'), key: 'targetName' },
  { title: $t('filemanager.library.permission'), key: 'permission', width: 120 },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 100,
    render(row: any) {
      return h(
        'n-button',
        {
          size: 'small',
          type: 'error',
          loading: removingAuthSubmitting.value,
          onClick: () => removeLibraryAuth(row)
        },
        { default: () => $t('filemanager.library.remove') }
      );
    }
  }
]);

// 文件表格列定义
const fileTableColumns = computed(() => [
  { title: $t('filemanager.column.fileName'), key: 'fileName' },
  { title: $t('filemanager.column.fileType'), key: 'fileType', width: 100 },
  {
    title: $t('filemanager.column.fileSize'),
    key: 'fileSize',
    width: 120,
    render(row: any) {
      return formatSize(row.fileSize);
    }
  },
  {
    title: $t('filemanager.integrity.createTime'),
    key: 'createTime',
    width: 180,
    // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime
    render: (row: any) => formatCellTime(row.createTime)
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 180,
    render(row: any) {
      return [
        h(
          'n-button',
          { size: 'small', type: 'primary', onClick: () => handlePreviewFile(row), style: 'margin-right: 8px' },
          { default: () => $t('filemanager.library.preview') }
        ),
        h(
          'n-button',
          { size: 'small', type: 'success', onClick: () => handleDownloadFile(row), style: 'margin-right: 8px' },
          { default: () => $t('common.download') }
        ),
        h(
          'n-button',
          {
            size: 'small',
            type: 'error',
            loading: deletingFileSubmitting.value,
            onClick: () => handleDeleteFile(row)
          },
          { default: () => $t('common.delete') }
        )
      ];
    }
  }
]);

// 权限类型选项
const authTypeOptions = computed(() => [
  { label: $t('filemanager.library.authTypeUser'), value: 'user' },
  { label: $t('filemanager.library.authTypeDept'), value: 'dept' },
  { label: $t('filemanager.library.authTypeRole'), value: 'role' }
]);

// 栏目选择选项
const columnSelectOptions = computed(() => {
  return (selectedLibrary.value?.columns || []).map((col: any) => ({
    label: col.fileName,
    value: col.id
  }));
});

// 获取文库列表
const loadLibraryList = async () => {
  try {
    const res = await asLegacyEnvelope(libraryApi.libraryGetFullInfo({ haoFileManagerId: 0, tabPageSize: 1000 }));
    if (res.code === 200) {
      libraryList.value = res.data?.dirs || res.data || [];
    } else {
      message.error(res.msg || $t('filemanager.library.listFailed'));
    }
  } catch (error: any) {
    message.error($t('filemanager.library.listFailedWithReason', { reason: error.message }));
  }
};

// 保存文库
const handleSaveLibrary = guardSavingLibrary(async () => {
  if (!libraryForm.value.fileName) {
    message.warning($t('filemanager.library.enterLibraryName'));
    return;
  }

  try {
    const res = await asLegacyEnvelope(libraryApi.librarySettingAdd({
      haoFileManagerId: editingLibrary.value?.id || 0,
      libraryName: libraryForm.value.fileName,
      libraryCategory: '',
      cover: '',
      title: '',
      color: '',
      fontSize: 14,
      titleBackground: '0',
      backgroundColor: '',
      backgroundImageUrl: '',
      layout: '0',
      tabNum: 12,
      description: libraryForm.value.description
    }));

    if (res.code === 200) {
      message.success(editingLibrary.value ? $t('common.updateSuccess') : $t('filemanager.library.createSuccess'));
      showCreateDialog.value = false;
      libraryForm.value = { fileName: '', description: '' };
      editingLibrary.value = null;
      await loadLibraryList();
    } else {
      message.error(res.msg || $t('common.operateError'));
    }
  } catch (error: any) {
    message.error($t('filemanager.library.operateFailed', { reason: error.message }));
  }
});

const editLibrary = async (lib: any) => {
  editingLibrary.value = lib;
  libraryForm.value = {
    fileName: lib.fileName,
    description: lib.description || ''
  };
  showCreateDialog.value = true;
};

// 删除文库
const deleteLibrary = async (lib: any) => {
  dialog.warning({
    title: $t('common.tip'),
    content: $t('filemanager.library.deleteConfirm', { name: lib.fileName }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    // 20261104-chenweihua：互斥加在确认后的真正提交上（打开确认框本身不是写操作）
    onPositiveClick: guardDeletingLibrary(async () => {
      try {
        const res = await asLegacyEnvelope(libraryApi.librarySettingDelete({ haoFileManagerId: lib.id }));
        if (res.code === 200) {
          message.success($t('common.deleteSuccess'));
          await loadLibraryList();
        } else {
          message.error(res.msg || $t('common.deleteFailed'));
        }
      } catch (error: any) {
        message.error($t('filemanager.library.deleteFailedWithReason', { reason: error.message }));
      }
    })
  });
};

// 选择文库
const selectLibrary = async (lib: any) => {
  selectedLibrary.value = lib;

  try {
    const res = await asLegacyEnvelope(libraryApi.libraryGetFullInfo({
      haoFileManagerId: lib.id,
      tabPageSize: 12,
      needCovers: false
    }));
    if (res.code === 200) {
      selectedLibrary.value = {
        ...lib,
        ...res.data,
        columns: res.data.dirs || [],
        files: res.data.tabFiles || []
      };
      libraryFiles.value = res.data.tabFiles || [];
      showDetailDrawer.value = true;
    } else {
      message.error(res.msg || $t('filemanager.library.detailFailed'));
    }
  } catch (error: any) {
    message.error($t('filemanager.library.detailFailedWithReason', { reason: error.message }));
  }
};

// 管理栏目
const manageColumns = async (lib: any) => {
  selectedLibrary.value = lib;
  showColumnDialog.value = true;

  try {
    const res = await asLegacyEnvelope(libraryApi.libraryGetChildDirs({ haoFileManagerId: lib.id }));
    if (res.code === 200) {
      columnList.value = res.data?.rows || res.data || [];
    } else {
      message.error(res.msg || $t('filemanager.library.columnListFailed'));
    }
  } catch (error: any) {
    message.error($t('filemanager.library.columnListFailedWithReason', { reason: error.message }));
  }
};

const handleSaveColumn = guardSavingColumn(async () => {
  if (!columnForm.value.fileName) {
    message.warning($t('filemanager.library.enterColumnName'));
    return;
  }

  try {
    let res: LegacyEnvelope;
    if (editingColumn.value) {
      res = await asLegacyEnvelope(libraryApi.columnUpdate({
        columnId: editingColumn.value.id,
        columnName: columnForm.value.fileName
      }));
    } else {
      res = await asLegacyEnvelope(libraryApi.columnCreate({
        libraryId: selectedLibrary.value.id,
        columnName: columnForm.value.fileName
      }));
    }

    if (res.code === 200) {
      message.success(editingColumn.value ? $t('common.updateSuccess') : $t('filemanager.library.columnCreateSuccess'));
      showColumnCreate.value = false;
      columnForm.value = { fileName: '' };
      editingColumn.value = null;
      await manageColumns(selectedLibrary.value);
    } else {
      message.error(res.msg || $t('common.operateError'));
    }
  } catch (error: any) {
    message.error($t('filemanager.library.operateFailed', { reason: error.message }));
  }
});

const editColumn = (col: any) => {
  editingColumn.value = col;
  columnForm.value = { fileName: col.fileName };
  showColumnCreate.value = true;
};

const deleteColumn = async (col: any) => {
  dialog.warning({
    title: $t('common.tip'),
    content: $t('filemanager.library.deleteColumnConfirm', { name: col.fileName }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    // 20261104-chenweihua：互斥加在确认后的真正提交上（打开确认框本身不是写操作）
    onPositiveClick: guardDeletingColumn(async () => {
      try {
        const res = await asLegacyEnvelope(libraryApi.columnDelete({ columnId: col.id }));
        if (res.code === 200) {
          message.success($t('common.deleteSuccess'));
          await manageColumns(selectedLibrary.value);
        } else {
          message.error(res.msg || $t('common.deleteFailed'));
        }
      } catch (error: any) {
        message.error($t('filemanager.library.deleteFailedWithReason', { reason: error.message }));
      }
    })
  });
};

const handleCheckAll = async () => {
  // 20261104-chenweihua：请求层判重已删除，这里复用已有的 checking 做入口互斥；
  // checking 在 finally 复位，检查失败也不会把按钮永久卡在 loading。
  if (checking.value) return;
  checking.value = true;
  integrityResult.value = null;

  try {
    const res = await asLegacyEnvelope(libraryApi.integrityCheckAll());
    if (res.code === 200) {
      integrityResult.value = res.data;
    } else {
      message.error(res.msg || $t('filemanager.integrity.checkFailed'));
    }
  } catch (error: any) {
    message.error($t('filemanager.integrity.checkFailedWithReason', { reason: error.message }));
  } finally {
    checking.value = false;
  }
};

// 20261002-陈伟华：P2-8 修复——后端 checkFileIntegrityFull 返回结构为
// { totalCount, existingCount, missingCount, checkPath, existingFiles, missingFiles }，
// 缺失文件从 missingFiles（每项含 id）派生；删除接口参数对齐后端 { fileIds: number[] }。
const handleDeleteMissing = async () => {
  const missingIds = integrityResult.value?.missingFiles?.map((f: any) => f.id) ?? [];
  if (!missingIds.length) {
    return;
  }

  dialog.warning({
    title: $t('common.tip'),
    content: $t('filemanager.library.deleteMissingConfirm', { n: missingIds.length }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    // 20261104-chenweihua：同上，互斥只包住确认后真正发出的删除请求
    onPositiveClick: guardDeletingMissing(async () => {
      try {
        const res = await asLegacyEnvelope(libraryApi.integrityDeleteMissing({ fileIds: missingIds }));
        if (res.code === 200) {
          message.success($t('filemanager.library.deletedRecords', { n: res.data?.successCount ?? res.data }));
          await handleCheckAll();
        } else {
          message.error(res.msg || $t('common.deleteFailed'));
        }
      } catch (error: any) {
        message.error($t('filemanager.library.deleteFailedWithReason', { reason: error.message }));
      }
    })
  });
};

const handleCleanOrphaned = guardCleaningOrphaned(async () => {
  try {
    const res = await asLegacyEnvelope(libraryApi.integrityCleanOrphaned({ days: 30 }));
    if (res.code === 200) {
      message.success($t('filemanager.library.cleanedOrphaned', { n: res.data }));
    } else {
      message.error(res.msg || $t('filemanager.library.cleanFailed'));
    }
  } catch (error: any) {
    message.error($t('filemanager.library.cleanFailedWithReason', { reason: error.message }));
  }
});

// 文库文件上传
const handleBeforeUpload = (file: any) => {
  // 20261126-chenweihua：拦截可执行文件（NUpload 实参为 { file }，兼容取内层文件）
  if (!beforeUploadGuard(file?.file ?? file)) return false;
  uploading.value = true;
  uploadProgress.value = 0;
  return true;
};

const handleUploadProgress = ({ percent }: any) => {
  uploadProgress.value = Math.round(percent || 0);
};

const handleUploadSuccess = (response: any) => {
  uploading.value = false;
  uploadProgress.value = 100;
  if (response.code === 200) {
    message.success($t('filemanager.library.uploadSuccess'));
    if (selectedLibrary.value) {
      selectLibrary(selectedLibrary.value);
    }
  } else {
    message.error(response.msg || $t('filemanager.library.uploadFailed'));
  }
};

const handleUploadError = (error: any) => {
  uploading.value = false;
  message.error($t('filemanager.library.uploadFailedWithReason', { reason: error.message }));
};

// 文库文件搜索
const handleSearch = async () => {
  if (!searchKeyword.value.trim()) {
    message.warning($t('filemanager.library.enterSearchKeyword'));
    return;
  }
  if (!selectedLibrary.value?.id) {
    message.warning($t('filemanager.library.selectLibraryFirst'));
    return;
  }

  try {
    const res = await asLegacyEnvelope(libraryApi.librarySearchFiles({
      haoFileManagerId: selectedLibrary.value.id,
      fileName: searchKeyword.value
    }));
    if (res.code === 200) {
      searchResult.value = res.data?.rows || res.data || [];
      if (searchResult.value.length === 0) {
        message.info($t('filemanager.library.noMatch'));
      }
    } else {
      message.error(res.msg || $t('filemanager.library.searchFailed'));
    }
  } catch (error: any) {
    message.error($t('filemanager.library.searchFailedWithReason', { reason: error.message }));
  }
};

const handleSearchClear = () => {
  searchResult.value = [];
  searchKeyword.value = '';
};

// 文库文件预览 — 全站统一服务
const handlePreviewFile = (file: any) => {
  if (!file) return;
  // 20261113-chenweihua：Office 文档进编辑主区页（页签 + vue-router），其余类型仍走统一弹层
  if (
    openOfficeDocument({
      fileId: file.id,
      fileName: file.fileName || file.fileShowName,
      mode: 'view'
    })
  ) {
    return;
  }
  openFilePreview({
    fileId: file.id,
    fileName: file.fileName || file.fileShowName || $t('filemanager.fileType.file'),
    fileHref: file.fileHref || file.fileUrl || '',
    fileSize: file.fileSize ?? file.size ?? null
  });
};

// 文库文件下载
const handleDownloadFile = (file: any) => {
  libraryApi.libraryFileDownload(file.id);
  message.success($t('filemanager.library.downloading'));
};

// 文库文件删除
const handleDeleteFile = async (file: any) => {
  dialog.warning({
    title: $t('common.tip'),
    content: $t('filemanager.library.deleteFileConfirm', { name: file.fileName }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    // 20261104-chenweihua：互斥加在确认后的真正提交上（打开确认框本身不是写操作）
    onPositiveClick: guardDeletingFile(async () => {
      try {
        const res = await asLegacyEnvelope(libraryApi.libraryFileDelete({ fileIds: [file.id] }));
        if (res.code === 200) {
          message.success($t('common.deleteSuccess'));
          if (selectedLibrary.value) {
            selectLibrary(selectedLibrary.value);
          }
          if (searchResult.value.length > 0) {
            searchResult.value = searchResult.value.filter(f => f.id !== file.id);
          }
        } else {
          message.error(res.msg || $t('common.deleteFailed'));
        }
      } catch (error: any) {
        message.error($t('filemanager.library.deleteFailedWithReason', { reason: error.message }));
      }
    })
  });
};

// 文库权限设置
const showLibraryAuth = async (lib: any) => {
  selectedLibrary.value = lib;
  showLibraryAuthDialog.value = true;

  try {
    const res = await asLegacyEnvelope(libraryApi.libraryAuthList({ libraryId: lib.id }));
    if (res.code === 200) {
      libraryAuthList.value = res.data || [];
    } else {
      message.error(res.msg || $t('filemanager.library.authListFailed'));
    }
  } catch (error: any) {
    message.error($t('filemanager.library.authListFailedWithReason', { reason: error.message }));
  }
};

const handleAddLibraryAuth = guardAddingAuth(async () => {
  if (!selectedLibrary.value?.id) {
    message.warning($t('filemanager.library.selectLibraryFirst'));
    return;
  }
  if (!authForm.value.targetId) {
    message.warning($t('filemanager.library.enterTargetId'));
    return;
  }
  if (authForm.value.permissions.length === 0) {
    message.warning($t('filemanager.library.selectAtLeastOnePermission'));
    return;
  }

  try {
    const res = await asLegacyEnvelope(libraryApi.libraryAuthBatchGrant({
      libraryId: selectedLibrary.value.id,
      authTypes: [authForm.value.authType],
      targetIds: [String(authForm.value.targetId)],
      permissions: authForm.value.permissions,
      granted: true
    }));
    if (res.code === 200) {
      message.success($t('filemanager.library.authSetSuccess'));
      showAddAuthDialog.value = false;
      authForm.value = { authType: 'user', targetId: 0, permissions: [] };
      await showLibraryAuth(selectedLibrary.value);
    } else {
      message.error(res.msg || $t('filemanager.library.authSetFailed'));
    }
  } catch (error: any) {
    message.error($t('filemanager.library.authSetFailedWithReason', { reason: error.message }));
  }
});

const removeLibraryAuth = async (auth: any) => {
  dialog.warning({
    title: $t('common.tip'),
    content: $t('filemanager.library.removeAuthConfirm'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    // 20261104-chenweihua：互斥加在确认后的真正提交上（撤销授权同样是写操作）
    onPositiveClick: guardRemovingAuth(async () => {
      try {
        const res = await asLegacyEnvelope(libraryApi.libraryAuthBatchGrant({
          libraryId: selectedLibrary.value.id,
          authTypes: [auth.authType],
          targetIds: [auth.targetId],
          permissions: [auth.permission],
          granted: false
        }));
        if (res.code === 200) {
          message.success($t('filemanager.library.authRemoveSuccess'));
          await showLibraryAuth(selectedLibrary.value);
        } else {
          message.error(res.msg || $t('filemanager.library.authRemoveFailed'));
        }
      } catch (error: any) {
        message.error($t('filemanager.library.authRemoveFailedWithReason', { reason: error.message }));
      }
    })
  });
};

onMounted(() => {
  loadLibraryList();
});
</script>

<template>
  <div class="library-container">
    <!-- 工具栏 -->
    <div class="toolbar">
      <NButton type="primary" @click="showCreateDialog = true">{{ $t('filemanager.library.createLibrary') }}</NButton>
      <NButton @click="loadLibraryList">{{ $t('common.refresh') }}</NButton>
      <NButton @click="showIntegrityDialog = true">{{ $t('filemanager.integrity.title') }}</NButton>
    </div>

    <!-- 文库列表 -->
    <div class="library-grid">
      <NCard v-for="lib in libraryList" :key="lib.id" class="library-card" hoverable @click="selectLibrary(lib)">
        <template #header>
          <div class="card-header">
            <span>{{ lib.fileName }}</span>
            <NDropdown trigger="click" @select="(key: any) => handleDropdownSelect(key, lib)">
              <NButton quaternary circle size="small">
                <template #icon>
                  <NIcon aria-hidden="true"><MoreFilled /></NIcon>
                </template>
              </NButton>
              <template #dropdown>
                <NDropdownMenu>
                  <NDropdownItem key="edit">{{ $t('common.edit') }}</NDropdownItem>
                  <NDropdownItem key="manage">{{ $t('filemanager.library.manageColumns') }}</NDropdownItem>
                  <NDropdownItem key="auth">{{ $t('filemanager.library.permissionSetting') }}</NDropdownItem>
                  <NDropdownItem key="delete">{{ $t('common.delete') }}</NDropdownItem>
                </NDropdownMenu>
              </template>
            </NDropdown>
          </div>
        </template>
        <div class="card-body">
          <p class="description">{{ lib.description || $t('filemanager.library.noDescription') }}</p>
          <div class="stats">
            <span>
              <NIcon aria-hidden="true"><Folder /></NIcon>
              {{ $t('filemanager.library.fileCount', { n: lib.fileCount || 0 }) }}
            </span>
            <span>
              <NIcon aria-hidden="true"><Document /></NIcon>
              {{ $t('filemanager.library.columnCount', { n: lib.columnCount || 0 }) }}
            </span>
          </div>
        </div>
      </NCard>

      <!-- 创建文库卡片 -->
      <NCard class="library-card add-card" hoverable @click="showCreateDialog = true">
        <div class="add-content">
          <NIcon aria-hidden="true"><Plus /></NIcon>
          <span>{{ $t('filemanager.library.createLibrary') }}</span>
        </div>
      </NCard>
    </div>

    <!-- 创建/编辑文库对话框 -->
    <NModal
      v-model:show="showCreateDialog"
      preset="dialog"
      :title="editingLibrary ? $t('filemanager.library.editLibrary') : $t('filemanager.library.createLibrary')"
    >
      <NForm :model="libraryForm" label-placement="left" label-width="100px">
        <NFormItem :label="$t('filemanager.library.libraryName')">
          <NInput
            v-model:value="libraryForm.fileName"
            :placeholder="$t('filemanager.library.libraryNamePlaceholder')"
          />
        </NFormItem>
        <NFormItem :label="$t('filemanager.library.description')">
          <NInput
            v-model:value="libraryForm.description"
            type="textarea"
            :autosize="{ minRows: 3, maxRows: 5 }"
            :placeholder="$t('filemanager.library.descriptionPlaceholder')"
          />
        </NFormItem>
      </NForm>
      <template #action>
        <NButton @click="showCreateDialog = false">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="savingLibrarySubmitting" @click="handleSaveLibrary">
          {{ $t('common.confirm') }}
        </NButton>
      </template>
    </NModal>

    <!-- 栏目管理对话框 -->
    <NModal
      v-model:show="showColumnDialog"
      preset="dialog"
      :title="$t('filemanager.library.manageColumns')"
      style="width: 700px"
    >
      <div class="column-toolbar">
        <NButton type="primary" @click="showColumnCreate = true">{{ $t('filemanager.library.createColumn') }}</NButton>
      </div>
      <NDataTable :columns="columnTableColumns" :data="columnList" :bordered="true" />

      <!-- 创建/编辑栏目对话框 -->
      <NModal
        v-model:show="showColumnCreate"
        preset="dialog"
        :title="editingColumn ? $t('filemanager.library.editColumn') : $t('filemanager.library.createColumn')"
        style="width: 400px"
      >
        <NForm :model="columnForm" label-placement="left" label-width="80px">
          <NFormItem :label="$t('filemanager.library.columnName')">
            <NInput
              v-model:value="columnForm.fileName"
              :placeholder="$t('filemanager.library.columnNamePlaceholder')"
            />
          </NFormItem>
        </NForm>
        <template #action>
          <NButton @click="showColumnCreate = false">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" :loading="savingColumnSubmitting" @click="handleSaveColumn">
            {{ $t('common.confirm') }}
          </NButton>
        </template>
      </NModal>
    </NModal>

    <!-- 文库权限设置对话框 -->
    <NModal
      v-model:show="showLibraryAuthDialog"
      preset="dialog"
      :title="$t('filemanager.library.libraryPermissionSetting')"
      style="width: 700px"
    >
      <div class="auth-toolbar">
        <NButton type="primary" @click="showAddAuthDialog = true">
          {{ $t('filemanager.library.addPermission') }}
        </NButton>
      </div>
      <NDataTable :columns="authTableColumns" :data="libraryAuthList" :bordered="true" />
      <template #action>
        <NButton @click="showLibraryAuthDialog = false">{{ $t('common.close') }}</NButton>
      </template>
    </NModal>

    <!-- 添加权限对话框 -->
    <NModal
      v-model:show="showAddAuthDialog"
      preset="dialog"
      :title="$t('filemanager.library.addPermission')"
      style="width: 500px"
    >
      <NForm :model="authForm" label-placement="left" label-width="100px">
        <NFormItem :label="$t('filemanager.library.authType')">
          <NSelect v-model:value="authForm.authType" :options="authTypeOptions" :placeholder="$t('common.select')" />
        </NFormItem>
        <NFormItem :label="$t('filemanager.library.targetId')">
          <NInputNumber
            v-model:value="authForm.targetId"
            :placeholder="$t('filemanager.library.targetIdPlaceholder')"
            style="width: 100%"
          />
        </NFormItem>
        <NFormItem :label="$t('filemanager.library.permission')">
          <NCheckboxGroup v-model:value="authForm.permissions">
            <NCheckbox value="read">{{ $t('filemanager.library.permRead') }}</NCheckbox>
            <NCheckbox value="write">{{ $t('filemanager.library.permWrite') }}</NCheckbox>
            <NCheckbox value="delete">{{ $t('filemanager.library.permDelete') }}</NCheckbox>
            <NCheckbox value="share">{{ $t('filemanager.library.permShare') }}</NCheckbox>
          </NCheckboxGroup>
        </NFormItem>
      </NForm>
      <template #action>
        <NButton @click="showAddAuthDialog = false">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="addingAuthSubmitting" @click="handleAddLibraryAuth">
          {{ $t('common.confirm') }}
        </NButton>
      </template>
    </NModal>

    <!-- 文件完整性检查对话框 -->
    <NModal
      v-model:show="showIntegrityDialog"
      preset="dialog"
      :title="$t('filemanager.integrity.title')"
      style="width: 600px"
    >
      <div class="integrity-toolbar">
        <NButton type="primary" :loading="checking" @click="handleCheckAll">
          {{ $t('filemanager.integrity.checkAllFiles') }}
        </NButton>
        <NButton :loading="cleaningOrphanedSubmitting" @click="handleCleanOrphaned">
          {{ $t('filemanager.integrity.cleanOrphaned') }}
        </NButton>
      </div>

      <!--
  20261002-陈伟华：P2-8 修复——展示字段对齐后端返回结构
           { totalCount, existingCount, missingCount, checkPath, existingFiles, missingFiles }；
           missingFiles 每项含 id/fileName/fileSize/createDate/lastModified，列表直接展示文件名。
-->
      <div v-if="integrityResult" class="integrity-result">
        <NAlert
          type="info"
          :title="
            $t('filemanager.integrity.checkPathSummary', {
              path: integrityResult.checkPath || '/',
              n: integrityResult.missingCount ?? 0
            })
          "
          :closable="false"
        />
        <NDescriptions :column="3" bordered class="result-stats">
          <NDescriptionsItem :label="$t('filemanager.integrity.totalFiles')">
            {{ integrityResult.totalCount }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('filemanager.integrity.existingFiles')">
            {{ integrityResult.existingCount }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('filemanager.integrity.missingFiles')">
            {{ integrityResult.missingCount }}
          </NDescriptionsItem>
        </NDescriptions>

        <div v-if="integrityResult.missingFiles?.length > 0" class="missing-files">
          <h4>{{ $t('filemanager.integrity.missingFilesList') }}</h4>
          <NButton type="error" size="small" :loading="deletingMissingSubmitting" @click="handleDeleteMissing">
            {{ $t('filemanager.integrity.batchDeleteRecords') }}
          </NButton>
          <ul>
            <li v-for="f in integrityResult.missingFiles" :key="f.id">
              {{ f.fileName || $t('filemanager.integrity.fileIdLabel', { id: f.id }) }}
            </li>
          </ul>
        </div>
      </div>

      <div v-if="checking" class="checking">
        <NIcon class="is-loading" aria-hidden="true"><Loading /></NIcon>
        <span>{{ $t('filemanager.integrity.checking') }}</span>
      </div>
    </NModal>

    <!-- 文库详情抽屉 -->
    <NDrawer v-model:show="showDetailDrawer" :title="selectedLibrary?.fileName" :width="drawerWidth">
      <NDrawerContent>
        <div class="library-detail">
          <div class="detail-header">
            <span>{{ $t('filemanager.integrity.fileCountLabel', { n: selectedLibrary?.fileCount || 0 }) }}</span>
            <span>{{ $t('filemanager.integrity.columnCountLabel', { n: selectedLibrary?.columnCount || 0 }) }}</span>
            <span style="margin-left: auto">
              <!-- 搜索框 -->
              <NInput
                v-model:value="searchKeyword"
                :placeholder="$t('filemanager.library.searchFileNamePlaceholder')"
                style="width: 200px; margin-right: 10px"
                clearable
                @clear="handleSearchClear"
                @keyup.enter="handleSearch"
              >
                <template #suffix>
                  <NButton quaternary size="small" @click="handleSearch">
                    <template #icon>
                      <NIcon aria-hidden="true"><Search /></NIcon>
                    </template>
                  </NButton>
                </template>
              </NInput>
            </span>
          </div>

          <!-- 文件上传区域 -->
          <div class="upload-section">
            <h4>{{ $t('filemanager.library.fileUpload') }}</h4>
            <div class="upload-controls">
              <NSelect
                v-model:value="uploadColumnId"
                :options="columnSelectOptions"
                :placeholder="$t('filemanager.library.selectColumnPlaceholder')"
                clearable
                style="width: 200px; margin-right: 10px"
              />
              <NUpload
                ref="uploadRef"
                class="library-uploader"
                drag
                :action="uploadUrl"
                :data="getUploadData()"
                :on-success="handleUploadSuccess"
                :on-error="handleUploadError"
                :on-progress="handleUploadProgress"
                :before-upload="handleBeforeUpload"
                multiple
                :show-file-list="false"
              >
                <NIcon class="upload-icon" aria-hidden="true"><UploadFilled /></NIcon>
                <div class="upload-text">
                  {{ $t('filemanager.library.dropFileHere') }}
                  <em>{{ $t('filemanager.library.clickToUpload') }}</em>
                </div>
              </NUpload>
              <div v-if="uploading" class="upload-progress">
                <NProgress
                  type="line"
                  :percentage="uploadProgress"
                  :status="uploadProgress === 100 ? 'success' : 'default'"
                />
              </div>
            </div>
          </div>

          <!-- 栏目列表 -->
          <div v-if="selectedLibrary?.columns?.length > 0" class="columns-section">
            <h4>{{ $t('filemanager.library.columns') }}</h4>
            <div class="column-chips">
              <NTag
                v-for="col in selectedLibrary.columns"
                :key="col.id"
                closable
                class="column-tag"
                @close="deleteColumn(col)"
              >
                {{ col.fileName }}
              </NTag>
            </div>
          </div>

          <!-- 搜索结果列表 -->
          <div v-if="searchResult.length > 0" class="search-result-section">
            <h4>{{ $t('filemanager.library.searchResults') }}</h4>
            <NDataTable :columns="fileTableColumns" :data="searchResult" :bordered="true" />
          </div>

          <!-- 文件列表 -->
          <div v-if="libraryFiles.length > 0" class="files-section">
            <h4>{{ $t('filemanager.library.fileList') }}</h4>
            <NDataTable :columns="fileTableColumns" :data="libraryFiles" :bordered="true" />
          </div>

          <!-- 空状态 -->
          <NEmpty
            v-if="libraryFiles.length === 0 && searchResult.length === 0"
            :description="$t('filemanager.library.noFiles')"
          />
        </div>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.library-container {
  padding: 20px;
}

.toolbar {
  margin-bottom: 20px;
}

.toolbar .n-button {
  margin-right: 10px;
}

.library-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 20px;
}

.library-card {
  cursor: pointer;
  transition: transform 0.2s;
}

.library-card:hover {
  transform: translateY(-5px);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-body .description {
  color: var(--fm-text-3);
  font-size: 14px;
  margin-bottom: 10px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-body .stats {
  display: flex;
  gap: 15px;
  font-size: 14px;
  color: var(--fm-text-2);
}

.card-body .stats span {
  display: flex;
  align-items: center;
  gap: 5px;
}

.add-card {
  border: 2px dashed var(--fm-line-dashed);
  background: var(--hover-bg-color);
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 150px;
}

.add-card:hover {
  border-color: var(--fm-primary);
}

.add-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: var(--fm-text-3);
  font-size: 14px;
}

.add-content .n-icon {
  font-size: 32px;
}

.column-toolbar,
.integrity-toolbar {
  margin-bottom: 20px;
}

.integrity-result {
  margin-top: 20px;
}

.result-stats {
  margin-top: 15px;
}

.missing-files {
  margin-top: 20px;
}

.missing-files h4 {
  margin-bottom: 10px;
}

.missing-files ul {
  margin-top: 10px;
  padding-left: 20px;
  max-height: 200px;
  overflow-y: auto;
}

.checking {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 40px;
  color: var(--fm-primary);
}

.library-detail .detail-header {
  display: flex;
  gap: 30px;
  margin-bottom: 20px;
  padding: 15px;
  background: var(--surface-bg-color);
  border-radius: 4px;
}

.columns-section,
.files-section {
  margin-top: 20px;
}

.columns-section h4,
.files-section h4 {
  margin-bottom: 15px;
}

.column-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.upload-section {
  margin-top: 20px;
  padding: 15px;
  background: var(--surface-bg-color);
  border-radius: 4px;
}

.upload-section h4 {
  margin-bottom: 15px;
}

.upload-controls {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.library-uploader {
  width: 100%;
}

.upload-icon {
  font-size: 48px;
  color: var(--fm-primary);
  margin-bottom: 10px;
}

.upload-text {
  color: var(--fm-text-2);
  font-size: 14px;
}

.upload-text em {
  color: var(--fm-primary);
  font-style: normal;
}

.upload-progress {
  margin-top: 10px;
}

.search-result-section {
  margin-top: 20px;
}

.search-result-section h4 {
  margin-bottom: 15px;
}

.auth-toolbar {
  margin-bottom: 15px;
}

.preview-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 400px;
}

.preview-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: var(--fm-primary);
}

.preview-unsupported {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 15px;
  color: var(--fm-text-3);
}

.preview-unsupported .n-icon {
  color: var(--fm-text-5);
}

.column-tag {
  cursor: pointer;
}

.column-tag:hover {
  opacity: 0.8;
}

.is-loading {
  animation: loading 1s linear infinite;
}

@keyframes loading {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
