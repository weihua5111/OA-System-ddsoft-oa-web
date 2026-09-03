<template>
  <div class="text-wrapper">
    <n-card :bordered="false" title="发布学院文章">
      <n-form label-placement="left" label-width="100">
        <!-- 文件夹选择 -->
        <n-form-item label="文件夹名称">
          <n-cascader
            v-model:value="formData.parentPath"
            :options="folderOptions"
            placeholder="请选择文件夹名称"
            clearable
            check-strategy="child"
            @change="handleFolderChange"
          />
        </n-form-item>

        <!-- 标题 -->
        <n-form-item label="标题">
          <n-input
            v-model:value="formData.articleTitle"
            placeholder="请输入文章标题"
            :maxlength="199"
            show-count
          />
        </n-form-item>

        <!-- 副标题 -->
        <n-form-item label="副标题">
          <n-input
            v-model:value="formData.subtitle"
            placeholder="请输入副标题"
            :maxlength="199"
            show-count
          />
        </n-form-item>

        <!-- 添加文件 -->
        <n-form-item label="添加文件">
          <n-upload
            action="/api/admin/FileUploadServer/uploadFile"
            :headers="headers"
            :data="{ direName: 'fly' }"
            :default-file-list="defaultFileList"
            @change="handleFileChange"
          >
            <n-button :disabled="docFileListState">
              <template #icon>
                <n-icon aria-hidden="true"><Upload /></n-icon>
              </template>
              选择文件
            </n-button>
          </n-upload>
        </n-form-item>

        <!-- 内容编辑器 -->
        <n-form-item label="内容">
          <div class="editor-wrapper">
            <n-input
              v-model:value="formData.content"
              type="textarea"
              placeholder="请输入文章内容"
              :rows="10"
            />
          </div>
        </n-form-item>

        <!-- 封面 -->
        <n-form-item label="封面">
          <n-upload
            action="/api/admin/FileUploadServer/uploadFile"
            list-type="image-card"
            :file-list="fileList"
            :headers="headers"
            :data="{ direName: 'fly' }"
            @preview="handlePreview"
            @change="handleCoverChange"
          >
            <n-button v-if="fileList.length < 1">
              <template #icon>
                <n-icon aria-hidden="true"><Plus /></n-icon>
              </template>
              上传封面
            </n-button>
          </n-upload>
          <n-modal
            v-model:show="previewVisible"
            preset="card"
            title="预览"
            style="width: 600px;"
            :bordered="false"
          >
            <img :src="previewImage" style="width: 100%;" alt="" />
          </n-modal>
        </n-form-item>

        <!-- 栏目 + 分类 + 标签 -->
        <n-grid :cols="3" :x-gap="16">
          <n-gi>
            <n-form-item label="栏目">
              <n-select
                v-model:value="formData.columnId"
                :options="columnOptions"
                placeholder="请选择栏目"
                clearable
                @update:value="handleColumnChange"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="分类">
              <n-select
                v-model:value="formData.classId"
                :options="classifyOptions"
                placeholder="请选择分类"
                clearable
                @update:value="handleClassifyChange"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="标签">
              <div class="tags-wrapper">
                <n-tag
                  v-for="tag in tags"
                  :key="tag"
                  closable
                  @close="handleTagClose(tag)"
                >
                  {{ tag.length > 20 ? tag.slice(0, 20) + '...' : tag }}
                </n-tag>
                <n-input
                  v-if="inputVisible"
                  ref="tagInputRef"
                  v-model:value="inputValue"
                  size="small"
                  style="width: 80px;"
                  @blur="confirmTag"
                  @keyup.enter="confirmTag"
                />
                <n-button v-else size="small" text @click="showTagInput">
                  <n-icon aria-hidden="true"><Add /></n-icon>
                  新标签
                </n-button>
              </div>
            </n-form-item>
          </n-gi>
        </n-grid>

        <!-- 提交按钮 -->
        <div class="form-actions">
          <n-button type="primary" @click="handleSubmit">{{ edit ? '确定修改' : '立即发布' }}</n-button>
        </div>
      </n-form>
    </n-card>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, nextTick } from 'vue';
