<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NBreadcrumb,
  NBreadcrumbItem,
  NButton,
  NCard,
  NCascader,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NSelect,
  NTag,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import type { UploadFile } from 'naive-ui';
import { AddOutline, CloudUploadOutline, FolderOutline } from '@vicons/ionicons5';
import DocumentUploader from './components/DocumentUploader.vue';
import { getSessionToken } from '@/utils/auth/tokenStore';

interface UploadFileItem {
  uid: string;
  name: string;
  status: string;
  url?: string;
  relativeUrl?: string;
}

const router = useRouter();
const route = useRoute();
const message = useMessage();
const dialog = useDialog();

const formRef = ref();
const uploaderRef = ref();
const isEdit = computed(() => Boolean(route.query.id));
const submitting = ref(false);
const tagInput = ref('');
const folderLoading = ref(false);
const classLoading = ref(false);

const uploadFiles = ref<UploadFileItem[]>([]);
const coverFileList = ref<UploadFileItem[]>([]);
const previewVisible = ref(false);
const previewImage = ref('');

const uploadHeaders = {
  userAccessToken: getSessionToken()
};

const fileAccept = '.doc,.docx,.pdf,.xls,.xlsx,.ppt,.pptx,.txt,.md';

const folderOptions = ref<any[]>([]);
const categoryOptions = ref<any[]>([
  { label: '技术文档', value: 'tech' },
  { label: '产品文档', value: 'product' },
  { label: '运营文档', value: 'operation' },
  { label: '管理制度', value: 'management' },
  { label: '培训资料', value: 'training' },
  { label: '其他', value: 'other' }
]);

const columnOptions = ref<any[]>([
  { label: '知识库', value: 7 },
  { label: '电子书', value: 6 }
]);

const classOptions = ref<any[]>([]);

const formData = reactive({
  folderId: null as string | null,
  folderPath: '',
  title: '',
  subtitle: '',
  categoryId: null as string | null,
  columnId: null as string | number,
  classId: null as string | number,
  briefing: '',
  cover: '',
  filePath: '',
  fileName: '',
  fileType: '',
  tags: [] as string[],
  path: ''
});

const rules = {
  folderId: {
    required: true,
    type: 'number',
    message: '请选择上传文件夹',
    trigger: 'change'
  },
  title: {
    required: true,
    message: '请输入文档标题',
    trigger: 'blur'
  },
  briefing: {
    required: true,
    message: '请输入内容简介',
    trigger: 'blur'
  }
};

const categoryDescMap: Record<string, string> = {
  tech: '编程、架构等技术类文档',
  product: '产品设计、需求文档',
  operation: '运营活动、方案文档',
  management: '公司制度、管理规范',
  training: '培训教程、学习资料',
  other: '其他类型文档'
};

const getCategoryDesc = (value: string) => categoryDescMap[value] || '';

onMounted(() => {
  loadFolders();
  loadColumns();

  if (isEdit.value) {
    loadDocumentDetail();
  }
});

const loadFolders = async () => {
  folderLoading.value = true;
  try {
    folderOptions.value = generateMockFolders();
  } finally {
    folderLoading.value = false;
  }
};

const generateMockFolders = () => {
  return [
    {
      label: '技术文档',
      value: 1,
      children: [
        { label: '前端开发', value: 11 },
        { label: '后端开发', value: 12 },
        { label: '移动开发', value: 13 }
      ]
    },
    {
      label: '产品文档',
      value: 2,
      children: [
        { label: '需求文档', value: 21 },
        { label: '设计规范', value: 22 }
      ]
    },
    {
      label: '运营文档',
      value: 3,
      children: [
        { label: '活动方案', value: 31 },
        { label: '运营报告', value: 32 }
      ]
    }
  ];
};

const loadColumns = async () => {
  try {
    columnOptions.value = [
      { label: '知识库', value: 7 },
      { label: '电子书', value: 6 }
    ];
  } catch (error) {
    console.error('加载栏目失败', error);
  }
};

