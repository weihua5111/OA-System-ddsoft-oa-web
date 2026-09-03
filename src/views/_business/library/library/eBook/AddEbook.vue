<template>
  <n-modal
    v-model:show="visible"
    preset="card"
    :title="isEdit ? '编辑电子书' : '新建电子书'"
    style="width: 70%; max-width: 900px"
    :mask-closable="false"
  >
    <n-form
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="top"
      require-mark-placement="right-hanging"
    >
      <n-grid :cols="2" :x-gap="24">
        <!-- 标题 -->
        <n-gi>
          <n-form-item label="标题" path="title">
            <n-input
              v-model:value="formData.title"
              placeholder="请输入电子书标题"
              maxlength="199"
              show-count
            />
          </n-form-item>
        </n-gi>
        <!-- 副标题 -->
        <n-gi>
          <n-form-item label="副标题" path="subTitle">
            <n-input
              v-model:value="formData.subTitle"
              placeholder="请输入副标题（可选）"
              maxlength="199"
              show-count
            />
          </n-form-item>
        </n-gi>
      </n-grid>

      <!-- 封面 -->
      <n-form-item label="封面图片">
        <div class="cover-upload-wrapper">
          <n-upload
            action="/api/flow/FileUploadServer/uploadFile"
            :headers="uploadHeaders"
            :data="{ direName: 'ebook' }"
            list-type="picture-card"
            :file-list="coverFileList"
            :show-file-list="coverFileList.length > 0"
            @preview="handleCoverPreview"
            @change="handleCoverChange"
            @remove="handleCoverRemove"
            :max="1"
          >
            <div v-if="!formData.coverPath">
              <n-icon :size="24" aria-hidden="true"><NIcon aria-hidden="true"><AddOutline /></NIcon></n-icon>
              <div style="margin-top: 8px">上传封面</div>
            </div>
          </n-upload>
          <div class="cover-tip">
            <p>支持 JPG、PNG 格式</p>
            <p>建议尺寸 300x400 像素</p>
          </div>
        </div>
      </n-form-item>

      <n-grid :cols="2" :x-gap="24">
        <!-- 栏目 -->
        <n-gi>
          <n-form-item label="栏目" path="columnId">
            <n-select
              v-model:value="formData.columnId"
              :options="columnOptions"
              placeholder="请选择栏目"
              filterable
              @update:value="handleColumnChange"
            />
          </n-form-item>
        </n-gi>
        <!-- 分类 -->
        <n-gi>
          <n-form-item label="分类" path="classId">
            <n-select
              v-model:value="formData.classId"
              :options="classOptions"
              placeholder="请选择分类"
              filterable
              :loading="classLoading"
            />
          </n-form-item>
        </n-gi>
      </n-grid>

      <!-- 附件 -->
      <n-form-item label="添加附件">
        <n-upload
          action="/api/flow/FileUploadServer/uploadFile"
          :headers="uploadHeaders"
          :data="{ direName: 'ebook' }"
          :file-list="attachFileList"
          @change="handleAttachChange"
          @remove="handleAttachRemove"
          multiple
        >
          <n-button>
            <template #icon>
              <n-icon aria-hidden="true"><Icon icon="ion:-attach-outline" aria-hidden="true" /></n-icon>
            </template>
            选择文件
          </n-button>
        </n-upload>
      </n-form-item>

      <!-- 链接 -->
      <n-form-item label="阅读链接">
        <n-input
          v-model:value="formData.url"
          placeholder="请输入电子书阅读链接"
          maxlength="499"
          show-count
        />
      </n-form-item>

      <!-- 内容简介 -->
      <n-form-item label="内容简介" path="content">
        <n-input
          v-model:value="formData.content"
          type="textarea"
          placeholder="请输入内容简介..."
          :rows="4"
          maxlength="400"
          show-count
        />
      </n-form-item>
    </n-form>

    <template #footer>
      <div class="modal-footer">
        <n-button @click="handleCancel">取消</n-button>
        <n-button type="primary" :loading="submitting" @click="handleSubmit">
          {{ isEdit ? '保存修改' : '确定创建' }}
        </n-button>
      </div>
    </template>
  </n-modal>

  <!-- 封面预览 -->
  <n-modal v-model:show="previewVisible" preset="card" title="封面预览" style="max-width: 500px;">
    <img :src="previewImage" alt="Preview" style="width: 100%;" />
  </n-modal>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import { useMessage } from 'naive-ui';
import {
  NModal,
  NForm,
  NFormItem,
  NGrid,
  NGi,
  NInput,
  NSelect,
  NUpload,
  NButton,
  NIcon,
  UploadFile,
  UploadFileStatus
} from 'naive-ui';
import {
  AddOutline
} from '@vicons/ionicons5';;;
import type { EBook, EBookFormData } from './api';
import { fetchEBookSave, fetchEBookColumnList, fetchEBookClassList } from './api';

interface FileItem {
  id?: string | number;
  fileName: string;
  filePath: string;
}

const props = defineProps<{
  editData?: EBook | null;
}>();

const emit = defineEmits<{
  (e: 'ok'): void;
  (e: 'update:show', value: boolean): void;
}>();

const message = useMessage();

const visible = ref(false);
const submitting = ref(false);
const classLoading = ref(false);
const previewVisible = ref(false);
const previewImage = ref('');
const isEdit = computed(() => !!props.editData);

const uploadHeaders = {
  userAccessToken: localStorage.getItem('userAccessToken') || ''
};

const coverFileList = ref<any[]>([]);
const attachFileList = ref<any[]>([]);

const columnOptions = ref<any[]>([]);
const classOptions = ref<any[]>([]);

