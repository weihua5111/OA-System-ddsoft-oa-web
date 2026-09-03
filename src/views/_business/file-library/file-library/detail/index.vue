<script setup lang="tsx">
import { computed, onMounted, onUnmounted, shallowRef, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  NButton,
  NCard,
  NCol,
  NEmpty,
  NGrid,
  NGi,
  NImage,
  NImageGroup,
  NInput,
  NInputGroup,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NText,
  NIcon,
  NPagination,
  NTag,
  NDropdown,
  NPopconfirm,
  useMessage,
  useDialog
} from 'naive-ui';
import {
  fetchGetFileLibraryFullInfo,
  fetchGetFileChildLevelFileInfo,
  fetchSearchFileLibrary,
  fetchBatchGenerateCovers
} from '@/service/api/file-library';
import type { FileLibraryItem, FileLibraryFileItem, FileLibraryFullInfo } from '@/service/api/file-library';
import { useAuth } from '@/hooks/business/auth';
import { useRouter } from 'vue-router';
import { $t } from '@/locales';

defineOptions({
  name: 'FileLibraryDetail'
});

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();

const libraryId = computed(() => route.query.id as string);

const loading = ref(false);
const searchLoading = ref(false);
const coverLoading = ref(false);
const showType = ref<'list' | 'box'>('list');
const keyWord = ref('');

// 文件库信息
const libraryInfo = shallowRef<FileLibraryItem | null>(null);
// 子文件夹列表
const folderList = shallowRef<FileLibraryFileItem[]>([]);
// 各Tab文件数据
const tabFilesMap = shallowRef<Record<string, { list: FileLibraryFileItem[]; total: number; pageNo: number }>>({});
// 当前激活的Tab
const activeTab = ref<string | number | null>(null);
// 当前Tab文件列表
const currentFileList = shallowRef<FileLibraryFileItem[]>([]);
// 搜索结果
const searchResults = shallowRef<FileLibraryFileItem[]>([]);

// 图片格式
const imgExts = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg'];
// PDF格式
const pdfExts = ['.pdf'];
// Office文档格式
const officeExts = ['.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.et'];

const pageSize = 12;

// Helper computed for active tab data
const activeTabData = computed(() => {
  if (!activeTab.value) return null;
  return tabFilesMap.value[String(activeTab.value)] || null;
});

function getFolderTotal(folderId: string | number) {
  return tabFilesMap.value[String(folderId)]?.total || 0;
}

const activeTabTotal = computed(() => activeTabData.value?.total || 0);
const activeTabPageNo = computed(() => activeTabData.value?.pageNo || 1);

const imageList = computed(() => {
  if (!libraryInfo.value?.backgroundImageUrl) return [];
  return libraryInfo.value.backgroundImageUrl.split(',').filter(Boolean);
});

const tabList = computed(() => {
  const folders = folderList.value.filter(f => f.fileType === 'dir');
  const result: FileLibraryFileItem[][] = [];
  const num = Number(libraryInfo.value?.tabNum) || 5;

  for (let i = 0; i < folders.length; ) {
    result.push(folders.slice(i, i + num));
    i += num;
  }
  return result;
});

const isShowTabFlag = computed(() => folderList.value.length > 0);

async function loadLibraryDetail() {
  if (!libraryId.value) {
    message.error('文件库ID不存在');
    return;
  }

  loading.value = true;
  try {
    const { data, error } = await fetchGetFileLibraryFullInfo({
      haoFileManagerId: libraryId.value,
      tabPageSize: pageSize,
      needCovers: false
    });

    if (error || !data) {
      message.error('加载文件库详情失败');
      return;
    }

    libraryInfo.value = data.library;
    libraryInfo.value.layout === '1' ? (showType.value = 'box') : (showType.value = 'list');

    // 处理文件夹和Tab文件
    handleFolderData(data);
  } finally {
    loading.value = false;
  }
}

function handleFolderData(data: FileLibraryFullInfo) {
  folderList.value = data.dirs || [];
  tabFilesMap.value = data.tabFiles || {};

  if (folderList.value.length > 0) {
    // 默认选中第一个Tab
    activeTab.value = folderList.value[0].id;
    currentFileList.value = tabFilesMap.value[folderList.value[0].id]?.list || [];
  }
}

async function handleTabChange(folderId: string | number) {
  activeTab.value = folderId;

  if (tabFilesMap.value[String(folderId)]) {
    currentFileList.value = tabFilesMap.value[String(folderId)].list || [];
    return;
  }

  searchLoading.value = true;
  try {
    const { data } = await fetchGetFileChildLevelFileInfo({
      fileId: folderId,
      pageNo: 1,
      pageSize
    });

    if (data) {
      tabFilesMap.value[String(folderId)] = {
        list: data.data || [],
        total: data.totalCount,
        pageNo: data.pageNo
      };
      currentFileList.value = data.data || [];
    }
  } finally {
    searchLoading.value = false;
  }
}

