<template>
  <div class="library-add">
    <n-card title="发布文库文档" :bordered="false" class="add-card">
      <!-- 文件夹选择 -->
      <n-form
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-placement="left"
        label-width="120"
      >
        <n-form-item label="文件夹" path="folderId">
          <n-cascader
            v-model:value="formData.folderId"
            :options="folderOptions"
            placeholder="请选择文件夹"
            clearable
            check-strategy="all"
            expand-trigger="hover"
            :loading="folderLoading"
            @update:value="handleFolderChange"
            style="width: 400px"
          />
        </n-form-item>

        <!-- 文件上传 -->
        <n-form-item label="添加文件" path="file">
          <n-upload
            action="/api/admin/FileUploadServer/uploadFile"
            :headers="uploadHeaders"
            :data="{ direName: 'task' }"
            :file-list="fileList"
            :max="1"
            accept=".doc,.docx,.ppt,.pptx,.xls,.xlsx,.pdf,.txt"
            @update:file-list="handleFileChange"
            @finish="handleUploadFinish"
          >
            <n-button :disabled="!!fileList.length">
              <template #icon>
                <n-icon aria-hidden="true"><UploadIcon /></n-icon>
              </template>
              选择文件
            </n-button>
          </n-upload>
          <div class="upload-tip">支持 doc/docx/ppt/pptx/xls/xlsx/pdf/txt 格式，最多上传1个文件</div>
        </n-form-item>

        <!-- 标题 -->
        <n-form-item label="标题" path="title">
          <n-input
            v-model:value="formData.title"
            placeholder="请输入文档标题"
            :maxlength="199"
            show-count
            style="width: 400px"
          />
        </n-form-item>

        <!-- 副标题 -->
        <n-form-item label="副标题" path="subtitle">
          <n-input
            v-model:value="formData.subtitle"
            placeholder="请输入文档副标题（选填）"
            :maxlength="199"
            show-count
            style="width: 400px"
          />
        </n-form-item>

        <!-- 简介 -->
        <n-form-item label="简介" path="briefing">
          <n-input
            v-model:value="formData.briefing"
            type="textarea"
            placeholder="请输入文档简介"
            :autosize="{ minRows: 3, maxRows: 6 }"
            style="width: 500px"
          />
        </n-form-item>

        <!-- 封面图片 -->
        <n-form-item label="封面" path="cover">
          <n-upload
            action="/api/admin/FileUploadServer/uploadFile"
            :headers="uploadHeaders"
            :data="{ direName: 'task' }"
            :file-list="coverList"
            list-type="picture-card"
            :max="1"
            accept="image/*"
            @update:file-list="handleCoverChange"
            @finish="handleCoverFinish"
          >
            <n-icon v-if="coverList.length === 0" aria-hidden="true"><AddIcon /></n-icon>
          </n-upload>
          <div class="upload-tip">上传封面图片（选填），支持 JPG/PNG 格式</div>
        </n-form-item>

        <!-- 栏目 & 类型 & 标签 -->
        <n-form-item label="栏目" path="lanmu">
          <n-select
            v-model:value="formData.lanmu"
            :options="columnOptions"
            placeholder="请选择栏目"
            clearable
            style="width: 200px"
            @update:value="handleColumnChange"
          />
        </n-form-item>

        <n-form-item label="类型" path="mold">
          <n-select
            v-model:value="formData.mold"
            :options="classOptions"
            placeholder="请先选择栏目"
            clearable
            :disabled="!formData.lanmu"
            style="width: 200px"
          />
        </n-form-item>

        <n-form-item label="标签" path="tags">
          <div class="tags-container">
            <n-tag
              v-for="tag in formData.tags"
              :key="tag"
              closable
              @close="removeTag(tag)"
            >
              {{ tag }}
            </n-tag>
            <n-input
              v-if="tagInputVisible"
              ref="tagInputRef"
              v-model:value="tagInputValue"
              size="small"
              style="width: 100px"
              @blur="confirmTag"
              @keyup.enter="confirmTag"
            />
            <n-tag
              v-else
              class="add-tag-btn"
              @click="showTagInput"
            >
              <template #icon>
                <n-icon aria-hidden="true"><AddIcon /></n-icon>
              </template>
              新标签
            </n-tag>
          </div>
        </n-form-item>

        <!-- 提交按钮 -->
        <n-form-item>
          <n-space>
            <n-button type="primary" @click="handleSubmit" :loading="submitting">
              立即发布
            </n-button>
            <n-button @click="handleReset">重置</n-button>
          </n-space>
        </n-form-item>
      </n-form>
    </n-card>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, nextTick } from 'vue';
