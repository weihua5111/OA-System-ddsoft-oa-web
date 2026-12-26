<script setup lang="ts">
/**
 * 文件选择器组件
 * 从 旧tr 的 Vue 2 + Ant Design Vue 迁移到 soybean-master 的 Vue 3 + Naive UI + TypeScript
 * 支持单选/多选模式，用于选择文件或文件夹
 */
import { computed, ref, watch } from 'vue';
import { NButton, NEmpty, NIcon, NModal, NSpace, NSpin, useMessage } from 'naive-ui';
import type { FileItem } from '@/types/api/file';
import { fetchGetFileInfoById, fetchGetRoot } from './file-selector-api';
import type { FileSelectorEmits, FileSelectorProps, FolderFileData, RootFileData } from './file-selector-types';
import { DEFAULT_FILE_FILTERS } from './file-selector-types';

const props = withDefaults(defineProps<FileSelectorProps>(), {
  title: '选择文件',
  filter: () => [...DEFAULT_FILE_FILTERS],
  isFileType: false,
  isShowUeditor: false,
  multiple: false
});

const emit = defineEmits<FileSelectorEmits>();

const message = useMessage();

// 状态
const allFileList = ref<FileItem[]>([]);
const listLoadingFlag = ref(false);
const target = ref<FileItem | null>(null);
const allParents = ref<FileItem[]>([]);

// 校验过滤器类型
const realFilterList = computed(() => {
  const defaultList = [...DEFAULT_FILE_FILTERS];
  const validList: string[] = [];

  props.filter.forEach(e => {
    if (defaultList.includes(e as any)) {
      validList.push(e);
    } else {
      message.warning(`文件选择器过滤类型中存在不支持类型：${e}`);
    }
  });

  return validList;
});

// 显示列表（过滤并排序）
const showList = computed(() => {
  const folderList: FileItem[] = [];
  const fileList: FileItem[] = [];

  allFileList.value.forEach(item => {
    if (item.fileType === 'dir') {
      folderList.push({ ...item });
    } else {
      const extension = item.fileShowName.split('.').pop() || '';

      if (props.isShowUeditor) {
        if (item.fileType === 'ueditorTemplate' && realFilterList.value.includes(extension)) {
          fileList.push({ ...item });
        }
      } else if (realFilterList.value.includes(extension)) {
        fileList.push({ ...item });
      }
    }
  });

  // 按更新时间排序（文件夹在前）
  const sortByUpdateDate = (v1: FileItem, v2: FileItem) => {
    return new Date(v2.updateDate).getTime() - new Date(v1.updateDate).getTime();
  };

  folderList.sort(sortByUpdateDate);
  fileList.sort(sortByUpdateDate);

  if (props.isFileType) {
    return folderList;
  }
  return [...folderList, ...fileList];
});

// 获取根目录文件
async function firstGetFiles() {
  listLoadingFlag.value = true;
  try {
    const { data, error } = await fetchGetRoot();
    if (error || !data) {
      message.error('获取文件列表失败');
      return;
    }

    const result = data as RootFileData;
    allFileList.value = result.fileDatas || [];
    allParents.value = [];
    target.value = null;
  } catch (err) {
    message.error('获取文件列表异常');
    console.error(err);
  } finally {
    listLoadingFlag.value = false;
  }
}

// 获取文件夹内容
async function getFolderFiles(item: FileItem) {
  if (item.fileType !== 'dir') {
    return;
  }

  listLoadingFlag.value = true;
  try {
    const { data, error } = await fetchGetFileInfoById({ fileId: item.id });
    if (error || !data) {
      message.error('获取文件夹内容失败');
      return;
    }

    const result = data as FolderFileData;
    allFileList.value = result.fileDatas || [];
    allParents.value = result.allParents || [];
    target.value = null;
  } catch (err) {
    message.error('获取文件夹内容异常');
    console.error(err);
    allFileList.value = [];
  } finally {
    listLoadingFlag.value = false;
  }
}

