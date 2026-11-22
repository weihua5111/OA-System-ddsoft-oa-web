<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCheckbox,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NUpload,
  useMessage
} from 'naive-ui';
import type { FormInst, FormRules, UploadCustomRequestOptions } from 'naive-ui';
import { CloudDownloadOutline } from '@vicons/ionicons5';
import { type FileInfo, uploadFile } from '@/service/api/system/personal-setting';
import { upsertVersion } from '../store';
import type { AppPlatform, AppVersionConfig, AppVersionStatus } from '../data';

const props = defineProps<{
  visible: boolean;
  editData?: any;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);

const platformOptions = [
  { label: 'Android', value: 'android' },
  { label: 'iOS', value: 'ios' },
  { label: 'Windows', value: 'windows' },
  { label: 'macOS', value: 'mac' }
];

const rules: FormRules = {
  versionName: [{ required: true, message: '请输入版本名称', trigger: 'blur' }],
  versionCode: [{ required: true, type: 'number', message: '请输入版本号', trigger: 'blur' }],
  platform: [{ required: true, message: '请选择平台', trigger: 'change' }]
};

const formData = reactive({
  id: '',
  versionName: '',
  versionCode: null as number | null,
  platform: null as string | null,
  minVersion: '',
  downloadUrl: '',
  fileName: '',
  fileSize: '',
  changelog: '',
  isForce: false,
  isLatest: true,
  status: 'draft'
});

const visible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

const isEdit = computed(() => Boolean(props.editData));

const resetForm = () => {
  formData.id = '';
  formData.versionName = '';
  formData.versionCode = null;
  formData.platform = null;
  formData.minVersion = '';
  formData.downloadUrl = '';
  formData.fileName = '';
  formData.fileSize = '';
  formData.changelog = '';
  formData.isForce = false;
  formData.isLatest = true;
  formData.status = 'draft';
};

watch(
  () => props.visible,
  val => {
    if (val) {
      if (props.editData) {
        Object.assign(formData, props.editData);
      } else {
        resetForm();
      }
    }
  }
);

/** 文件大小按上传返回的字节数换算成展示口径（与版本列表「86.4 MB」一致） */
const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/**
 * 统一附件上传（docs/20260812-统一附件上传使用指南.md）：
 * 复用 uploadFile 走 /admin/file_upload/direct，模块标识 app，不再自拼上传请求；
 * 配置里只存返回的 fileHref 相对路径，下载页直接用该路径下载。
 */
const handleUploadRequest = async ({ file, onFinish, onError }: UploadCustomRequestOptions) => {
  const raw = file.file as File;
  try {
    const uploaded = await uploadFile(raw, 'app');
    const info: FileInfo | undefined = Array.isArray(uploaded) ? uploaded[0] : (uploaded as FileInfo);
    if (!info?.fileHref) {
      throw new Error('上传结果缺少文件路径');
    }
    // fileHref 可能不带前导 /，补全后才是可直接访问的静态资源路径
    formData.downloadUrl = info.fileHref.startsWith('/') ? info.fileHref : `/${info.fileHref}`;
    formData.fileName = info.fileName || raw.name;
    formData.fileSize = formatFileSize(info.fileSize ?? raw.size);
    message.success('文件上传成功');
    onFinish();
  } catch (error: any) {
    message.error(error?.message || '文件上传失败');
    onError();
  }
};

const handleClose = () => {
  emit('update:visible', false);
};

/** 发布时间按配置列表的展示口径存成 YYYY-MM-DD HH:mm，下载页直接展示不再二次格式化 */
const nowText = () => {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const handleSubmit = async () => {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  const record: AppVersionConfig = {
    id: formData.id || `version_${Date.now()}`,
    versionName: formData.versionName.trim(),
    versionCode: formData.versionCode as number,
    platform: formData.platform as AppPlatform,
    minVersion: formData.minVersion.trim() || undefined,
    downloadUrl: formData.downloadUrl || undefined,
    fileName: formData.fileName || undefined,
    fileSize: formData.fileSize.trim() || undefined,
    changelog: formData.changelog.trim() || undefined,
    isForce: formData.isForce,
    isLatest: formData.isLatest,
    status: formData.status as AppVersionStatus,
    createTime: props.editData?.createTime || nowText()
  };

  upsertVersion(record);
  message.success(isEdit.value ? '版本更新成功' : '版本创建成功');
  emit('success');
  handleClose();
};
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="isEdit ? '编辑版本' : '新增版本'"
    style="width: 600px"
    :mask-closable="false"
  >
    <NForm ref="formRef" :model="formData" :rules="rules" label-placement="left" label-width="100">
      <NFormItem label="版本名称" path="versionName">
        <NInput v-model:value="formData.versionName" placeholder="如: 3.2.1" />
      </NFormItem>

      <NFormItem label="版本号" path="versionCode">
        <NInputNumber v-model:value="formData.versionCode" :min="1" placeholder="如: 321" style="width: 100%" />
      </NFormItem>

      <NFormItem label="平台" path="platform">
        <NSelect v-model:value="formData.platform" :options="platformOptions" placeholder="请选择平台" />
      </NFormItem>

      <NFormItem label="最低版本" path="minVersion">
        <NInput v-model:value="formData.minVersion" placeholder="低于此版本将提示更新（留空表示无限制）" />
      </NFormItem>

      <NFormItem label="APK/IPK文件" path="file">
        <!-- 统一附件上传：custom-request 复用 uploadFile；文件信息用下方 uploaded-file 展示，关闭默认列表避免重复 -->
        <NUpload :max="1" :show-file-list="false" accept=".apk,.ipa,.exe,.dmg" :custom-request="handleUploadRequest">
          <NButton>点击上传</NButton>
        </NUpload>
        <div v-if="formData.downloadUrl" class="uploaded-file">
          <NIcon :component="CloudDownloadOutline" aria-hidden="true" />
          <span>{{ formData.fileName || '已上传文件' }}</span>
        </div>
      </NFormItem>

      <NFormItem label="文件大小">
        <NInput v-model:value="formData.fileSize" placeholder="如: 45.6 MB" />
      </NFormItem>

      <NFormItem label="更新说明" path="changelog">
        <NInput
          v-model:value="formData.changelog"
          type="textarea"
          placeholder="请输入更新说明（支持多行）"
          :autosize="{ minRows: 4, maxRows: 8 }"
        />
      </NFormItem>

      <NFormItem label="版本选项">
        <NSpace>
          <NCheckbox v-model:checked="formData.isForce">强制更新</NCheckbox>
          <NCheckbox v-model:checked="formData.isLatest">设为最新版本</NCheckbox>
          <NCheckbox
            :checked="formData.status === 'published'"
            @update:checked="
              (checked: boolean) => {
                formData.status = checked ? 'published' : 'draft';
              }
            "
          >
            立即发布
          </NCheckbox>
        </NSpace>
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.uploaded-file {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  color: #52c41a;
  font-size: 13px;
}
</style>
