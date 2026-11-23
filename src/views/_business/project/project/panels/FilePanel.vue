<script setup lang="ts">
/**
 * 文件面板组件
 * j前端参考: 旧tr\src\views\file\FileMini.vue
 *
 * 功能说明：
 * 1. Tab筛选（分享给我的、我分享的）
 * 2. 文件列表展示（文件名、缩略图、时间、大小）
 * 3. 分页显示
 * 4. 点击文件进入详情
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NCard, NEmpty, NIcon, NPagination, NSpin, NTabPane, NTabs, useMessage } from 'naive-ui';
import { ChevronForwardOutline } from '@vicons/ionicons5';
import { fetchGetMeShareFile, fetchGetToMeShare, fetchReadShareDir } from '@/service/api/file';
import FileListRow from './FileListRow.vue';

interface FileItem {
  id: string | number;
  fileName?: string;
  fileShowName?: string;
  fileType?: string;
  fileSize?: number;
  updateDate?: string;
  thumbnailPath?: string;
  fileHref?: string;
  fileParentPath?: string;
  isRead?: boolean;
  shareId?: string | number;
}

const message = useMessage();

const loading = ref(false);
const currentTab = ref('sharedToMe');
const pageSize = ref(5);

// 分享给我的文件列表
const sharedToMeList = ref<FileItem[]>([]);
// 我分享的文件列表
const mySharedList = ref<FileItem[]>([]);

// 当前Tab对应的文件列表
const currentFileList = computed(() => {
  return currentTab.value === 'sharedToMe' ? sharedToMeList.value : mySharedList.value;
});

// 分享给我的文件总数
const sharedToMeTotal = computed(() => sharedToMeList.value.length);

// 我分享的文件总数
const mySharedTotal = computed(() => mySharedList.value.length);

// 分页相关
const currentPageSharedToMe = ref(1);
const currentPageMyShared = ref(1);

const currentPage = computed({
  get: () => (currentTab.value === 'sharedToMe' ? currentPageSharedToMe.value : currentPageMyShared.value),
  set: val => {
    if (currentTab.value === 'sharedToMe') {
      currentPageSharedToMe.value = val;
    } else {
      currentPageMyShared.value = val;
    }
  }
});

const totalCount = computed(() => {
  return currentTab.value === 'sharedToMe' ? sharedToMeTotal.value : mySharedTotal.value;
});

/**
 * 获取分页后的文件列表
 */
const paginatedFileList = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  return currentFileList.value.slice(start, end);
});

/**
 * Tab切换
 */
function handleTabChange(tab: string) {
  currentTab.value = tab;
  currentPage.value = 1;
}

/**
 * 加载分享给我的文件
 */
async function loadSharedToMeFiles() {
  loading.value = true;

  try {
    const res = await fetchGetToMeShare();
    if (res?.data) {
      // 处理分享给我的文件列表
      const data = res.data;
      if (Array.isArray(data)) {
        sharedToMeList.value = data.map((item: any) => ({
          id: item.id || item.fileId,
          fileName: item.fileName || item.fileShowName,
          fileShowName: item.fileShowName || item.fileName,
          fileType: item.fileType || item.type,
          fileSize: item.fileSize,
          updateDate: item.updateDate || item.createDate,
          thumbnailPath: item.thumbnailPath,
          fileHref: item.fileHref,
          fileParentPath: item.fileParentPath,
          isRead: item.isRead,
          shareId: item.shareId
        }));
      } else if (data.records) {
        // 分页格式
        sharedToMeList.value = data.records.map((item: any) => ({
          id: item.id || item.fileId,
          fileName: item.fileName || item.fileShowName,
          fileShowName: item.fileShowName || item.fileName,
          fileType: item.fileType || item.type,
          fileSize: item.fileSize,
          updateDate: item.updateDate || item.createDate,
          thumbnailPath: item.thumbnailPath,
          fileHref: item.fileHref,
          fileParentPath: item.fileParentPath,
          isRead: item.isRead,
          shareId: item.shareId
        }));
      } else {
        sharedToMeList.value = [];
      }

      // 标记已读
      const unreadItems = sharedToMeList.value.filter(item => !item.isRead);
      if (unreadItems.length > 0 && unreadItems[0].shareId) {
        fetchReadShareDir({ shareId: unreadItems[0].shareId }).catch(() => {});
      }
    } else {
      sharedToMeList.value = [];
    }
  } catch (error) {
    console.error('加载分享给我的文件失败:', error);
    sharedToMeList.value = [];
  } finally {
    loading.value = false;
  }
}

/**
 * 加载我分享的文件
 */
