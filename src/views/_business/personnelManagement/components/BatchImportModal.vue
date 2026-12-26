<script setup lang="ts">
/**
 * 员工批量导入弹窗组件
 * FlowEngine - 员工档案管理模块
 * 功能：Excel批量导入员工档案
 */
import { defineOptions } from 'vue';
import { computed, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NIcon,
  NModal,
  NSpace,
  NSpin,
  NStep,
  NSteps,
  NTag,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, UploadFileInfo } from 'naive-ui';
import {
  CheckmarkCircleOutline,
  CloseCircleOutline,
  CloudUploadOutline,
  DocumentTextOutline,
  DownloadOutline
} from '@vicons/ionicons5';
import { batchImportEmployees, downloadEmployeeTemplate } from '@/service/api/modules/personnel';
import type { EmployeeImportTemplate, ImportResult } from '@/types/api/personnel';
import { getAuthorization } from '@/service/request/shared';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';

const props = defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

defineOptions({ name: 'BatchImportModal' });

const message = useMessage();
const dialog = useDialog();

// 状态
const currentStep = ref(1);
const loading = ref(false);
const importing = ref(false);

// 上传的文件信息
const uploadedFile = ref<{ name: string; size: number } | null>(null);

// 导入结果
const importResult = ref<ImportResult | null>(null);

// 错误列表
interface ErrorRow {
  row: number;
  field: string;
  reason: string;
}

const errorRows = ref<ErrorRow[]>([]);

// 错误表格列
const errorColumns: DataTableColumns<ErrorRow> = [
  {
    title: '行号',
    key: 'row',
    width: 80,
    align: 'center'
  },
  {
    title: '字段',
    key: 'field',
    width: 120
  },
  {
    title: '错误原因',
    key: 'reason'
  }
];

// 导入模板字段说明
const templateFields = [
  { field: 'personnelName', label: '姓名', required: true, example: '张三' },
  { field: 'loginName', label: '登录名', required: true, example: 'zhangsan' },
  { field: 'no', label: '工号', required: false, example: 'EMP001' },
  { field: 'gender', label: '性别', required: false, example: '男/女' },
  { field: 'phone', label: '手机号', required: true, example: '13800138000' },
  { field: 'email', label: '邮箱', required: false, example: 'zhangsan@example.com' },
  { field: 'idCard', label: '身份证', required: false, example: '110101199001011234' },
  { field: 'birthday', label: '出生日期', required: false, example: '1990-01-01' },
  { field: 'nation', label: '民族', required: false, example: '汉族' },
  { field: 'nativePlace', label: '籍贯', required: false, example: '北京' },
  { field: 'maritalStatus', label: '婚姻状态', required: false, example: '未婚/已婚' },
  { field: 'departmentName', label: '部门', required: true, example: '技术部' },
  { field: 'postName', label: '岗位', required: false, example: '工程师' },
  { field: 'entryDate', label: '入职日期', required: false, example: '2024-01-01' },
  { field: 'onJobStatus', label: '在职状态', required: false, example: '在职/离职' },
  { field: 'contractType', label: '合同类型', required: false, example: '正式/临时' },
  { field: 'education', label: '学历', required: false, example: '本科' },
  { field: 'graduateSchool', label: '毕业院校', required: false, example: '清华大学' },
  { field: 'major', label: '专业', required: false, example: '计算机' },
  { field: 'salary', label: '薪资', required: false, example: '10000' }
];

// 步骤标题
const stepTitles = ['下载模板', '上传文件', '导入结果'];

