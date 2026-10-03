<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import { NButton, NDynamicTags, NForm, NFormItem, NInput, NModal, NSelect, NUpload, useMessage } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';

const props = defineProps<{
  visible: boolean;
  title?: string;
  categoryOptions?: { label: string; value: string }[];
  defaultData?: any;
}>();

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void;
  (e: 'submit', data: any): void;
}>();

const message = useMessage();
const formRef = ref();
const showModal = ref(false);
const submitting = ref(false);
const fileList = ref<UploadFileInfo[]>([]);
const coverList = ref<UploadFileInfo[]>([]);

const formData = reactive({
  title: '',
  categoryId: null as string | null,
  tags: [] as string[],
  description: '',
  file: null as any,
  cover: null as any
});

const rules = {
  title: { required: true, message: '请输入文档标题', trigger: 'blur' },
  categoryId: { required: true, type: 'number', message: '请选择文档分类', trigger: 'change' },
  file: { required: true, type: 'object', message: '请上传文档', trigger: 'change' }
};

watch(
  () => props.visible,
  val => {
    showModal.value = val;
    if (val && props.defaultData) {
      Object.assign(formData, props.defaultData);
    }
  }
);

watch(showModal, val => {
  emit('update:visible', val);
});

const handleFileChange = (options: { file: UploadFileInfo }) => {
  formData.file = options.file;
};

const handleFileRemove = () => {
  formData.file = null;
};

const handleCoverChange = (options: { file: UploadFileInfo }) => {
  formData.cover = options.file;
};

const handleCoverRemove = () => {
  formData.cover = null;
};

const handleSubmit = async () => {
  try {
    await formRef.value?.validate();
    submitting.value = true;
    emit('submit', { ...formData });
    setTimeout(() => {
      submitting.value = false;
      handleClose();
      message.success('提交成功');
    }, 1000);
  } catch {
    // validation failed
  }
};

const handleClose = () => {
  showModal.value = false;
  formRef.value?.resetFields();
  fileList.value = [];
  coverList.value = [];
  Object.assign(formData, {
    title: '',
    categoryId: null,
    tags: [],
    description: '',
    file: null,
    cover: null
  });
};
</script>

<template>
  <NModal
    v-model:show="showModal"
    preset="card"
    :title="title"
    :style="{ width: '600px' }"
    :mask-closable="false"
    @close="handleClose"
  >
    <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top">
      <NFormItem label="文档标题" path="title">
        <NInput v-model:value="formData.title" placeholder="请输入文档标题" :maxlength="100" show-count />
      </NFormItem>

      <NFormItem label="文档分类" path="categoryId">
        <NSelect v-model:value="formData.categoryId" :options="categoryOptions" placeholder="请选择文档分类" />
      </NFormItem>

      <NFormItem label="文档标签" path="tags">
        <NDynamicTags v-model:value="formData.tags" />
      </NFormItem>

      <NFormItem label="文档描述" path="description">
        <NInput
          v-model:value="formData.description"
          type="textarea"
          placeholder="请输入文档描述"
          :rows="4"
          :maxlength="500"
          show-count
        />
      </NFormItem>

      <NFormItem label="上传文档" path="file">
        <NUpload
          :file-list="fileList"
          :max="1"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
          @change="handleFileChange"
          @remove="handleFileRemove"
        >
          <NButton>选择文件</NButton>
        </NUpload>
      </NFormItem>

      <NFormItem label="封面图片（可选）" path="cover">
        <NUpload
          :file-list="coverList"
          :max="1"
          accept="image/*"
          @change="handleCoverChange"
          @remove="handleCoverRemove"
        >
          <NButton>选择图片</NButton>
        </NUpload>
      </NFormItem>
    </NForm>

    <template #footer>
      <div class="modal-footer">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">提交</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
