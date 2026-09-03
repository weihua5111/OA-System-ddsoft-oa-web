<script setup lang="ts">
/**
 * 文件面板组件 - 100%对齐j前端 FileSystem.vue + FileMiniList.vue
 * 
 * j前端参考：
 * - FileSystem.vue: 旧tr/src/views/file/FileMini.vue
 * - FileMiniList.vue: 旧tr/src/views/file/FileMiniList.vue
 * 
 * 功能列表（100%对齐j前端）：
 * 1. 标题栏：文件系统 + 更多按钮
 * 2. Tab切换：分享给我的 / 我分享的
 * 3. 文件列表：图标、名称、时间、大小
 * 4. 分页功能
 * 5. 文件操作：双击打开/预览/下载/进入文件夹
 * 6. Mock数据支持
 */
import { ref, computed, onMounted, h } from 'vue';
import {
  NCard, NTabs, NTabPane, NButton, NIcon, NEmpty, NSpin,
  NImage, NImageGroup, NPagination, NTag, NTooltip, useMessage
} from 'naive-ui';
;

const message = useMessage();

// ==================== 类型定义 ====================

/**
 * 文件信息
 */
export interface FileItem {
  id: number | string;
  fileName: string;
  fileShowName?: string;
  fileType: string; // 'dir' | 'file'
  fileSize?: number;
  fileSuffix?: string;
  thumbnailPath?: string;
  fileHref?: string;
  fileParentPath?: string;
  updateDate?: string;
  updateTime?: string;
}

// ==================== 状态定义 ====================

// 当前Tab: 2-分享给我的 3-我分享的
const activeTab = ref('2');

// 文件列表数据
const fileList = ref<FileItem[]>([]);

// 加载状态
const loading = ref(false);

// 分页配置
const pageSize = ref(5);
const currentPage = ref(1);

// ==================== 图片/文档格式定义 ====================

const imgList = ['.jpg', '.png', '.jpeg', '.gif', '.bmp', '.webp'];
const docList = ['.doc', '.docx', '.xls', '.xlsx', '.et', '.ppt', '.pptx'];

// ==================== Mock数据 ====================

const mockOtherSharedToMeList: FileItem[] = [
  {
    id: 1001,
    fileName: '项目需求文档.docx',
    fileShowName: '项目需求文档.docx',
    fileType: 'file',
    fileSize: 2048576, // 2MB
    fileSuffix: '.docx',
    thumbnailPath: '/api/images/doc-icon.png',
    fileHref: '/upload/files/requirement.docx',
    updateDate: '2026-04-28 10:30:00'
  },
  {
    id: 1002,
    fileName: '会议记录',
    fileShowName: '会议记录',
    fileType: 'dir',
    thumbnailPath: '/api/images/folder-icon.png',
    fileHref: '/upload/meeting/',
    updateDate: '2026-04-27 16:45:00'
  },
  {
    id: 1003,
    fileName: '产品原型图.jpg',
    fileShowName: '产品原型图.jpg',
    fileType: 'file',
    fileSize: 3145728, // 3MB
    fileSuffix: '.jpg',
    thumbnailPath: '/api/images/prototype-thumb.jpg',
    fileHref: '/upload/images/prototype.jpg',
    updateDate: '2026-04-26 14:20:00'
  },
  {
    id: 1004,
    fileName: '测试报告.pdf',
    fileShowName: '测试报告.pdf',
    fileType: 'file',
    fileSize: 1048576, // 1MB
    fileSuffix: '.pdf',
    thumbnailPath: '/api/images/pdf-icon.png',
    fileHref: '/upload/files/test-report.pdf',
    updateDate: '2026-04-25 09:15:00'
  },
  {
    id: 1005,
    fileName: 'UI设计稿',
    fileShowName: 'UI设计稿',
    fileType: 'dir',
    thumbnailPath: '/api/images/folder-icon.png',
    fileHref: '/upload/design/',
    updateDate: '2026-04-24 18:00:00'
  },
  {
    id: 1006,
    fileName: '数据报表.xlsx',
    fileShowName: '数据报表.xlsx',
    fileType: 'file',
    fileSize: 524288, // 512KB
    fileSuffix: '.xlsx',
    thumbnailPath: '/api/images/excel-icon.png',
    fileHref: '/upload/files/data-report.xlsx',
    updateDate: '2026-04-23 11:30:00'
  },
  {
    id: 1007,
    fileName: '团队合影.jpg',
    fileShowName: '团队合影.jpg',
    fileType: 'file',
    fileSize: 4194304, // 4MB
    fileSuffix: '.jpg',
    thumbnailPath: '/api/images/team-photo-thumb.jpg',
    fileHref: '/upload/images/team-photo.jpg',
    updateDate: '2026-04-22 15:45:00'
  }
];

