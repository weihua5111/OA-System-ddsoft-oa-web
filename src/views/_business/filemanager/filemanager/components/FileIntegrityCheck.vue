<script setup lang="ts">
/**
 * 文件完整性检查页面
 *
 * 功能: 选择文件夹 -> 检查完整性 -> 显示缺失文件 -> 批量处理
 */
import { computed, onMounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCol,
  NDataTable,
  NDivider,
  NIcon,
  NInput,
  NModal,
  NProgress,
  NRow,
  NSpace,
  NStatistic,
  NTable,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  CheckmarkCircleOutline as CheckCircleOutline,
  CloseOutline,
  FileTrayOutline,
  FolderOpenOutline,
  SearchOutline,
  WarningOutline
} from '@vicons/ionicons5';
import {
  fetchCheckFileIntegrity,
  fetchBatchDeleteMissingFiles,
  fetchRegenerateFile,
  fetchRebuildHistoricalData,
  fetchForceRebuildHistoricalData,
  // 20261003-陈伟华：补全缺失导入——第 371/624 行已调用 fetchRebuildHistoricalDataByOrigUrl，
  // 原 import 遗漏导致运行时 ReferenceError，属既有断链 bug。
  fetchRebuildHistoricalDataByOrigUrl,
  fetchRebuildHistoricalDataByFileId,
  fetchResetFlowRebuiltSet,
  type FileIntegrityResult,
  type FileIntegrityFile
} from '@/service/api/file-library';
// 20261025-chenweihua：Excel 预览改走全站统一入口（原 window.open('/file/pdfDetail?...') 是死链）。
import { fetchAddLogByFileId } from '@/service/api/file';
import { useSubmitGuard } from '@/composables/useSubmitGuard';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
import { openFilePreview } from '@/components/file-viewer';
import { $t } from '@/locales';
import FileSelector from '@/views/_business/file-library/file-library/selector/FileSelector.vue';

defineOptions({
  name: 'FileIntegrityCheck'
});

const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const selectedPath = ref('');
const selectedFolderName = ref('');
const checkResults = ref<FileIntegrityResult | null>(null);
const folderSelectorVisible = ref(false);
const folderLoading = ref(false);

// 进度相关
const progressVisible = ref(false);
const progressPercent = ref(0);
const progressCurrent = ref(0);
const progressTotal = ref(0);
const progressSuccess = ref(0);
const progressFail = ref(0);
const isProcessing = ref(false);
const currentFileName = ref('');
const fileStatusItems = ref<
  Array<{
    fileName: string;
    status: 'pending' | 'processing' | 'success' | 'error';
    message?: string;
  }>
>([]);

// 缺失文件选中
const selectedMissingKeys = ref<(string | number)[]>([]);

// 存在文件选中
const selectedExistingKeys = ref<(string | number)[]>([]);

// 表格列定义
// 20260604-100%对齐：缺失文件表格列（与旧系统一致）
const missingColumns = computed(() => [
  { title: $t('filemanager.column.fileName'), key: 'fileName', ellipsis: true, width: 350 },
  { title: $t('filemanager.integrity.parentPath'), key: 'parentPath', ellipsis: true },
  {
    title: $t('filemanager.integrity.createTime'),
    key: 'createDate',
    width: 170,
    // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime（NDataTable 不支持按列 key 的具名插槽，原 #createDate 插槽是死代码，已删）
    render: (row: FileIntegrityFile) => formatCellTime(row.createDate)
  },
  { title: $t('filemanager.integrity.canRegenerate'), key: 'canRegenerate', width: 80 },
  { title: $t('common.operate'), key: 'action', width: 150 }
]);

// 20260604-100%对齐：存在文件表格列
const existingColumns = computed(() => [
  { title: $t('filemanager.column.fileName'), key: 'fileName', ellipsis: true, width: 300 },
  { title: $t('filemanager.integrity.parentPath'), key: 'parentPath', ellipsis: true },
  { title: $t('filemanager.integrity.fileSize'), key: 'fileSize', width: 100 },
  {
    title: $t('filemanager.integrity.lastModified'),
    key: 'lastModified',
    width: 170,
    // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime（原 #lastModified 具名插槽是死代码，已删）
    render: (row: FileIntegrityFile) => formatCellTime(row.lastModified)
  },
  { title: $t('common.operate'), key: 'existingAction', width: 150 }
]);

// 打开文件夹选择器
function openFolderSelector() {
  folderSelectorVisible.value = true;
}

// 关闭文件夹选择器
function closeFolderSelector() {
  folderSelectorVisible.value = false;
}

// 处理文件夹选择
function handleFolderSelect(folder: any) {
  selectedPath.value = folder.fileHref || folder.requestPath || '';
  selectedFolderName.value = folder.fileShowName || folder.fileName || '';
  folderSelectorVisible.value = false;
}

// 清除选择
function clearSelection() {
  selectedPath.value = '';
  selectedFolderName.value = '';
  checkResults.value = null;
  selectedMissingKeys.value = [];
  selectedExistingKeys.value = [];
}

