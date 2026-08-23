<script setup lang="tsx">
import { computed, shallowRef, ref, watch } from 'vue';
import {
  NButton,
  NColorPicker,
  NForm,
  NFormItem,
  NGrid,
  NGi,
  NInput,
  NSelect,
  NSpace,
  NSpin,
  NUpload,
  NUploadDragger,
  NIcon,
  NText,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { fetchGetFileLibraryDetail, fetchSaveFileLibrary, type FileLibraryItem } from '@/service/api/file-library';
import { $t } from '@/locales';
import { getFileIcon } from '@/utils/common';

export interface AddLibraryModalProps {
  visible: boolean;
  libraryId?: string | number | null;
}

const props = defineProps<AddLibraryModalProps>();
const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void;
  (e: 'submitted'): void;
}>();

const message = useMessage();
const loading = ref(false);
const submitting = ref(false);
const detailLoading = ref(false);

const formData = ref({
  haoFileManagerId: null as string | number | null,
  libraryName: '',
  libraryCategory: '',
  cover: '',
  title: '',
  color: '#1890ff',
  fontSize: '24',
  backgroundImageUrl: '',
  layout: '0',
  tabNum: '5',
  description: ''
});

const coverFileList = ref<UploadFileInfo[]>([]);
const backgroundFileList = ref<UploadFileInfo[]>([]);

const isEdit = computed(() => !!props.libraryId);

const predefineColors = [
  '#ff4500',
  '#ff8c00',
  '#ffd700',
  '#90ee90',
  '#1e90ff',
  '#c71585',
  'rgba(255,69,0,0.68)',
  'rgb(255,120,0)',
  '#1890ff',
  '#52c41a',
  '#faad14',
  '#f5222d'
];

const layoutOptions = [
  { label: '默认列表', value: '0' },
  { label: '默认宫格', value: '1' }
];

const categoryOptions = [
  { label: '选项1', value: '1' },
  { label: '选项2', value: '2' }
];

async function loadDetail() {
  if (!props.libraryId) {
    resetForm();
    return;
  }

  detailLoading.value = true;
  try {
    const { data, error } = await fetchGetFileLibraryDetail(props.libraryId);
    if (error || !data) {
      message.error('加载文件库详情失败');
      return;
    }

    formData.value = {
      haoFileManagerId: data.haoFileManagerId,
      libraryName: data.libraryName || '',
      libraryCategory: data.libraryCategory || '',
      cover: data.cover || '',
      title: data.title || '',
      color: data.color || '#1890ff',
      fontSize: data.fontSize || '24',
      backgroundImageUrl: data.backgroundImageUrl || '',
      layout: data.layout || '0',
      tabNum: data.tabNum || '5',
      description: data.description || ''
    };

    // 处理封面图片
    coverFileList.value = [];
    if (data.cover) {
      const covers = data.cover.split(',').filter(Boolean);
      covers.forEach((url, index) => {
        coverFileList.value.push({
          id: String(index),
          name: url.split('/').pop() || 'cover',
          status: 'finished',
          url
        });
      });
    }

    // 处理背景图片
    backgroundFileList.value = [];
    if (data.backgroundImageUrl) {
      const backgrounds = data.backgroundImageUrl.split(',').filter(Boolean);
      backgrounds.forEach((url, index) => {
        backgroundFileList.value.push({
          id: String(index),
          name: url.split('/').pop() || 'background',
          status: 'finished',
          url
        });
      });
    }
  } finally {
    detailLoading.value = false;
  }
}

function resetForm() {
  formData.value = {
    haoFileManagerId: null,
    libraryName: '',
    libraryCategory: '',
    cover: '',
    title: '',
    color: '#1890ff',
    fontSize: '24',
    backgroundImageUrl: '',
    layout: '0',
    tabNum: '5',
    description: ''
  };
  coverFileList.value = [];
  backgroundFileList.value = [];
}

async function handleSubmit() {
  if (!formData.value.libraryName) {
    message.warning('请输入文件库名称');
    return;
  }

  submitting.value = true;
  try {
    const { error } = await fetchSaveFileLibrary({
      haoFileManagerId: formData.value.haoFileManagerId || props.libraryId || Date.now(),
      libraryName: formData.value.libraryName,
      libraryCategory: formData.value.libraryCategory,
      cover: formData.value.cover,
      title: formData.value.title,
      color: formData.value.color,
      fontSize: formData.value.fontSize,
      backgroundImageUrl: formData.value.backgroundImageUrl,
      layout: formData.value.layout,
      tabNum: formData.value.tabNum,
      description: formData.value.description
    } as Partial<FileLibraryItem> & { haoFileManagerId: string | number });

    if (error) {
      message.error('保存失败');
      return;
    }

    message.success('保存成功');
    emit('update:visible', false);
    emit('submitted');
    resetForm();
  } finally {
    submitting.value = false;
  }
}

function handleCancel() {
  emit('update:visible', false);
  resetForm();
}