import { useMessage, NCard, NForm, NFormItem, NInput, NSelect, NUpload, NButton, NSpace, NTag, NIcon } from 'naive-ui';
import type { FormItemRule } from 'naive-ui';



import {
  fetchLibraryColumns,
  fetchLibraryClasses,
  fetchLibraryFolderTree,
  fetchLibraryFolderChildren,
  createLibraryDoc,
  type LibraryFolderNode
} from '@/service/api/market';
import { getToken } from '@/store/modules/auth/shared';

interface UploadFile {
  id: string;
  name: string;
  url?: string;
  relativeUrl?: string;
  status?: string;
  file?: File;
}

const message = useMessage();
const formRef = ref();
const tagInputRef = ref();
const folderLoading = ref(false);
const submitting = ref(false);
const folderOptions = ref<any[]>([]);
const columnOptions = ref<any[]>([]);
const classOptions = ref<any[]>([]);
const tagInputVisible = ref(false);
const tagInputValue = ref('');

const fileList = ref<UploadFile[]>([]);
const coverList = ref<UploadFile[]>([]);

const uploadHeaders = {
  'Authorization': `Bearer ${getToken() || ''}`
};

const formData = reactive({
  folderId: null as string | null,
  fileId: null as string | null,
  title: '',
  subtitle: '',
  briefing: '',
  cover: '',
  path: '',
  fileName: '',
  fileType: '',
  lanmu: null as string | null,
  mold: null as string | null,
  tags: [] as string[]
});

const rules: Record<string, NFormItemRule | NFormItemRule[]> = {
  title: { required: true, message: '请输入文档标题', trigger: 'blur' },
  lanmu: { required: true, message: '请选择栏目', trigger: 'change' },
  mold: { required: true, message: '请选择类型', trigger: 'change' }
};

// 文件夹懒加载子节点
const loadFolderChildren = async (node: any) => {
  const children = await fetchLibraryFolderChildren(node.id);
  return children.map(c => ({
    label: c.fileShowName,
    value: c.id,
    isLeaf: c.fileType !== 'folder'
  }));
};

// 初始化文件夹树
const initFolderTree = async () => {
  folderLoading.value = true;
  try {
    const roots = await fetchLibraryFolderTree();
    folderOptions.value = roots.map(r => ({
      label: r.fileShowName,
      value: r.id,
      isLeaf: r.fileType !== 'folder',
      children: r.children?.map(c => ({
        label: c.fileShowName,
        value: c.id,
        isLeaf: c.fileType !== 'folder'
      }))
    }));
  } catch (e) {
    message.error('加载文件夹失败');
  } finally {
    folderLoading.value = false;
  }
};

// 初始化栏目
const initColumns = async () => {
  try {
    const cols = await fetchLibraryColumns(7);
    columnOptions.value = cols.map(c => ({ label: c.name, value: c.id }));
  } catch (e) {
    message.error('加载栏目失败');
  }
};

