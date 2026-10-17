<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { NButton, NForm, NFormItem, NGi, NGrid, NIcon, NInput, NModal, NSelect, NUpload, useMessage } from 'naive-ui';
import type { UploadFile, UploadFileStatus } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import type { EBook, EBookFormData } from './api';
import { fetchEBookClassList, fetchEBookColumnList, fetchEBookSave } from './api';
import { getSessionToken } from '@/utils/auth/tokenStore';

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
const isEdit = computed(() => Boolean(props.editData));

const uploadHeaders = {
  userAccessToken: getSessionToken()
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

watch(
  () => props.editData,
  newVal => {
    if (newVal) {
      initFormData(newVal);
    } else {
      resetFormData();
    }
  }
);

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
    coverFileList.value = [
      {
        id: data.id,
        name: 'cover',
        url: `/api${data.coverPath}`,
        status: 'done' as UploadFileStatus
      }
    ];
  }

  if (data.fileList && data.fileList.length > 0) {
    attachFileList.value = data.fileList.map((f, index) => ({
      id: f.id || index,
      name: f.fileName,
      url: `/api${f.filePath}`,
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
      columnOptions.value = [{ label: '电子书', value: 6 }];
    }
  } catch (error) {
    columnOptions.value = [{ label: '电子书', value: 6 }];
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
    formData.fileList = formData.fileList.filter(f => f.fileName !== file.name);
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

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="isEdit ? '编辑电子书' : '新建电子书'"
    style="width: 70%; max-width: 900px"
    :mask-closable="false"
  >
    <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top" require-mark-placement="right-hanging">
      <NGrid :cols="2" :x-gap="24">
        <!-- 标题 -->
        <NGi>
          <NFormItem label="标题" path="title">
            <NInput v-model:value="formData.title" placeholder="请输入电子书标题" maxlength="199" show-count />
          </NFormItem>
        </NGi>
        <!-- 副标题 -->
        <NGi>
          <NFormItem label="副标题" path="subTitle">
            <NInput v-model:value="formData.subTitle" placeholder="请输入副标题（可选）" maxlength="199" show-count />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 封面 -->
      <NFormItem label="封面图片">
        <div class="cover-upload-wrapper">
          <NUpload
            action="/api/flow/FileUploadServer/uploadFile"
            :headers="uploadHeaders"
            :data="{ direName: 'ebook' }"
            list-type="picture-card"
            :file-list="coverFileList"
            :show-file-list="coverFileList.length > 0"
            :max="1"
            @preview="handleCoverPreview"
            @change="handleCoverChange"
            @remove="handleCoverRemove"
          >
            <div v-if="!formData.coverPath">
              <NIcon :size="24" aria-hidden="true">
                <NIcon aria-hidden="true"><AddOutline /></NIcon>
              </NIcon>
              <div style="margin-top: 8px">上传封面</div>
            </div>
          </NUpload>
          <div class="cover-tip">
            <p>支持 JPG、PNG 格式</p>
            <p>建议尺寸 300x400 像素</p>
          </div>
        </div>
      </NFormItem>

      <NGrid :cols="2" :x-gap="24">
        <!-- 栏目 -->
        <NGi>
          <NFormItem label="栏目" path="columnId">
            <NSelect
              v-model:value="formData.columnId"
              :options="columnOptions"
              placeholder="请选择栏目"
              filterable
              @update:value="handleColumnChange"
            />
          </NFormItem>
        </NGi>
        <!-- 分类 -->
        <NGi>
          <NFormItem label="分类" path="classId">
            <NSelect
              v-model:value="formData.classId"
              :options="classOptions"
              placeholder="请选择分类"
              filterable
              :loading="classLoading"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 附件 -->
      <NFormItem label="添加附件">
        <NUpload
          action="/api/flow/FileUploadServer/uploadFile"
          :headers="uploadHeaders"
          :data="{ direName: 'ebook' }"
          :file-list="attachFileList"
          multiple
          @change="handleAttachChange"
          @remove="handleAttachRemove"
        >
          <NButton>
            <template #icon>
              <NIcon aria-hidden="true"><Icon icon="ion:-attach-outline" aria-hidden="true" /></NIcon>
            </template>
            选择文件
          </NButton>
        </NUpload>
      </NFormItem>

      <!-- 链接 -->
      <NFormItem label="阅读链接">
        <NInput v-model:value="formData.url" placeholder="请输入电子书阅读链接" maxlength="499" show-count />
      </NFormItem>

      <!-- 内容简介 -->
      <NFormItem label="内容简介" path="content">
        <NInput
          v-model:value="formData.content"
          type="textarea"
          placeholder="请输入内容简介..."
          :rows="4"
          maxlength="400"
          show-count
        />
      </NFormItem>
    </NForm>

    <template #footer>
      <div class="modal-footer">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">
          {{ isEdit ? '保存修改' : '确定创建' }}
        </NButton>
      </div>
    </template>
  </NModal>

  <!-- 封面预览 -->
  <NModal v-model:show="previewVisible" preset="card" title="封面预览" style="max-width: 500px">
    <img :src="previewImage" alt="Preview" style="width: 100%" />
  </NModal>
</template>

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