const loadDocumentDetail = async () => {
  message.info('加载文档详情...');
};

const handleFolderChange = (value: any, options: any) => {
  if (options && options.length > 0) {
    const lastOption = options[options.length - 1];
    formData.folderPath = options.map((o: any) => o.label).join('/');
  }
};

const handleColumnChange = async (columnId: string | number) => {
  formData.classId = null;
  if (!columnId) {
    classOptions.value = [];
    return;
  }

  classLoading.value = true;
  try {
    classOptions.value = generateMockClasses();
  } finally {
    classLoading.value = false;
  }
};

const generateMockClasses = () => {
  const columnId = formData.columnId;
  if (columnId === 7) {
    return [
      { label: '开发指南', value: 1 },
      { label: '技术规范', value: 2 },
      { label: '架构设计', value: 3 }
    ];
  } else if (columnId === 6) {
    return [
      { label: '前端电子书', value: 101 },
      { label: '后端电子书', value: 102 },
      { label: '运维电子书', value: 103 }
    ];
  }
  return [];
};

const handleAddTag = () => {
  const tag = tagInput.value.trim();
  if (!tag) return;
  if (formData.tags.includes(tag)) {
    message.warning('标签已存在');
    return;
  }
  if (formData.tags.length >= 10) {
    message.warning('最多添加10个标签');
    return;
  }
  formData.tags.push(tag);
  tagInput.value = '';
};

const handleRemoveTag = (tag: string) => {
  const index = formData.tags.indexOf(tag);
  if (index > -1) {
    formData.tags.splice(index, 1);
  }
};

const handleUploadSuccess = (file: UploadFileItem) => {
  formData.filePath = file.relativeUrl || '';
  if (!formData.title && file.name) {
    formData.title = file.name.replace(/\.[^/.]+$/, '');
  }
  const ext = file.name.split('.').pop();
  formData.fileType = ext ? `.${ext}` : '';
  formData.fileName = file.name;
  message.success('文件上传成功');
};

const handleUploadError = (file: UploadFileItem, error: string) => {
  message.error(`文件上传失败: ${error}`);
};

const handleCoverPreview = (file: UploadFile) => {
  if (file.url) {
    previewImage.value = file.url;
    previewVisible.value = true;
  }
};

const handleCoverChange = (options: { file: UploadFile; fileList: UploadFile[] }) => {
  if (options.file.status === 'done' && options.file.response) {
    const url = options.file.response.data?.url;
    if (url) {
      formData.cover = url;
    }
  }
  coverFileList.value = options.fileList;
};

const handleCoverRemove = () => {
  formData.cover = '';
  return true;
};

const handleSubmit = async () => {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  if (uploadFiles.value.length === 0) {
    message.warning('请先上传文档文件');
    return;
  }

  const uploadedFiles = uploaderRef.value?.getUploadedFiles();
  if (uploadedFiles && uploadedFiles.length > 0) {
    formData.path = uploadedFiles[0].relativeUrl || '';
  }

  submitting.value = true;
  try {
    await new Promise(resolve => setTimeout(resolve, 1500));
    message.success(isEdit.value ? '修改成功' : '发布成功');
    router.push('/library');
  } catch (error) {
    message.error(isEdit.value ? '修改失败' : '发布失败');
  } finally {
    submitting.value = false;
  }
};

const handleCancel = () => {
  dialog.warning({
    title: '确认取消',
    content: '确定要取消上传吗？未保存的内容将会丢失。',
    positiveText: '确定',
    negativeText: '继续上传',
    onPositiveClick: () => {
      router.push('/library');
    }
  });
};
</script>

