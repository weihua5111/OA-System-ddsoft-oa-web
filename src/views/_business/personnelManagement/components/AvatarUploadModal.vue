<script setup lang="ts">
/**
 * 头像上传组件
 * FlowEngine - 个人档案模块
 * 功能：用户头像更换
 */
import { ref, watch } from 'vue';
import { NButton, NIcon, NModal, NSpin, NUpload, useMessage } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { CloudUploadOutline } from '@vicons/ionicons5';
import { getAuthorization } from '@/service/request/shared';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';

const props = defineProps<{
  visible: boolean;
  currentAvatar?: string;
  userName?: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success', avatar: string): void;
}>();

defineOptions({ name: 'AvatarUploadModal' });

const message = useMessage();

// 上传状态
const uploading = ref(false);

// 预览URL
const previewUrl = ref(props.currentAvatar || '');

// 上传URL
const uploadUrl = '/api/fe/FileUploadServer/uploadFile';
const uploadHeaders = {
  Authorization: getAuthorization() || ''
};

// 监听visible变化
watch(
  () => props.visible,
  val => {
    if (val) {
      previewUrl.value = props.currentAvatar || '';
    }
  }
);

// 处理文件上传
async function handleUpload(options: { file: UploadFileInfo }) {
  const file = options.file;
  if (!file) return;

  // 验证文件类型
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
  if (!allowedTypes.includes(file.type || '')) {
    message.error('仅支持 jpg、png、gif、webp 格式的图片');
    return;
  }

  // 验证文件大小（2MB）
  const maxSize = 2 * 1024 * 1024;
  if ((file.file?.size || 0) > maxSize) {
    message.error('图片大小不能超过 2MB');
    return;
  }

  uploading.value = true;

  try {
    // 创建本地预览
    const url = URL.createObjectURL(file.file as Blob);
    previewUrl.value = url;

    // 实际应该调用API上传
    // const res = await uploadUserAvatar(formData);
    // previewUrl.value = '/api' + res.relativeUrl;

    message.success('头像上传成功');
    emit('success', previewUrl.value);
  } catch (e) {
    message.error('上传失败，请重试');
  } finally {
    uploading.value = false;
  }
}

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
}

// 确认选择
function handleConfirm() {
  emit('success', previewUrl.value);
  handleClose();
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="更换头像"
    style="width: 400px"
    :mask-closable="false"
    :bordered="false"
    @update:show="val => emit('update:visible', val)"
  >
    <div class="avatar-upload-container">
      <NSpin :show="uploading">
        <!-- 当前头像预览 -->
        <div class="avatar-preview">
          <img v-if="previewUrl" :src="previewUrl" alt="头像预览" class="preview-image" />
          <div v-else class="preview-placeholder">
            {{ userName?.charAt(0) || '用户' }}
          </div>
        </div>

        <!-- 上传区域 -->
        <NUpload
          :action="uploadUrl"
          :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
          :headers="uploadHeaders"
          :data="{ direName: 'avatar' }"
          :show-file-list="false"
          accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
          @finish="options => { void handleUpload(options); }"
        >
          <NButton type="primary" :loading="uploading">
            <template #icon>
              <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
            </template>
            点击上传头像
          </NButton>
        </NUpload>

        <p class="upload-tip">支持 jpg、png、gif、webp 格式，大小不超过 2MB</p>
      </NSpin>
    </div>

    <template #footer>
      <div class="modal-footer">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :disabled="!previewUrl" @click="handleConfirm">确认更换</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.avatar-upload-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 20px;
}

.avatar-preview {
  width: 150px;
  height: 150px;
  border-radius: 50%;
  overflow: hidden;
  background: var(--hover-bg-color);
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px dashed var(--line-color);
}

.preview-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.preview-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 48px;
  color: var(--text-3);
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
}

.upload-tip {
  color: var(--text-3);
  font-size: 12px;
  margin: 0;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
