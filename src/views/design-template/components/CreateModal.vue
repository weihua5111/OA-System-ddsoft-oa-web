<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import { uploadToHref } from '@/service/api/unified-upload';
import { saveTemplate } from '../api/designTemplate';
import type { DesignTemplate, DesignTemplateSaveRequest } from '../api/designTemplate';
import CategorySelect from './CategorySelect.vue';

const props = defineProps<{
  show: boolean;
  template?: DesignTemplate | null;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();
const formRef = ref();
const saving = ref(false);

const showModal = computed({
  get: () => props.show,
  set: val => emit('update:show', val)
});

const isEdit = computed(() => Boolean(props.template?.id));

const formData = ref<DesignTemplateSaveRequest>({
  templateName: '',
  description: '',
  category: '',
  previewImages: '',
  templateData: '{}',
  extraConfig: '',
  isPublic: '0'
});

const rules = {
  templateName: {
    required: true,
    message: '请输入模板名称',
    trigger: 'blur'
  }
};

const handleClose = () => {
  showModal.value = false;
};

// 20261123-chenweihua：原实现把 options.file 当数组 filter，实际拿到的是单个 UploadFileInfo；
// 按 naive-ui 的 UploadOnChange 口径从 fileList 取地址。
const handleUploadChange = (options: { fileList: { url?: string }[] }) => {
  const urls = options.fileList.filter(f => f.url).map(f => f.url);
  formData.value.previewImages = JSON.stringify(urls);
};

/**
 * 预览图上传（20261123-chenweihua）
 * 原 action="/api/file/upload" 后端无此路由，恒 404；改走统一入口，把 fileHref 写回文件对象供 @change 收集。
 */
async function handlePreviewCustomRequest(options: UploadCustomRequestOptions) {
  const raw = (options.file as any)?.file as File | undefined;
  if (!raw) {
    options.onError();
    return;
  }
  try {
    const uploaded = await uploadToHref(raw, 'common');
    (options.file as any).url = uploaded.fileHref;
    options.onFinish();
  } catch (error) {
    console.error('[design-template/CreateModal] 预览图上传失败:', error);
    window.$message?.error((error as Error)?.message || '上传失败');
    options.onError();
  }
}

const handleSave = async () => {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  saving.value = true;
  try {
    const data: DesignTemplateSaveRequest = {
      ...formData.value,
      id: props.template?.id
    };
    await saveTemplate(data);
    message.success('保存成功');
    emit('success');
    handleClose();
  } catch (error: any) {
    message.error(error.message || '保存失败');
  } finally {
    saving.value = false;
  }
};

// 监听模板数据变化
watch(
  () => props.template,
  template => {
    if (template) {
      formData.value = {
        templateName: template.templateName || '',
        description: template.description || '',
        category: template.category || '',
        previewImages: template.previewImages || '',
        templateData: template.templateData || '{}',
        extraConfig: template.extraConfig || '',
        isPublic: template.isPublic || '0'
      };
    } else {
      formData.value = {
        templateName: '',
        description: '',
        category: '',
        previewImages: '',
        templateData: '{}',
        extraConfig: '',
        isPublic: '0'
      };
    }
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    v-model:show="showModal"
    :mask-closable="false"
    preset="card"
    :title="isEdit ? '编辑模板' : '创建模板'"
    :style="{ width: '600px' }"
    @update:show="handleClose"
  >
    <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top">
      <NFormItem label="模板名称" path="templateName">
        <NInput v-model:value="formData.templateName" placeholder="请输入模板名称" maxlength="100" show-count />
      </NFormItem>

      <NFormItem label="模板描述" path="description">
        <NInput
          v-model:value="formData.description"
          type="textarea"
          placeholder="请输入模板描述"
          :rows="3"
          maxlength="500"
          show-count
        />
      </NFormItem>

      <NFormItem label="分类" path="category">
        <CategorySelect v-model="formData.category" />
      </NFormItem>

      <NFormItem label="预览图" path="previewImages">
        <NUpload
          :custom-request="handlePreviewCustomRequest"
          list-type="image-card"
          :max="3"
          @change="handleUploadChange"
        />
      </NFormItem>

      <NFormItem label="是否公开" path="isPublic">
        <NRadioGroup v-model:value="formData.isPublic">
          <NSpace>
            <NRadio value="0">私有</NRadio>
            <NRadio value="1">公开</NRadio>
          </NSpace>
        </NRadioGroup>
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="saving" @click="handleSave">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
