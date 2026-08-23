<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { $t } from '@/locales';

defineOptions({
  name: 'FliePanel'
});

interface FileItem {
  id: number;
  name: string;
  type: 'folder' | 'image' | 'doc' | 'excel' | 'pdf' | 'other';
  size: string;
  updateTime: string;
  childCount?: number;
}

const router = useRouter();
const activeTab = ref('my');
const loading = ref(false);
const fileList = ref<FileItem[]>([]);

const mockMyFiles: FileItem[] = [
  { id: 1, name: '项目文档', type: 'folder', size: '-', updateTime: '2026-04-05', childCount: 12 },
  { id: 2, name: '会议记录', type: 'folder', size: '-', updateTime: '2026-04-03', childCount: 5 },
  { id: 3, name: '产品需求文档.docx', type: 'doc', size: '2.5MB', updateTime: '2026-04-01' },
  { id: 4, name: '数据汇报表.xlsx', type: 'excel', size: '1.8MB', updateTime: '2026-03-28' },
  { id: 5, name: '产品图片.png', type: 'image', size: '5.2MB', updateTime: '2026-03-25' }
];

const mockRecentFiles: FileItem[] = [
  { id: 6, name: '技术方案.pdf', type: 'pdf', size: '3.1MB', updateTime: '2026-04-06 10:30' },
  { id: 7, name: '项目计划.xlsx', type: 'excel', size: '1.2MB', updateTime: '2026-04-06 09:15' },
  { id: 8, name: '用户调研.docx', type: 'doc', size: '856KB', updateTime: '2026-04-05 16:45' },
  { id: 9, name: 'LOGO设计.png', type: 'image', size: '2.3MB', updateTime: '2026-04-05 14:20' }
];

const mockSharedFiles: FileItem[] = [
  { id: 10, name: '共享资料', type: 'folder', size: '-', updateTime: '2026-04-04', childCount: 8 },
  { id: 11, name: '培训视频.mp4', type: 'other', size: '125MB', updateTime: '2026-04-02' }
];

const fileTypeIcons: Record<string, { icon: string; color: string }> = {
  folder: { icon: 'ant-design:folder-outlined', color: '#faad14' },
  image: { icon: 'ant-design:image-outlined', color: '#52c41a' },
  doc: { icon: 'ant-design:file-word-outlined', color: '#1890ff' },
  excel: { icon: 'ant-design:file-excel-outlined', color: '#52c41a' },
  pdf: { icon: 'ant-design:file-pdf-outlined', color: '#f5222d' },
  other: { icon: 'ant-design:file-outlined', color: '#8c8c8c' }
};

onMounted(() => {
  loadFiles();
});

function loadFiles() {
  loading.value = true;
  setTimeout(() => {
    switch (activeTab.value) {
      case 'my':
        fileList.value = mockMyFiles;
        break;
      case 'recent':
        fileList.value = mockRecentFiles;
        break;
      case 'shared':
        fileList.value = mockSharedFiles;
        break;
      default:
        fileList.value = mockMyFiles;
    }
    loading.value = false;
  }, 300);
}

function handleTabChange(key: string) {
  activeTab.value = key;
  loadFiles();
}

function openFile(file: FileItem) {
  if (file.type === 'folder') {
    const routeData = router.resolve({ path: `/file/fileList?folderId=${file.id}` });
    window.open(routeData.href, '_blank');
  } else {
    const routeData = router.resolve({ path: `/file/pdfDetail?fileId=${file.id}` });
    window.open(routeData.href, '_blank');
  }
}

function goToFileList() {
  const routeData = router.resolve({ path: '/file/fileList' });
  window.open(routeData.href, '_blank');
}

function getFileIcon(type: string) {
  return fileTypeIcons[type]?.icon || 'ant-design:file-outlined';
}

function getFileColor(type: string) {
  return fileTypeIcons[type]?.color || '#8c8c8c';
}
</script>

<template>
  <NCard :bordered="false" class="card-wrapper" size="small">
    <template #header>
      <div class="card-header">
        <NTabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
          <NTab name="my">{{ $t('page.home.myFiles') }}</NTab>
          <NTab name="recent">{{ $t('page.home.recentFiles') }}</NTab>
          <NTab name="shared">{{ $t('page.home.sharedFiles') }}</NTab>
        </NTabs>
        <div class="more-btn" @click="goToFileList">
          <SvgIcon icon="ant-design:ellipsis-outlined" class="text-20px" />
        </div>
      </div>
    </template>

    <NSpace vertical :size="8" :loading="loading">
      <div
        v-for="file in fileList"
        :key="file.id"
        class="file-item"
        @click="openFile(file)"
      >
        <div class="file-icon" :style="{ color: getFileColor(file.type) }">
          <SvgIcon :icon="getFileIcon(file.type)" class="text-24px" />
        </div>
        <div class="file-info">
          <div class="file-name" :title="file.name">{{ file.name }}</div>
          <div class="file-meta">
            <span class="file-size">{{ file.size }}</span>
            <span class="file-time">{{ file.updateTime }}</span>
            <NTag v-if="file.childCount" size="tiny" :bordered="false" type="warning">
              {{ file.childCount }}项
            </NTag>
          </div>
        </div>
      </div>
    </NSpace>

    <div v-if="fileList.length === 0 && !loading" class="empty-state">
      <SvgIcon icon="ant-design:folder-open-outlined" class="text-48px text-gray-300" />
      <p class="mt-12px text-gray-500">{{ $t('page.home.noFiles') }}</p>
    </div>
  </NCard>
</template>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.more-btn {
  cursor: pointer;
  color: #ccc;
  padding: 4px;
  transition: color 0.3s;
}

.more-btn:hover {
  color: #18a058;
}

.file-item {
  display: flex;
  align-items: center;
  padding: 12px;
  background: #fafafa;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  gap: 12px;
}

.file-item:hover {
  background: #e6f7ff;
  transform: translateX(4px);
}

.file-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: currentColor;
  border-radius: 8px;
  flex-shrink: 0;
}

.file-icon :deep(svg) {
  color: #fff;
  background: transparent;
}

.file-info {
  flex: 1;
  min-width: 0;
}

.file-name {
  font-size: 14px;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: 12px;
  color: #999;
}

.file-size {
  color: #999;
}

.file-time {
  color: #999;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 0;
}
</style>
