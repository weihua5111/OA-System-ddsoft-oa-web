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

const emit = defineEmits<{
  success: [];
}>();

const uploadRef = ref();
const folderOptions = ref<FolderOption[]>([]);
const defaultFileList = ref<any[]>([]);
const docFileList = ref<any[]>([]);
const docFileListState = ref(false);

const textTypeOptions = ref<{ label: string; value: number }[]>([]);
const textClassOptions = ref<{ label: string; value: number }[]>([]);

const tags = ref<string[]>([]);
const inputVisible = ref(false);
const inputValue = ref('');
const tagInputRef = ref();

const fileList = ref<any[]>([]);
const previewVisible = ref(false);
const previewImage = ref('');

const formData = reactive({
  parentPath: '',
  fileName: '',
  briefing: '',
  fileType: '',
  cover: '',
  columnId: null as number | null,
  moduleId: 7,
  fileId: ''
});

const headers = {
  userAccessToken: getSessionToken()
};

// 加载栏目
const loadColumns = async () => {
  try {
    const res = await fetchLibraryColumns(7);
    if (res && res.length > 0) {
      textTypeOptions.value = res.map((c: LibraryColumn) => ({ label: c.name, value: c.id }));
    }
  } catch {}
};

// 加载类型
const loadClasses = async (columnId: number) => {
  try {
    const res = await fetchLibraryClasses(7, String(columnId));
    if (res && res.length > 0) {
      textClassOptions.value = res.map((c: LibraryClassItem) => ({ label: c.name, value: c.id }));
    }
  } catch {}
};

const handleFolderChange = (value: string, option: any) => {
  if (option && option.length) {
    formData.fileId = option[option.length - 1].id || '';
  }
};

const handleColumnChange = (val: number) => {
  formData.moduleId = val;
  loadClasses(val);
};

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

const handlePreviewFile = (file: any) => {};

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
  if (fileList.value.length > 0) {
    formData.cover = fileList.value[0].response?.data?.relativeUrl || fileList.value[0].relativeUrl || '';
  }
  emit('success');
};

// 初始化
loadColumns();
</script>

<template>
  <div class="text-form">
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

        <!-- 添加文件 -->
        <NFormItem label="添加文件">
          <NUpload
            ref="uploadRef"
            action="/api/admin/FileUploadServer/uploadFile"
            :headers="headers"
            :data="{ direName: 'task' }"
            :default-file-list="defaultFileList"
            @change="handleFileChange"
            @preview="handlePreviewFile"
          >
            <NButton :disabled="docFileListState">
              <template #icon>
                <NIcon aria-hidden="true"><Upload /></NIcon>
              </template>
              选择文件
            </NButton>
          </NUpload>
        </NFormItem>

        <!-- 文件名 -->
        <NFormItem label="文件名">
          <NInput v-model:value="formData.fileName" placeholder="请输入文件名" />
        </NFormItem>

        <!-- 简介 -->
        <NFormItem label="简介">
          <NInput v-model:value="formData.briefing" type="textarea" placeholder="请输入文档简介" :rows="3" />
        </NFormItem>

        <!-- 封面 -->
        <NFormItem label="封面">
          <NUpload
            action="/api/admin/FileUploadServer/uploadFile"
            list-type="image-card"
            :file-list="fileList"
            :headers="headers"
            :data="{ direName: 'task' }"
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

        <!-- 栏目 + 类型 + 标签 -->
        <NGrid :cols="3" :x-gap="16">
          <NGi>
            <NFormItem label="栏目">
              <NSelect
                v-model:value="formData.columnId"
                :options="textTypeOptions"
                placeholder="请选择栏目"
                @update:value="handleColumnChange"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="类型">
              <NSelect v-model:value="formData.moduleId" :options="textClassOptions" placeholder="请选择类型" />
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
          <NButton type="primary" @click="handleSubmit">立即发布</NButton>
        </div>
      </NForm>
    </NCard>
  </div>
</template>

<style scoped>
.text-form {
  padding: 0;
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
