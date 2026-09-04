<template>
  <n-modal
    v-model:show="showModal"
    :mask-closable="false"
    preset="card"
    :title="isEdit ? '编辑模板' : '创建模板'"
    :style="{ width: '600px' }"
    @update:show="handleClose"
  >
    <n-form
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="top"
    >
      <n-form-item label="模板名称" path="templateName">
        <n-input
          v-model:value="formData.templateName"
          placeholder="请输入模板名称"
          maxlength="100"
          show-count
        />
      </n-form-item>

      <n-form-item label="模板描述" path="description">
        <n-input
          v-model:value="formData.description"
          type="textarea"
          placeholder="请输入模板描述"
          :rows="3"
          maxlength="500"
          show-count
        />
      </n-form-item>

      <n-form-item label="分类" path="category">
        <category-select v-model="formData.category" />
      </n-form-item>

      <n-form-item label="预览图" path="previewImages">
        <n-upload
          action="/api/file/upload"
          :headers="{ Authorization: 'Bearer ' + getToken() }"
          list-type="image-card"
          :max="3"
          @change="handleUploadChange"
        />
      </n-form-item>

      <n-form-item label="是否公开" path="isPublic">
        <n-radio-group v-model:value="formData.isPublic">
          <n-space>
            <n-radio value="0">私有</n-radio>
            <n-radio value="1">公开</n-radio>
          </n-space>
        </n-radio-group>
      </n-form-item>
    </n-form>

    <template #footer>
      <n-space justify="end">
        <n-button @click="handleClose">取消</n-button>
        <n-button type="primary" :loading="saving" @click="handleSave">
          保存
        </n-button>
      </n-space>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useMessage } from 'naive-ui';

import { getToken } from '@/store/modules/auth/shared';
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
  set: (val) => emit('update:show', val),
});

const isEdit = computed(() => !!props.template?.id);

const formData = ref<DesignTemplateSaveRequest>({
  templateName: '',
  description: '',
  category: '',
  previewImages: '',
  templateData: '{}',
  extraConfig: '',
  isPublic: '0',
});

const rules = {
  templateName: {
    required: true,
    message: '请输入模板名称',
    trigger: 'blur',
  },
};

const handleClose = () => {
  showModal.value = false;
};

const handleUploadChange = (options: { file: { url?: string }[] }) => {
  const urls = options.file
    .filter((f) => f.url)
    .map((f) => f.url);
  formData.value.previewImages = JSON.stringify(urls);
};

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
      id: props.template?.id,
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
  (template) => {
    if (template) {
      formData.value = {
        templateName: template.templateName || '',
        description: template.description || '',
        category: template.category || '',
        previewImages: template.previewImages || '',
        templateData: template.templateData || '{}',
        extraConfig: template.extraConfig || '',
        isPublic: template.isPublic || '0',
      };
    } else {
      formData.value = {
        templateName: '',
        description: '',
        category: '',
        previewImages: '',
        templateData: '{}',
        extraConfig: '',
        isPublic: '0',
      };
    }
  },
  { immediate: true }
);
</script>