async function loadMySharedFiles() {
  loading.value = true;

  try {
    const res = await fetchGetMeShareFile();
    if (res?.data) {
      const data = res.data;
      if (Array.isArray(data)) {
        mySharedList.value = data.map((item: any) => ({
          id: item.id || item.fileId,
          fileName: item.fileName || item.fileShowName,
          fileShowName: item.fileShowName || item.fileName,
          fileType: item.fileType || item.type,
          fileSize: item.fileSize,
          updateDate: item.updateDate || item.createDate,
          thumbnailPath: item.thumbnailPath,
          fileHref: item.fileHref,
          fileParentPath: item.fileParentPath
        }));
      } else if (data.records) {
        mySharedList.value = data.records.map((item: any) => ({
          id: item.id || item.fileId,
          fileName: item.fileName || item.fileShowName,
          fileShowName: item.fileShowName || item.fileName,
          fileType: item.fileType || item.type,
          fileSize: item.fileSize,
          updateDate: item.updateDate || item.createDate,
          thumbnailPath: item.thumbnailPath,
          fileHref: item.fileHref,
          fileParentPath: item.fileParentPath
        }));
      } else {
        mySharedList.value = [];
      }
    } else {
      mySharedList.value = [];
    }
  } catch (error) {
    console.error('加载我分享的文件失败:', error);
    mySharedList.value = [];
  } finally {
    loading.value = false;
  }
}

/**
 * 点击文件
 */
function handleFileClick(file: FileItem) {
  if (file.fileType === 'dir') {
    message.info(`进入文件夹: ${file.fileShowName || file.fileName}`);
  } else {
    message.info(`打开文件: ${file.fileShowName || file.fileName}`);
  }
}

/**
 * 跳转到文件系统
 */
function goToFileSystem() {
  window.open('/file', '_blank');
}

/**
 * 刷新
 */
function handleRefresh() {
  if (currentTab.value === 'sharedToMe') {
    loadSharedToMeFiles();
  } else {
    loadMySharedFiles();
  }
}

onMounted(() => {
  loadSharedToMeFiles();
});
</script>

<template>
  <div class="file-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">文件系统</span>

          <NTabs :value="currentTab" type="line" size="small" @update:value="handleTabChange">
            <NTabPane name="sharedToMe" tab="分享给我的" />
            <NTabPane name="myShared" tab="我分享的" />
          </NTabs>

          <NButton text type="primary" class="more-btn" @click="goToFileSystem">
            更多
            <template #icon>
              <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
            </template>
          </NButton>
        </div>
      </template>

      <NSpin :show="loading">
        <div class="file-list-container">
          <!-- 文件列表头部 -->
          <div class="file-list-header">
            <span class="header-icon"></span>
            <span class="header-name">文件名</span>
            <span class="header-time">更新时间</span>
            <span class="header-size">大小</span>
          </div>

          <!-- 文件列表 -->
          <div class="file-list">
            <NEmpty v-if="!loading && currentFileList.length === 0" description="暂无数据" />

            <FileListRow
              v-for="file in paginatedFileList"
              v-else
              :key="file.id"
              :file="file"
              @click="handleFileClick"
            />
          </div>

          <!-- 分页 -->
          <div v-if="currentFileList.length > 0" class="pagination-container">
            <NPagination
              v-model:page="currentPage"
              :page-size="pageSize"
              :item-count="totalCount"
              :page-sizes="[5, 10]"
              size="small"
              @update:page="() => {}"
              @update:page-size="
                val => {
                  pageSize = val;
                  currentPage = 1;
                }
              "
            />
          </div>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.file-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 0 16px;
}

.panel-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
  flex-shrink: 0;
}

.more-btn {
  margin-left: auto;
  font-size: 13px;
}

.file-list-container {
  padding: 0 16px;
}

.file-list-header {
  display: flex;
  align-items: center;
  height: 36px;
  padding: 0 8px;
  background: var(--hover-bg-color);
  border-bottom: 1px solid var(--line-color);
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
}

.header-icon {
  width: 40px;
  flex-shrink: 0;
}

.header-name {
  flex: 1;
  padding-left: 8px;
}

.header-time {
  width: 150px;
  text-align: center;
  flex-shrink: 0;
}

.header-size {
  width: 70px;
  text-align: right;
  padding-right: 8px;
  flex-shrink: 0;
}

.file-list {
  max-height: 280px;
  overflow-y: auto;
}

.pagination-container {
  display: flex;
  justify-content: center;
  padding: 12px 0;
  border-top: 1px solid var(--line-color);
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-tabs) {
  flex: 1;
}

:deep(.n-tabs-nav) {
  padding-left: 0;
}

:deep(.n-tabs-tab) {
  padding: 8px 0;
}

:deep(.n-empty) {
  padding: 40px 0;
}
</style>
