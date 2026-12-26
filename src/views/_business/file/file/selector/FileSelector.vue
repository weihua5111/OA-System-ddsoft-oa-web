<script setup lang="tsx">
/**
 * 文件选择器弹窗组件
 */
import { computed, ref, watch } from 'vue';
import { NBackTop, NButton, NEmpty, NIcon, NInput, NModal, NSpace, NSpin, NText, useMessage } from 'naive-ui';
import { ArrowBackOutline, DocumentOutline, HomeOutline, SearchOutline } from '@vicons/ionicons5';
import { fetchGetFileInfoById, fetchGetRoot } from '@/service/api/file';
import type { FileItem } from '@/types/api/file';
import FileSelectorList from './FileSelectorList.vue';
const props = withDefaults(defineProps<Props>(), {
  visible: false,
  title: '选择文件',
  fileOnly: false,
  fileTypes: () => [],
  multiple: false
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', files: FileItem | FileItem[]): void;
  (e: 'cancel'): void;
}>();

defineOptions({
  name: 'FileSelector'
});

interface Props {
  /** 是否显示 */
  visible: boolean;
  /** 标题 */
  title?: string;
  /** 是否只能选择文件 */
  fileOnly?: boolean;
  /** 文件类型过滤 */
  fileTypes?: string[];
  /** 是否多选 */
  multiple?: boolean;
}

const message = useMessage();

// 状态
const loading = ref(false);
const fileList = ref<FileItem[]>([]);
const currentFolderId = ref<string | number>('');
const parentFolders = ref<Array<{ id: string | number; name: string }>>([]);
const selectedFile = ref<FileItem | null>(null);
const searchKeyword = ref('');

// 默认支持的文件类型
const defaultFileTypes = [
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'pdf',
  'jpg',
  'jpeg',
  'png',
  'gif',
  'txt',
  'zip',
  'rar'
];

// 支持的文件类型
const supportedFileTypes = computed(() => {
  if (props.fileTypes.length === 0) return defaultFileTypes;
  return props.fileTypes;
});

// 过滤后的文件列表
const filteredFileList = computed(() => {
  if (!searchKeyword.value) return fileList.value;

  const keyword = searchKeyword.value.toLowerCase();
  return fileList.value.filter(f => f.fileShowName.toLowerCase().includes(keyword));
});

// 从 flat 请求错误体中取后端提示（AxiosError.response.data 为 unknown）
function pickBackendMessage(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: { msg?: string; message?: string } } } | null)?.response
    ?.data;
  return data?.msg || data?.message || fallback;
}

// 加载根目录
async function loadRootFiles() {
  loading.value = true;
  try {
    const res = await fetchGetRoot();
    if (res.error) {
      message.error(pickBackendMessage(res.error, '加载文件失败'));
    } else if (res.data) {
      fileList.value = res.data.fileDatas || [];
      currentFolderId.value = res.data.rootId;
      parentFolders.value = [];
    }
  } catch (error) {
    console.error('加载文件失败:', error);
    message.error('加载文件失败');
  } finally {
    loading.value = false;
  }
}

// 加载文件夹内容
async function loadFolderFiles(folderId: string | number) {
  loading.value = true;
  try {
    const res = await fetchGetFileInfoById({ fileId: folderId });
    if (res.error) {
      message.error(pickBackendMessage(res.error, '加载文件夹失败'));
    } else if (res.data) {
      fileList.value = res.data.fileDatas || [];
      currentFolderId.value = folderId;

      // 更新父文件夹路径
      const currentFolder = fileList.value.find(f => String(f.id) === String(folderId));
      if (currentFolder) {
        parentFolders.value.push({
          id: folderId,
          name: currentFolder.fileShowName
        });
      }
    }
  } catch (error) {
    console.error('加载文件夹失败:', error);
    message.error('加载文件夹失败');
  } finally {
    loading.value = false;
  }
}

// 返回上级
function handleGoBack() {
  if (parentFolders.value.length > 1) {
    parentFolders.value.pop();
    const parentId = parentFolders.value[parentFolders.value.length - 1].id;
    loadFolderFiles(parentId);
  } else if (parentFolders.value.length === 1) {
    parentFolders.value = [];
    loadRootFiles();
  }
}