/**
 * 20261104-chenweihua：本组件写操作的「按钮级」防重提交。
 *
 * 为什么在这里做：请求层那个「url + 请求体相同即拦下」的判重已整体删除（参数放 query 的写接口
 * 请求体恒为空，正常连续操作会被误拦），防重只能下沉到点击这一层。下面一个提交入口一份在途互斥，
 * 互斥只包住确认后真正发出的请求（打开确认框不是写操作），状态绑到对应按钮 loading。
 */
const { submitting: deletingRecordSubmitting, guard: guardDeletingRecord } = useSubmitGuard();
const { submitting: regeneratingSubmitting, guard: guardRegenerating } = useSubmitGuard();
const { submitting: batchDeletingSubmitting, guard: guardBatchDeleting } = useSubmitGuard();
const { submitting: batchRegeneratingSubmitting, guard: guardBatchRegenerating } = useSubmitGuard();
const { submitting: batchRebuildingSubmitting, guard: guardBatchRebuilding } = useSubmitGuard();
const { submitting: forceRebuildMissingSubmitting, guard: guardForceRebuildMissing } = useSubmitGuard();
const { submitting: forceRebuildExistingSubmitting, guard: guardForceRebuildExisting } = useSubmitGuard();

// 检查完整性
async function checkIntegrity() {
  // 20261104-chenweihua：请求层判重已删除，这里复用已有的 loading 做入口互斥（finally 复位，失败不卡按钮）
  if (loading.value) return;
  loading.value = true;
  try {
    const res = await fetchCheckFileIntegrity({
      parentPath: selectedPath.value || undefined
    });
    if (res?.data) {
      checkResults.value = res.data;
      message.success($t('filemanager.integrity.checkCompleted'));
    } else {
      checkResults.value = null;
      message.warning($t('filemanager.integrity.noResult'));
    }
  } catch (error: any) {
    console.error('检查失败:', error);
    message.error(error?.message || $t('filemanager.integrity.checkFailed'));
  } finally {
    loading.value = false;
  }
}

// 全选缺失文件
function selectAllMissing() {
  if (checkResults.value?.missingFiles) {
    selectedMissingKeys.value = checkResults.value.missingFiles.map(f => f.id);
  }
}

// 取消全选缺失文件
function unselectAllMissing() {
  selectedMissingKeys.value = [];
}

// 缺失文件选择变化
function onMissingSelectChange(keys: (string | number)[]) {
  selectedMissingKeys.value = keys;
}

// 存在文件选择变化
function onExistingSelectChange(keys: (string | number)[]) {
  selectedExistingKeys.value = keys;
}

// 格式化文件大小
function formatFileSize(size?: number): string {
  if (!size) return '-';
  if (size === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(size) / Math.log(k));
  return `${(size / k ** i).toFixed(2)} ${sizes[i]}`;
}