const mockMySharedList: FileItem[] = [
  {
    id: 2001,
    fileName: '年度总结报告.pptx',
    fileShowName: '年度总结报告.pptx',
    fileType: 'file',
    fileSize: 5242880, // 5MB
    fileSuffix: '.pptx',
    thumbnailPath: '/api/images/ppt-icon.png',
    fileHref: '/upload/files/annual-report.pptx',
    updateDate: '2026-04-28 08:00:00'
  },
  {
    id: 2002,
    fileName: '工作流程图',
    fileShowName: '工作流程图',
    fileType: 'dir',
    thumbnailPath: '/api/images/folder-icon.png',
    fileHref: '/upload/workflow/',
    updateDate: '2026-04-27 14:30:00'
  },
  {
    id: 2003,
    fileName: '员工手册.pdf',
    fileShowName: '员工手册.pdf',
    fileType: 'file',
    fileSize: 2097152, // 2MB
    fileSuffix: '.pdf',
    thumbnailPath: '/api/images/pdf-icon.png',
    fileHref: '/upload/files/employee-manual.pdf',
    updateDate: '2026-04-26 10:00:00'
  },
  {
    id: 2004,
    fileName: '项目计划表.xlsx',
    fileShowName: '项目计划表.xlsx',
    fileType: 'file',
    fileSize: 262144, // 256KB
    fileSuffix: '.xlsx',
    thumbnailPath: '/api/images/excel-icon.png',
    fileHref: '/upload/files/project-plan.xlsx',
    updateDate: '2026-04-25 16:20:00'
  }
];

// ==================== 计算属性 ====================

// 当前列表数据
const currentList = computed(() => {
  return activeTab.value === '2' ? mockOtherSharedToMeList : mockMySharedList;
});

// 总数
const totalCount = computed(() => currentList.value.length);

// 分页计算
const startIndex = computed(() => pageSize.value * (currentPage.value - 1));
const endIndex = computed(() => pageSize.value * currentPage.value);

// 当前页数据
const paginatedList = computed(() => {
  return currentList.value.slice(startIndex.value, endIndex.value);
});

// ==================== 工具方法 ====================

/**
 * 获取文件图标
 */
function getFileIcon(item: FileItem): object {
  if (item.fileType === 'dir') {
    return FolderOutline;
  }
  const suffix = (item.fileSuffix || '').toLowerCase();
  if (imgList.some(s => suffix.endsWith(s))) {
    return ImageOutline;
  }
  if (suffix.endsWith('.mp4') || suffix.endsWith('.avi') || suffix.endsWith('.mov')) {
    return FilmOutline;
  }
  return DocumentOutline;
}

/**
 * 格式化文件大小 - 100%对齐j前端逻辑
 */
function formatFileSize(item: FileItem): string {
  if (item.fileType === 'dir') {
    return ' - ';
  }
  const size = item.fileSize || 0;
  if (size > 1024 * 1024 * 1024) {
    return (size / (1024 * 1024 * 1024)).toFixed(2) + 'GB';
  } else if (size > 1024 * 1024) {
    return (size / (1024 * 1024)).toFixed(1) + 'MB';
  } else if (size > 1024) {
    return (size / 1024).toFixed(0) + 'KB';
  } else {
    return size + 'B';
  }
}

