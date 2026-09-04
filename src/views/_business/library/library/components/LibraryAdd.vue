<template>
  <n-modal
    v-model:show="showModal"
    preset="card"
    :title="title"
    :style="{ width: '600px' }"
    :mask-closable="false"
    @close="handleClose"
  >
    <n-form
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="top"
    >
      <n-form-item label="文档标题" path="title">
        <n-input
          v-model:value="formData.title"
          placeholder="请输入文档标题"
          :maxlength="100"
          show-count
        />
      </n-form-item>

      <n-form-item label="文档分类" path="categoryId">
        <n-select
          v-model:value="formData.categoryId"
          :options="categoryOptions"
          placeholder="请选择文档分类"
        />
      </n-form-item>

      <n-form-item label="文档标签" path="tags">
        <n-dynamic-tags v-model:value="formData.tags" />
      </n-form-item>

      <n-form-item label="文档描述" path="description">
        <n-input
          v-model:value="formData.description"
          type="textarea"
          placeholder="请输入文档描述"
          :rows="4"
          :maxlength="500"
          show-count
        />
      </n-form-item>

      <n-form-item label="上传文档" path="file">
        <n-upload
          :file-list="fileList"
          :max="1"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
          @change="handleFileChange"
          @remove="handleFileRemove"
        >
          <n-button>选择文件</n-button>
        </n-upload>
      </n-form-item>

      <n-form-item label="封面图片（可选）" path="cover">
        <n-upload
          :file-list="coverList"
          :max="1"
          accept="image/*"
          @change="handleCoverChange"
          @remove="handleCoverRemove"
        >
          <n-button>选择图片</n-button>
        </n-upload>
      </n-form-item>
    </n-form>

    <template #footer>
      <div class="modal-footer">
        <n-button @click="handleClose">取消</n-button>
        <n-button type="primary" :loading="submitting" @click="handleSubmit">
          提交
        </n-button>
      </div>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, reactive, watch } from 'vue';
import { NModal, NForm, NFormItem, NInput, NSelect, NDynamicTags, NUpload, NButton, useMessage } from 'naive-ui';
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
  cover: null as any,
});

const rules = {
  title: { required: true, message: '请输入文档标题', trigger: 'blur' },
  categoryId: { required: true, type: 'number', message: '请选择文档分类', trigger: 'change' },
  file: { required: true, type: 'object', message: '请上传文档', trigger: 'change' },
};

watch(() => props.visible, (val) => {
  showModal.value = val;
  if (val && props.defaultData) {
    Object.assign(formData, props.defaultData);
  }
});

watch(showModal, (val) => {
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
    cover: null,
  });
};
</script>

<style scoped>
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
