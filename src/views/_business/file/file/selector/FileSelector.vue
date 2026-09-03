<script setup lang="tsx">
/**
 * 文件选择器弹窗组件
 */
import { ref, computed, watch } from 'vue';
import {
  NModal,
  NButton,
  NIcon,
  NSpace,
  NInput,
  NEmpty,
  NSpin,
  NText,
  NBackTop,
  useMessage
} from 'naive-ui';
import {
  SearchOutline,
  DocumentOutline,
  ArrowBackOutline,
  HomeOutline
} from '@vicons/ionicons5';;;
import FileSelectorList from './FileSelectorList.vue';
import {
  fetchGetRoot,
  fetchGetFileInfoById
} from '@/service/api/file';
import type { FileItem } from '@/types/api/file';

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

const message = useMessage();

// 状态
const loading = ref(false);
const fileList = ref<FileItem[]>([]);
const currentFolderId = ref<string | number>('');
const parentFolders = ref<Array<{ id: string | number; name: string }>>([]);
const selectedFile = ref<FileItem | null>(null);
const searchKeyword = ref('');

// 默认支持的文件类型
const defaultFileTypes = ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'pdf', 'jpg', 'jpeg', 'png', 'gif', 'txt', 'zip', 'rar'];

// 支持的文件类型
const supportedFileTypes = computed(() => {
  if (props.fileTypes.length === 0) return defaultFileTypes;
  return props.fileTypes;
});

// 过滤后的文件列表
const filteredFileList = computed(() => {
  if (!searchKeyword.value) return fileList.value;
  
  const keyword = searchKeyword.value.toLowerCase();
  return fileList.value.filter(f => 
    f.fileShowName.toLowerCase().includes(keyword)
  );
});

// 加载根目录
async function loadRootFiles() {
  loading.value = true;
  try {
    const res = await fetchGetRoot();
    if (res.code === 0 || res.code === '0') {
      fileList.value = res.data.fileDatas || [];
      currentFolderId.value = res.data.rootId;
      parentFolders.value = [];
    } else {
      message.error(res.message || res.msg || '加载文件失败');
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
    if (res.code === 0 || res.code === '0') {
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
    } else {
      message.error(res.message || res.msg || '加载文件夹失败');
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
watch(() => props.visible, (val) => {
  if (val) {
    loadRootFiles();
  }
});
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
          <NButton
            size="tiny"
            :disabled="parentFolders.length === 0"
            @click="handleGoBack"
          >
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

        <NInput
          v-model:value="searchKeyword"
          placeholder="搜索文件..."
          size="small"
          clearable
          style="width: 200px;"
        >
          <template #prefix>
            <NIcon aria-hidden="true"><SearchOutline /></NIcon>
          </template>
        </NInput>
      </div>

      <!-- 面包屑 -->
      <div class="breadcrumb">
        <span class="crumb-item" @click="handleGoRoot" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">全部文件</span>
        <template v-for="(folder, index) in parentFolders" :key="folder.id">
          <span class="crumb-separator">/</span>
          <span 
            class="crumb-item" 
            :class="{ active: index === parentFolders.length - 1 }"
            @click="index < parentFolders.length - 1 && loadFolderFiles(folder.id)"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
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
          :selectedFile="selectedFile"
          :fileOnly="props.fileOnly"
          :fileTypes="supportedFileTypes"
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
        <NButton type="primary" @click="handleConfirm" :disabled="!selectedFile">
          确认选择
        </NButton>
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
    border-bottom: 1px solid #f0f0f0;
  }
  
  .breadcrumb {
    padding: 12px 0;
    font-size: 13px;
    color: #666;
    
    .crumb-item {
      cursor: pointer;
      
      &:hover {
        color: #2080f0;
      }
      
      &.active {
        color: #333;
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
    color: #666;
  }
}
</style>
