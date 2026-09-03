<template>
  <div class="library-add-wrapper">
    <n-form ref="formRef" :model="formData" :rules="rules" label-placement="left" label-width="100">
      <!-- 文件夹选择 -->
      <n-form-item label="文件夹名称" path="folderId">
        <n-cascader
          v-model:value="formData.folderId"
          :options="folderOptions"
          placeholder="请选择文件夹名称"
          check-strategy="child"
          expand-trigger="hover"
          clearable
          remote
          :loading="folderLoading"
          @update:value="handleFolderChange"
        />
      </n-form-item>

      <!-- 文件上传 -->
      <n-form-item label="添加文件" path="fileList">
        <n-upload
          ref="uploadRef"
          :action="uploadAction"
          :headers="uploadHeaders"
          :data="uploadExtraData"
          :multiple="false"
          :max="1"
          :file-list="fileList"
          :show-file-list="true"
          accept=".doc,.docx,.pdf,.ppt,.pptx,.xls,.xlsx"
          @change="handleFileChange"
          @remove="handleFileRemove"
        >
          <n-button>
            <template #icon>
              <n-icon aria-hidden="true"><cloud-upload-outline /></n-icon>
            </template>
            选择文件
          </n-button>
        </n-upload>
        <div class="upload-hint">
          <n-text depth="3" style="font-size: 12px">支持拖拽上传，仅支持 Word、PDF、PPT、Excel 格式，单个文件不超过 50MB</n-text>
        </div>
      </n-form-item>

      <!-- 标题 -->
      <n-form-item label="标题" path="title">
        <n-input
          v-model:value="formData.title"
          placeholder="请输入文档标题"
          :maxlength="199"
          show-count
        />
      </n-form-item>

      <!-- 副标题 -->
      <n-form-item label="副标题" path="subtitle">
        <n-input
          v-model:value="formData.subtitle"
          placeholder="请输入文档副标题"
          :maxlength="199"
          show-count
        />
      </n-form-item>

      <!-- 内容简介 -->
      <n-form-item label="内容简介" path="briefing">
        <n-input
          v-model:value="formData.briefing"
          type="textarea"
          placeholder="请输入内容简介"
          :autosize="{ minRows: 3, maxRows: 5 }"
        />
      </n-form-item>

      <!-- 封面图 -->
      <n-form-item label="封面图片" path="cover">
        <n-upload
          ref="coverUploadRef"
          :action="uploadAction"
          :headers="uploadHeaders"
          :data="uploadExtraData"
          :file-list="coverFileList"
          :show-file-list="true"
          accept="image/*"
          list-type="image-card"
          @change="handleCoverChange"
          @remove="handleCoverRemove"
        >
          <n-button v-if="coverFileList.length < 1">
            <template #icon>
              <n-icon aria-hidden="true"><add-outline /></n-icon>
            </template>
            上传封面
          </n-button>
        </n-upload>
      </n-form-item>

      <!-- 栏目和类型 -->
      <n-grid :cols="3" :x-gap="24">
        <n-gi>
          <n-form-item label="栏目" path="lanmu">
            <n-select
              v-model:value="formData.lanmu"
              :options="columnOptions"
              placeholder="请选择栏目"
              clearable
              @update:value="handleColumnChange"
            />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="类型" path="mold">
            <n-select
              v-model:value="formData.mold"
              :options="classifyOptions"
              placeholder="请选择类型"
              clearable
              @update:value="handleClassifyChange"
            />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="评分" path="score">
            <n-rate v-model:value="formData.score" />
          </n-form-item>
        </n-gi>
      </n-grid>

      <!-- 标签 -->
      <n-form-item label="标签" path="tags">
        <div class="tags-container">
          <n-tag
            v-for="tag in tags"
            :key="tag"
            closable
            @close="handleTagClose(tag)"
          >
            {{ tag.length > 20 ? `${tag.slice(0, 20)}...` : tag }}
          </n-tag>
          <n-input
            v-if="inputVisible"
            ref="tagInputRef"
            v-model:value="inputValue"
            type="text"
            size="small"
            style="width: 100px"
            @blur="handleInputConfirm"
            @keyup.enter="handleInputConfirm"
          />
          <n-button v-else size="small" tertiary @click="showTagInput">
            <template #icon>
              <n-icon aria-hidden="true"><add-outline /></n-icon>
            </template>
            新标签
          </n-button>
        </div>
      </n-form-item>

      <!-- 操作按钮 -->
      <div class="form-actions">
        <n-button type="primary" attr-type="submit" :loading="submitLoading" @click="handleSubmit">
          {{ isEdit ? '确定修改' : '立即发布' }}
        </n-button>
        <n-button @click="handleReset">重置</n-button>
      </div>
    </n-form>

    <!-- 图片预览弹窗 -->
    <n-modal v-model:show="previewVisible" preset="card" title="图片预览" style="max-width: 800px;">
      <img :src="previewImage" style="width: 100%;" alt="" />
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from 'vue';
import { useMessage, useDialog } from 'naive-ui';
import type { FormInst, FormRules, UploadFile, UploadInst } from 'naive-ui';
import {
  NForm, NFormItem, NInput, NButton, NIcon, NUpload, NSelect, NRadioGroup, NRadio,
  NGrid, NGi, NTag, NRate, NCascader, NText, NModal, type CascaderOption
} from 'naive-ui';
;
import { useAuthStore } from '@/store/modules/auth';
import {
  fetchLibraryFolderTree,
  fetchLibraryFolderChildren,
  fetchLibraryColumns,
  fetchLibraryClasses,
  createLibraryDoc,
  type LibraryFolderNode,
  type LibraryColumn,
  type LibraryClassItem,
  type CreateLibraryDocParams
} from '@/service/api/market';