function handleCoverChange(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  const urls = options.fileList
    .filter(f => f.status === 'finished' && f.url)
    .map(f => f.url as string);
  formData.value.cover = urls.join(',');
}

function handleBackgroundChange(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  const urls = options.fileList
    .filter(f => f.status === 'finished' && f.url)
    .map(f => f.url as string);
  formData.value.backgroundImageUrl = urls.join(',');
}

function copyShareUrl() {
  if (!formData.value.haoFileManagerId) {
    message.warning('请先保存文件库后再复制链接');
    return;
  }
  const url = `${window.location.origin}/file-library/file-library/detail?id=${formData.value.haoFileManagerId}`;
  navigator.clipboard.writeText(url).then(() => {
    message.success('链接已复制到剪贴板');
  }).catch(() => {
    message.error('复制失败');
  });
}

watch(
  () => props.visible,
  visible => {
    if (visible) {
      loadDetail();
    }
  },
  { immediate: true }
);
</script>

<template>
  <n-modal
    :show="visible"
    preset="card"
    :title="isEdit ? '编辑文件库' : '新增文件库'"
    :width="900"
    :mask-closable="false"
    :bordered="false"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <NSpin :show="detailLoading">
      <NGrid :cols="3" :x-gap="16" :y-gap="12" responsive="screen" item-responsive>
        <!-- 文件库名称 -->
        <NGi>
          <NFormItem label="文件库名称" required>
            <NInput v-model:value="formData.libraryName" placeholder="请输入文件库名称" />
          </NFormItem>
        </NGi>

        <!-- 文件库分类 -->
        <NGi>
          <NFormItem label="文件库分类">
            <NSelect
              v-model:value="formData.libraryCategory"
              :options="categoryOptions"
              placeholder="请选择分类"
              clearable
            />
          </NFormItem>
        </NGi>

        <!-- 上传封面 -->
        <NGi>
          <NFormItem label="上传封面">
            <NUpload
              v-model:file-list="coverFileList"
              action="/api/resource/oss/upload"
              :max="1"
              list-type="image-card"
              :on-change="handleCoverChange"
            >
              <NText depth="3">点击上传</NText>
            </NUpload>
          </NFormItem>
        </NGi>

        <!-- 标题 -->
        <NGi>
          <NFormItem label="标题">
            <NInput v-model:value="formData.title" placeholder="请输入标题" />
          </NFormItem>
        </NGi>

        <!-- 标题颜色 -->
        <NGi>
          <NFormItem label="标题颜色">
            <NSpace align="center">
              <NColorPicker
                v-model:value="formData.color"
                :swatches="predefineColors"
                :show-alpha="true"
                :modes="['hex', 'rgb', 'hsl']"
              />
              <NInput
                v-model:value="formData.color"
                placeholder="#1890ff"
                style="width: 100px"
              />
            </NSpace>
          </NFormItem>
        </NGi>

        <!-- 字号 -->
        <NGi>
          <NFormItem label="字号">
            <NInput v-model:value="formData.fontSize" placeholder="24" style="width: 100%">
              <template #suffix>px</template>
            </NInput>
          </NFormItem>
        </NGi>

        <!-- 每行Tab数 -->
        <NGi>
          <NFormItem label="每行Tab数">
            <NInput
              v-model:value="formData.tabNum"
              placeholder="5"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>

        <!-- 布局 -->
        <NGi>
          <NFormItem label="设置布局">
            <NSelect
              v-model:value="formData.layout"
              :options="layoutOptions"
              placeholder="请选择布局"
            />
          </NFormItem>
        </NGi>

        <!-- 标题背景 -->
        <NGi>
          <NFormItem label="标题背景">
            <NUpload
              v-model:file-list="backgroundFileList"
              action="/api/resource/oss/upload"
              :max="3"
              multiple
              list-type="image-card"
              :on-change="handleBackgroundChange"
            >
              <NText depth="3">最多3张</NText>
            </NUpload>
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 简介 -->
      <NFormItem label="简介" class="mt-16px">
        <NInput
          v-model:value="formData.description"
          type="textarea"
          placeholder="请输入文件库简介..."
          :rows="3"
        />
      </NFormItem>
    </NSpin>

    <template #footer>
      <NSpace justify="space-between" align="center">
        <NButton v-if="formData.haoFileManagerId" type="info" @click="copyShareUrl">
          <template #icon>
            <icon-material-symbols:link />
          </template>
          复制链接
        </NButton>
        <NSpace v-else></NSpace>
        <NSpace>
          <NButton @click="handleCancel">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="handleSubmit">
            {{ $t('common.confirm') }}
          </NButton>
        </NSpace>
      </NSpace>
    </template>
  </n-modal>
</template>

<style scoped lang="scss">
:deep(.n-form-item) {
  margin-bottom: 0;
}

:deep(.n-color-picker) {
  width: 100px;
}
</style>
