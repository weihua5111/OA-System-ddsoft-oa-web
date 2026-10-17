<script setup lang="ts">
import { nextTick, reactive, ref } from 'vue';
import type { LibraryClassItem, LibraryColumn } from '@/service/api/market';
import { fetchLibraryClasses, fetchLibraryColumns } from '@/service/api/market';
import { getSessionToken } from '@/utils/auth/tokenStore';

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
  userAccessToken: getSessionToken()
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
    formData.fileType = `.${file.name.split('.').pop()}`;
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

<template>
  <div class="text-wrapper">
    <NCard :bordered="false" title="发布学院文章">
      <NForm label-placement="left" label-width="100">
        <!-- 文件夹选择 -->
        <NFormItem label="文件夹名称">
          <NCascader
            v-model:value="formData.parentPath"
            :options="folderOptions"
            placeholder="请选择文件夹名称"
            clearable
            check-strategy="child"
            @change="handleFolderChange"
          />
        </NFormItem>

        <!-- 标题 -->
        <NFormItem label="标题">
          <NInput v-model:value="formData.articleTitle" placeholder="请输入文章标题" :maxlength="199" show-count />
        </NFormItem>

        <!-- 副标题 -->
        <NFormItem label="副标题">
          <NInput v-model:value="formData.subtitle" placeholder="请输入副标题" :maxlength="199" show-count />
        </NFormItem>

        <!-- 添加文件 -->
        <NFormItem label="添加文件">
          <NUpload
            action="/api/admin/FileUploadServer/uploadFile"
            :headers="headers"
            :data="{ direName: 'fly' }"
            :default-file-list="defaultFileList"
            @change="handleFileChange"
          >
            <NButton :disabled="docFileListState">
              <template #icon>
                <NIcon aria-hidden="true"><Upload /></NIcon>
              </template>
              选择文件
            </NButton>
          </NUpload>
        </NFormItem>

        <!-- 内容编辑器 -->
        <NFormItem label="内容">
          <div class="editor-wrapper">
            <NInput v-model:value="formData.content" type="textarea" placeholder="请输入文章内容" :rows="10" />
          </div>
        </NFormItem>

        <!-- 封面 -->
        <NFormItem label="封面">
          <NUpload
            action="/api/admin/FileUploadServer/uploadFile"
            list-type="image-card"
            :file-list="fileList"
            :headers="headers"
            :data="{ direName: 'fly' }"
            @preview="handlePreview"
            @change="handleCoverChange"
          >
            <NButton v-if="fileList.length < 1">
              <template #icon>
                <NIcon aria-hidden="true"><Plus /></NIcon>
              </template>
              上传封面
            </NButton>
          </NUpload>
          <NModal v-model:show="previewVisible" preset="card" title="预览" style="width: 600px" :bordered="false">
            <img :src="previewImage" style="width: 100%" alt="" />
          </NModal>
        </NFormItem>

        <!-- 栏目 + 分类 + 标签 -->
        <NGrid :cols="3" :x-gap="16">
          <NGi>
            <NFormItem label="栏目">
              <NSelect
                v-model:value="formData.columnId"
                :options="columnOptions"
                placeholder="请选择栏目"
                clearable
                @update:value="handleColumnChange"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="分类">
              <NSelect
                v-model:value="formData.classId"
                :options="classifyOptions"
                placeholder="请选择分类"
                clearable
                @update:value="handleClassifyChange"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="标签">
              <div class="tags-wrapper">
                <NTag v-for="tag in tags" :key="tag" closable @close="handleTagClose(tag)">
                  {{ tag.length > 20 ? tag.slice(0, 20) + '...' : tag }}
                </NTag>
                <NInput
                  v-if="inputVisible"
                  ref="tagInputRef"
                  v-model:value="inputValue"
                  size="small"
                  style="width: 80px"
                  @blur="confirmTag"
                  @keyup.enter="confirmTag"
                />
                <NButton v-else size="small" text @click="showTagInput">
                  <NIcon aria-hidden="true"><Add /></NIcon>
                  新标签
                </NButton>
              </div>
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 提交按钮 -->
        <div class="form-actions">
          <NButton type="primary" @click="handleSubmit">{{ edit ? '确定修改' : '立即发布' }}</NButton>
        </div>
      </NForm>
    </NCard>
  </div>
</template>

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