// Props
interface Props {
  isEdit?: boolean;
  editData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  isEdit: false,
  editData: () => ({})
});

// Emits
const emit = defineEmits<{
  (e: 'submit-success'): void;
  (e: 'cancel'): void;
}>();

const message = useMessage();
const dialog = useDialog();
const authStore = useAuthStore();

// Refs
const formRef = ref<FormInst | null>(null);
const uploadRef = ref<UploadInst | null>(null);
const coverUploadRef = ref<UploadInst | null>(null);
const tagInputRef = ref<HTMLInputElement | null>(null);

// Upload config
const uploadAction = '/admin/FileUploadServer/uploadFile';

// Form data
const formData = ref<{
  folderId: string | null;
  title: string;
  subtitle: string;
  briefing: string;
  cover: string;
  lanmu: string | null;
  mold: string | null;
  score: number;
  fileId: string;
  parentPath: string;
  fileName: string;
  fileType: string;
  path: string;
}>({
  folderId: null,
  title: '',
  subtitle: '',
  briefing: '',
  cover: '',
  lanmu: null,
  mold: null,
  score: 5,
  fileId: '',
  parentPath: '',
  fileName: '',
  fileType: '',
  path: ''
});

// Form rules
const rules: FormRules = {
  folderId: { required: true, message: '请选择文件夹', trigger: 'blur' },
  title: { required: true, message: '请输入标题', trigger: 'blur' },
  briefing: { required: true, message: '请输入内容简介', trigger: 'blur' },
  lanmu: { required: true, message: '请选择栏目', trigger: 'change' },
  mold: { required: true, message: '请选择类型', trigger: 'change' }
};

// File lists
const fileList = ref<UploadFile[]>([]);
const coverFileList = ref<UploadFile[]>([]);

// Upload state
const submitLoading = ref(false);
const folderLoading = ref(false);

// Tags
const tags = ref<string[]>([]);
const inputVisible = ref(false);
const inputValue = ref('');

// Folder options (cascader)
const folderOptions = ref<CascaderOption[]>([]);

// Column and classify options
const columnOptions = ref<{ label: string; value: string }[]>([]);
const classifyOptions = ref<{ label: string; value: string }[]>([]);

// Preview
const previewVisible = ref(false);
const previewImage = ref('');

// Upload headers
const uploadHeaders = computed(() => ({
  'Authorization': `Bearer ${authStore.token}`
}));

// Upload extra data
const uploadExtraData = computed(() => ({
  direName: 'library'
}));

// Transform folder tree to cascader options
const transformFolderToCascader = async (
  nodes: LibraryFolderNode[],
  parentOptions: CascaderOption[] = []
): Promise<CascaderOption[]> => {
  const result: CascaderOption[] = [];

  for (const node of nodes) {
    const option: CascaderOption = {
      label: node.fileShowName,
      value: node.id,
      depth: 1
    };

    if (node.fileType !== 'file') {
      // 懒加载子节点
      try {
        const children = await fetchLibraryFolderChildren(node.id);
        if (children && children.length > 0) {
          option.children = await transformFolderToCascader(children);
        }
      } catch {
        option.children = [];
      }
    }

    result.push(option);
  }

  return result;
};

// Load folder tree
const loadFolderTree = async () => {
  folderLoading.value = true;
  try {
    const tree = await fetchLibraryFolderTree();
    folderOptions.value = await transformFolderToCascader(tree);
  } catch (error) {
    message.error('加载文件夹失败');
  } finally {
    folderLoading.value = false;
  }
};

// Load columns
const loadColumns = async () => {
  try {
    const columns = await fetchLibraryColumns(7);
    columnOptions.value = columns.map(col => ({
      label: col.name,
      value: col.id
    }));
  } catch (error) {
    message.error('加载栏目失败');
  }
};

// Load classifies by column
const loadClassifies = async (columnId: string) => {
  try {
    const classes = await fetchLibraryClasses(7, columnId);
    classifyOptions.value = classes.map(cls => ({
      label: cls.name,
      value: cls.id
    }));
  } catch (error) {
    message.error('加载类型失败');
  }
};

// Handle folder change
const handleFolderChange = async (value: string, option: CascaderOption) => {
  if (option && option.children === undefined) {
    // 懒加载子节点
    try {
      const children = await fetchLibraryFolderChildren(value);
      if (children && children.length > 0) {
        option.children = await transformFolderToCascader(children);
        folderOptions.value = [...folderOptions.value];
      }
    } catch {
      // ignore
    }
  }
  formData.value.fileId = value;
};

