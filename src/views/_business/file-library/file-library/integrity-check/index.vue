<script setup lang="ts">
import { computed, h, onMounted, ref, shallowRef } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCol,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputGroup,
  NModal,
  NPagination,
  NProgress,
  NScrollbar,
  NSpace,
  NSpin,
  NStatistic,
  NTag,
  NText,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useLoading } from '@sa/hooks';
import { request } from '@/service/request';
import {
  fetchBatchDeleteMissingFiles,
  fetchCheckFileIntegrity,
  fetchForceRebuildHistoricalData,
  fetchRebuildHistoricalData,
  fetchRebuildHistoricalDataByFileId,
  fetchRegenerateFile,
  fetchResetFlowRebuiltSet
} from '@/service/api/file-library';
import type { FileIntegrityFile, FileIntegrityResult } from '@/service/api/file-library';
// 20261025-chenweihua：Excel 预览改走全站统一入口（原 window.open('/file/pdfDetail?...') 是死链）。
import { openFilePreview } from '@/components/file-viewer';
import { $t } from '@/locales';

defineOptions({
  name: 'FileIntegrityCheck'
});

const message = useMessage();
const dialog = useDialog();

interface FolderItem {
  id: string | number;
  fileShowName: string;
  fileHref: string;
  fileType: string;
  children?: FolderItem[];
}

// 文件夹选择相关
const folderSelectorVisible = ref(false);
const folderLoading = ref(false);
const selectedFolderId = ref<string | number | null>(null);
const selectedFolderName = ref('');
const selectedPath = ref('');
const selectedFolderItem = ref<FolderItem | null>(null);
const folderList = ref<FolderItem[]>([]);
const folderParents = ref<FolderItem[]>([]);

// 检查结果
const checkResults = ref<FileIntegrityResult | null>(null);
const isChecking = ref(false);

// 进度相关
const progressVisible = ref(false);
const progressTotal = ref(0);
const progressCurrent = ref(0);
const progressSuccess = ref(0);
const progressFail = ref(0);
const isProcessing = ref(false);
const currentFileName = ref('');
const fileStatusItems = ref<Array<{ id: string | number; fileName: string; status: string; message: string }>>([]);

// 选中项
const selectedMissingKeys = ref<(string | number)[]>([]);
const selectedExistingKeys = ref<(string | number)[]>([]);

// 分页
const missingPage = ref(1);
const existingPage = ref(1);
const pageSize = 10;

const progressPercent = computed(() => {
  if (progressTotal.value === 0) return 0;
  return Math.round((progressCurrent.value / progressTotal.value) * 100);
});

const progressStatus = computed(() => {
  if (isProcessing.value) return 'active';
  if (progressFail.value > 0 && progressSuccess.value === 0) return 'exception';
  return 'success';
});

// 渲染可重建单元格
function renderCanRegenerate(row: FileIntegrityFile) {
  return h(
    NTag,
    {
      size: 'small',
      type: row.canRegenerate ? 'success' : 'default'
    },
    () => (row.canRegenerate ? '是' : '否')
  );
}

// 渲染缺失文件操作单元格
function renderMissingActions(row: FileIntegrityFile) {
  const buttons = [
    h(
      NButton,
      {
        size: 'small',
        type: 'error',
        onClick: () => handleDeleteFile(row.id)
      },
      () => '删除'
    )
  ];

  if (row.canRegenerate) {
    buttons.push(
      h(
        NButton,
        {
          size: 'small',
          type: 'primary',
          onClick: () => handleRegenerateFile(row.id)
        },
        () => '重新生成'
      )
    );
  }

  return h(NSpace, { justify: 'center', size: 'small' }, () => buttons);
}

// 渲染存在文件操作单元格
function renderExistingActions(row: FileIntegrityFile) {
  const buttons = [];

  if (isExcelFile(row.fileName)) {
    buttons.push(
      h(
        NButton,
        {
          size: 'small',
          type: 'primary',
          onClick: () => handleViewExcelFile(row)
        },
        () => '查看'
      )
    );
  }

  buttons.push(
    h(
      NButton,
      {
        size: 'small',
        onClick: () => handleDownloadFile(row)
      },
      () => '下载'
    )
  );

  return h(NSpace, { justify: 'center', size: 'small' }, () => buttons);
}

// 表格列定义
const missingColumns: DataTableColumns<FileIntegrityFile> = [
  {
    title: '文件名',
    key: 'fileName',
    width: 300,
    ellipsis: { tooltip: true }
  },
  {
    title: '所在路径',
    key: 'parentPath',
    ellipsis: { tooltip: true }
  },
  {
    title: '创建时间',
    key: 'createDate',
    width: 170,
    render: row => formatDateTime(row.createDate)
  },
  {
    title: '可重建',
    key: 'canRegenerate',
    width: 80,
    align: 'center',
    render: renderCanRegenerate
  },
  {
    title: $t('common.action'),
    key: 'actions',
    width: 150,
    align: 'center',
    render: renderMissingActions
  }
];