async function handlePageChange(page: number, folderId: string | number) {
  searchLoading.value = true;
  try {
    const { data } = await fetchGetFileChildLevelFileInfo({
      fileId: folderId,
      pageNo: page,
      pageSize
    });

    if (data) {
      tabFilesMap.value[String(folderId)] = {
        list: data.data || [],
        total: data.totalCount,
        pageNo: data.pageNo
      };
      currentFileList.value = data.data || [];
    }
  } finally {
    searchLoading.value = false;
  }
}

async function handleSearch() {
  if (!keyWord.value.trim()) {
    searchResults.value = [];
    return;
  }

  if (!libraryId.value) return;

  searchLoading.value = true;
  try {
    const { data, error } = await fetchSearchFileLibrary({
      haoFileManagerId: libraryId.value,
      fileName: keyWord.value.trim()
    });

    if (error) {
      message.error('搜索失败');
      return;
    }

    searchResults.value = data || [];
    if (searchResults.value.length === 0) {
      message.info('未找到匹配的文件');
    }
  } finally {
    searchLoading.value = false;
  }
}

function clearSearch() {
  keyWord.value = '';
  searchResults.value = [];
}

function handleFileClick(file: FileLibraryFileItem) {
  const ext = getFileExt(file.fileShowName).toLowerCase();

  if (imgExts.some(e => ext.endsWith(e))) {
    // 图片预览
    window.open(`/file/pdfDetail?fileId=${file.id}`, '_blank');
  } else if (pdfExts.some(e => ext.endsWith(e)) || officeExts.some(e => ext.endsWith(e))) {
    // PDF和Office预览
    window.open(`/file/pdfDetail?fileId=${file.id}`, '_blank');
  } else {
    // 其他文件下载
    handleDownload(file);
  }
}

function handleDownload(file: FileLibraryFileItem) {
  const url = `/api/fe/file_manager/download?path=${encodeURIComponent(file.fileHref)}`;
  const link = document.createElement('a');
  link.href = url;
  link.download = file.fileShowName;
  link.click();
}

function getFileExt(fileName: string): string {
  const lastDot = fileName.lastIndexOf('.');
  return lastDot > -1 ? fileName.slice(lastDot) : '';
}

function getFileIcon(file: FileLibraryFileItem) {
  const ext = getFileExt(file.fileShowName).toLowerCase();

  if (imgExts.some(e => ext.endsWith(e))) {
    return 'material-symbols:image-outline';
  }
  if (pdfExts.some(e => ext.endsWith(e))) {
    return 'material-symbols:picture-as-pdf-outline';
  }
  if (ext.endsWith('.doc') || ext.endsWith('.docx')) {
    return 'material-symbols:description-outline';
  }
  if (ext.endsWith('.xls') || ext.endsWith('.xlsx') || ext.endsWith('.et')) {
    return 'material-symbols:table-chart-outline';
  }
  if (ext.endsWith('.ppt') || ext.endsWith('.pptx')) {
    return 'material-symbols:slideshow-outline';
  }
  if (ext.endsWith('.zip') || ext.endsWith('.rar') || ext.endsWith('.7z')) {
    return 'material-symbols:folder-zip-outline';
  }
  if (ext.endsWith('.txt') || ext.endsWith('.md') || ext.endsWith('.log')) {
    return 'material-symbols:text-snippet-outline';
  }
  return 'material-symbols:unknown-document';
}