// Handle column change
const handleColumnChange = (value: string) => {
  formData.value.mold = null;
  classifyOptions.value = [];
  if (value) {
    loadClassifies(value);
  }
};

// Handle classify change
const handleClassifyChange = (_value: string) => {
  // nothing
};

// Handle file change
const handleFileChange = (options: { file: UploadFile; fileList: UploadFile[] }) => {
  const { file, fileList: newFileList } = options;

  if (file.status === 'finished') {
    // 设置文件名和标题
    const fileName = file.name;
    const nameParts = fileName.split('.');
    formData.value.fileName = nameParts[0];
    formData.value.title = nameParts[0];
    formData.value.fileType = `.${nameParts[nameParts.length - 1]}`;

    if (file.response?.data?.relativeUrl) {
      formData.value.path = file.response.data.relativeUrl;
    }
  }

  fileList.value = newFileList;
};

// Handle file remove
const handleFileRemove = () => {
  formData.value.fileName = '';
  formData.value.fileType = '';
  formData.value.path = '';
  fileList.value = [];
  return true;
};

// Handle cover change
const handleCoverChange = (options: { file: UploadFile; fileList: UploadFile[] }) => {
  const { file, fileList: newFileList } = options;

  if (file.status === 'finished') {
    if (file.response?.data?.relativeUrl) {
      formData.value.cover = file.response.data.relativeUrl;
    }
  }

  coverFileList.value = newFileList;
};

// Handle cover remove
const handleCoverRemove = () => {
  formData.value.cover = '';
  coverFileList.value = [];
  return true;
};

// Tag operations
const handleTagClose = (tag: string) => {
  tags.value = tags.value.filter(t => t !== tag);
};

const showTagInput = () => {
  inputVisible.value = true;
  nextTick(() => {
    tagInputRef.value?.focus();
  });
};

const handleInputConfirm = () => {
  const value = inputValue.value.trim();
  if (value && !tags.value.includes(value)) {
    tags.value = [...tags.value, value];
  }
  inputValue.value = '';
  inputVisible.value = false;
};

// Submit
const handleSubmit = async () => {
  if (!formRef.value) return;

  try {
    await formRef.value.validate();
  } catch {
    return;
  }

  // 验证文件
  if (fileList.value.length === 0) {
    message.warning('请上传文件');
    return;
  }

  // 验证标签
  if (tags.value.length === 0) {
    message.warning('请添加至少一个标签');
    return;
  }

  submitLoading.value = true;

  try {
    const params: CreateLibraryDocParams = {
      parentPath: formData.value.parentPath,
      fileType: formData.value.fileType,
      fileName: formData.value.fileName,
      cover: formData.value.cover,
      path: formData.value.path,
      title: formData.value.title,
      subtitle: formData.value.subtitle,
      briefing: formData.value.briefing,
      type: 7,
      lanmu: formData.value.lanmu || undefined,
      mold: formData.value.mold || undefined,
      label: tags.value.join(',')
    };

    await createLibraryDoc(params);

    message.success(props.isEdit ? '修改成功' : '发布成功');
    emit('submit-success');
    handleReset();
  } catch (error: any) {
    message.error(error?.message || '操作失败');
  } finally {
    submitLoading.value = false;
  }
};

// Reset
const handleReset = () => {
  formRef.value?.restoreValidation();
  formData.value = {
    folderId: null,
    title: '',
    subtitle: '',
    briefing: '',
    cover: '',
    lanmu: null,
    mold: null,
    score: 5,
    fileId: '',
    parentPath: '',
    fileName: '',
    fileType: '',
    path: ''
  };
  fileList.value = [];
  coverFileList.value = [];
  tags.value = [];
  inputVisible.value = false;
  inputValue.value = '';
};

// Init edit data
const initEditData = () => {
  if (props.isEdit && props.editData) {
    formData.value.title = props.editData.title || '';
    formData.value.subtitle = props.editData.subtitle || '';
    formData.value.briefing = props.editData.briefing || '';
    formData.value.lanmu = props.editData.lanmu || null;
    formData.value.mold = props.editData.mold || null;
    formData.value.cover = props.editData.cover || '';
    formData.value.score = props.editData.score || 5;
    tags.value = props.editData.tags || [];

    // 如果有封面图
    if (props.editData.cover) {
      coverFileList.value = [{
        id: 'edit-cover',
        name: 'cover',
        url: props.editData.cover,
        status: 'finished'
      }];
    }
  }
};

// Lifecycle
onMounted(async () => {
  await Promise.all([
    loadFolderTree(),
    loadColumns()
  ]);
  initEditData();
});
</script>

<style scoped>
.library-add-wrapper {
  padding: 20px;
  max-width: 900px;
}

.upload-hint {
  margin-top: 8px;
}

.tags-container {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.form-actions {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin-top: 32px;
  padding-bottom: 30px;
}

:deep(.n-upload) {
  width: 100%;
}

:deep(.n-upload-file-list) {
  margin-top: 12px;
}

:deep(.n-form-item) {
  margin-bottom: 18px;
}

:deep(.n-grid) {
  margin-bottom: 18px;
}
</style>
