<script setup lang="ts">
/**
 * 电子签名上传组件
 * FlowEngine - 个人档案模块
 * 功能：用户电子签名上传、预览、删除
 */
import { computed, ref } from 'vue';
import { NButton, NCard, NIcon, NImage, NImageGroup, useMessage } from 'naive-ui';
import { CloseOutline, CloudUploadOutline, EyeOutline } from '@vicons/ionicons5';
import { getAuthorization } from '@/service/request/shared';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';

const props = defineProps<{
  userId: string;
  value?: string;
  editable?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:value', value: string): void;
  (e: 'change', value: string): void;
}>();

defineOptions({ name: 'SignatureUpload' });

const message = useMessage();

// 本地上传状态
const uploadLoading = ref(false);
const previewVisible = ref(false);

// 上传URL
const uploadUrl = '/api/fe/FileUploadServer/uploadFile';
const uploadHeaders = {
  Authorization: getAuthorization() || ''
};

// 当前签名URL
const currentSignature = computed({
  get: () => props.value || '',
  set: val => emit('update:value', val)
});

// 是否有签名
const hasSignature = computed(() => Boolean(currentSignature.value));

// 处理文件上传
async function handleUpload(options: { file: File; event?: ProgressEvent }) {
  if (!options.file) return;
  // 20261126-chenweihua：拦截可执行文件
  if (!beforeUploadGuard(options.file)) return;

  // 验证文件类型
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
  if (!allowedTypes.includes(options.file.type)) {
    message.error('仅支持 jpg、png、gif、webp 格式的图片');
    return;
  }

  // 验证文件大小（2MB）
  const maxSize = 2 * 1024 * 1024;
  if (options.file.size > maxSize) {
    message.error('图片大小不能超过 2MB');
    return;
  }

  uploadLoading.value = true;

  try {
    const formData = new FormData();
    formData.append('file', options.file);
    formData.append('direName', 'signature');

    const response = await fetch(uploadUrl, {
      method: 'POST',
      headers: uploadHeaders,
      body: formData
    });

    const result = await response.json();

    if (result.code === '0' || result.code === 0) {
      const fileUrl = `/api${result.data.relativeUrl}`;
      currentSignature.value = fileUrl;
      emit('change', fileUrl);
      message.success('签名上传成功');
    } else {
      message.error(result.message || '上传失败');
    }
  } catch (e) {
    console.error('签名上传失败', e);
    message.error('上传失败，请重试');
  } finally {
    uploadLoading.value = false;
  }
}

// 处理文件输入变化
function handleFileChange(e: Event) {
  const input = e.target as HTMLInputElement;
  if (input.files && input.files.length > 0) {
    const file = input.files[0];
    handleUpload({ file });
    // 清空input以便重复选择同一文件
    input.value = '';
  }
}

// 删除签名
function handleDelete() {
  currentSignature.value = '';
  emit('change', '');
  message.success('签名已删除');
}

// 预览签名
function handlePreview() {
  if (currentSignature.value) {
    previewVisible.value = true;
  }
}
</script>

<template>
  <div class="signature-upload">
    <div class="section-header">
      <span class="section-title">电子签名</span>
    </div>

    <div class="signature-content">
      <!-- 有签名时显示 -->
      <div v-if="hasSignature" class="signature-preview">
        <div class="signature-image-wrapper">
          <img :src="currentSignature" alt="电子签名" class="signature-image" />
        </div>

        <div v-if="editable" class="signature-actions">
          <NButton size="small" type="primary" @click="handlePreview">
            <template #icon>
              <NIcon aria-hidden="true"><EyeOutline /></NIcon>
            </template>
            预览
          </NButton>
          <NButton size="small" type="error" @click="handleDelete">
            <template #icon>
              <NIcon aria-hidden="true"><CloseOutline /></NIcon>
            </template>
            删除
          </NButton>
        </div>
      </div>

      <!-- 无签名时显示上传按钮 -->
      <div v-else class="signature-empty">
        <label v-if="editable" class="upload-trigger">
          <input
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
            style="display: none"
            @change="handleFileChange"
          />
          <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
          <span class="upload-text">点击上传签名</span>
          <span class="upload-hint">支持 jpg、png，大小不超过 2MB</span>
        </label>
        <div v-else class="no-signature">暂无签名</div>
      </div>
    </div>

    <!-- 图片预览 -->
    <NImageGroup v-if="hasSignature">
      <NImage v-if="previewVisible" :src="currentSignature" :show-toolbar="false" @click="previewVisible = false" />
    </NImageGroup>
  </div>
</template>

<style scoped>
.signature-upload {
  padding: 16px 0;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.signature-content {
  border: 2px dashed var(--line-color);
  border-radius: 8px;
  padding: 24px;
  min-height: 150px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.signature-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  width: 100%;
}

.signature-image-wrapper {
  max-width: 300px;
  max-height: 120px;
  border: 1px solid var(--line-color);
  border-radius: 4px;
  overflow: hidden;
  background: rgb(var(--container-bg-color));
  display: flex;
  align-items: center;
  justify-content: center;
}

.signature-image {
  max-width: 100%;
  max-height: 120px;
  object-fit: contain;
}

.signature-actions {
  display: flex;
  gap: 8px;
}

.signature-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.upload-trigger {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 20px 40px;
  border: 1px dashed var(--line-color);
  border-radius: 8px;
  transition: border-color 0.3s;
}

.upload-trigger:hover {
  border-color: #18a058;
}

.upload-text {
  color: var(--text-1);
  font-size: 14px;
}

.upload-hint {
  color: var(--text-3);
  font-size: 12px;
}

.no-signature {
  color: var(--text-3);
  font-size: 14px;
}
</style>