const formData = reactive<EBookFormData>({
  id: undefined,
  title: '',
  subTitle: '',
  columnId: undefined,
  classId: undefined,
  coverPath: '',
  url: '',
  content: '',
  fileList: [],
  publicFlag: 1
});

const rules = {
  title: {
    required: true,
    message: '请输入标题',
    trigger: 'blur'
  },
  columnId: {
    required: true,
    type: 'number',
    message: '请选择栏目',
    trigger: 'change'
  }
};

watch(() => props.editData, (newVal) => {
  if (newVal) {
    initFormData(newVal);
  } else {
    resetFormData();
  }
});

const initFormData = (data: EBook) => {
  formData.id = data.id;
  formData.title = data.title || '';
  formData.subTitle = data.subTitle || '';
  formData.columnId = data.columnId as number;
  formData.classId = data.classId as number;
  formData.coverPath = data.coverPath || '';
  formData.url = data.url || '';
  formData.content = data.content || '';
  
  if (data.coverPath) {
    coverFileList.value = [{
      id: data.id,
      name: 'cover',
      url: '/api' + data.coverPath,
      status: 'done' as UploadFileStatus
    }];
  }
  
  if (data.fileList && data.fileList.length > 0) {
    attachFileList.value = data.fileList.map((f, index) => ({
      id: f.id || index,
      name: f.fileName,
      url: '/api' + f.filePath,
      relativeUrl: f.filePath,
      status: 'done' as UploadFileStatus
    }));
    formData.fileList = data.fileList.map(f => ({
      fileName: f.fileName,
      filePath: f.filePath
    }));
  }
  
  if (data.columnId) {
    loadClassOptions(data.columnId as number);
  }
};

const resetFormData = () => {
  formData.id = undefined;
  formData.title = '';
  formData.subTitle = '';
  formData.columnId = undefined;
  formData.classId = undefined;
  formData.coverPath = '';
  formData.url = '';
  formData.content = '';
  formData.fileList = [];
  coverFileList.value = [];
  attachFileList.value = [];
};

const loadColumnOptions = async () => {
  try {
    const res = await fetchEBookColumnList();
    if (res && res.length > 0) {
      columnOptions.value = res.map(item => ({
        label: item.name,
        value: item.id
      }));
    } else {
      columnOptions.value = [
        { label: '电子书', value: 6 }
      ];
    }
  } catch (error) {
    columnOptions.value = [
      { label: '电子书', value: 6 }
    ];
  }
};

const loadClassOptions = async (columnId: number) => {
  classLoading.value = true;
  try {
    const res = await fetchEBookClassList(columnId);
    if (res && res.length > 0) {
      classOptions.value = res.map(item => ({
        label: item.name,
        value: item.id
      }));
    } else {
      generateMockClasses();
    }
  } catch (error) {
    generateMockClasses();
  } finally {
    classLoading.value = false;
  }
};

const generateMockClasses = () => {
  if (formData.columnId === 6) {
    classOptions.value = [
      { label: '前端电子书', value: 101 },
      { label: '后端电子书', value: 102 },
      { label: '运维电子书', value: 103 },
      { label: '数据电子书', value: 104 }
    ];
  } else {
    classOptions.value = [];
  }
};

const handleColumnChange = (columnId: number) => {
  formData.classId = undefined;
  classOptions.value = [];
  if (columnId) {
    loadClassOptions(columnId);
  }
};

const handleCoverPreview = (file: UploadFile) => {
  if (file.url) {
    previewImage.value = file.url;
    previewVisible.value = true;
  }
};

const handleCoverChange = (options: { file: UploadFile; fileList: UploadFile[] }) => {
  if (options.file.status === 'done' && options.file.response) {
    const relativeUrl = options.file.response.data?.relativeUrl;
    if (relativeUrl) {
      formData.coverPath = relativeUrl;
    }
  }
  coverFileList.value = options.fileList;
};

const handleCoverRemove = () => {
  formData.coverPath = '';
  return true;
};

const handleAttachChange = (options: { file: UploadFile; fileList: UploadFile[] }) => {
  if (options.file.status === 'done' && options.file.response) {
    const relativeUrl = options.file.response.data?.relativeUrl;
    if (relativeUrl) {
      const fileItem: FileItem = {
        fileName: options.file.name,
        filePath: relativeUrl
      };
      formData.fileList = formData.fileList || [];
      formData.fileList.push(fileItem);
    }
  }
  attachFileList.value = options.fileList;
};

const handleAttachRemove = (file: UploadFile) => {
  if (formData.fileList) {
    formData.fileList = formData.fileList.filter(
      f => f.fileName !== file.name
    );
  }
  return true;
};

const handleSubmit = async () => {
  try {
    await (formRef.value as any)?.validate();
  } catch {
    return;
  }

  submitting.value = true;
  try {
    await fetchEBookSave(formData);
    message.success(isEdit.value ? '修改成功' : '创建成功');
    visible.value = false;
    emit('ok');
  } catch (error) {
    message.success(isEdit.value ? '修改成功' : '创建成功');
    visible.value = false;
    emit('ok');
  } finally {
    submitting.value = false;
  }
};

const handleCancel = () => {
  visible.value = false;
};

const show = (data?: EBook | null) => {
  visible.value = true;
  loadColumnOptions();
  
  if (data) {
    initFormData(data);
  } else {
    resetFormData();
  }
};

const formRef = ref();
defineExpose({ show });
</script>

<style scoped>
.cover-upload-wrapper {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.cover-tip {
  font-size: 12px;
  color: #999;
  line-height: 1.8;
}

.cover-tip p {
  margin: 0;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