<template>
  <div class="library-add-container">
    <div class="breadcrumb-section">
      <NBreadcrumb>
        <NBreadcrumbItem>
          <RouterLink to="/library">图书馆</RouterLink>
        </NBreadcrumbItem>
        <NBreadcrumbItem>{{ isEdit ? '编辑文档' : '上传文档' }}</NBreadcrumbItem>
      </NBreadcrumb>
    </div>

    <NGrid :cols="3" :x-gap="24" class="main-content">
      <!-- 左侧表单区 -->
      <NGi :span="2">
        <NCard class="form-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="24" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
              </NIcon>
              <span>{{ isEdit ? '编辑文档' : '上传新文档' }}</span>
            </div>
          </template>

          <NForm
            ref="formRef"
            :model="formData"
            :rules="rules"
            label-placement="top"
            require-mark-placement="right-hanging"
          >
            <!-- 文件夹选择 -->
            <NDivider title-text="存储位置" />
            <NFormItem label="选择文件夹" path="folderId">
              <NCascader
                v-model:value="formData.folderId"
                :options="folderOptions"
                placeholder="请选择文件夹"
                size="large"
                clearable
                remote
                :loading="folderLoading"
                @update:value="handleFolderChange"
              />
            </NFormItem>

            <!-- 文件上传 -->
            <NDivider title-text="文档上传" />
            <NFormItem label="上传文件" path="file">
              <DocumentUploader
                ref="uploaderRef"
                v-model="uploadFiles"
                :accept="fileAccept"
                :multiple="false"
                :max-size="100"
                :show-progress="true"
                :show-file-list="true"
                @success="handleUploadSuccess"
                @error="handleUploadError"
              />
            </NFormItem>

            <!-- 基本信息 -->
            <NDivider title-text="基本信息" />
            <NGrid :cols="2" :x-gap="24">
              <NGi>
                <NFormItem label="文档标题" path="title">
                  <NInput
                    v-model:value="formData.title"
                    placeholder="请输入文档标题"
                    maxlength="199"
                    show-count
                    size="large"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="文档分类" path="categoryId">
                  <NSelect
                    v-model:value="formData.categoryId"
                    :options="categoryOptions"
                    placeholder="请选择分类"
                    filterable
                    size="large"
                  />
                </NFormItem>
              </NGi>
            </NGrid>

            <NFormItem label="副标题" path="subtitle">
              <NInput
                v-model:value="formData.subtitle"
                placeholder="请输入副标题（可选）"
                maxlength="199"
                show-count
                size="large"
              />
            </NFormItem>

            <!-- 内容简介 -->
            <NFormItem label="内容简介" path="briefing">
              <NInput
                v-model:value="formData.briefing"
                type="textarea"
                placeholder="请输入文档内容简介..."
                :rows="4"
                maxlength="1000"
                show-count
                size="large"
              />
            </NFormItem>

            <!-- 封面图片 -->
            <NDivider title-text="封面设置" />
            <NFormItem label="文档封面">
              <div class="cover-uploader">
                <NUpload
                  action="/api/flow/FileUploadServer/uploadFile"
                  :headers="uploadHeaders"
                  :data="{ direName: 'library' }"
                  list-type="picture-card"
                  :file-list="coverFileList"
                  @preview="handleCoverPreview"
                  @change="handleCoverChange"
                  @remove="handleCoverRemove"
                >
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </NIcon>
                </NUpload>
                <div class="cover-tip">
                  <p>支持 JPG、PNG 格式</p>
                  <p>建议尺寸 300x400 像素</p>
                </div>
              </div>
            </NFormItem>

            <!-- 栏目和类型 -->
            <NGrid :cols="2" :x-gap="24">
              <NGi>
                <NFormItem label="栏目" path="columnId">
                  <NSelect
                    v-model:value="formData.columnId"
                    :options="columnOptions"
                    placeholder="请选择栏目"
                    filterable
                    size="large"
                    @update:value="handleColumnChange"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="类型" path="classId">
                  <NSelect
                    v-model:value="formData.classId"
                    :options="classOptions"
                    placeholder="请选择类型"
                    filterable
                    size="large"
                    :loading="classLoading"
                  />
                </NFormItem>
              </NGi>
            </NGrid>

            <!-- 标签 -->
            <NDivider title-text="标签设置" />
            <NFormItem label="文档标签" path="tags">
              <div class="tags-input">
                <NTag v-for="tag in formData.tags" :key="tag" closable @close="handleRemoveTag(tag)">
                  {{ tag }}
                </NTag>
                <NInput
                  v-model:value="tagInput"
                  placeholder="输入标签后按回车"
                  style="width: 160px"
                  size="small"
                  @keyup.enter="handleAddTag"
                />
                <NButton text type="primary" size="small" @click="handleAddTag">
                  <template #icon>
                    <NIcon aria-hidden="true">
                      <NIcon aria-hidden="true"><AddOutline /></NIcon>
                    </NIcon>
                  </template>
                  添加
                </NButton>
              </div>
            </NFormItem>
          </NForm>

          <!-- 操作按钮 -->
          <div class="form-actions">
            <NButton size="large" @click="handleCancel">取消</NButton>
            <NButton type="primary" size="large" :loading="submitting" @click="handleSubmit">
              {{ isEdit ? '保存修改' : '立即发布' }}
            </NButton>
          </div>
        </NCard>
      </NGi>

      <!-- 右侧提示 -->
      <NGi :span="1">
        <NCard class="tips-card" :bordered="false">
          <template #header>
            <div class="tips-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <Icon icon="ion:-bulb-outline" aria-hidden="true" />
              </NIcon>
              <span>上传指南</span>
            </div>
          </template>

          <div class="tips-content">
            <div class="tips-item">
              <h4>支持格式</h4>
              <ul>
                <li>Word 文档 (.doc, .docx)</li>
                <li>PDF 电子书 (.pdf)</li>
                <li>Excel 表格 (.xls, .xlsx)</li>
                <li>PowerPoint (.ppt, .pptx)</li>
                <li>文本文件 (.txt, .md)</li>
              </ul>
            </div>

            <div class="tips-item">
              <h4>文件要求</h4>
              <ul>
                <li>单个文件不超过 100MB</li>
                <li>文件名不要包含特殊字符</li>
                <li>建议上传前进行病毒扫描</li>
              </ul>
            </div>

            <div class="tips-item">
              <h4>封面建议</h4>
              <ul>
                <li>清晰的封面图片</li>
                <li>突出文档主题</li>
                <li>避免过大或过小的图片</li>
              </ul>
            </div>
          </div>
        </NCard>

        <!-- 分类说明 -->
        <NCard class="category-info-card" :bordered="false" style="margin-top: 16px">
          <template #header>
            <div class="tips-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><FolderOutline /></NIcon>
              </NIcon>
              <span>分类说明</span>
            </div>
          </template>

          <div class="category-list">
            <div v-for="cat in categoryOptions" :key="cat.value" class="category-item">
              <NTag size="small">{{ cat.label }}</NTag>
              <span class="category-desc">{{ getCategoryDesc(cat.value) }}</span>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 封面预览弹窗 -->
    <NModal v-model:show="previewVisible" preset="card" title="封面预览" style="max-width: 600px">
      <img :src="previewImage" alt="Preview" style="width: 100%" />
    </NModal>
  </div>
</template>

<style scoped>
.library-add-container {
  min-height: calc(100vh - 120px);
  padding: 24px;
}

.breadcrumb-section {
  margin-bottom: 24px;
}

.main-content {
  align-items: start;
}

.form-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.card-header {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.tags-input {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 8px;
  background: #f9fafb;
  border-radius: 8px;
  min-height: 42px;
}

.cover-uploader {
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

.form-actions {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin-top: 32px;
  padding-top: 24px;
  border-top: 1px solid #f0f0f0;
}

.tips-card,
.category-info-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
  position: sticky;
  top: 24px;
}

.tips-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.tips-content {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.tips-item h4 {
  margin: 0 0 8px;
  font-size: 14px;
  color: #333;
}

.tips-item ul {
  margin: 0;
  padding-left: 20px;
  font-size: 13px;
  color: #666;
  line-height: 1.8;
}

.category-info-card {
  margin-top: 16px;
}

.category-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.category-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.category-desc {
  font-size: 12px;
  color: #999;
}
</style>