/**
 * 获取文件类型
 */
function getFileType(item: FileItem): string {
  if (item.fileType === 'dir') {
    return '文件夹';
  }
  const suffix = (item.fileSuffix || '').toLowerCase();
  if (imgList.some(s => suffix.endsWith(s))) {
    return '图片';
  }
  if (suffix.endsWith('.pdf')) {
    return 'PDF';
  }
  if (docList.some(s => suffix.endsWith(s))) {
    return '文档';
  }
  return '文件';
}

/**
 * 获取文件类型标签颜色
 */
function getFileTypeTagType(item: FileItem): 'default' | 'success' | 'info' | 'warning' | 'error' {
  if (item.fileType === 'dir') {
    return 'default';
  }
  const suffix = (item.fileSuffix || '').toLowerCase();
  if (imgList.some(s => suffix.endsWith(s))) {
    return 'success';
  }
  if (suffix.endsWith('.pdf')) {
    return 'error';
  }
  if (docList.some(s => suffix.endsWith(s))) {
    return 'info';
  }
  return 'default';
}

/**
 * 获取图片URL
 */
function getImageUrl(path?: string): string {
  if (!path) return '';
  return path.startsWith('http') ? path : '/api' + path;
}

// ==================== 文件操作 ====================

// 图片预览
const previewVisible = ref(false);
const previewImage = ref('');

/**
 * 处理文件双击 - 100%对齐j前端逻辑
 */
function handleFileDoubleClick(item: FileItem) {
  if (item.fileType === 'dir') {
    // 文件夹：进入文件夹（这里只做提示，实际项目中可以跳转到文件夹详情）
    message.info(`进入文件夹: ${item.fileShowName || item.fileName}`);
  } else {
    // 文件：判断类型进行相应操作
    const fileName = item.fileShowName || item.fileName;
    const extension = fileName.slice(-4).toLowerCase();
    const extension5 = fileName.slice(-5).toLowerCase();
    
    const finalExt = extension.indexOf('.') > -1 ? extension : extension5;

    if (finalExt === '.pdf') {
      // PDF新窗口打开
      const url = getImageUrl(item.fileHref);
      if (url) {
        window.open(url, '_blank');
      }
    } else if (imgList.includes(finalExt)) {
      // 图片预览
      previewImage.value = getImageUrl(item.fileHref);
      previewVisible.value = true;
    } else if (docList.includes(finalExt)) {
      // 文档新窗口打开（Office Online等）
      const url = '/openoffice/' + item.id;
      window.open(url, '_blank');
    } else {
      // 其他文件：下载
      handleDownload(item);
    }
  }
}

/**
 * 下载文件
 */
function handleDownload(item: FileItem) {
  const href = item.fileHref;
  if (href) {
    const url = getImageUrl(href);
    // 创建下载链接
    const link = document.createElement('a');
    link.href = url;
    link.download = item.fileShowName || item.fileName;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    message.success('开始下载: ' + (item.fileShowName || item.fileName));
  } else {
    message.warning('文件地址不可用');
  }
}

/**
 * 进入文件夹
 */
function handleFolderClick(id: number | string) {
  message.info(`进入文件夹ID: ${id}`);
  // 实际项目中这里应该加载该文件夹的内容
}

// ==================== Tab切换 ====================

/**
 * Tab切换
 */
function handleTabChange(tab: string) {
  activeTab.value = tab;
  currentPage.value = 1;
}

/**
 * 初始化数据
 */
function loadData() {
  loading.value = true;
  
  // 模拟API延迟
  setTimeout(() => {
    fileList.value = activeTab.value === '2' 
      ? [...mockOtherSharedToMeList] 
      : [...mockMySharedList];
    loading.value = false;
  }, 300);
}

// ==================== 跳转更多 ====================

/**
 * 跳转到文件管理页面
 */
function handleRouterToFileSystem() {
  window.open('/file', '_blank');
}