function getLibraryCover(file: FileLibraryFileItem) {
  if (file.libraryThumbnailPath) {
    return file.libraryThumbnailPath;
  }
  return null;
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function handleShowType(type: 'list' | 'box') {
  showType.value = type;
}

function goBack() {
  router.push('/file-library');
}

onMounted(() => {
  loadLibraryDetail();
});
</script>

<template>
  <div class="file-library-detail">
    <!-- 轮播背景 -->
    <div v-if="imageList.length > 0" class="carousel-wrapper">
      <NCarousel autoplay effect="card" :interval="5000">
        <div v-for="(img, idx) in imageList" :key="idx" class="carousel-item">
          <img :src="img" alt="背景图片" />
        </div>
      </NCarousel>
      <div class="library-header-overlay">
        <h1
          v-if="libraryInfo?.title"
          class="library-title"
          :style="{ fontSize: libraryInfo.fontSize + 'px', color: libraryInfo.color }"
        >
          {{ libraryInfo.title }}
        </h1>
        <div v-if="libraryInfo?.description" class="library-desc" v-html="libraryInfo.description"></div>
      </div>
    </div>

    <!-- 工具栏 -->
    <NCard :bordered="false" size="small" class="toolbar-card">
      <NSpace justify="space-between" align="center">
        <NSpace>
          <NButton @click="goBack">
            <template #icon>
              <icon-material-symbols:arrow-back />
            </template>
            返回
          </NButton>
          <NInputGroup>
            <NInput
              v-model:value="keyWord"
              placeholder="请输入搜索词"
              clearable
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <NIcon aria-hidden="true"><icon-material-symbols:search /></NIcon>
              </template>
            </NInput>
            <NButton type="primary" @click="handleSearch">搜索</NButton>
            <NButton v-if="keyWord" @click="clearSearch">清除</NButton>
          </NInputGroup>
        </NSpace>

        <NSpace>
          <NTooltip>
            <template #trigger>
              <NButton
                :type="showType === 'list' ? 'primary' : 'default'"
                @click="handleShowType('list')"
              >
                <template #icon>
                  <icon-material-symbols:format-list-bulleted />
                </template>
              </NButton>
            </template>
            列表视图
          </NTooltip>
          <NTooltip>
            <template #trigger>
              <NButton
                :type="showType === 'box' ? 'primary' : 'default'"
                @click="handleShowType('box')"
              >
                <template #icon>
                  <icon-material-symbols:grid-view />
                </template>
              </NButton>
            </template>
            宫格视图
          </NTooltip>
        </NSpace>
      </NSpace>
    </NCard>

    <!-- 搜索结果 -->
    <NCard
      v-if="searchResults.length > 0"
      title="搜索结果"
      :bordered="false"
      size="small"
      class="search-result-card"
    >
      <NSpin :show="searchLoading">
        <NGrid v-if="showType === 'box'" :cols="6" :x-gap="16" :y-gap="16">
          <NGi v-for="file in searchResults" :key="file.id" class="file-grid-item">
            <div class="file-box" @click="handleFileClick(file)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <div class="file-cover">
                <img
                  v-if="getLibraryCover(file)"
                  :src="getLibraryCover(file)"
                  :alt="file.fileShowName"
                  @error="(e) => (e.target as HTMLImageElement).style.display = 'none'"
                />
                <NIcon size="48" class="file-icon" aria-hidden="true">
                  <icon-material-symbols:unknown-document />
                </NIcon>
              </div>
              <div class="file-name" :title="file.fileShowName">{{ file.fileShowName }}</div>
              <div class="file-size">{{ formatFileSize(file.fileSize) }}</div>
            </div>
          </NGi>
        </NGrid>

        <div v-else class="file-list-view">
          <div
            v-for="file in searchResults"
            :key="file.id"
            class="file-list-item"
            @click="handleFileClick(file)"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <NIcon size="32" class="file-list-icon" aria-hidden="true">
              <icon-material-symbols:unknown-document />
            </NIcon>
            <div class="file-list-info">
              <div class="file-list-name">{{ file.fileShowName }}</div>
              <div class="file-list-size">{{ formatFileSize(file.fileSize) }}</div>
            </div>
            <NSpace>
              <NButton size="small" type="primary" @click.stop="handleFileClick(file)">预览</NButton>
              <NButton size="small" @click.stop="handleDownload(file)">下载</NButton>
            </NSpace>
          </div>
        </div>
      </NSpin>
    </NCard>

    <!-- 文件列表区域 -->
    <NSpin :show="loading">
      <div v-if="!searchResults.length">
        <!-- Tabs切换 -->
        <NTabs
          v-if="isShowTabFlag"
          v-model:value="activeTab"
          type="line"
          animated
          @update:value="handleTabChange"
        >
          <NTabPane
            v-for="folder in folderList"
            :key="folder.id"
            :name="folder.id"
            :tab="folder.fileShowName"
          >
            <template #tab>
              <span class="tab-label">
                {{ folder.fileShowName }}
                <NTag size="small" type="info" class="ml-8px">
                  {{ getFolderTotal(folder.id) }}
                </NTag>
              </span>
            </template>
          </NTabPane>
        </NTabs>

        <!-- 宫格视图 -->
        <NCard v-if="showType === 'box' && !searchResults.length" :bordered="false" size="small">
          <NSpin :show="searchLoading">
            <NGrid :cols="6" :x-gap="16" :y-gap="16">
              <NGi v-for="file in currentFileList" :key="file.id" class="file-grid-item">
                <div class="file-box" @click="handleFileClick(file)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                  <div class="file-cover">
                    <img
                      v-if="getLibraryCover(file)"
                      :src="getLibraryCover(file)"
                      :alt="file.fileShowName"
                      @error="(e) => (e.target as HTMLImageElement).style.display = 'none'"
                    />
                    <NIcon size="48" class="file-icon" aria-hidden="true">
                      <icon-material-symbols:unknown-document />
                    </NIcon>
                  </div>
                  <div class="file-name" :title="file.fileShowName">{{ file.fileShowName }}</div>
                  <div class="file-size">{{ formatFileSize(file.fileSize) }}</div>
                </div>
              </NGi>
            </NGrid>

            <!-- 分页 -->
            <div v-if="activeTab && activeTabTotal > pageSize" class="pagination-wrapper">
              <NPagination
                :page="activeTabPageNo"
                :page-count="Math.ceil(activeTabTotal / pageSize)"
                :page-slot="5"
                @update:page="(page: number) => handlePageChange(page, activeTab!)"
              />
            </div>
          </NSpin>
        </NCard>

        <!-- 列表视图 -->
        <NCard v-if="showType === 'list' && !searchResults.length" :bordered="false" size="small">
          <NSpin :show="searchLoading">
            <div class="file-list-view">
              <div
                v-for="file in currentFileList"
                :key="file.id"
                class="file-list-item"
                @click="handleFileClick(file)"
               role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <NIcon size="32" class="file-list-icon" aria-hidden="true">
                  <icon-material-symbols:unknown-document />
                </NIcon>
                <div class="file-list-info">
                  <div class="file-list-name">{{ file.fileShowName }}</div>
                  <div class="file-list-size">{{ formatFileSize(file.fileSize) }}</div>
                </div>
                <NSpace>
                  <NButton size="small" type="primary" @click.stop="handleFileClick(file)">预览</NButton>
                  <NButton size="small" @click.stop="handleDownload(file)">下载</NButton>
                </NSpace>
              </div>
            </div>

            <!-- 分页 -->
            <div v-if="activeTab && activeTabTotal > pageSize" class="pagination-wrapper">
              <NPagination
                :page="activeTabPageNo"
                :page-count="Math.ceil(activeTabTotal / pageSize)"
                :page-slot="5"
                @update:page="(page: number) => handlePageChange(page, activeTab!)"
              />
            </div>
          </NSpin>
        </NCard>

        <!-- 空状态 -->
        <NEmpty
          v-if="!loading && !isShowTabFlag && !searchResults.length"
          description="该文件夹下暂无内容，请增加文件夹并上传文件"
          class="empty-state"
        />
      </div>
    </NSpin>
  </div>
</template>

<style scoped lang="scss">
.file-library-detail {
  padding: 16px;
  min-height: 100%;
}

.carousel-wrapper {
  position: relative;
  margin-bottom: 16px;
  border-radius: 12px;
  overflow: hidden;

  .carousel-item {
    height: 150px;
    img {
      width: 100%;
      height: 150px;
      object-fit: cover;
    }
  }

  .library-header-overlay {
    position: absolute;
    top: 16px;
    left: 30px;
    z-index: 10;

    .library-title {
      font-weight: bold;
      text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.3);
      max-width: 600px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .library-desc {
      margin-top: 8px;
      max-width: 934px;
      color: #fff;
      font-size: 14px;
      text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.5);
    }
  }
}