const existingColumns: DataTableColumns<FileIntegrityFile> = [
  {
    title: '文件名',
    key: 'fileName',
    width: 300,
    ellipsis: { tooltip: true }
  },
  {
    title: '所在路径',
    key: 'parentPath',
    ellipsis: { tooltip: true }
  },
  {
    title: '文件大小',
    key: 'fileSize',
    width: 100,
    render: row => formatFileSize(row.fileSize)
  },
  {
    title: '最后修改时间',
    key: 'lastModified',
    width: 170,
    render: row => formatDateTime(row.lastModified)
  },
  {
    title: $t('common.action'),
    key: 'actions',
    width: 180,
    align: 'center',
    render: renderExistingActions
  }
];

function formatFileSize(bytes: number): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Number.parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`;
}

function formatDateTime(dateStr: string): string {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  } catch {
    return dateStr;
  }
}

async function handleCheckIntegrity() {
  isChecking.value = true;
  selectedMissingKeys.value = [];
  selectedExistingKeys.value = [];
  missingPage.value = 1;
  existingPage.value = 1;

  try {
    const { data, error } = await fetchCheckFileIntegrity({
      parentPath: selectedPath.value || undefined
    });

    if (error) {
      message.error('检查失败');
      return;
    }

    checkResults.value = data || null;
    if (data) {
      if (data.totalCount === 0) {
        message.warning('该目录下没有找到文件记录');
      } else {
        message.success(
          `检查完成！总文件: ${data.totalCount}, 存在: ${data.existingCount}, 缺失: ${data.missingCount}`
        );
      }
    }
  } finally {
    isChecking.value = false;
  }
}

function handleOpenFolderSelector() {
  folderSelectorVisible.value = true;
  loadRootFolders();
}

function handleCloseFolderSelector() {
  folderSelectorVisible.value = false;
}

function handleConfirmFolderSelection() {
  if (selectedFolderItem.value) {
    selectedPath.value = selectedFolderItem.value.fileHref;
    if (selectedPath.value && !selectedPath.value.endsWith('/')) {
      selectedPath.value += '/';
    }
    selectedFolderName.value = selectedFolderItem.value.fileShowName;
  } else if (folderParents.value.length > 0) {
    const currentFolder = folderParents.value[folderParents.value.length - 1];
    selectedPath.value = currentFolder.fileHref;
    if (selectedPath.value && !selectedPath.value.endsWith('/')) {
      selectedPath.value += '/';
    }
    selectedFolderName.value = currentFolder.fileShowName;
  } else {
    selectedPath.value = '';
    selectedFolderName.value = '全部文件';
  }
  folderSelectorVisible.value = false;
  message.success(`已选择: ${selectedFolderName.value || '全部文件'}`);
}

function handleClearSelection() {
  selectedPath.value = '';
  selectedFolderName.value = '';
  selectedFolderId.value = null;
}

function handleSelectAllMissing() {
  if (checkResults.value?.missingFiles) {
    selectedMissingKeys.value = checkResults.value.missingFiles.map(f => f.id);
  }
}

function handleUnselectAllMissing() {
  selectedMissingKeys.value = [];
}

function handleSelectAllExisting() {
  if (checkResults.value?.existingFiles) {
    selectedExistingKeys.value = checkResults.value.existingFiles.map(f => f.id);
  }
}

function handleUnselectAllExisting() {
  selectedExistingKeys.value = [];
}

// 批量删除
async function handleBatchDelete() {
  if (selectedMissingKeys.value.length === 0) {
    message.warning('请先选择要删除的文件记录');
    return;
  }

  dialog.warning({
    title: '确认删除',
    content: `确定要删除 ${selectedMissingKeys.value.length} 个文件记录吗？此操作不可恢复！`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      await doBatchDelete();
    }
  });
}

async function doBatchDelete() {
  resetProgress();
  const selectedFiles = checkResults.value?.missingFiles.filter(f => selectedMissingKeys.value.includes(f.id)) || [];
  progressTotal.value = selectedFiles.length;

  if (progressTotal.value === 0) return;

  progressVisible.value = true;
  isProcessing.value = true;
  initFileStatusItems(selectedFiles);

  for (let i = 0; i < selectedFiles.length; i++) {
    const file = selectedFiles[i];
    currentFileName.value = file.fileName;
    progressCurrent.value = i + 1;
    updateFileStatus(i, 'processing');

    try {
      const { error } = await fetchBatchDeleteMissingFiles([file.id]);
      if (error) {
        progressFail.value++;
        updateFileStatus(i, 'error', '删除失败');
      } else {
        progressSuccess.value++;
        updateFileStatus(i, 'success');
      }
    } catch {
      progressFail.value++;
      updateFileStatus(i, 'error', '请求失败');
    }

    await sleep(50);
  }

  isProcessing.value = false;
  currentFileName.value = '';
  selectedMissingKeys.value = [];
}

// 批量重新生成
async function handleBatchRegenerate() {
  if (selectedMissingKeys.value.length === 0) {
    message.warning('请先选择要重新生成的文件');
    return;
  }

  dialog.info({
    title: '确认重新生成',
    content: `确定要重新生成 ${selectedMissingKeys.value.length} 个文件吗？`,
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: async () => {
      await doBatchRegenerate();
    }
  });
}

async function doBatchRegenerate() {
  resetProgress();
  const selectedFiles = checkResults.value?.missingFiles.filter(f => selectedMissingKeys.value.includes(f.id)) || [];
  progressTotal.value = selectedFiles.length;

  if (progressTotal.value === 0) return;

  progressVisible.value = true;
  isProcessing.value = true;
  initFileStatusItems(selectedFiles);

  for (let i = 0; i < selectedFiles.length; i++) {
    const file = selectedFiles[i];
    currentFileName.value = file.fileName;
    progressCurrent.value = i + 1;
    updateFileStatus(i, 'processing');

    try {
      const { error } = await fetchRegenerateFile(file.id);
      if (error) {
        progressFail.value++;
        updateFileStatus(i, 'error', '生成失败');
      } else {
        progressSuccess.value++;
        updateFileStatus(i, 'success');
      }
    } catch {
      progressFail.value++;
      updateFileStatus(i, 'error', '请求失败');
    }

    await sleep(100);
  }

  isProcessing.value = false;
  currentFileName.value = '';
  selectedMissingKeys.value = [];
}

// 批量重建历史数据
async function handleBatchRebuildHistorical() {
  if (selectedMissingKeys.value.length === 0) {
    message.warning('请先选择要重建历史数据的文件');
    return;
  }

  dialog.info({
    title: '确认重建历史数据',
    content: `确定要重建 ${selectedMissingKeys.value.length} 个文件的历史数据吗？`,
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: async () => {
      await doBatchRebuildHistorical();
    }
  });
}

async function doBatchRebuildHistorical() {
  resetProgress();
  const selectedFiles = checkResults.value?.missingFiles.filter(f => selectedMissingKeys.value.includes(f.id)) || [];
  progressTotal.value = selectedFiles.length;

  if (progressTotal.value === 0) return;

  progressVisible.value = true;
  isProcessing.value = true;
  initFileStatusItems(selectedFiles);

  for (let i = 0; i < selectedFiles.length; i++) {
    const file = selectedFiles[i];
    currentFileName.value = file.fileName;
    progressCurrent.value = i + 1;
    updateFileStatus(i, 'processing');

    try {
      const { data, error } = await fetchRebuildHistoricalData(file.id);
      if (error) {
        progressFail.value++;
        updateFileStatus(i, 'error', '重建失败');
      } else {
        progressSuccess.value++;
        updateFileStatus(i, 'success', `成功 ${data?.successCount || 0} 条`);
      }
    } catch {
      progressFail.value++;
      updateFileStatus(i, 'error', '请求失败');
    }

    await sleep(100);
  }

  isProcessing.value = false;
  currentFileName.value = '';
  selectedMissingKeys.value = [];
}

// 强制批量重建历史数据
async function handleBatchForceRebuildHistorical() {
  if (selectedMissingKeys.value.length === 0) {
    message.warning('请先选择要强制重建历史数据的文件');
    return;
  }

  dialog.warning({
    title: '确认强制重建历史数据',
    content: `确定要强制重建 ${selectedMissingKeys.value.length} 个文件的历史数据吗？这将覆盖现有文件中的所有数据！`,
    positiveText: '确认强制重建',
    negativeText: '取消',
    onPositiveClick: async () => {
      await doBatchForceRebuildHistorical();
    }
  });
}

async function doBatchForceRebuildHistorical() {
  resetProgress();
  const selectedFiles = checkResults.value?.missingFiles.filter(f => selectedMissingKeys.value.includes(f.id)) || [];
  progressTotal.value = selectedFiles.length;

  if (progressTotal.value === 0) return;

  progressVisible.value = true;
  isProcessing.value = true;
  initFileStatusItems(selectedFiles);

  for (let i = 0; i < selectedFiles.length; i++) {
    const file = selectedFiles[i];
    currentFileName.value = file.fileName;
    progressCurrent.value = i + 1;
    updateFileStatus(i, 'processing');

    try {
      const isExcel = file.fileName.toLowerCase().endsWith('.xlsx') || file.fileName.toLowerCase().endsWith('.xls');
      if (!isExcel) {
        progressSuccess.value++;
        updateFileStatus(i, 'success', '非Excel文件，已跳过');
        continue;
      }

      const { data, error } = await fetchForceRebuildHistoricalData({
        fileId: file.id,
        origUrl: file.fileName
      });
      if (error) {
        progressFail.value++;
        updateFileStatus(i, 'error', '重建失败');
      } else {
        progressSuccess.value++;
        updateFileStatus(i, 'success', `成功 ${data?.successCount || 0} 条`);
      }
    } catch {
      progressFail.value++;
      updateFileStatus(i, 'error', '请求失败');
    }

    await sleep(100);
  }

  isProcessing.value = false;
  currentFileName.value = '';
  selectedMissingKeys.value = [];
}

// 单个删除
async function handleDeleteFile(fileId: string | number) {
  dialog.warning({
    title: '确认删除',
    content: '确定要删除这个文件记录吗？此操作不可恢复！',
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const { error } = await fetchBatchDeleteMissingFiles([fileId]);
        if (error) {
          message.error('删除失败');
          return;
        }
        message.success('文件记录删除成功');
        await handleCheckIntegrity();
      } catch {
        message.error('请求失败');
      }
    }
  });
}

// 单个重新生成
async function handleRegenerateFile(fileId: string | number) {
  dialog.info({
    title: '确认重新生成',
    content: '确定要重新生成这个文件吗？',
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const { error } = await fetchRegenerateFile(fileId);
        if (error) {
          message.error('重新生成失败');
          return;
        }
        message.success('文件重新生成成功');
        await handleCheckIntegrity();
      } catch {
        message.error('请求失败');
      }
    }
  });
}

// 下载文件
function handleDownloadFile(file: FileIntegrityFile) {
  if (!file.fileHref) {
    message.error('文件路径不存在');
    return;
  }
  const url = `/api/fe/file_manager/download?path=${encodeURIComponent(file.fileHref)}`;
  window.open(url, '_blank');
  message.success(`开始下载: ${file.fileName}`);
}

// 工具方法
function resetProgress() {
  progressTotal.value = 0;
  progressCurrent.value = 0;
  progressSuccess.value = 0;
  progressFail.value = 0;
  currentFileName.value = '';
  fileStatusItems.value = [];
}

function initFileStatusItems(files: FileIntegrityFile[]) {
  fileStatusItems.value = files.map(f => ({
    id: f.id,
    fileName: f.fileName,
    status: 'pending',
    message: ''
  }));
}

function updateFileStatus(index: number, status: string, message = '') {
  if (fileStatusItems.value[index]) {
    fileStatusItems.value[index].status = status;
    fileStatusItems.value[index].message = message;
  }
}

function closeProgressModal() {
  progressVisible.value = false;
  handleCheckIntegrity();
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ✅ 20260604-已对齐：存在文件批量强制重建历史数据
async function handleBatchForceRebuildExisting() {
  if (selectedExistingKeys.value.length === 0) {
    message.warning('请先选择要强制重建历史数据的文件');
    return;
  }

  const selectedFiles = checkResults.value?.existingFiles?.filter(f => selectedExistingKeys.value.includes(f.id)) || [];

  dialog.warning({
    title: '强制批量重建历史数据（存在文件）',
    content: `确定要强制重建 ${selectedFiles.length} 个文件的历史数据吗？这将覆盖现有文件中的所有数据！`,
    positiveText: '确认强制重建',
    negativeText: '取消',
    onPositiveClick: async () => {
      await doForceRebuildExistingFiles(selectedFiles);
    }
  });
}

async function doForceRebuildExistingFiles(selectedFiles: FileIntegrityFile[]) {
  resetProgress();
  progressTotal.value = selectedFiles.length;

  if (progressTotal.value === 0) return;

  progressVisible.value = true;
  isProcessing.value = true;
  initFileStatusItems(selectedFiles);

  // 重置流程重建记录
  try {
    await fetchResetFlowRebuiltSet();
  } catch {
    // ignore
  }

  const flowRebuiltSet = new Set<string>();

  for (let i = 0; i < selectedFiles.length; i++) {
    const file = selectedFiles[i];
    currentFileName.value = file.fileName;
    progressCurrent.value = i + 1;
    updateFileStatus(i, 'processing');

    try {
      const isExcel = file.fileName.toLowerCase().endsWith('.xlsx') || file.fileName.toLowerCase().endsWith('.xls');
      if (!isExcel) {
        progressSuccess.value++;
        updateFileStatus(i, 'success', '非Excel文件，已跳过');
        continue;
      }

      // 从文件名提取流程名称
      const processName = extractProcessNameFromFileName(file.fileName);
      if (!processName) {
        progressSuccess.value++;
        updateFileStatus(i, 'success', '无法识别流程名称，已跳过');
        continue;
      }

      // 检查该流程是否已经重建过
      if (flowRebuiltSet.has(processName)) {
        progressSuccess.value++;
        updateFileStatus(i, 'success', '流程已重建');
        continue;
      }

      const { data, error } = await fetchRebuildHistoricalDataByFileId(file.id);
      if (error) {
        progressFail.value++;
        updateFileStatus(i, 'error', '重建失败');
      } else {
        flowRebuiltSet.add(processName);
        progressSuccess.value++;
        updateFileStatus(i, 'success', `成功 ${data?.successCount || 0} 条`);
      }
    } catch {
      progressFail.value++;
      updateFileStatus(i, 'error', '请求失败');
    }

    await sleep(100);
  }

  isProcessing.value = false;
  currentFileName.value = '';
  selectedExistingKeys.value = [];
}

// ✅ 20260604-已对齐：从文件名提取流程名称
function extractProcessNameFromFileName(fileName: string): string | null {
  if (!fileName) return null;

  let name = fileName;
  if (name.toLowerCase().endsWith('.xlsx')) {
    name = name.substring(0, name.length - 5);
  } else if (name.toLowerCase().endsWith('.xls')) {
    name = name.substring(0, name.length - 4);
  }

  if (name.startsWith('第') && name.includes('版')) {
    const versionEnd = name.indexOf('版');
    if (versionEnd > 0 && versionEnd < name.length - 1) {
      const afterVersion = name.substring(versionEnd + 1);

      if (afterVersion.endsWith('总表')) {
        return afterVersion.substring(0, afterVersion.length - 2);
      }

      const monthMatch = afterVersion.match(/^(.+?)\d{4}年\d{1,2}月$/);
      if (monthMatch && monthMatch[1]) {
        return monthMatch[1];
      }

      return afterVersion;
    }
  }

  return null;
}

// ✅ 20260604-已对齐：判断是否是Excel文件
function isExcelFile(fileName?: string): boolean {
  if (!fileName) return false;
  const ext = fileName.toLowerCase();
  return ext.endsWith('.xls') || ext.endsWith('.xlsx') || ext.endsWith('.et');
}

// ✅ 20260604-已对齐：查看Excel文件
// 20261025-chenweihua：改走全站统一预览入口。
// 【为什么】原实现 window.open('/file/pdfDetail?fileId=..&type=excel') 指向一个
//   **并不存在的路由与组件**（路由表里只有 /file/file/preview，pdfDetail.vue 没有这个文件），
//   点下去只会得到一个 404 页面 —— 是个既有死链。
//   改走统一入口后：OnlyOffice 可用就由 DS 打开（能协同、能编辑），
//   不可用则自动回落到 open-file-viewer / Flyfish / kk 那一串原有通道。
function handleViewExcelFile(file: FileIntegrityFile) {
  if (!isExcelFile(file.fileName)) {
    message.warning('该文件不是Excel文件');
    return;
  }
  openFilePreview({
    fileId: file.id,
    fileName: file.fileName || 'Excel',
    fileHref: file.fileHref || '',
    fileSize: file.fileSize
  });
}

// 分页处理
function handleMissingPageChange(page: number) {
  missingPage.value = page;
}

function handleExistingPageChange(page: number) {
  existingPage.value = page;
}

// 获取分页后的数据
const paginatedMissingFiles = computed(() => {
  if (!checkResults.value?.missingFiles) return [];
  const start = (missingPage.value - 1) * pageSize;
  return checkResults.value.missingFiles.slice(start, start + pageSize);
});

const paginatedExistingFiles = computed(() => {
  if (!checkResults.value?.existingFiles) return [];
  const start = (existingPage.value - 1) * pageSize;
  return checkResults.value.existingFiles.slice(start, start + pageSize);
});

const missingTotalPages = computed(() => {
  if (!checkResults.value?.missingFiles) return 1;
  return Math.ceil(checkResults.value.missingFiles.length / pageSize);
});

const existingTotalPages = computed(() => {
  if (!checkResults.value?.existingFiles) return 1;
  return Math.ceil(checkResults.value.existingFiles.length / pageSize);
});

// 文件夹选择相关方法
async function loadRootFolders() {
  folderLoading.value = true;
  try {
    const res = await request<{ code: string; data: { fileDatas: FolderItem[] } }>({
      url: '/fe/file_manager/getRoot',
      method: 'get'
    });
    if (res.code === '0' || res.code === 0 || res.code === 200 || res.code === '200' || res.code == null) {
      folderList.value = (res.data?.fileDatas || []).filter(
        (item: FolderItem) => item.fileType === 'dir' || item.fileType === '1'
      );
      folderParents.value = [];
      selectedFolderId.value = null;
      selectedFolderItem.value = null;
    } else {
      message.error(res.message || '加载失败');
    }
  } catch (error) {
    message.error('请求失败');
  } finally {
    folderLoading.value = false;
  }
}

async function enterFolder(item: FolderItem) {
  if (item.fileType !== 'dir' && item.fileType !== '1') return;
  folderLoading.value = true;
  try {
    const res = await request<{ code: string; data: { fileDatas: FolderItem[]; allParents: FolderItem[] } }>({
      url: '/fe/file_manager/getFileInfoById',
      method: 'get',
      params: { fileId: item.id }
    });
    if (res.code === '0' || res.code === 0 || res.code === 200 || res.code === '200' || res.code == null) {
      folderList.value = (res.data?.fileDatas || []).filter(
        (f: FolderItem) => f.fileType === 'dir' || f.fileType === '1'
      );
      folderParents.value = res.data?.allParents || [];
      selectedFolderId.value = null;
      selectedFolderItem.value = null;
    } else {
      message.error(res.message || '加载失败');
    }
  } catch (error) {
    message.error('请求失败');
  } finally {
    folderLoading.value = false;
  }
}

function handleFolderClick(item: FolderItem) {
  selectedFolderId.value = item.id;
  selectedFolderItem.value = item;
}

async function goBackFolder() {
  if (folderParents.value.length < 2) {
    await loadRootFolders();
  } else {
    const parentFolder = folderParents.value.slice(-2)[0];
    await enterFolder(parentFolder);
  }
}

const currentBreadcrumb = computed(() => {
  if (!folderParents.value.length) return '根目录';
  return folderParents.value.map(p => p.fileShowName).join(' / ');
});

function openFolderSelector() {
  folderSelectorVisible.value = true;
  loadRootFolders();
}
</script>

<template>
  <div class="file-integrity-check">
    <NCard title="文件完整性检查" :bordered="false" size="small">
      <template #header-extra>
        <NSpace>
          <NInputGroup>
            <NInput
              v-model:value="selectedFolderName"
              placeholder="请选择要检查的文件夹"
              readonly
              style="width: 300px"
              @click="handleOpenFolderSelector"
            >
              <template #prefix>
                <NIcon aria-hidden="true"><icon- /></NIcon>
              </template>
            </NInput>
            <NButton @click="handleOpenFolderSelector">
              <template #icon>
                <icon-material-symbols:folder-open />
              </template>
              选择文件夹
            </NButton>
          </NInputGroup>
          <NButton type="primary" :loading="isChecking" @click="handleCheckIntegrity">
            <template #icon>
              <icon-material-symbols:search />
            </template>
            开始检查
          </NButton>
          <NButton v-if="selectedPath" @click="handleClearSelection">
            <template #icon>
              <icon-material-symbols:close />
            </template>
            清除选择
          </NButton>
        </NSpace>
      </template>

      <!-- 统计卡片 -->
      <template v-if="checkResults">
        <NAlert
          :message="`当前检查路径: ${checkResults.checkPath || '全部文件'}`"
          type="info"
          show-icon
          style="margin-bottom: 16px"
        />

        <NGrid :cols="3" :x-gap="16" :y-gap="16" style="margin-bottom: 24px">
          <NGi>
            <NCard size="small">
              <NStatistic label="总文件数" :value="checkResults.totalCount">
                <template #prefix>
                  <NIcon aria-hidden="true"><icon- /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>
          <NGi>
            <NCard size="small">
              <NStatistic label="存在的文件" :value="checkResults.existingCount">
                <template #prefix>
                  <NIcon aria-hidden="true"><icon- /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>
          <NGi>
            <NCard size="small">
              <NStatistic label="缺失的文件" :value="checkResults.missingCount">
                <template #prefix>
                  <NIcon aria-hidden="true"><icon- /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>
        </NGrid>
      </template>

      <!-- 缺失文件列表 -->
      <NCard
        v-if="checkResults && checkResults.missingCount > 0"
        title="缺失的文件"
        :bordered="false"
        size="small"
        class="mb-16px"
      >
        <template #header-extra>
          <NSpace>
            <NButton size="small" @click="handleSelectAllMissing">全选</NButton>
            <NButton size="small" @click="handleUnselectAllMissing">取消全选</NButton>
            <NButton size="small" type="error" :disabled="selectedMissingKeys.length === 0" @click="handleBatchDelete">
              批量删除记录
            </NButton>
            <NButton
              size="small"
              type="primary"
              :disabled="selectedMissingKeys.length === 0"
              @click="handleBatchRegenerate"
            >
              批量重新生成
            </NButton>
            <NButton size="small" :disabled="selectedMissingKeys.length === 0" @click="handleBatchRebuildHistorical">
              批量重建历史数据
            </NButton>
            <NButton
              size="small"
              type="warning"
              :disabled="selectedMissingKeys.length === 0"
              @click="handleBatchForceRebuildHistorical"
            >
              强制批量重建
            </NButton>
          </NSpace>
        </template>

        <NDataTable
          :columns="missingColumns"
          :data="paginatedMissingFiles"
          :row-key="row => row.id"
          :pagination="false"
          :scroll-x="800"
          size="small"
        />

        <div v-if="missingTotalPages > 1" class="pagination-wrapper">
          <NPagination
            v-model:page="missingPage"
            :page-count="missingTotalPages"
            @update:page="handleMissingPageChange"
          />
        </div>
      </NCard>

      <!-- 存在文件列表 -->
      <NCard
        v-if="checkResults && checkResults.existingCount > 0"
        title="存在的文件"
        :bordered="false"
        size="small"
        class="mb-16px"
      >
        <template #header-extra>
          <NSpace>
            <NButton size="small" @click="handleSelectAllExisting">全选</NButton>
            <NButton size="small" @click="handleUnselectAllExisting">取消全选</NButton>
            {/* ✅ 20260604-已对齐：存在文件批量操作 */}
            <NButton
              size="small"
              type="error"
              :disabled="selectedExistingKeys.length === 0"
              @click="handleBatchForceRebuildExisting"
            >
              批量强制重建历史数据
            </NButton>
          </NSpace>
        </template>

        <NDataTable
          :columns="existingColumns"
          :data="paginatedExistingFiles"
          :row-key="row => row.id"
          :pagination="false"
          :scroll-x="800"
          :row-selection="{
            selectedRowKeys: selectedExistingKeys,
            onUpdateSelectedRowKeys: (keys: (string | number)[]) => {
              selectedExistingKeys = keys;
            }
          }"
          size="small"
        />

        <div v-if="existingTotalPages > 1" class="pagination-wrapper">
          <NPagination
            v-model:page="existingPage"
            :page-count="existingTotalPages"
            @update:page="handleExistingPageChange"
          />
        </div>
      </NCard>

      <!-- 空状态 -->
      <NEmpty v-if="!checkResults" description="请选择文件夹并点击开始检查" />
    </NCard>

    <!-- 文件夹选择弹窗 -->
    <NModal v-model:show="folderSelectorVisible" preset="card" title="选择文件夹" :width="600" :mask-closable="false">
      <NSpin :show="folderLoading">
        <div class="folder-selector-wrapper">
          <div class="breadcrumb-bar">
            <NText depth="3">当前路径：</NText>
            <NText>{{ currentBreadcrumb }}</NText>
          </div>
          <NScrollbar style="max-height: 350px">
            <NEmpty v-if="!folderLoading && folderList.length === 0" description="暂无文件夹" />
            <div v-else class="folder-container">
              <div
                v-for="item in folderList"
                :key="item.id"
                class="folder-box"
                :class="[{ 'folder-selected': selectedFolderId === item.id }]"
                role="button"
                tabindex="0"
                @click="handleFolderClick(item)"
                @dblclick="enterFolder(item)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <NIcon size="32" class="folder-icon" aria-hidden="true">
                  <icon-material-symbols:folder />
                </NIcon>
                <span class="folder-name" :title="item.fileShowName">{{ item.fileShowName }}</span>
              </div>
            </div>
          </NScrollbar>
        </div>
      </NSpin>

      <template #footer>
        <NSpace justify="space-between">
          <NButton type="primary" ghost :disabled="folderParents.length === 0" @click="goBackFolder">
            <template #icon>
              <icon-material-symbols:arrow-back />
            </template>
            返回上一层
          </NButton>
          <NSpace>
            <NButton @click="handleCloseFolderSelector">取消</NButton>
            <NButton type="primary" @click="handleConfirmFolderSelection">确定</NButton>
          </NSpace>
        </NSpace>
      </template>
    </NModal>

    <!-- 进度弹窗 -->
    <NModal
      v-model:show="progressVisible"
      preset="card"
      :title="isProcessing ? '处理中...' : '处理完成'"
      :width="700"
      :mask-closable="false"
      :closable="!isProcessing"
    >
      <div class="progress-container">
        <NProgress type="line" :percentage="progressPercent" :status="progressStatus" :processing="isProcessing" />

        <NGrid :cols="3" :x-gap="16" class="progress-stats">
          <NGi>
            <NText depth="3">进度：</NText>
            <NText strong>{{ progressCurrent }} / {{ progressTotal }}</NText>
          </NGi>
          <NGi>
            <NText depth="3">成功：</NText>
            <NText type="success" strong>{{ progressSuccess }}</NText>
          </NGi>
          <NGi>
            <NText depth="3">失败：</NText>
            <NText type="error" strong>{{ progressFail }}</NText>
          </NGi>
        </NGrid>

        <div v-if="currentFileName" class="current-file">
          <NIcon v-if="isProcessing" class="loading-icon" aria-hidden="true">
            <icon-material-symbols:progress-activity />
          </NIcon>
          <NText strong>当前处理：</NText>
          <NText>{{ currentFileName }}</NText>
        </div>

        <div class="file-status-list">
          <div class="list-header">
            <NText strong>文件处理状态</NText>
            <NText depth="3">共 {{ progressTotal }} 个文件</NText>
          </div>
          <div class="list-content">
            <div v-for="(item, index) in fileStatusItems" :key="index" class="status-item" :class="[item.status]">
              <NText depth="3" style="width: 40px">{{ index + 1 }}.</NText>
              <NText style="flex: 1" ellipsis>{{ item.fileName }}</NText>
              <NTag v-if="item.status === 'pending'" size="small" type="default">等待中</NTag>
              <NTag v-else-if="item.status === 'processing'" size="small" type="info">处理中</NTag>
              <NTag v-else-if="item.status === 'success'" size="small" type="success">成功</NTag>
              <NTag v-else-if="item.status === 'error'" size="small" type="error">失败</NTag>
              <NText v-if="item.message" depth="3" style="margin-left: 8px; max-width: 150px" ellipsis>
                {{ item.message }}
              </NText>
            </div>
          </div>
        </div>
      </div>

      <template #footer>
        <NSpace justify="center">
          <NButton v-if="!isProcessing" type="primary" @click="closeProgressModal">完成并刷新</NButton>
          <NButton v-else disabled>
            <template #icon>
              <icon-material-symbols:progress-activity />
            </template>
            处理中...
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped lang="scss">
.file-integrity-check {
  padding: 16px;
  min-height: 100%;
}

.mb-16px {
  margin-bottom: 16px;
}

.progress-container {
  .progress-stats {
    margin: 16px 0;
    padding: 16px;
    background: var(--hover-bg-color);
    border-radius: 8px;
  }

  .current-file {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid #e8e8e8;
    color: #1890ff;

    .loading-icon {
      animation: rotate 1s linear infinite;
    }
  }

  .file-status-list {
    margin-top: 16px;
    border: 1px solid #e8e8e8;
    border-radius: 8px;
    overflow: hidden;

    .list-header {
      display: flex;
      justify-content: space-between;
      padding: 12px 16px;
      background: var(--hover-bg-color);
      border-bottom: 1px solid #e8e8e8;
    }

    .list-content {
      max-height: 300px;
      overflow-y: auto;

      .status-item {
        display: flex;
        align-items: center;
        padding: 8px 16px;
        border-bottom: 1px solid #f0f0f0;

        &:last-child {
          border-bottom: none;
        }

        &.processing {
          background: #e6f7ff;
        }

        &.success {
          background: #f6ffed;
        }

        &.error {
          background: #fff2f0;
        }
      }
    }
  }
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

@keyframes rotate {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.folder-selector-wrapper {
  .breadcrumb-bar {
    margin-bottom: 12px;
    padding: 8px 12px;
    background: var(--hover-bg-color);
    border-radius: 4px;
  }

  .folder-container {
    display: flex;
    flex-direction: row;
    flex-wrap: wrap;
    align-content: flex-start;
    gap: 12px;
    padding: 8px;

    .folder-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
      width: 90px;
      padding: 12px 8px;
      border: 1px solid transparent;
      border-radius: 8px;
      cursor: pointer;
      transition:
        transform 0.2s,
        opacity 0.2s,
        background-color 0.2s,
        border-color 0.2s,
        color 0.2s,
        box-shadow 0.2s;
      user-select: none;

      &:hover {
        background-color: #f0f0f0;
      }

      .folder-icon {
        color: #faad14;
        margin-bottom: 8px;
      }

      .folder-name {
        width: 100%;
        font-size: 12px;
        text-align: center;
        overflow: hidden;
        text-overflow: ellipsis;
        word-break: break-all;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
      }
    }

    .folder-selected {
      background-color: #e6f7ff;
      border-color: #1890ff;
    }
  }
}
</style>
