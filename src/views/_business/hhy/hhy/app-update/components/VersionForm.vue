<template>
  <n-modal
    v-model:show="visible"
    preset="card"
    :title="isEdit ? '编辑版本' : '新增版本'"
    style="width: 600px"
    :mask-closable="false"
  >
    <n-form
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="left"
      label-width="100"
    >
      <n-form-item label="版本名称" path="versionName">
        <n-input v-model:value="formData.versionName" placeholder="如: 3.2.1" />
      </n-form-item>

      <n-form-item label="版本号" path="versionCode">
        <n-input-number
          v-model:value="formData.versionCode"
          :min="1"
          placeholder="如: 321"
          style="width: 100%"
        />
      </n-form-item>

      <n-form-item label="平台" path="platform">
        <n-select
          v-model:value="formData.platform"
          :options="platformOptions"
          placeholder="请选择平台"
        />
      </n-form-item>

      <n-form-item label="最低版本" path="minVersion">
        <n-input v-model:value="formData.minVersion" placeholder="低于此版本将提示更新（留空表示无限制）" />
      </n-form-item>

      <n-form-item label="APK/IPK文件" path="file">
        <n-upload
          ref="uploadRef"
          :action="uploadAction"
          :headers="uploadHeaders"
          :data="{ type: formData.platform }"
          accept=".apk,.ipa,.exe,.dmg"
          @finish="handleUploadFinish"
        >
          <n-button>点击上传</n-button>
        </n-upload>
        <div v-if="formData.downloadUrl" class="uploaded-file">
          <n-icon :component="CloudDownloadOutline" aria-hidden="true" />
          <span>{{ formData.fileName || '已上传文件' }}</span>
        </div>
      </n-form-item>

      <n-form-item label="文件大小">
        <n-input v-model:value="formData.fileSize" placeholder="如: 45.6 MB" />
      </n-form-item>

      <n-form-item label="更新说明" path="changelog">
        <n-input
          v-model:value="formData.changelog"
          type="textarea"
          placeholder="请输入更新说明（支持多行）"
          :autosize="{ minRows: 4, maxRows: 8 }"
        />
      </n-form-item>

      <n-form-item label="版本选项">
        <n-space>
          <n-checkbox v-model:checked="formData.isForce">强制更新</n-checkbox>
          <n-checkbox v-model:checked="formData.isLatest">设为最新版本</n-checkbox>
          <n-checkbox
            :checked="formData.status === 'published'"
            @update:checked="(checked: boolean) => { formData.status = checked ? 'published' : 'draft'; }"
          >
            立即发布
          </n-checkbox>
        </n-space>
      </n-form-item>
    </n-form>

    <template #footer>
      <n-space justify="end">
        <n-button @click="handleClose">取消</n-button>
        <n-button type="primary" @click="handleSubmit" :loading="submitting">
          保存
        </n-button>
      </n-space>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import { NModal, NForm, NFormItem, NInput, NInputNumber, NSelect, NCheckbox, NButton, NUpload, NSpace, NIcon, useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';


import { getToken } from '@/store/modules/auth/shared';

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
const uploadRef = ref();
const submitting = ref(false);

const uploadAction = '/api/upload/app';
const uploadHeaders = {
  Authorization: `Bearer ${getToken()}`
};

const platformOptions = [
  { label: 'Android', value: 'android' },
  { label: 'iOS', value: 'ios' },
  { label: 'Windows', value: 'windows' },
  { label: 'macOS', value: 'mac' }
];

const rules: FormRules = {
  versionName: [
    { required: true, message: '请输入版本名称', trigger: 'blur' }
  ],
  versionCode: [
    { required: true, type: 'number', message: '请输入版本号', trigger: 'blur' }
  ],
  platform: [
    { required: true, message: '请选择平台', trigger: 'change' }
  ]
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
  set: (val) => emit('update:visible', val)
});

const isEdit = computed(() => !!props.editData);

watch(() => props.visible, (val) => {
  if (val) {
    if (props.editData) {
      Object.assign(formData, props.editData);
    } else {
      resetForm();
    }
  }
});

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

const handleUploadFinish = ({ file, event }: any) => {
  const response = JSON.parse((event.target as XMLHttpRequest).response);
  if (response.code === 200) {
    formData.downloadUrl = response.data.url;
    formData.fileName = file.name;
    message.success('文件上传成功');
  } else {
    message.error('文件上传失败');
  }
};

const handleClose = () => {
  emit('update:visible', false);
};

const handleSubmit = async () => {
  try {
    await formRef.value?.validate();
    submitting.value = true;

    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));

    message.success(isEdit.value ? '版本更新成功' : '版本创建成功');
    emit('success');
    handleClose();
  } catch (e) {
    // Validation failed
  } finally {
    submitting.value = false;
  }
};
</script>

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
