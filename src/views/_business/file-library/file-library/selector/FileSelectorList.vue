<script setup lang="ts">
/**
 * 文件选择器列表组件
 * 从 旧tr 的 Vue 2 + Ant Design Vue 迁移到 soybean-master 的 Vue 3 + Naive UI + TypeScript
 * 支持搜索、分页、多选模式的文件列表
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NEmpty, NIcon, NInput, NPagination, NSpin, useMessage } from 'naive-ui';
import { fetchSearchFile } from '@/service/api/file';
import type { FileItem } from '@/types/api/file';
import { fetchGetFileInfoById, fetchGetRoot } from './file-selector-api';
import FileSelectorListBox from './FileSelectorListBox.vue';
import type { FileSelectorListEmits, FileSelectorListProps, FolderFileData, RootFileData } from './file-selector-types';

const props = withDefaults(defineProps<FileSelectorListProps>(), {
  multiple: false
});

const emit = defineEmits<FileSelectorListEmits>();

const message = useMessage();

// 状态
const allFileList = ref<FileItem[]>([]);
const listLoadingFlag = ref(false);
const target = ref<FileItem | null>(null);
const allParents = ref<FileItem[]>([]);
const pageNo = ref(1);
const pageSize = ref(10);
const totalCount = ref(0);
const checkedList = ref<FileItem[]>([]);
const keyWord = ref('');
const searchTimer = ref<ReturnType<typeof setTimeout> | null>(null);

// 半选状态
const halfChecked = computed(() => {
  const checkedCount = checkedList.value.filter(item => allFileList.value.some(f => f.id === item.id)).length;
  return checkedCount > 0 && checkedCount < allFileList.value.length;
});

// 全选状态
const checkStatus = computed(() => {
  if (allFileList.value.length === 0) return false;
  const checkedCount = allFileList.value.filter(f => checkedList.value.some(c => c.id === f.id)).length;
  return checkedCount === allFileList.value.length;
});

// 获取根目录文件
async function firstGetFiles() {
  listLoadingFlag.value = true;
  try {
    const { data, error } = await fetchGetRoot({
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (error || !data) {
      message.error('获取文件列表失败');
      return;
    }

    const result = data as RootFileData;
    allFileList.value = result.fileDatas || [];
    totalCount.value = result.totalCount || 0;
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
    totalCount.value = result.totalCount || 0;
    target.value = null;
  } catch (err) {
    message.error('获取文件夹内容异常');
    console.error(err);
    allFileList.value = [];
  } finally {
    listLoadingFlag.value = false;
  }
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

// 页码变化
function handlePageChange(page: number) {
  pageNo.value = page;
  if (allParents.value.length < 2) {
    firstGetFiles();
  } else {
    const parentItem = allParents.value.slice(-2, -1)[0];
    if (parentItem) {
      getFolderFiles(parentItem);
    }
  }
}

// 更新选中列表
function updateCheckedList(list: FileItem[]) {
  checkedList.value = list;
  emit('fileDataList', checkedList.value);
}

// 搜索关键词变化（防抖）
function handleKeyWordChange() {
  if (searchTimer.value) {
    clearTimeout(searchTimer.value);
  }

  if (keyWord.value) {
    searchTimer.value = setTimeout(() => {
      handleSearch();
    }, 500);
  } else {
    firstGetFiles();
  }
}

/**
 * 【对齐旧tr 旧tr/src/views/file/FileSelectorList.vue:搜索功能】
 * 执行搜索
 */
async function handleSearch() {
  if (!keyWord.value.trim()) {
    return;
  }

  listLoadingFlag.value = true;
  try {
    const res = await fetchSearchFile({ keyWord: keyWord.value });
    if (res.error) {
      const backendData = res.error.response?.data as { msg?: string; message?: string } | undefined;
      message.error(backendData?.msg || backendData?.message || '文件检索失败');
    } else {
      allFileList.value = res.data ?? [];
      message.success(`文件检索成功，共找到 ${allFileList.value.length} 个文件`);
    }
  } catch (err) {
    message.error('文件检索异常');
    console.error(err);
  } finally {
    listLoadingFlag.value = false;
  }
}

// 组件挂载时获取数据
onMounted(() => {
  firstGetFiles();
});
</script>

<template>
  <div class="file-selector-list-wrapper">
    <!-- 搜索栏 -->
    <div class="search-bar">
      <NInput
        v-model:value="keyWord"
        placeholder="搜索文件..."
        clearable
        @update:value="handleKeyWordChange"
        @keydown.enter="handleSearch"
      >
        <template #prefix>
          <NIcon aria-hidden="true"><icon-ant-design-search-outlined /></NIcon>
        </template>
      </NInput>
    </div>

    <!-- 文件列表 -->
    <NSpin :show="listLoadingFlag">
      <NEmpty v-if="!allFileList.length && !listLoadingFlag" description="暂无文件" />

      <div v-else class="file-list">
        <!-- 表头 -->
        <div class="list-header">
          <span class="col-name">名称</span>
          <span class="col-id">文件ID</span>
          <span class="col-size">大小</span>
          <span class="col-date">创建时间</span>
        </div>

        <!-- 文件项 -->
        <FileSelectorListBox
          v-for="file in allFileList"
          :key="file.id"
          :file="file"
          :target="target"
          :checked-list="checkedList"
          :multiple="multiple"
          @update-checked-list="updateCheckedList"
          @get-into-folder="getFolderFiles"
        />
      </div>
    </NSpin>

    <!-- 底部工具栏 -->
    <div class="list-footer">
      <NButton quaternary type="primary" :disabled="!allParents.length" @click="handleGoBackClick">返回上一层</NButton>

      <NPagination
        v-model:page="pageNo"
        :page-size="pageSize"
        :page-sizes="[6, 10, 20, 50]"
        :item-count="totalCount"
        show-quick-jumper
        @update:page="handlePageChange"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.file-selector-list-wrapper {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 500px;
  padding: 16px;
}

.search-bar {
  margin-bottom: 16px;

  :deep(.n-input) {
    width: 280px;
  }
}

.file-list {
  flex: 1;
  overflow: auto;
}

.list-header {
  display: flex;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid var(--line-color);
  font-weight: 500;
  color: var(--text-2);
  font-size: 13px;
  background-color: var(--hover-bg-color);
  position: sticky;
  top: 0;
  z-index: 1;
}

.col-name {
  flex: 1;
  min-width: 0;
  padding-left: 60px;
}

.col-id {
  width: 80px;
  text-align: center;
}

.col-size {
  width: 80px;
  text-align: center;
}

.col-date {
  width: 150px;
  text-align: center;
}

.list-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
  margin-top: 16px;
}
</style>