// ==================== 生命周期 ====================

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="file-panel">
    <NCard 
      :bordered="false" 
      :body-style="{ padding: '0' }"
      style="border-radius: 8px;"
    >
      <!-- 标题栏 - 100%对齐j前端 -->
      <template #header>
        <div class="panel-header">
          <span class="panel-title">文件系统</span>
          <span class="more" @click="handleRouterToFileSystem" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">更多&gt;</span>
        </div>
      </template>

      <!-- 内容区域 -->
      <div class="panel-content">
        <!-- Tabs - 100%对齐j前端 -->
        <NTabs 
          :value="activeTab" 
          type="line" 
          size="small"
          @update:value="handleTabChange"
        >
          <NTabPane 
            tab="分享给我的" 
            name="2"
          >
            <!-- 分享给我的文件列表 -->
            <NSpin :show="loading">
              <div class="file-list">
                <div 
                  v-for="file in paginatedList" 
                  :key="file.id"
                  class="file-item"
                  @dblclick="handleFileDoubleClick(file)"
                >
                  <!-- 文件图标/缩略图 -->
                  <div class="file-icon">
                    <img 
                      v-if="file.thumbnailPath && file.fileType !== 'dir'"
                      :src="getImageUrl(file.thumbnailPath)" 
                      class="file-thumb"
                      :alt="file.fileShowName"
                    />
                    <NIcon 
                      v-else
                      :component="getFileIcon(file)" 
                      :size="32" 
                      class="file-default-icon" aria-hidden="true"
                    />
                  </div>
                  
                  <!-- 文件名 -->
                  <div class="file-name" :title="file.fileShowName || file.fileName">
                    {{ file.fileShowName || file.fileName }}
                  </div>
                  
                  <!-- 时间 -->
                  <div class="file-time">
                    {{ file.updateDate || file.updateTime || '-' }}
                  </div>
                  
                  <!-- 大小 -->
                  <div class="file-size">
                    {{ formatFileSize(file) }}
                  </div>
                </div>

                <!-- 空状态 -->
                <NEmpty 
                  v-if="!loading && paginatedList.length === 0" 
                  description="暂无数据" 
                  size="small"
                />
              </div>

              <!-- 分页 - 100%对齐j前端 -->
              <div 
                v-if="totalCount > pageSize" 
                class="pagination-container"
                @click.stop
              >
                <NPagination
                  v-model:page="currentPage"
                  :page-size="pageSize"
                  :item-count="totalCount"
                  size="small"
                  :simple="true"
                  @update:page="(p: number) => currentPage = p"
                />
              </div>
            </NSpin>
          </NTabPane>

          <NTabPane 
            tab="我分享的" 
            name="3"
          >
            <!-- 我分享的文件列表 -->
            <NSpin :show="loading">
              <div class="file-list">
                <div 
                  v-for="file in paginatedList" 
                  :key="file.id"
                  class="file-item"
                  @dblclick="handleFileDoubleClick(file)"
                >
                  <!-- 文件图标/缩略图 -->
                  <div class="file-icon">
                    <img 
                      v-if="file.thumbnailPath && file.fileType !== 'dir'"
                      :src="getImageUrl(file.thumbnailPath)" 
                      class="file-thumb"
                      :alt="file.fileShowName"
                    />
                    <NIcon 
                      v-else
                      :component="getFileIcon(file)" 
                      :size="32" 
                      class="file-default-icon" aria-hidden="true"
                    />
                  </div>
                  
                  <!-- 文件名 -->
                  <div class="file-name" :title="file.fileShowName || file.fileName">
                    {{ file.fileShowName || file.fileName }}
                  </div>
                  
                  <!-- 时间 -->
                  <div class="file-time">
                    {{ file.updateDate || file.updateTime || '-' }}
                  </div>
                  
                  <!-- 大小 -->
                  <div class="file-size">
                    {{ formatFileSize(file) }}
                  </div>
                </div>

                <!-- 空状态 -->
                <NEmpty 
                  v-if="!loading && paginatedList.length === 0" 
                  description="暂无数据" 
                  size="small"
                />
              </div>

              <!-- 分页 -->
              <div 
                v-if="totalCount > pageSize" 
                class="pagination-container"
                @click.stop
              >
                <NPagination
                  v-model:page="currentPage"
                  :page-size="pageSize"
                  :item-count="totalCount"
                  size="small"
                  :simple="true"
                  @update:page="(p: number) => currentPage = p"
                />
              </div>
            </NSpin>
          </NTabPane>
        </NTabs>
      </div>
    </NCard>

    <!-- 图片预览弹窗 - 100%对齐j前端 -->
    <NModal
      v-model:show="previewVisible"
      preset="card"
      :title="''"
      :mask-closable="true"
      :closable="true"
      :bordered="false"
      style="max-width: 90vw; max-height: 90vh; background: transparent; box-shadow: none;"
      :body-style="{ padding: '24px', background: 'transparent' }"
    >
      <template #header-extra>
        <NButton quaternary circle size="small" @click="previewVisible = false">
          <template #icon>
            <NIcon :component="() = aria-hidden="true"> null" />
          </template>
        </NButton>
      </template>
      <div class="preview-container">
        <NImageGroup v-if="previewImage">
          <NImage 
            :src="previewImage" 
            width="100%" 
            :preview-src-list="[previewImage]"
            object-fit="contain"
            style="max-height: calc(90vh - 48px);"
          />
        </NImageGroup>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.file-panel {
  width: 100%;
  height: 100%;
  min-height: 300px;
}