.toolbar-card {
  margin-bottom: 16px;
}

.search-result-card {
  margin-bottom: 16px;
}

.tab-label {
  display: flex;
  align-items: center;
  padding: 8px 16px;
}

.file-grid-item {
  .file-box {
    border-radius: 12px;
    overflow: hidden;
    background: rgb(var(--container-bg-color));
    cursor: pointer;
    transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
    border: 1px solid #e8e8e8;

    &:hover {
      transform: translateY(-4px);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    }

    .file-cover {
      height: 140px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--hover-bg-color);
      position: relative;
      overflow: hidden;

      img {
        width: 100%;
        height: 100%;
        object-fit: contain;
      }

      .file-icon {
        color: #999;
      }
    }

    .file-name {
      padding: 8px;
      font-size: 12px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      text-align: center;
    }

    .file-size {
      padding: 0 8px 8px;
      font-size: 11px;
      color: #aeacad;
      text-align: center;
    }
  }
}

.file-list-view {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 16px;

  .file-list-item {
    display: flex;
    align-items: center;
    padding: 12px;
    border-bottom: 1px solid #f0f0f0;
    cursor: pointer;
    transition: background 0.2s;

    &:hover {
      background: var(--surface-bg-color);
    }

    &:last-child {
      border-bottom: none;
    }

    .file-list-icon {
      margin-right: 16px;
      color: #999;
    }

    .file-list-info {
      flex: 1;
      overflow: hidden;

      .file-list-name {
        font-size: 14px;
        color: #333;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .file-list-size {
        font-size: 12px;
        color: #aeacad;
        margin-top: 4px;
      }
    }
  }
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

.empty-state {
  padding: 100px 0;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
}

:deep(.n-carousel) {
  .n-carousel__indicators {
    bottom: 12px;
  }
}
</style>