// 下载导入模板
async function handleDownloadTemplate() {
  try {
    loading.value = true;
    const { data: blob, error } = await downloadEmployeeTemplate();
    if (!error && blob) {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `员工导入模板_${Date.now()}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
      message.success('模板下载成功');
    }
  } catch (e) {
    message.error('模板下载失败');
  } finally {
    loading.value = false;
  }
}

// 上传前校验
function handleBeforeUpload(options: { file: UploadFileInfo }) {
  const file = options.file;
  if (!file) return false;
  // 20261126-chenweihua：拦截可执行文件
  if (!beforeUploadGuard(file)) return false;

  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext !== 'xlsx' && ext !== 'xls') {
    message.warning('请上传 Excel 文件（.xlsx 或 .xls）');
    return false;
  }

  const maxSize = 10 * 1024 * 1024; // 10MB
  if ((file.file as any)?.size > maxSize) {
    message.warning('文件大小不能超过 10MB');
    return false;
  }

  return true;
}

// 处理文件上传
async function handleUpload(options: { file: UploadFileInfo; event?: Event }) {
  const file = options.file;
  if (!file) return;

  const response = (file as UploadFileInfo & { response?: { code?: number | string } }).response;
  if (response) {
    if (response.code === 0 || response.code === '0') {
      uploadedFile.value = {
        name: file.name,
        size: (file.file as any)?.size || 0
      };
      message.success('文件上传成功');
    } else {
      message.error('文件上传失败');
    }
  }
}

// 上传完成
function handleUploadFinish(options: { file: UploadFileInfo; event?: Event }) {
  handleUpload(options);
}

// 开始导入
async function handleImport() {
  if (!uploadedFile.value) {
    message.warning('请先上传文件');
    return;
  }

  importing.value = true;
  try {
    const formData = new FormData();
    // 这里需要实际获取上传的文件对象
    const fileInput = document.querySelector('.upload-input') as HTMLInputElement;
    if (fileInput?.files?.[0]) {
      formData.append('file', fileInput.files[0]);
    }

    // 服务层运行时支持 FormData（见 batchImportEmployees 内 instanceof 分支），但参数类型仅声明 JSON items，边界精确断言
    const { data: result, error } = await batchImportEmployees(
      formData as unknown as Parameters<typeof batchImportEmployees>[0]
    );
    if (!error && result) {
      importResult.value = result;
      errorRows.value =
        result.failList?.map((item: { row: number; reason: string }, idx: number) => ({
          row: item.row,
          field: '',
          reason: item.reason
        })) || [];
      currentStep.value = 3;
      emit('success');
      message.success(`导入完成：成功 ${result.successCount} 条，失败 ${result.failCount} 条`);
    }
  } catch (e) {
    message.error('导入失败');
  } finally {
    importing.value = false;
  }
}

// 重新导入
function handleReset() {
  currentStep.value = 1;
  uploadedFile.value = null;
  importResult.value = null;
  errorRows.value = [];
}

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
  handleReset();
}

// 下一步
function handleNext() {
  if (currentStep.value === 1) {
    currentStep.value = 2;
  } else if (currentStep.value === 2) {
    handleImport();
  }
}

// 上一步
function handlePrev() {
  if (currentStep.value > 1) {
    currentStep.value--;
  }
}

// 格式化文件大小
function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Number.parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`;
}

// 下载错误报告
function handleDownloadErrorReport() {
  if (errorRows.value.length === 0) return;

  const content = [
    '行号\t字段\t错误原因',
    ...errorRows.value.map(row => `${row.row}\t${row.field}\t${row.reason}`)
  ].join('\n');

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `导入错误报告_${Date.now()}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="批量导入员工"
    style="width: 800px; max-height: 90vh"
    :mask-closable="false"
    :segmented="{ content: true, footer: true }"
    @update:show="handleClose"
  >
    <div class="import-container">
      <!-- 步骤条 -->
      <NSteps :current="currentStep" class="step-bar">
        <NStep v-for="(title, index) in stepTitles" :key="index" :title="title" />
      </NSteps>

      <!-- 步骤1: 下载模板 -->
      <div v-show="currentStep === 1" class="step-content">
        <NCard title="导入说明" size="small">
          <template #header-extra>
            <NButton type="primary" :loading="loading" @click="handleDownloadTemplate">
              <template #icon>
                <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
              </template>
              下载模板
            </NButton>
          </template>

          <NAlert type="info" :show-icon="true" class="mb-16">请先下载导入模板，按模板格式填写员工信息后上传。</NAlert>

          <div class="template-fields">
            <div class="field-title">模板字段说明：</div>
            <NDataTable
              :columns="[
                { title: '字段名', key: 'field', width: 140 },
                { title: '说明', key: 'label', width: 100 },
                { title: '必填', key: 'required', width: 60, render: row => (row.required ? '是' : '否') },
                { title: '示例', key: 'example' }
              ]"
              :data="templateFields"
              :bordered="true"
              size="small"
              :pagination="false"
            />
          </div>

          <div class="tips mt-16">
            <div class="tips-title">注意事项：</div>
            <ul class="tips-list">
              <li>
                Excel 文件后缀必须是
                <strong>.xlsx</strong>
                或
                <strong>.xls</strong>
              </li>
              <li>文件大小不能超过 10MB</li>
              <li>必填字段（姓名、手机号、部门）不能为空</li>
              <li>日期格式请使用：YYYY-MM-DD（如：2024-01-01）</li>
              <li>性别请填写：男 或 女</li>
              <li>婚姻状态请填写：未婚、已婚、离异、丧偶</li>
            </ul>
          </div>
        </NCard>
      </div>

      <!-- 步骤2: 上传文件 -->
      <div v-show="currentStep === 2" class="step-content">
        <NCard title="上传文件" size="small">
          <div class="upload-area">
            <NUpload
              action="/api/fe/FileUploadServer/uploadFile"
              :headers="{ Authorization: getAuthorization() || '' }"
              :data="{ direName: 'employee' }"
              :show-file-list="false"
              accept=".xlsx,.xls"
              :before-upload="handleBeforeUpload"
              @finish="handleUploadFinish"
            >
              <div class="upload-trigger">
                <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                <div class="upload-text">点击或拖拽上传 Excel 文件</div>
                <div class="upload-tip">支持 .xlsx、.xls 格式</div>
              </div>
            </NUpload>
          </div>

          <div v-if="uploadedFile" class="uploaded-file">
            <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
            <div class="file-info">
              <div class="file-name">{{ uploadedFile.name }}</div>
              <div class="file-size">{{ formatFileSize(uploadedFile.size) }}</div>
            </div>
          </div>
        </NCard>
      </div>

      <!-- 步骤3: 导入结果 -->
      <div v-show="currentStep === 3" class="step-content">
        <NCard title="导入结果" size="small">
          <div class="result-summary">
            <div class="result-item success">
              <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
              <div class="result-num">{{ importResult?.successCount || 0 }}</div>
              <div class="result-label">成功</div>
            </div>
            <div class="result-item error">
              <NIcon aria-hidden="true"><CloseCircleOutline /></NIcon>
              <div class="result-num">{{ importResult?.failCount || 0 }}</div>
              <div class="result-label">失败</div>
            </div>
            <div class="result-item total">
              <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
              <div class="result-num">{{ importResult?.totalCount || 0 }}</div>
              <div class="result-label">总计</div>
            </div>
          </div>

          <NAlert v-if="errorRows.length > 0" type="warning" :show-icon="true" class="mt-16">
            <template #header>存在 {{ errorRows.length }} 条导入失败的记录</template>
            <div class="error-actions">
              <NButton size="small" @click="handleDownloadErrorReport">
                <template #icon>
                  <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
                </template>
                下载错误报告
              </NButton>
            </div>
          </NAlert>

          <NDataTable
            v-if="errorRows.length > 0"
            :columns="errorColumns"
            :data="errorRows"
            :bordered="true"
            size="small"
            class="mt-16"
            :pagination="false"
          />
        </NCard>
      </div>
    </div>

    <template #footer>
      <NSpace justify="space-between">
        <NSpace>
          <NButton v-if="currentStep > 1" @click="handlePrev">上一步</NButton>
        </NSpace>
        <NSpace>
          <NButton @click="handleClose">关闭</NButton>
          <NButton
            v-if="currentStep === 2"
            type="primary"
            :loading="importing"
            :disabled="!uploadedFile"
            @click="handleImport"
          >
            开始导入
          </NButton>
          <NButton v-if="currentStep === 3" type="primary" @click="handleReset">重新导入</NButton>
        </NSpace>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.import-container {
  min-height: 400px;
}

.step-bar {
  margin-bottom: 24px;
}

.step-content {
  min-height: 350px;
}

.mb-16 {
  margin-bottom: 16px;
}

.mt-16 {
  margin-top: 16px;
}

.template-fields {
  margin-top: 16px;
}

.field-title {
  font-weight: 500;
  margin-bottom: 8px;
  color: var(--text-1);
}

.tips {
  background: var(--hover-bg-color);
  padding: 16px;
  border-radius: 6px;
}

.tips-title {
  font-weight: 500;
  margin-bottom: 8px;
  color: var(--text-1);
}

.tips-list {
  margin: 0;
  padding-left: 20px;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.8;
}

.tips-list li {
  margin-bottom: 4px;
}

.upload-area {
  padding: 40px 0;
  display: flex;
  justify-content: center;
}

.upload-trigger {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 40px 60px;
  border: 2px dashed var(--line-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.upload-trigger:hover {
  border-color: #667eea;
  background: rgba(102, 126, 234, 0.05);
}

.upload-text {
  font-size: 16px;
  color: var(--text-1);
}

.upload-tip {
  font-size: 13px;
  color: var(--text-3);
}

.uploaded-file {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  margin-top: 16px;
}

.file-info {
  flex: 1;
}

.file-name {
  font-weight: 500;
  color: var(--text-1);
}

.file-size {
  font-size: 13px;
  color: var(--text-3);
  margin-top: 4px;
}

.result-summary {
  display: flex;
  justify-content: center;
  gap: 48px;
  padding: 24px 0;
}

.result-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.result-num {
  font-size: 32px;
  font-weight: 700;
}

.result-label {
  font-size: 14px;
  color: var(--text-2);
}

.result-item.success .result-num {
  color: #18a058;
}

.result-item.error .result-num {
  color: #d4240e;
}

.result-item.total .result-num {
  color: #667eea;
}

.error-actions {
  margin-top: 8px;
}
</style>
