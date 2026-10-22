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
  fetchCheckFileIntegrity,
  fetchBatchDeleteMissingFiles,
  fetchRegenerateFile,
  fetchRebuildHistoricalData,
  fetchForceRebuildHistoricalData,
  // ✅ 20261003-陈伟华：补全缺失导入——第 371/624 行已调用 fetchRebuildHistoricalDataByOrigUrl，
  // 原 import 遗漏导致运行时 ReferenceError，属既有断链 bug。
  fetchRebuildHistoricalDataByOrigUrl,
  fetchRebuildHistoricalDataByFileId,
  fetchResetFlowRebuiltSet,
  type FileIntegrityResult,
  type FileIntegrityFile
} from '@/service/api/file-library';
import { fetchAddLogByFileId } from '@/service/api/file';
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
// ✅ 20260604-100%对齐：缺失文件表格列（与旧系统一致）
const missingColumns = [
  { title: '文件名', key: 'fileName', ellipsis: true, width: 350 },
  { title: '所在路径', key: 'parentPath', ellipsis: true },
  { title: '创建时间', key: 'createDate', width: 170 },
  { title: '可重建', key: 'canRegenerate', width: 80 },
  { title: '操作', key: 'action', width: 150 }
];

// ✅ 20260604-100%对齐：存在文件表格列
const existingColumns = [
  { title: '文件名', key: 'fileName', ellipsis: true, width: 300 },
  { title: '所在路径', key: 'parentPath', ellipsis: true },
  { title: '文件大小', key: 'fileSize', width: 100 },
  { title: '最后修改', key: 'lastModified', width: 170 },
  { title: '操作', key: 'existingAction', width: 150 }
];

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

// 检查完整性
async function checkIntegrity() {
  loading.value = true;
  try {
    const res = await fetchCheckFileIntegrity({
      parentPath: selectedPath.value || undefined
    });
    if (res?.data) {
      checkResults.value = res.data;
      message.success('检查完成');
    } else {
      checkResults.value = null;
      message.warning('未获取到检查结果');
    }
  } catch (error: any) {
    console.error('检查失败:', error);
    message.error(error?.message || '检查失败');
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

// 格式化日期时间
function formatDateTime(dateStr?: string): string {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  } catch {
    return dateStr;
  }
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
    title: '确认删除',
    content: '确定要删除该文件记录吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchBatchDeleteMissingFiles([fileId]);
        message.success('删除成功');
        // 刷新检查结果
        await checkIntegrity();
      } catch (error: any) {
        message.error(error?.message || '删除失败');
      }
    }
  });
}

// 重新生成单个文件
async function regenerateFile(fileId: string | number) {
  dialog.info({
    title: '确认重新生成',
    content: '确定要重新生成该文件吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchRegenerateFile(fileId);
        message.success('重新生成成功');
        await checkIntegrity();
      } catch (error: any) {
        message.error(error?.message || '重新生成失败');
      }
    }
  });
}

// 批量删除缺失文件记录
async function batchDeleteSelected() {
  if (selectedMissingKeys.value.length === 0) {
    message.warning('请先选择要删除的文件');
    return;
  }

  dialog.warning({
    title: '批量删除',
    content: `确定要删除选中的 ${selectedMissingKeys.value.length} 个文件记录吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await fetchBatchDeleteMissingFiles(selectedMissingKeys.value);
        message.success(`成功删除 ${res?.data?.successCount || selectedMissingKeys.value.length} 个文件`);
        selectedMissingKeys.value = [];
        await checkIntegrity();
      } catch (error: any) {
        message.error(error?.message || '删除失败');
      }
    }
  });
}

// 批量重新生成
async function batchRegenerateSelected() {
  if (selectedMissingKeys.value.length === 0) {
    message.warning('请先选择要重新生成的文件');
    return;
  }

  dialog.info({
    title: '批量重新生成',
    content: `确定要重新生成选中的 ${selectedMissingKeys.value.length} 个文件吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      await processBatch(selectedMissingKeys.value, fetchRebuildHistoricalData, '重新生成');
    }
  });
}

