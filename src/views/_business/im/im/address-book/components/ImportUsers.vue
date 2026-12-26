<script setup lang="ts">
/**
 * FlowEngine IM 批量导入用户组件
 * Excel批量导入用户功能
 * @author chenweihua
 */
import { ref } from 'vue';
import { NButton, NDivider, NModal, NResult, NSpace, NUpload, useMessage } from 'naive-ui';
import type { UploadCustomRequestOptions, UploadFileInfo } from 'naive-ui';
import { fetchImportTemplate, fetchImportUsers } from '../api';

interface Props {
  show: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();

// 下载模板
async function downloadTemplate() {
  try {
    // request 统一返回 { data, error }，二进制体挂在 data 上
    const { data: blob, error: downloadError } = await fetchImportTemplate();
    if (downloadError || !blob) throw new Error('模板下载失败');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = '用户导入模板.xlsx';
    link.click();
    URL.revokeObjectURL(url);
    message.success('模板下载成功');
  } catch (error) {
    message.error('模板下载失败');
  }
}

// 上传状态
const uploading = ref(false);
const importResult = ref<{ success: boolean; message: string } | null>(null);
const showResult = ref(false);

// 处理上传
async function handleUpload(options: UploadCustomRequestOptions) {
  const file = options.file.file;
  if (!file) return;

  // 检查文件格式
  const fileName = file.name;
  const ext = fileName.substring(fileName.lastIndexOf('.') + 1).toLowerCase();
  if (ext !== 'xlsx' && ext !== 'xls') {
    message.error('只能上传 xlsx/xls 格式文件');
    return;
  }

  uploading.value = true;
  importResult.value = null;

  try {
    const formData = new FormData();
    formData.append('file', file);
    // request 统一返回 { data, error }，导入结果在 data 上
    const { data } = await fetchImportUsers(formData);
    const successCount = data?.successCount ?? 0;
    const messageText = data?.message || `导入完成：成功 ${successCount} 条，失败 ${data?.failCount ?? 0} 条`;
    importResult.value = {
      success: successCount > 0,
      message: messageText
    };
    showResult.value = true;
    if (successCount > 0) {
      emit('success');
    }
  } catch (error: any) {
    importResult.value = {
      success: false,
      message: error.message || '导入失败'
    };
    showResult.value = true;
  } finally {
    uploading.value = false;
  }
}

// 关闭弹窗
function handleClose() {
  emit('update:show', false);
  importResult.value = null;
  showResult.value = false;
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="批量导入用户"
    style="width: 480px"
    :mask-closable="false"
    @update:show="val => emit('update:show', val)"
    @close="handleClose"
  >
    <div v-if="!showResult" class="import-container">
      <div class="import-step">
        <div class="step-title">导入步骤</div>
        <div class="step-content">
          <div class="step-item">
            <span class="step-num">1</span>
            <span>下载导入模板</span>
            <NButton text type="primary" @click="downloadTemplate">
              <i class="i-carbon-download mr-1" />
              下载模板
            </NButton>
          </div>
          <div class="step-item">
            <span class="step-num">2</span>
            <span>填写Excel模板</span>
          </div>
          <div class="step-item">
            <span class="step-num">3</span>
            <span>上传填好的Excel文件</span>
          </div>
        </div>
      </div>

      <NDivider />

      <div class="upload-area">
        <NUpload :show-file-list="true" accept=".xlsx,.xls" :custom-request="handleUpload" :disabled="uploading">
          <NButton type="primary" :loading="uploading" size="large">
            <template v-if="uploading">导入中...</template>
            <template v-else>
              <i class="i-carbon-upload mr-1" />
              选择文件上传
            </template>
          </NButton>
        </NUpload>
        <p class="upload-tip">支持 .xlsx, .xls 格式文件</p>
      </div>
    </div>

    <div v-else class="result-container">
      <NResult
        :status="importResult?.success ? 'success' : 'error'"
        :title="importResult?.success ? '导入成功' : '导入失败'"
        :description="importResult?.message"
      />
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">关闭</NButton>
        <NButton v-if="showResult" type="primary" @click="showResult = false">继续导入</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.import-container {
  padding: 16px 0;
}

.import-step {
  margin-bottom: 16px;
}

.step-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
}

.step-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.step-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--text-2);
}

.step-num {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: rgb(var(--primary-color));
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  flex-shrink: 0;
}

.upload-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 24px 0;
}

.upload-tip {
  font-size: 12px;
  color: var(--text-3);
}

.result-container {
  padding: 24px 0;
}
</style>