// 处理文件项点击
function handleFileBoxClick(item: FileItem) {
  target.value = item;
}

// 处理空白区域点击
function handleWrapperClick() {
  target.value = null;
}

// 返回上一层
function handleGoBackClick() {
  if (allParents.value.length < 2) {
    firstGetFiles();
  } else {
    const parentItem = allParents.value.slice(-2, -1)[0];
    if (parentItem) {
      getFolderFiles(parentItem);
    }
  }
}

// 取消/关闭
function handleCancel() {
  allFileList.value = [];
  listLoadingFlag.value = false;
  target.value = null;
  allParents.value = [];
  emit('update:visible', false);
}

// 确认选择
function handleConfirm() {
  if (!target.value && Object.keys(target.value || {}).length === 0) {
    message.warning('请先选择文件');
    return;
  }
  emit('selected', target.value!);
  handleCancel();
}

// 获取文件图标
function getFileIcon(item: FileItem): string {
  // 历史后端文件夹类型可能返回字符串 '1'，FileType 联合仅声明 'dir'，运行时判断保留
  if (item.fileType === 'dir' || (item.fileType as string) === '1') {
    return '';
  }
  if (item.thumbnailPath && !item.thumbnailPath.includes('/imgs/ico/')) {
    return `/api${item.thumbnailPath}`;
  }
  return '';
}

// 监听visible变化
watch(
  () => props.visible,
  visible => {
    if (visible) {
      firstGetFiles();
    }
  }
);
</script>

<template>
  <NModal
    :show="props.visible"
    preset="card"
    :title="props.title"
    :style="{ width: '520px' }"
    :mask-closable="false"
    :bordered="false"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <div
      class="file-selector-wrapper"
      role="button"
      tabindex="0"
      @click="handleWrapperClick"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <NSpin :show="listLoadingFlag">
        <NEmpty v-if="!showList.length && !listLoadingFlag" description="暂无文件" />
        <div v-else class="file-container">
          <div
            v-for="item in showList"
            :key="item.id"
            class="file-box"
            :class="{ 'target-box': target?.id === item.id }"
            role="button"
            tabindex="0"
            @click.stop="handleFileBoxClick(item)"
            @dblclick.stop="getFolderFiles(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <!-- 文件夹图标 -->
            <icon-ant-design-folder-filled
              v-if="item.fileType === 'dir' || (item.fileType as string) === '1'"
              class="file-icon folder-icon"
            />
            <!-- 文件图标 -->
            <img v-else :src="getFileIcon(item)" class="file-icon" alt="" />
            <span class="file-name" :title="item.fileShowName">
              {{ item.fileShowName }}
            </span>
          </div>
        </div>
      </NSpin>
    </div>

    <template #footer>
      <div class="footer">
        <NButton quaternary type="primary" :disabled="!allParents.length" @click="handleGoBackClick">
          返回上一层
        </NButton>
        <NSpace>
          <NButton @click="handleCancel">取消</NButton>
          <NButton type="primary" :disabled="!target" @click="handleConfirm">确定</NButton>
        </NSpace>
      </div>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.file-selector-wrapper {
  height: 400px;
  overflow: auto;
  padding: 8px;
}

.file-container {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 8px;
}

.file-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 76px;
  padding: 8px 4px;
  border: 1px solid transparent;
  border-radius: 4px;
  cursor: pointer;
  user-select: none;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;

  &:hover {
    background-color: var(--hover-bg-color);
  }

  &.target-box {
    background-color: rgb(var(--primary-color) / 0.06);
    border-color: rgb(var(--primary-color));
  }
}

.file-icon {
  width: 32px;
  height: 32px;
  font-size: 32px;
  margin-bottom: 4px;
}

.folder-icon {
  color: #faad14;
}

.file-name {
  width: 100%;
  font-size: 12px;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  word-break: break-all;
  line-height: 1.3;
  max-height: 34px;
}

.footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