// 返回根目录
function handleGoRoot() {
  parentFolders.value = [];
  loadRootFiles();
}

// 进入文件夹
function handleEnterFolder(folder: FileItem) {
  if (folder.fileType === 'dir') {
    parentFolders.value.push({
      id: folder.id,
      name: folder.fileShowName
    });
    loadFolderFiles(folder.id);
  }
}

// 选择文件
function handleSelectFile(file: FileItem) {
  if (props.fileOnly && file.fileType === 'dir') {
    return;
  }
  selectedFile.value = file;
}

// 确认选择
function handleConfirm() {
  if (!selectedFile.value) {
    message.warning('请选择一个文件');
    return;
  }
  emit('confirm', selectedFile.value);
  handleClose();
}

// 关闭弹窗
function handleClose() {
  searchKeyword.value = '';
  selectedFile.value = null;
  fileList.value = [];
  parentFolders.value = [];
  emit('update:visible', false);
  emit('cancel');
}

// 监听显示状态
watch(
  () => props.visible,
  val => {
    if (val) {
      loadRootFiles();
    }
  }
);
</script>

<template>
  <NModal
    :show="props.visible"
    preset="card"
    :title="props.title"
    :style="{ width: '700px', height: '500px' }"
    :mask-closable="false"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <div class="file-selector">
      <!-- 工具栏 -->
      <div class="toolbar">
        <NSpace align="center">
          <NButton size="tiny" :disabled="parentFolders.length === 0" @click="handleGoBack">
            <template #icon>
              <NIcon aria-hidden="true"><ArrowBackOutline /></NIcon>
            </template>
          </NButton>
          <NButton size="tiny" @click="handleGoRoot">
            <template #icon>
              <NIcon aria-hidden="true"><HomeOutline /></NIcon>
            </template>
          </NButton>
        </NSpace>

        <NInput v-model:value="searchKeyword" placeholder="搜索文件..." size="small" clearable style="width: 200px">
          <template #prefix>
            <NIcon aria-hidden="true"><SearchOutline /></NIcon>
          </template>
        </NInput>
      </div>

      <!-- 面包屑 -->
      <div class="breadcrumb">
        <span
          class="crumb-item"
          role="button"
          tabindex="0"
          @click="handleGoRoot"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          全部文件
        </span>
        <template v-for="(folder, index) in parentFolders" :key="folder.id">
          <span class="crumb-separator">/</span>
          <span
            class="crumb-item"
            :class="{ active: index === parentFolders.length - 1 }"
            role="button"
            tabindex="0"
            @click="index < parentFolders.length - 1 && loadFolderFiles(folder.id)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            {{ folder.name }}
          </span>
        </template>
      </div>

      <!-- 文件列表 -->
      <div class="file-list">
        <NSpin v-if="loading" />
        <NEmpty v-else-if="filteredFileList.length === 0" description="暂无文件" />
        <FileSelectorList
          v-else
          :files="filteredFileList"
          :selected-file="selectedFile"
          :file-only="props.fileOnly"
          :file-types="supportedFileTypes"
          @select="handleSelectFile"
          @enter="handleEnterFolder"
        />
      </div>

      <!-- 已选文件 -->
      <div v-if="selectedFile" class="selected-info">
        <NIcon aria-hidden="true"><DocumentOutline /></NIcon>
        <span>已选择: {{ selectedFile.fileShowName }}</span>
      </div>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :disabled="!selectedFile" @click="handleConfirm">确认选择</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.file-selector {
  display: flex;
  flex-direction: column;
  height: 400px;

  .toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--line-color);
  }

  .breadcrumb {
    padding: 12px 0;
    font-size: 13px;
    color: var(--text-2);

    .crumb-item {
      cursor: pointer;

      &:hover {
        color: #2080f0;
      }

      &.active {
        color: var(--text-1);
        font-weight: 500;
      }
    }

    .crumb-separator {
      margin: 0 6px;
      color: #d9d9d9;
    }
  }

  .file-list {
    flex: 1;
    overflow: auto;
    padding: 12px 0;
  }

  .selected-info {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 12px;
    background: var(--hover-bg-color);
    border-radius: 6px;
    font-size: 13px;
    color: var(--text-2);
  }
}
</style>