;
import type { LibraryColumn, LibraryClassItem } from '@/service/api/market';
import { fetchLibraryColumns, fetchLibraryClasses } from '@/service/api/market';

interface FolderOption {
  value: string;
  label: string;
  id?: number;
  children?: FolderOption[];
  isLeaf?: boolean;
}

const props = defineProps<{
  edit?: boolean;
  article?: any;
}>();

const emit = defineEmits<{
  success: [];
  reload: [];
}>();

const folderOptions = ref<FolderOption[]>([]);
const defaultFileList = ref<any[]>([]);
const docFileList = ref<any[]>([]);
const docFileListState = ref(false);

const columnOptions = ref<{ label: string; value: number }[]>([]);
const classifyOptions = ref<{ label: string; value: number }[]>([]);

const tags = ref<string[]>([]);
const inputVisible = ref(false);
const inputValue = ref('');
const tagInputRef = ref();

const fileList = ref<any[]>([]);
const previewVisible = ref(false);
const previewImage = ref('');

const formData = reactive({
  parentPath: '',
  articleTitle: '',
  subtitle: '',
  content: '',
  fileName: '',
  fileType: '',
  cover: '',
  columnId: null as number | null,
  classId: null as number | null,
  fileId: '',
  status: 1
});

const headers = {
  userAccessToken: localStorage.getItem('Admin-Token') || ''
};

// 加载栏目
const loadColumns = async () => {
  try {
    const res = await fetchLibraryColumns(2);
    if (res && res.length > 0) {
      columnOptions.value = res.map((c: LibraryColumn) => ({ label: c.name, value: c.id }));
    }
  } catch {}
};

// 加载分类
const loadClasses = async (columnId: number) => {
  try {
    const res = await fetchLibraryClasses(2, String(columnId));
    if (res && res.length > 0) {
      classifyOptions.value = res.map((c: LibraryClassItem) => ({ label: c.name, value: c.id }));
    }
  } catch {}
};

const handleFolderChange = (value: string, option: any) => {
  if (option && option.length) {
    formData.fileId = option[option.length - 1].id || '';
  }
};

const handleColumnChange = (val: number | null) => {
  formData.classId = null;
  if (val) {
    loadClasses(val);
  }
};

const handleClassifyChange = () => {};

const handleFileChange = (options: { fileList: any[] }) => {
  docFileList.value = options.fileList;
  if (options.fileList.length > 0) {
    const file = options.fileList[0];
    formData.fileName = file.name;
    formData.fileType = '.' + file.name.split('.').pop();
    docFileListState.value = true;
  } else {
    docFileListState.value = false;
  }
};

const handleCoverChange = (options: { fileList: any[] }) => {
  fileList.value = options.fileList.map(f => {
    if (f.response?.data?.url) {
      f.url = f.response.data.url;
    }
    return f;
  });
};

const handlePreview = (file: any) => {
  previewImage.value = file.url || file.thumbUrl;
  previewVisible.value = true;
};

const handleTagClose = (tag: string) => {
  tags.value = tags.value.filter(t => t !== tag);
};

const showTagInput = async () => {
  inputVisible.value = true;
  await nextTick();
  tagInputRef.value?.focus();
};

const confirmTag = () => {
  const val = inputValue.value.trim();
  if (val && !tags.value.includes(val)) {
    tags.value.push(val);
  }
  inputValue.value = '';
  inputVisible.value = false;
};

const handleSubmit = () => {
  if (formData.articleTitle.length > 199) {
    return;
  }
  if (fileList.value.length > 0) {
    formData.cover = fileList.value[0].response?.data?.relativeUrl || fileList.value[0].relativeUrl || '';
  }
  emit('success');
  emit('reload');
};

// 初始化
loadColumns();
</script>

<style scoped>
.text-wrapper {
  padding: 0;
}

.editor-wrapper {
  width: 100%;
}

.tags-wrapper {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.form-actions {
  padding-left: 100px;
  margin-top: 16px;
}
</style>