// 文件夹变化
const handleFolderChange = async (val: string | null) => {
  if (!val) return;
  // 懒加载子文件夹
  const expandNode = async (options: any[], val: string): Promise<boolean> => {
    for (const opt of options) {
      if (opt.value === val) {
        if (!opt.children || opt.children.length === 0) {
          const children = await loadFolderChildren(opt);
          opt.children = children;
        }
        return true;
      }
      if (opt.children) {
        const found = await expandNode(opt.children, val);
        if (found) return true;
      }
    }
    return false;
  };
  await expandNode(folderOptions.value, val);
  formData.folderId = val;
  formData.fileId = val;
};

// 栏目变化
const handleColumnChange = async (val: string | null) => {
  formData.mold = null;
  classOptions.value = [];
  if (!val) return;
  try {
    const classes = await fetchLibraryClasses(7, val);
    classOptions.value = classes.map(c => ({ label: c.name, value: c.id }));
  } catch (e) {
    message.error('加载类型失败');
  }
};

// 文件上传
const handleFileChange = (files: UploadFile[]) => {
  fileList.value = files.filter(f => f.status === 'error' ? files : true);
};

const handleUploadFinish = ({ file }: { file: UploadFile }) => {
  file.url = (file.response as any)?.data?.url || '';
  file.relativeUrl = (file.response as any)?.data?.relativeUrl || '';
  formData.path = file.relativeUrl || '';
  if (file.name) {
    formData.fileName = file.name.split('.')[0];
    formData.fileType = '.' + file.name.split('.').pop();
    if (!formData.title) {
      formData.title = formData.fileName;
    }
  }
  message.success('文件上传成功');
};

// 封面上传
const handleCoverChange = (files: UploadFile[]) => {
  coverList.value = files;
};

const handleCoverFinish = ({ file }: { file: UploadFile }) => {
  file.url = (file.response as any)?.data?.url || '';
  file.relativeUrl = (file.response as any)?.data?.relativeUrl || '';
  formData.cover = file.relativeUrl || '';
};

// 标签
const removeTag = (tag: string) => {
  formData.tags = formData.tags.filter(t => t !== tag);
};

const showTagInput = () => {
  tagInputVisible.value = true;
  nextTick(() => tagInputRef.value?.focus());
};

const confirmTag = () => {
  const val = tagInputValue.value.trim();
  if (val && !formData.tags.includes(val)) {
    formData.tags.push(val);
  }
  tagInputValue.value = '';
  tagInputVisible.value = false;
};

// 提交
const handleSubmit = async () => {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  if (!formData.path) {
    message.warning('请上传文件');
    return;
  }

  if (formData.tags.length === 0) {
    message.warning('请添加至少一个标签');
    return;
  }

  submitting.value = true;
  try {
    await createLibraryDoc({
      parentPath: formData.folderId || undefined,
      fileType: formData.fileType,
      fileName: formData.fileName,
      cover: formData.cover,
      path: formData.path,
      title: formData.title,
      subtitle: formData.subtitle,
      briefing: formData.briefing,
      type: 7,
      lanmu: formData.lanmu || undefined,
      mold: formData.mold || undefined,
      label: formData.tags.join(',')
    });
    message.success('发布成功');
    handleReset();
  } catch (e: any) {
    message.error(e?.message || '发布失败');
  } finally {
    submitting.value = false;
  }
};

const handleReset = () => {
  formRef.value?.restoreValidation();
  Object.assign(formData, {
    folderId: null, fileId: null, title: '', subtitle: '',
    briefing: '', cover: '', path: '', fileName: '', fileType: '',
    lanmu: null, mold: null, tags: []
  });
  fileList.value = [];
  coverList.value = [];
  classOptions.value = [];
};

// 初始化
initFolderTree();
initColumns();
</script>

<style scoped>
.library-add {
  padding: 24px;
}

.add-card {
  max-width: 700px;
}

.upload-tip {
  font-size: 12px;
  color: #999;
  margin-top: 8px;
  margin-left: 8px;
}

.tags-container {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.add-tag-btn {
  cursor: pointer;
  background: var(--hover-bg-color);
  border-style: dashed;
}
</style>