// 批量重建历史数据
async function batchRebuildHistoricalSelected() {
  if (selectedMissingKeys.value.length === 0) {
    message.warning('请先选择要重建的文件');
    return;
  }

  dialog.warning({
    title: '批量重建历史数据',
    content: `确定要重建选中的 ${selectedMissingKeys.value.length} 个文件的历史数据吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      await processBatch(selectedMissingKeys.value, fetchRebuildHistoricalData, '重建');
    }
  });
}

// ✅ 20260604-100%对齐：强制批量重建历史数据
// 旧系统流程：先调用jeespring创建空白文件，再调用flowsvc重建历史数据
async function batchForceRebuildHistoricalSelected() {
  if (selectedMissingKeys.value.length === 0) {
    message.warning('请先选择要重建的文件');
    return;
  }

  const selectedFiles = checkResults.value?.missingFiles?.filter(f => selectedMissingKeys.value.includes(f.id)) || [];

  dialog.error({
    title: '强制批量重建',
    content: `确定要强制重建选中的 ${selectedFiles.length} 个文件吗？此操作可能会覆盖现有数据！`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      await doForceRebuildHistoricalFiles(selectedFiles);
    }
  });
}

// ✅ 20260604-100%对齐：执行强制批量重建历史数据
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
        fileStatusItems.value[i].message = '非Excel文件，已跳过';
        progressSuccess.value++;
        skippedCount++;
        continue;
      }

      // 从文件名提取流程名称
      const processName = extractProcessNameFromFileName(fileName);

      if (!processName) {
        fileStatusItems.value[i].status = 'success';
        fileStatusItems.value[i].message = '无法识别流程名称，已跳过';
        progressSuccess.value++;
        skippedCount++;
        continue;
      }

      // 检查该流程是否已经重建过
      if (flowRebuiltSet.has(processName)) {
        fileStatusItems.value[i].status = 'success';
        fileStatusItems.value[i].message = '流程已重建';
        progressSuccess.value++;
        continue;
      }

      // ✅ 20260604-100%对齐：第一步，调用jeespring创建空白文件
      await fetchForceRebuildHistoricalData({ fileId: file.id });

      // ✅ 20260604-100%对齐：第二步，调用flowsvc重建历史数据（传递文件名）
      const res = await fetchRebuildHistoricalDataByOrigUrl({ origUrl: fileName });

      if (res?.data?.success !== false) {
        flowRebuiltSet.add(processName);
        progressSuccess.value++;
        const data = res?.data || {};
        fileStatusItems.value[i].status = 'success';
        fileStatusItems.value[i].message = `重建完成: ${data.successCount || 0}条成功`;
      } else {
        progressFail.value++;
        fileStatusItems.value[i].status = 'error';
        fileStatusItems.value[i].message = res?.data?.message || '重建失败';
      }
    } catch (error: any) {
      progressFail.value++;
      fileStatusItems.value[i].status = 'error';
      fileStatusItems.value[i].message = error?.message || '操作失败';
    }

    // 延迟，避免请求过快
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  isProcessing.value = false;
  currentFileName.value = '';
  selectedMissingKeys.value = [];

  // 显示统计
  if (skippedCount > 0) {
    message.info(`处理完成: 成功 ${progressSuccess.value}, 失败 ${progressFail.value}, 跳过 ${skippedCount}`);
  } else {
    message.success(`处理完成: 成功 ${progressSuccess.value}, 失败 ${progressFail.value}`);
  }
}

// 批量处理函数
async function processBatch(
  fileIds: (string | number)[],
  apiFunc: (id: string | number) => Promise<any>,
  actionName: string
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
      fileStatusItems.value[i].message = error?.message || '操作失败';
      progressFail.value++;
    }
  }

  isProcessing.value = false;
  currentFileName.value = '';
  message.success(`${actionName}完成: 成功 ${progressSuccess.value}, 失败 ${progressFail.value}`);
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

// ✅ 20260604-100%对齐：存在文件相关计算属性
const hasSelectedExisting = computed(() => selectedExistingKeys.value.length > 0);

const selectedFile = computed(() => {
  if (selectedExistingKeys.value.length === 1) {
    const fileId = selectedExistingKeys.value[0];
    return checkResults.value?.existingFiles?.find(f => f.id === fileId);
  }
  return null;
});

// ✅ 20260604-100%对齐：存在文件全选/取消全选
function selectAllExisting() {
  if (checkResults.value?.existingFiles) {
    selectedExistingKeys.value = checkResults.value.existingFiles.map(f => f.id);
  }
}

function unselectAllExisting() {
  selectedExistingKeys.value = [];
}

// ✅ 20260604-100%对齐：判断是否是Excel文件
function isExcelFile(fileName?: string): boolean {
  if (!fileName) return false;
  const ext = fileName.toLowerCase();
  return ext.endsWith('.xls') || ext.endsWith('.xlsx') || ext.endsWith('.et');
}

// ✅ 20260604-100%对齐：从文件名提取流程名称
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

// ✅ 20260604-100%对齐：批量强制重建存在文件的历史数据
async function batchForceRebuildExistingSelected() {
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

// ✅ 20260604-100%对齐：执行存在文件的强制批量重建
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

  // ✅ 20260604-100%对齐：重置流程重建记录（避免重复调用flowsvc）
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
        fileStatusItems.value[i].message = '非Excel文件，已跳过';
        progressSuccess.value++;
        skippedCount++;
        continue;
      }

      // 从文件名提取流程名称
      const processName = extractProcessNameFromFileName(fileName);

      if (!processName) {
        fileStatusItems.value[i].status = 'success';
        fileStatusItems.value[i].message = '无法识别流程名称，已跳过';
        progressSuccess.value++;
        skippedCount++;
        continue;
      }

      // 检查该流程是否已经重建过
      if (flowRebuiltSet.has(processName)) {
        fileStatusItems.value[i].status = 'success';
        fileStatusItems.value[i].message = '流程已重建';
        progressSuccess.value++;
        continue;
      }

      // ✅ 20260604-100%对齐：调用flowsvc API重建该流程的所有历史数据（传递文件名）
      const res = await fetchRebuildHistoricalDataByOrigUrl({ origUrl: fileName });

      if (res?.data?.success !== false) {
        flowRebuiltSet.add(processName);
        progressSuccess.value++;
        const data = res?.data || {};
        fileStatusItems.value[i].status = 'success';
        fileStatusItems.value[i].message = `重建完成: ${data.successCount || 0}条成功`;
      } else {
        progressFail.value++;
        fileStatusItems.value[i].status = 'error';
        fileStatusItems.value[i].message = res?.data?.message || '重建失败';
      }
    } catch (error: any) {
      progressFail.value++;
      fileStatusItems.value[i].status = 'error';
      fileStatusItems.value[i].message = error?.message || '操作失败';
    }

    // 延迟，避免请求过快
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  isProcessing.value = false;
  currentFileName.value = '';
  selectedExistingKeys.value = [];

  // 显示统计
  if (skippedCount > 0) {
    message.info(`处理完成: 成功 ${progressSuccess.value}, 失败 ${progressFail.value}, 跳过 ${skippedCount}`);
  } else {
    message.success(`处理完成: 成功 ${progressSuccess.value}, 失败 ${progressFail.value}`);
  }
}

// ✅ 20260604-已对齐：查看Excel文件
function viewExcelFile() {
  if (!selectedFile.value) {
    message.warning('请先选择一个Excel文件');
    return;
  }
  const fileId = selectedFile.value.id;
  window.open(`/file/pdfDetail?fileId=${fileId}&type=excel`);
}

// ✅ 20260604-已对齐：下载文件
// ✅ 20261002-陈伟华：P2-10/P1-7 修复——
// 1) 原 /admin/file_manager/addLogByFileId 前缀错误（后端为 /admin/file_manager_log），
//    且该端点只记日志不返回文件流，抽离为独立日志记录调用（fetchAddLogByFileId）；
// 2) 真实下载统一走 /fe/file-manager/download/byId/{id}（FeFileManagerController 真实端点），
//    不再依赖 fileHref 拼 URL（fileHref 存在 /filemanager/...、/im/... 等格式差异，无法直接下载）。
async function downloadFile() {
  if (!selectedFile.value) {
    message.warning('请先选择一个文件');
    return;
  }
  const file = selectedFile.value;
  const fileName = file.fileName;

  if (!file.id) {
    message.error('文件ID不存在,无法下载');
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
  message.success(`开始下载: ${fileName}`);
}
</script>

<template>
  <div class="file-integrity-check">
    <NCard title="文件完整性检查" :bordered="false">
      <template #header-extra>
        <NSpace>
          <NInput
            v-model:value="selectedFolderName"
            style="width: 300px"
            placeholder="请选择要检查的文件夹"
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
            选择文件夹
          </NButton>
          <NButton type="primary" :loading="loading" @click="checkIntegrity">
            <template #icon>
              <NIcon :component="SearchOutline" aria-hidden="true" />
            </template>
            开始检查
          </NButton>
          <NButton v-if="selectedPath" @click="clearSelection">
            <template #icon>
              <NIcon :component="CloseOutline" aria-hidden="true" />
            </template>
            清除选择
          </NButton>
        </NSpace>
      </template>

      <!-- 文件夹选择器弹窗 -->
      <NModal
        v-model:show="folderSelectorVisible"
        preset="card"
        title="选择文件夹"
        :style="{ width: '600px' }"
        :mask-closable="false"
      >
        <FileSelector :multiple="false" @select="handleFolderSelect" @close="closeFolderSelector" />
      </NModal>

      <!-- 当前检查路径提示 -->
      <NAlert
        v-if="checkResults"
        :title="'当前检查路径: ' + (checkResults.checkPath || '全部文件')"
        type="info"
        style="margin-bottom: 16px"
      />

      <!-- 统计卡片 -->
      <NRow v-if="checkResults" :gutter="16">
        <NCol :span="8">
          <NStatistic label="总文件数" :value="checkResults.totalCount">
            <template #prefix>
              <NIcon :component="FileTrayOutline" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCol>
        <NCol :span="8">
          <NStatistic label="存在的文件" :value="checkResults.existingCount">
            <template #prefix>
              <NIcon :component="CheckCircleOutline" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCol>
        <NCol :span="8">
          <NStatistic label="缺失的文件" :value="checkResults.missingCount">
            <template #prefix>
              <NIcon :component="WarningOutline" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCol>
      </NRow>

      <!-- 缺失文件列表 -->
      <div v-if="checkResults && checkResults.missingCount > 0" class="missing-files-section">
        <NDivider>缺失的文件 ({{ checkResults.missingCount }})</NDivider>
        <div class="action-bar">
          <NSpace>
            <NButton size="small" @click="selectAllMissing">全选</NButton>
            <NButton size="small" @click="unselectAllMissing">取消全选</NButton>
            <NButton
              size="small"
              type="error"
              :disabled="selectedMissingKeys.length === 0"
              @click="batchDeleteSelected"
            >
              批量删除记录
            </NButton>
            <NButton
              size="small"
              type="warning"
              :disabled="selectedMissingKeys.length === 0"
              @click="batchRegenerateSelected"
            >
              批量重新生成
            </NButton>
            <NButton size="small" :disabled="selectedMissingKeys.length === 0" @click="batchRebuildHistoricalSelected">
              批量重建历史数据
            </NButton>
            <NButton
              size="small"
              type="error"
              :disabled="selectedMissingKeys.length === 0"
              @click="batchForceRebuildHistoricalSelected"
            >
              强制批量重建
            </NButton>
          </NSpace>
          <span v-if="selectedMissingKeys.length > 0" style="margin-left: 16px; color: var(--fm-success)">
            已选择 {{ selectedMissingKeys.length }} 个文件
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
          <template #createDate="{ row }">{{ formatDateTime(row.createDate) }}</template>
          <template #canRegenerate="{ row }">
            <NTag :type="row.canRegenerate ? 'success' : 'default'">
              {{ row.canRegenerate ? '是' : '否' }}
            </NTag>
          </template>
          <template #action="{ row }">
            <NSpace>
              <NButton size="small" type="error" @click="deleteFile(row.id)">删除</NButton>
              <NButton v-if="row.canRegenerate" size="small" type="warning" @click="regenerateFile(row.id)">
                重新生成
              </NButton>
            </NSpace>
          </template>
        </NDataTable>
      </div>

      <!-- 存在文件列表 -->
      <div v-if="checkResults && checkResults.existingCount > 0" class="existing-files-section">
        <NDivider>存在的文件 ({{ checkResults.existingCount }})</NDivider>
        <div class="action-bar">
          <NSpace>
            <NButton size="small" @click="selectAllExisting">全选</NButton>
            <NButton size="small" @click="unselectAllExisting">取消全选</NButton>
            <!-- ✅ 20260604-100%对齐：存在文件批量操作 -->
            <NButton
              size="small"
              type="error"
              :disabled="!hasSelectedExisting"
              @click="batchForceRebuildExistingSelected"
            >
              批量强制重建历史数据
            </NButton>
            <NButton
              size="small"
              :disabled="!selectedFile || !isExcelFile(selectedFile?.fileName)"
              @click="viewExcelFile"
            >
              查看Excel
            </NButton>
            <NButton size="small" :disabled="!selectedFile" @click="downloadFile">下载</NButton>
          </NSpace>
          <span v-if="selectedExistingKeys.length > 0" style="margin-left: 16px; color: var(--fm-success)">
            已选择 {{ selectedExistingKeys.length }} 个文件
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
          <template #fileSize="{ row }">{{ formatFileSize(row.fileSize) }}</template>
          <template #lastModified="{ row }">{{ formatDateTime(row.lastModified) }}</template>
          <!-- ✅ 20260604-100%对齐：操作列 -->
          <template #existingAction="{ row }">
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
                查看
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
                下载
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
      :title="isProcessing ? '处理中...' : '处理完成'"
      :style="{ width: '700px' }"
      :closable="!isProcessing"
      :mask-closable="false"
    >
      <div class="progress-container">
        <NProgress type="line" :percentage="progressPercent" :status="progressStatus" :processing="isProcessing" />
        <div class="progress-info">
          <NRow :gutter="16">
            <NCol :span="8">
              <div class="info-item">
                <span class="label">进度：</span>
                <span class="value">{{ progressCurrent }} / {{ progressTotal }}</span>
              </div>
            </NCol>
            <NCol :span="8">
              <div class="info-item">
                <span class="label">成功：</span>
                <span class="value success">{{ progressSuccess }}</span>
              </div>
            </NCol>
            <NCol :span="8">
              <div class="info-item">
                <span class="label">失败：</span>
                <span class="value error">{{ progressFail }}</span>
              </div>
            </NCol>
          </NRow>
          <div v-if="currentFileName" class="current-file">
            <NSpin v-if="isProcessing" size="small" style="margin-right: 8px" />
            <strong>当前处理：</strong>
            {{ currentFileName }}
          </div>
        </div>
        <div class="file-status-list">
          <div class="list-header">
            <span>文件处理状态</span>
            <span class="count">共 {{ progressTotal }} 个文件</span>
          </div>
          <div class="list-content">
            <div v-for="(item, index) in fileStatusItems" :key="index" class="status-item" :class="[item.status]">
              <span class="index">{{ index + 1 }}.</span>
              <span class="filename">{{ item.fileName }}</span>
              <NTag v-if="item.status === 'pending'" size="small" type="default">等待中</NTag>
              <NTag v-else-if="item.status === 'processing'" size="small" type="info">处理中</NTag>
              <NTag v-else-if="item.status === 'success'" size="small" type="success">成功</NTag>
              <NTag v-else-if="item.status === 'error'" size="small" type="error">失败</NTag>
              <span v-if="item.message" class="message">{{ item.message }}</span>
            </div>
          </div>
        </div>
        <div class="progress-actions">
          <NButton v-if="!isProcessing" type="primary" @click="closeProgressModal">完成并刷新</NButton>
          <NButton v-else disabled>处理中...</NButton>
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