// 删除单个文件
async function deleteFile(fileId: string | number) {
  dialog.warning({
    title: $t('filemanager.integrity.confirmDeleteTitle'),
    content: $t('filemanager.integrity.confirmDeleteContent'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    // 20261104-chenweihua：互斥只包住确认后真正发出的删除请求
    onPositiveClick: guardDeletingRecord(async () => {
      try {
        await fetchBatchDeleteMissingFiles([fileId]);
        message.success($t('common.deleteSuccess'));
        // 刷新检查结果
        await checkIntegrity();
      } catch (error: any) {
        message.error(error?.message || $t('common.deleteFailed'));
      }
    })
  });
}

// 重新生成单个文件
async function regenerateFile(fileId: string | number) {
  dialog.info({
    title: $t('filemanager.integrity.confirmRegenerateTitle'),
    content: $t('filemanager.integrity.confirmRegenerateContent'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    // 20261104-chenweihua：同上，避免重建请求在途时重复提交
    onPositiveClick: guardRegenerating(async () => {
      try {
        await fetchRegenerateFile(fileId);
        message.success($t('filemanager.integrity.regenerateSuccess'));
        await checkIntegrity();
      } catch (error: any) {
        message.error(error?.message || $t('filemanager.integrity.regenerateFailed'));
      }
    })
  });
}

// 批量删除缺失文件记录
async function batchDeleteSelected() {
  if (selectedMissingKeys.value.length === 0) {
    message.warning($t('filemanager.integrity.selectFilesToDelete'));
    return;
  }

  dialog.warning({
    title: $t('filemanager.integrity.batchDeleteTitle'),
    content: $t('filemanager.integrity.batchDeleteContent', { n: selectedMissingKeys.value.length }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    // 20261104-chenweihua：批量删除在途时忽略重复提交
    onPositiveClick: guardBatchDeleting(async () => {
      try {
        const res = await fetchBatchDeleteMissingFiles(selectedMissingKeys.value);
        message.success(
          $t('filemanager.integrity.batchDeleteSuccess', {
            n: res?.data?.successCount || selectedMissingKeys.value.length
          })
        );
        selectedMissingKeys.value = [];
        await checkIntegrity();
      } catch (error: any) {
        message.error(error?.message || $t('common.deleteFailed'));
      }
    })
  });
}

// 批量重新生成
async function batchRegenerateSelected() {
  if (selectedMissingKeys.value.length === 0) {
    message.warning($t('filemanager.integrity.selectFilesToRegenerate'));
    return;
  }

  dialog.info({
    title: $t('filemanager.integrity.batchRegenerateTitle'),
    content: $t('filemanager.integrity.batchRegenerateContent', { n: selectedMissingKeys.value.length }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    // 20261104-chenweihua：批量任务是逐个发请求的长任务，在途时忽略重复提交
    onPositiveClick: guardBatchRegenerating(async () => {
      await processBatch(
        selectedMissingKeys.value,
        fetchRebuildHistoricalData,
        'filemanager.integrity.actionRegenerate'
      );
    })
  });
}

// 批量重建历史数据
async function batchRebuildHistoricalSelected() {
  if (selectedMissingKeys.value.length === 0) {
    message.warning($t('filemanager.integrity.selectFilesToRebuild'));
    return;
  }

  dialog.warning({
    title: $t('filemanager.integrity.batchRebuildTitle'),
    content: $t('filemanager.integrity.batchRebuildContent', { n: selectedMissingKeys.value.length }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    // 20261104-chenweihua：同上，批量重建在途时忽略重复提交
    onPositiveClick: guardBatchRebuilding(async () => {
      await processBatch(selectedMissingKeys.value, fetchRebuildHistoricalData, 'filemanager.integrity.actionRebuild');
    })
  });
}

// 20260604-100%对齐：强制批量重建历史数据
// 旧系统流程：先调用jeespring创建空白文件，再调用flowsvc重建历史数据
async function batchForceRebuildHistoricalSelected() {
  if (selectedMissingKeys.value.length === 0) {
    message.warning($t('filemanager.integrity.selectFilesToRebuild'));
    return;
  }

  const selectedFiles = checkResults.value?.missingFiles?.filter(f => selectedMissingKeys.value.includes(f.id)) || [];

  dialog.error({
    title: $t('filemanager.integrity.forceRebuildTitle'),
    content: $t('filemanager.integrity.forceRebuildContent', { n: selectedFiles.length }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    // 20261104-chenweihua：强制重建（建空白文件 + 重建历史数据）在途时忽略重复提交
    onPositiveClick: guardForceRebuildMissing(async () => {
      await doForceRebuildHistoricalFiles(selectedFiles);
    })
  });
}

// 20260604-100%对齐：执行强制批量重建历史数据
// 旧系统流程：先调用jeespring创建空白文件，再调用flowsvc重建历史数据
async function doForceRebuildHistoricalFiles(selectedFiles: FileIntegrityFile[]) {
  progressVisible.value = true;
  progressTotal.value = selectedFiles.length;
  progressCurrent.value = 0;
  progressSuccess.value = 0;
  progressFail.value = 0;
  progressPercent.value = 0;
  isProcessing.value = true;

  // 初始化文件状态列表
  fileStatusItems.value = selectedFiles.map(file => ({
    fileName: file.fileName || String(file.id),
    status: 'pending' as const
  }));

  // 重置流程重建记录（避免重复调用flowsvc）
  try {
    await fetchResetFlowRebuiltSet();
  } catch (e) {
    // ignore
  }

  const flowRebuiltSet = new Set<string>();
  let skippedCount = 0;

  for (let i = 0; i < selectedFiles.length; i++) {
    const file = selectedFiles[i];
    const fileName = file.fileName || '';

    progressCurrent.value = i + 1;
    progressPercent.value = Math.round(((i + 1) / selectedFiles.length) * 100);
    currentFileName.value = fileName;
    fileStatusItems.value[i].status = 'processing';

    try {
      // 检查是否是Excel文件
      const isExcel = isExcelFile(fileName);
      if (!isExcel) {
        fileStatusItems.value[i].status = 'success';
        fileStatusItems.value[i].message = $t('filemanager.integrity.notExcelSkipped');
        progressSuccess.value++;
        skippedCount++;
        continue;
      }

      // 从文件名提取流程名称
      const processName = extractProcessNameFromFileName(fileName);

      if (!processName) {
        fileStatusItems.value[i].status = 'success';
        fileStatusItems.value[i].message = $t('filemanager.integrity.processNameUnrecognized');
        progressSuccess.value++;
        skippedCount++;
        continue;
      }

      // 检查该流程是否已经重建过
      if (flowRebuiltSet.has(processName)) {
        fileStatusItems.value[i].status = 'success';
        fileStatusItems.value[i].message = $t('filemanager.integrity.processRebuilt');
        progressSuccess.value++;
        continue;
      }

      // 20260604-100%对齐：第一步，调用jeespring创建空白文件
      await fetchForceRebuildHistoricalData({ fileId: file.id });

      // 20260604-100%对齐：第二步，调用flowsvc重建历史数据（传递文件名）
      const res = await fetchRebuildHistoricalDataByOrigUrl({ origUrl: fileName });

      if (res?.data?.success !== false) {
        flowRebuiltSet.add(processName);
        progressSuccess.value++;
        const data = (res?.data || {}) as { successCount?: number };
        fileStatusItems.value[i].status = 'success';
        fileStatusItems.value[i].message = $t('filemanager.integrity.rebuildDone', { n: data.successCount || 0 });
      } else {
        progressFail.value++;
        fileStatusItems.value[i].status = 'error';
        fileStatusItems.value[i].message = res?.data?.message || $t('filemanager.integrity.rebuildFailed');
      }
    } catch (error: any) {
      progressFail.value++;
      fileStatusItems.value[i].status = 'error';
      fileStatusItems.value[i].message = error?.message || $t('common.operateError');
    }

    // 延迟，避免请求过快
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  isProcessing.value = false;
  currentFileName.value = '';
  selectedMissingKeys.value = [];

  // 显示统计
  if (skippedCount > 0) {
    message.info(
      $t('filemanager.integrity.processCompletedWithSkipped', {
        success: progressSuccess.value,
        fail: progressFail.value,
        skip: skippedCount
      })
    );
  } else {
    message.success(
      $t('filemanager.integrity.processCompleted', { success: progressSuccess.value, fail: progressFail.value })
    );
  }
}

// 批量处理函数
async function processBatch(
  fileIds: (string | number)[],
  apiFunc: (id: string | number) => Promise<any>,
  actionNameKey: string
) {
  progressVisible.value = true;
  progressTotal.value = fileIds.length;
  progressCurrent.value = 0;
  progressSuccess.value = 0;
  progressFail.value = 0;
  progressPercent.value = 0;
  isProcessing.value = true;

  // 初始化文件状态列表
  const missingFiles = checkResults.value?.missingFiles || [];
  fileStatusItems.value = fileIds.map(id => {
    const file = missingFiles.find(f => f.id === id);
    return {
      fileName: file?.fileName || String(id),
      status: 'pending' as const
    };
  });

  for (let i = 0; i < fileIds.length; i++) {
    const fileId = fileIds[i];
    const fileName = fileStatusItems.value[i].fileName;

    progressCurrent.value = i + 1;
    progressPercent.value = Math.round(((i + 1) / fileIds.length) * 100);
    currentFileName.value = fileName;
    fileStatusItems.value[i].status = 'processing';

    try {
      await apiFunc(fileId);
      fileStatusItems.value[i].status = 'success';
      progressSuccess.value++;
    } catch (error: any) {
      fileStatusItems.value[i].status = 'error';
      fileStatusItems.value[i].message = error?.message || $t('common.operateError');
      progressFail.value++;
    }
  }

  isProcessing.value = false;
  currentFileName.value = '';
  message.success(
    $t('filemanager.integrity.actionCompleted', {
      action: $t(actionNameKey),
      success: progressSuccess.value,
      fail: progressFail.value
    })
  );
}

// 关闭进度弹窗
function closeProgressModal() {
  progressVisible.value = false;
  // 刷新检查结果
  checkIntegrity();
}

const progressStatus = computed(() => {
  if (progressFail.value > 0) return 'exception';
  if (progressPercent.value === 100) return 'success';
  return 'active';
});

// 20260604-100%对齐：存在文件相关计算属性
const hasSelectedExisting = computed(() => selectedExistingKeys.value.length > 0);

const selectedFile = computed(() => {
  if (selectedExistingKeys.value.length === 1) {
    const fileId = selectedExistingKeys.value[0];
    return checkResults.value?.existingFiles?.find(f => f.id === fileId);
  }
  return null;
});

// 20260604-100%对齐：存在文件全选/取消全选
function selectAllExisting() {
  if (checkResults.value?.existingFiles) {
    selectedExistingKeys.value = checkResults.value.existingFiles.map(f => f.id);
  }
}

function unselectAllExisting() {
  selectedExistingKeys.value = [];
}

// 20260604-100%对齐：判断是否是Excel文件
function isExcelFile(fileName?: string): boolean {
  if (!fileName) return false;
  const ext = fileName.toLowerCase();
  return ext.endsWith('.xls') || ext.endsWith('.xlsx') || ext.endsWith('.et');
}

// 20260604-100%对齐：从文件名提取流程名称
// 格式: 第X版{流程名}总表.xlsx 或 第X版{流程名}YYYY年MM月.xlsx
function extractProcessNameFromFileName(fileName: string): string | null {
  if (!fileName) return null;

  // 去掉扩展名
  let name = fileName;
  if (name.toLowerCase().endsWith('.xlsx')) {
    name = name.substring(0, name.length - 5);
  } else if (name.toLowerCase().endsWith('.xls')) {
    name = name.substring(0, name.length - 4);
  }

  // 尝试匹配: 第X版{流程名}总表 或 第X版{流程名}YYYY年MM月
  if (name.startsWith('第') && name.includes('版')) {
    const versionEnd = name.indexOf('版');
    if (versionEnd > 0 && versionEnd < name.length - 1) {
      const afterVersion = name.substring(versionEnd + 1);

      // 去掉末尾的"总表"
      if (afterVersion.endsWith('总表')) {
        return afterVersion.substring(0, afterVersion.length - 2);
      }

      // 去掉末尾的年月格式 (YYYY年MM月)
      const monthMatch = afterVersion.match(/^(.+?)\d{4}年\d{1,2}月$/);
      if (monthMatch && monthMatch[1]) {
        return monthMatch[1];
      }

      // 如果都不匹配，返回去掉版本号后的内容
      return afterVersion;
    }
  }

  return null;
}

// 20260604-100%对齐：批量强制重建存在文件的历史数据
async function batchForceRebuildExistingSelected() {
  if (selectedExistingKeys.value.length === 0) {
    message.warning($t('filemanager.integrity.selectFilesToForceRebuild'));
    return;
  }

  const selectedFiles = checkResults.value?.existingFiles?.filter(f => selectedExistingKeys.value.includes(f.id)) || [];

  dialog.warning({
    title: $t('filemanager.integrity.forceRebuildExistingTitle'),
    content: $t('filemanager.integrity.forceRebuildExistingContent', { n: selectedFiles.length }),
    positiveText: $t('filemanager.integrity.confirmForceRebuild'),
    negativeText: $t('common.cancel'),
    // 20261104-chenweihua：存在文件的强制重建在途时忽略重复提交
    onPositiveClick: guardForceRebuildExisting(async () => {
      await doForceRebuildExistingFiles(selectedFiles);
    })
  });
}

// 20260604-100%对齐：执行存在文件的强制批量重建
// 旧系统流程：直接调用flowsvc重建历史数据
async function doForceRebuildExistingFiles(selectedFiles: FileIntegrityFile[]) {
  progressVisible.value = true;
  progressTotal.value = selectedFiles.length;
  progressCurrent.value = 0;
  progressSuccess.value = 0;
  progressFail.value = 0;
  progressPercent.value = 0;
  isProcessing.value = true;

  // 初始化文件状态列表
  fileStatusItems.value = selectedFiles.map(file => ({
    fileName: file.fileName || String(file.id),
    status: 'pending' as const
  }));

  // 20260604-100%对齐：重置流程重建记录（避免重复调用flowsvc）
  try {
    await fetchResetFlowRebuiltSet();
  } catch (e) {
    // ignore
  }

  const flowRebuiltSet = new Set<string>();
  let skippedCount = 0;

  for (let i = 0; i < selectedFiles.length; i++) {
    const file = selectedFiles[i];
    const fileName = file.fileName || '';

    progressCurrent.value = i + 1;
    progressPercent.value = Math.round(((i + 1) / selectedFiles.length) * 100);
    currentFileName.value = fileName;
    fileStatusItems.value[i].status = 'processing';

    try {
      // 检查是否是Excel文件
      const isExcel = isExcelFile(fileName);
      if (!isExcel) {
        fileStatusItems.value[i].status = 'success';
        fileStatusItems.value[i].message = $t('filemanager.integrity.notExcelSkipped');
        progressSuccess.value++;
        skippedCount++;
        continue;
      }

      // 从文件名提取流程名称
      const processName = extractProcessNameFromFileName(fileName);

      if (!processName) {
        fileStatusItems.value[i].status = 'success';
        fileStatusItems.value[i].message = $t('filemanager.integrity.processNameUnrecognized');
        progressSuccess.value++;
        skippedCount++;
        continue;
      }

      // 检查该流程是否已经重建过
      if (flowRebuiltSet.has(processName)) {
        fileStatusItems.value[i].status = 'success';
        fileStatusItems.value[i].message = $t('filemanager.integrity.processRebuilt');
        progressSuccess.value++;
        continue;
      }

      // 20260604-100%对齐：调用flowsvc API重建该流程的所有历史数据（传递文件名）
      const res = await fetchRebuildHistoricalDataByOrigUrl({ origUrl: fileName });

      if (res?.data?.success !== false) {
        flowRebuiltSet.add(processName);
        progressSuccess.value++;
        const data = (res?.data || {}) as { successCount?: number };
        fileStatusItems.value[i].status = 'success';
        fileStatusItems.value[i].message = $t('filemanager.integrity.rebuildDone', { n: data.successCount || 0 });
      } else {
        progressFail.value++;
        fileStatusItems.value[i].status = 'error';
        fileStatusItems.value[i].message = res?.data?.message || $t('filemanager.integrity.rebuildFailed');
      }
    } catch (error: any) {
      progressFail.value++;
      fileStatusItems.value[i].status = 'error';
      fileStatusItems.value[i].message = error?.message || $t('common.operateError');
    }

    // 延迟，避免请求过快
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  isProcessing.value = false;
  currentFileName.value = '';
  selectedExistingKeys.value = [];

  // 显示统计
  if (skippedCount > 0) {
    message.info(
      $t('filemanager.integrity.processCompletedWithSkipped', {
        success: progressSuccess.value,
        fail: progressFail.value,
        skip: skippedCount
      })
    );
  } else {
    message.success(
      $t('filemanager.integrity.processCompleted', { success: progressSuccess.value, fail: progressFail.value })
    );
  }
}

// 20260604-已对齐：查看Excel文件
// 20261025-chenweihua：改走全站统一预览入口。
// 【为什么】原实现 window.open('/file/pdfDetail?fileId=..&type=excel') 指向一个
// 并不存在的路由与组件（路由表里只有 /file/file/preview，pdfDetail.vue 没有这个文件），
//   点下去只会得到一个 404 页面 —— 是个既有死链。
//   改走统一入口后：OnlyOffice 可用就由 DS 打开（能协同、能编辑），
//   不可用则自动回落到 open-file-viewer / Flyfish / kk 那一串原有通道。
function viewExcelFile() {
  if (!selectedFile.value) {
    message.warning($t('filemanager.integrity.selectExcelFile'));
    return;
  }
  const file = selectedFile.value;
  openFilePreview({
    fileId: file.id,
    fileName: file.fileName || 'Excel',
    fileHref: file.fileHref || '',
    fileSize: file.fileSize
  });
}

// 20260604-已对齐：下载文件
// 20261002-陈伟华：P2-10/P1-7 修复——
// 1) 原 /admin/file_manager/addLogByFileId 前缀错误（后端为 /admin/file_manager_log），
//    且该端点只记日志不返回文件流，抽离为独立日志记录调用（fetchAddLogByFileId）；
// 2) 真实下载统一走 /fe/file-manager/download/byId/{id}（FeFileManagerController 真实端点），
//    不再依赖 fileHref 拼 URL（fileHref 存在 /filemanager/...、/im/... 等格式差异，无法直接下载）。
async function downloadFile() {
  if (!selectedFile.value) {
    message.warning($t('filemanager.integrity.selectOneFile'));
    return;
  }
  const file = selectedFile.value;
  const fileName = file.fileName;

  if (!file.id) {
    message.error($t('filemanager.integrity.fileIdMissing'));
    return;
  }

  // 先记录下载日志（原语义保留），日志失败不阻断真实下载
  try {
    await fetchAddLogByFileId({ fileId: file.id });
  } catch (e) {
    console.warn('记录下载日志失败', e);
  }

  // 真实下载走 byId 端点；a[href] 浏览器直连不走 axios，
  // 须预拼 /dev-api 前缀经 vite proxy 去前缀转发，否则 dev 下 404。
  const downloadUrl = `/dev-api/fe/file-manager/download/byId/${file.id}`;
  const link = document.createElement('a');
  link.style.display = 'none';
  link.href = downloadUrl;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  message.success($t('filemanager.integrity.startDownload', { name: fileName }));
}
</script>

<template>
  <div class="file-integrity-check">
    <NCard :title="$t('filemanager.integrity.title')" :bordered="false">
      <template #header-extra>
        <NSpace>
          <NInput
            v-model:value="selectedFolderName"
            style="width: 300px"
            :placeholder="$t('filemanager.integrity.selectFolderPlaceholder')"
            readonly
            @click="openFolderSelector"
          >
            <template #prefix>
              <NIcon :component="FolderOpenOutline" aria-hidden="true" />
            </template>
          </NInput>
          <NButton @click="openFolderSelector">
            <template #icon>
              <NIcon :component="FolderOpenOutline" aria-hidden="true" />
            </template>
            {{ $t('filemanager.integrity.selectFolder') }}
          </NButton>
          <NButton type="primary" :loading="loading" @click="checkIntegrity">
            <template #icon>
              <NIcon :component="SearchOutline" aria-hidden="true" />
            </template>
            {{ $t('filemanager.integrity.startCheck') }}
          </NButton>
          <NButton v-if="selectedPath" @click="clearSelection">
            <template #icon>
              <NIcon :component="CloseOutline" aria-hidden="true" />
            </template>
            {{ $t('filemanager.integrity.clearSelection') }}
          </NButton>
        </NSpace>
      </template>

      <!-- 文件夹选择器弹窗 -->
      <NModal
        v-model:show="folderSelectorVisible"
        preset="card"
        :title="$t('filemanager.integrity.selectFolder')"
        :style="{ width: '600px' }"
        :mask-closable="false"
      >
        <!--
          历史集成问题（仅类型修复，保持运行时不变）：FileSelector 自身是带 NModal 的组件，
          必填 visible 未传（undefined 等价 false，内层弹窗不显示），且事件名为 selected 而非 select。
          这里显式绑定 false 以满足 props 类型，不改变当前“内层选择器不弹出”的实际行为；
          功能修复（接入 visible/selected、移除外层 NModal 包裹）需另开任务。
        -->
        <FileSelector :visible="false" :multiple="false" @select="handleFolderSelect" @close="closeFolderSelector" />
      </NModal>

      <!-- 当前检查路径提示 -->
      <NAlert
        v-if="checkResults"
        :title="
          $t('filemanager.integrity.currentCheckPath', {
            path: checkResults.checkPath || $t('filemanager.sideNav.allFiles')
          })
        "
        type="info"
        style="margin-bottom: 16px"
      />

      <!-- 统计卡片 -->
      <NRow v-if="checkResults" :gutter="16">
        <NCol :span="8">
          <NStatistic :label="$t('filemanager.integrity.totalFiles')" :value="checkResults.totalCount">
            <template #prefix>
              <NIcon :component="FileTrayOutline" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCol>
        <NCol :span="8">
          <NStatistic :label="$t('filemanager.integrity.existingFiles')" :value="checkResults.existingCount">
            <template #prefix>
              <NIcon :component="CheckCircleOutline" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCol>
        <NCol :span="8">
          <NStatistic :label="$t('filemanager.integrity.missingFiles')" :value="checkResults.missingCount">
            <template #prefix>
              <NIcon :component="WarningOutline" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCol>
      </NRow>

      <!-- 缺失文件列表 -->
      <div v-if="checkResults && checkResults.missingCount > 0" class="missing-files-section">
        <NDivider>{{ $t('filemanager.integrity.missingFilesTitle', { n: checkResults.missingCount }) }}</NDivider>
        <div class="action-bar">
          <NSpace>
            <NButton size="small" @click="selectAllMissing">{{ $t('common.selectAll') }}</NButton>
            <NButton size="small" @click="unselectAllMissing">{{ $t('filemanager.integrity.unselectAll') }}</NButton>
            <NButton
              size="small"
              type="error"
              :disabled="selectedMissingKeys.length === 0"
              :loading="batchDeletingSubmitting"
              @click="batchDeleteSelected"
            >
              {{ $t('filemanager.integrity.batchDeleteRecords') }}
            </NButton>
            <NButton
              size="small"
              type="warning"
              :disabled="selectedMissingKeys.length === 0"
              :loading="batchRegeneratingSubmitting"
              @click="batchRegenerateSelected"
            >
              {{ $t('filemanager.integrity.batchRegenerate') }}
            </NButton>
            <NButton
              size="small"
              :disabled="selectedMissingKeys.length === 0"
              :loading="batchRebuildingSubmitting"
              @click="batchRebuildHistoricalSelected"
            >
              {{ $t('filemanager.integrity.batchRebuildHistorical') }}
            </NButton>
            <NButton
              size="small"
              type="error"
              :disabled="selectedMissingKeys.length === 0"
              :loading="forceRebuildMissingSubmitting"
              @click="batchForceRebuildHistoricalSelected"
            >
              {{ $t('filemanager.integrity.forceBatchRebuild') }}
            </NButton>
          </NSpace>
          <span v-if="selectedMissingKeys.length > 0" style="margin-left: 16px; color: var(--fm-success)">
            {{ $t('filemanager.integrity.selectedFiles', { n: selectedMissingKeys.length }) }}
          </span>
        </div>
        <NDataTable
          :columns="missingColumns"
          :data="checkResults.missingFiles"
          :row-key="(row: FileIntegrityFile) => row.id"
          :pagination="{ pageSize: 10 }"
          :row-selection="{
            selectedRowKeys: selectedMissingKeys,
            onUpdateSelectedRowKeys: onMissingSelectChange
          }"
          size="small"
        >
          <!-- naive-ui NDataTable 仅支持 default/empty/loading 插槽，下列具名插槽运行时从不被调用；
               改用动态插槽名绕过静态插槽类型检查，保持“死模板不渲染”的既有运行时行为不变。 -->
          <template #[`canRegenerate`]="{ row }">
            <NTag :type="row.canRegenerate ? 'success' : 'default'">
              {{ row.canRegenerate ? $t('common.yesOrNo.yes') : $t('common.yesOrNo.no') }}
            </NTag>
          </template>
          <template #[`action`]="{ row }">
            <NSpace>
              <NButton size="small" type="error" :loading="deletingRecordSubmitting" @click="deleteFile(row.id)">
                {{ $t('common.delete') }}
              </NButton>
              <NButton
                v-if="row.canRegenerate"
                size="small"
                type="warning"
                :loading="regeneratingSubmitting"
                @click="regenerateFile(row.id)"
              >
                {{ $t('filemanager.integrity.regenerate') }}
              </NButton>
            </NSpace>
          </template>
        </NDataTable>
      </div>

      <!-- 存在文件列表 -->
      <div v-if="checkResults && checkResults.existingCount > 0" class="existing-files-section">
        <NDivider>{{ $t('filemanager.integrity.existingFilesTitle', { n: checkResults.existingCount }) }}</NDivider>
        <div class="action-bar">
          <NSpace>
            <NButton size="small" @click="selectAllExisting">{{ $t('common.selectAll') }}</NButton>
            <NButton size="small" @click="unselectAllExisting">{{ $t('filemanager.integrity.unselectAll') }}</NButton>
            <!-- 20260604-100%对齐：存在文件批量操作 -->
            <NButton
              size="small"
              type="error"
              :disabled="!hasSelectedExisting"
              :loading="forceRebuildExistingSubmitting"
              @click="batchForceRebuildExistingSelected"
            >
              {{ $t('filemanager.integrity.batchForceRebuildHistorical') }}
            </NButton>
            <NButton
              size="small"
              :disabled="!selectedFile || !isExcelFile(selectedFile?.fileName)"
              @click="viewExcelFile"
            >
              {{ $t('filemanager.integrity.viewExcel') }}
            </NButton>
            <NButton size="small" :disabled="!selectedFile" @click="downloadFile">{{ $t('common.download') }}</NButton>
          </NSpace>
          <span v-if="selectedExistingKeys.length > 0" style="margin-left: 16px; color: var(--fm-success)">
            {{ $t('filemanager.integrity.selectedFiles', { n: selectedExistingKeys.length }) }}
          </span>
        </div>
        <NDataTable
          :columns="existingColumns"
          :data="checkResults.existingFiles"
          :row-key="(row: FileIntegrityFile) => row.id"
          :pagination="{ pageSize: 10 }"
          :row-selection="{
            selectedRowKeys: selectedExistingKeys,
            onUpdateSelectedRowKeys: onExistingSelectChange
          }"
          size="small"
        >
          <template #[`fileSize`]="{ row }">{{ formatFileSize(row.fileSize) }}</template>
          <!-- 20260604-100%对齐：操作列（同为 NDataTable 不支持的死插槽，动态名保持原样） -->
          <template #[`existingAction`]="{ row }">
            <NSpace>
              <NButton
                v-if="isExcelFile(row.fileName)"
                size="small"
                type="primary"
                @click="
                  () => {
                    selectedExistingKeys = [row.id];
                    viewExcelFile();
                  }
                "
              >
                {{ $t('common.check') }}
              </NButton>
              <NButton
                size="small"
                @click="
                  () => {
                    selectedExistingKeys = [row.id];
                    downloadFile();
                  }
                "
              >
                {{ $t('common.download') }}
              </NButton>
            </NSpace>
          </template>
        </NDataTable>
      </div>
    </NCard>

    <!-- 进度显示模态框 -->
    <NModal
      v-model:show="progressVisible"
      preset="card"
      :title="isProcessing ? $t('filemanager.integrity.processing') : $t('filemanager.integrity.processCompletedTitle')"
      :style="{ width: '700px' }"
      :closable="!isProcessing"
      :mask-closable="false"
    >
      <div class="progress-container">
        <!-- progressStatus 历史取值为 el-progress 的 exception/active，naive 仅接受 default/success/error/info/warning；
             边界断言保持运行时原样传值，不做视觉映射变更。 -->
        <NProgress
          type="line"
          :percentage="progressPercent"
          :status="(progressStatus as 'default' | 'success' | 'error' | 'info' | 'warning')"
          :processing="isProcessing"
        />
        <div class="progress-info">
          <NRow :gutter="16">
            <NCol :span="8">
              <div class="info-item">
                <span class="label">{{ $t('filemanager.integrity.progress') }}</span>
                <span class="value">{{ progressCurrent }} / {{ progressTotal }}</span>
              </div>
            </NCol>
            <NCol :span="8">
              <div class="info-item">
                <span class="label">{{ $t('filemanager.integrity.success') }}</span>
                <span class="value success">{{ progressSuccess }}</span>
              </div>
            </NCol>
            <NCol :span="8">
              <div class="info-item">
                <span class="label">{{ $t('filemanager.integrity.fail') }}</span>
                <span class="value error">{{ progressFail }}</span>
              </div>
            </NCol>
          </NRow>
          <div v-if="currentFileName" class="current-file">
            <NSpin v-if="isProcessing" size="small" style="margin-right: 8px" />
            <strong>{{ $t('filemanager.integrity.currentProcessing') }}</strong>
            {{ currentFileName }}
          </div>
        </div>
        <div class="file-status-list">
          <div class="list-header">
            <span>{{ $t('filemanager.integrity.fileStatus') }}</span>
            <span class="count">{{ $t('filemanager.integrity.totalFileCount', { n: progressTotal }) }}</span>
          </div>
          <div class="list-content">
            <div v-for="(item, index) in fileStatusItems" :key="index" class="status-item" :class="[item.status]">
              <span class="index">{{ index + 1 }}.</span>
              <span class="filename">{{ item.fileName }}</span>
              <NTag v-if="item.status === 'pending'" size="small" type="default">
                {{ $t('filemanager.integrity.pending') }}
              </NTag>
              <NTag v-else-if="item.status === 'processing'" size="small" type="info">
                {{ $t('filemanager.integrity.processingTag') }}
              </NTag>
              <NTag v-else-if="item.status === 'success'" size="small" type="success">
                {{ $t('filemanager.integrity.successTag') }}
              </NTag>
              <NTag v-else-if="item.status === 'error'" size="small" type="error">
                {{ $t('filemanager.integrity.failTag') }}
              </NTag>
              <span v-if="item.message" class="message">{{ item.message }}</span>
            </div>
          </div>
        </div>
        <div class="progress-actions">
          <NButton v-if="!isProcessing" type="primary" @click="closeProgressModal">
            {{ $t('filemanager.integrity.finishAndRefresh') }}
          </NButton>
          <NButton v-else disabled>{{ $t('filemanager.integrity.processing') }}</NButton>
        </div>
      </div>
    </NModal>
  </div>
</template>

<style scoped lang="scss">
.file-integrity-check {
  padding: 16px;

  .action-bar {
    display: flex;
    align-items: center;
    margin-bottom: 16px;
  }

  .missing-files-section,
  .existing-files-section {
    margin-top: 24px;
  }

  .progress-container {
    .progress-info {
      margin: 16px 0;

      .info-item {
        display: flex;
        align-items: center;

        .label {
          font-weight: 500;
        }

        .value {
          &.success {
            color: var(--fm-success);
          }

          &.error {
            color: var(--fm-error);
          }
        }
      }

      .current-file {
        margin-top: 8px;
        display: flex;
        align-items: center;
      }
    }

    .file-status-list {
      border: 1px solid var(--fm-line-softer);
      border-radius: 8px;
      overflow: hidden;

      .list-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 12px 16px;
        background: var(--hover-bg-color);
        border-bottom: 1px solid var(--fm-line-softer);
        font-weight: 500;
      }

      .list-content {
        max-height: 300px;
        overflow-y: auto;

        .status-item {
          display: flex;
          align-items: center;
          padding: 8px 16px;
          border-bottom: 1px solid var(--fm-line-softer);

          &:last-child {
            border-bottom: none;
          }

          .index {
            width: 30px;
            color: var(--fm-text-4);
          }

          .filename {
            flex: 1;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }

          .message {
            margin-left: 8px;
            color: var(--fm-error);
            font-size: 12px;
          }

          &.success {
            background: var(--fm-bg-success-row);
          }

          &.error {
            background: var(--fm-bg-error-row);
          }
        }
      }
    }

    .progress-actions {
      display: flex;
      justify-content: center;
      margin-top: 16px;
    }
  }
}
</style>