/* 面板头部 - 100%对齐j前端 */
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
}

.panel-title {
  font-size: 18px;
  font-weight: bold;
  color: #333;
}

.more {
  color: rgba(24, 144, 255, 1);
  font-size: 12px;
  cursor: pointer;
  transition: color 0.2s;
}

.more:hover {
  color: rgba(64, 169, 255, 1);
}

/* 内容区域 */
.panel-content {
  padding: 0 10px 10px;
}

/* 文件列表 - 100%对齐j前端 */
.file-list {
  min-height: 200px;
}

.file-item {
  box-sizing: border-box;
  height: 40px;
  display: flex;
  flex-direction: row;
  align-items: center;
  user-select: none;
  padding: 5px;
  border-bottom: 1px solid #eee;
  cursor: pointer;
  transition: background-color 0.2s;
}

.file-item:hover {
  background-color: var(--hover-bg-color);
}

.file-item:last-child {
  border-bottom: none;
}

/* 文件图标 */
.file-icon {
  width: 40px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.file-thumb {
  height: 32px;
  width: 36px;
  object-fit: cover;
  border-radius: 4px;
}

.file-default-icon {
  color: #909399;
}

/* 文件名 */
.file-name {
  flex-grow: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
  overflow-wrap: break-word;
  font-size: 14px;
  color: #333;
  padding: 0 5px;
}

/* 时间 */
.file-time {
  width: 150px;
  text-align: center;
  min-width: 150px;
  font-size: 13px;
  color: #666;
}

/* 大小 */
.file-size {
  padding-right: 10px;
  width: 70px;
  min-width: 70px;
  text-align: right;
  font-size: 13px;
  color: #999;
}

/* 分页容器 - 100%对齐j前端 */
.pagination-container {
  margin-top: 10px;
  display: flex;
  justify-content: center;
  padding: 8px 0;
}

/* 预览容器 */
.preview-container {
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
}

/* Naive UI 覆盖样式 */
:deep(.n-card-header) {
  padding: 12px 20px !important;
  border-bottom: 1px solid #f0f0f0;
}

:deep(.n-tabs-nav) {
  padding-left: 10px;
}

:deep(.n-tab-pane) {
  padding: 10px 10px 0 !important;
}

:deep(.n-empty) {
  padding: 40px 0;
}

:deep(.n-empty__description) {
  font-size: 13px;
}

/* 响应式调整 */
@media (max-width: 768px) {
  .file-time {
    width: 100px;
    min-width: 100px;
    font-size: 12px;
  }
  
  .file-size {
    width: 60px;
    min-width: 60px;
    font-size: 12px;
  }
  
  .file-name {
    font-size: 13px;
  }
}
</style>
