<script setup lang="ts">
/**
 * 文件面板组件
 * 展示文件列表
 */
import { onMounted, ref } from 'vue';
import { NAvatar, NBadge, NButton, NEmpty, NIcon, NList, NTabPane, NTabs, NTooltip } from 'naive-ui';
import { DocumentOutline, EllipsisHorizontalOutline, ImageOutline, VideocamOutline } from '@vicons/ionicons5';
import { openFilePreview } from '@/components/file-viewer';
import PanelContainer from '../../components/PanelContainer.vue';

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

// 状态
const loading = ref(false);
const activeTab = ref('2');
const showType = ref<'box' | 'list'>('box');
const columnCount = ref(4);

// 文件列表
const fileList = ref([
  { key: '2', title: '我的文件', checkFile: true },
  { key: '3', title: '最近文件', checkFile: true },
  { key: '1', title: '共享文件', checkFile: true }
]);

const tableData = ref([
  {
    id: '1',
    fileName: '项目文档.docx',
    fileShowName: '项目文档.docx',
    fileType: 'file',
    thumbnailPath: '',
    childTotal: 0,
    fileHref: ''
  },
  {
    id: '2',
    fileName: '数据报表.xlsx',
    fileShowName: '数据报表.xlsx',
    fileType: 'file',
    thumbnailPath: '',
    childTotal: 0,
    fileHref: ''
  },
  {
    id: '3',
    fileName: '演示图片.png',
    fileShowName: '演示图片.png',
    fileType: 'file',
    thumbnailPath: '',
    childTotal: 0,
    fileHref: ''
  },
  {
    id: '4',
    fileName: '会议记录.pdf',
    fileShowName: '会议记录.pdf',
    fileType: 'file',
    thumbnailPath: '',
    childTotal: 0,
    fileHref: ''
  },
  {
    id: '5',
    fileName: '需求文档.docx',
    fileShowName: '需求文档.docx',
    fileType: 'file',
    thumbnailPath: '',
    childTotal: 0,
    fileHref: ''
  },
  {
    id: '6',
    fileName: '设计稿.psd',
    fileShowName: '设计稿.psd',
    fileType: 'file',
    thumbnailPath: '',
    childTotal: 0,
    fileHref: ''
  }
]);

const recentlyData = ref([
  {
    id: '7',
    fileName: '最新文档.docx',
    fileShowName: '最新文档.docx',
    fileType: 'file',
    thumbnailPath: '',
    childTotal: 0,
    fileHref: ''
  },
  {
    id: '8',
    fileName: '最近编辑.xlsx',
    fileShowName: '最近编辑.xlsx',
    fileType: 'file',
    thumbnailPath: '',
    childTotal: 0,
    fileHref: ''
  }
]);

const sharedData = ref([
  {
    id: '9',
    fileName: '共享资料.docx',
    fileShowName: '共享资料.docx',
    fileType: 'file',
    thumbnailPath: '',
    childTotal: 0,
    fileHref: ''
  }
]);

const currentData = ref<any[]>([]);

const imgExtensions = ['.jpg', '.png', '.jpeg', '.gif', '.bmp'];

// 方法
function handleTabChange(key: string) {
  activeTab.value = key;
  loading.value = true;

  switch (key) {
    case '2':
      currentData.value = tableData.value;
      break;
    case '3':
      currentData.value = recentlyData.value;
      break;
    case '1':
      currentData.value = sharedData.value;
      break;
    default:
      currentData.value = [];
  }

  loading.value = false;
}

function goToFile() {
  window.open('/file', '_blank');
}

function openFile(item: any) {
  if (!item) return;
  if (item.fileType === 'folder' || item.isFolder) {
    window.open(`/file?folderId=${item.id}`, '_blank');
    return;
  }
  openFilePreview({
    fileId: item.id,
    fileName: item.fileName || item.fileShowName || item.name || '文件',
    fileHref: item.fileHref || item.fileUrl || '',
    fileSize: item.fileSize ?? item.size ?? null
  });
}

function getFileIcon(fileName: string) {
  const ext = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();

  if (['.jpg', '.png', '.jpeg', '.gif', '.bmp'].includes(ext)) {
    return ImageOutline;
  } else if (['.mp4', '.avi', '.mov', '.wmv'].includes(ext)) {
    return VideocamOutline;
  }
  return DocumentOutline;
}

function isImageFile(fileName: string) {
  const ext = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();
  return imgExtensions.includes(ext);
}

function getFileType(fileName: string) {
  const ext = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();

  if (['.doc', '.docx'].includes(ext)) return 'word';
  if (['.xls', '.xlsx'].includes(ext)) return 'excel';
  if (['.ppt', '.pptx'].includes(ext)) return 'ppt';
  if (['.pdf'].includes(ext)) return 'pdf';
  if (['.jpg', '.png', '.jpeg', '.gif', '.bmp'].includes(ext)) return 'image';
  return 'file';
}

function getFileTypeColor(fileName: string) {
  const type = getFileType(fileName);
  const colors: Record<string, string> = {
    word: '#0088fe',
    excel: '#18a058',
    ppt: '#f0a020',
    pdf: '#d03050',
    image: '#9050d0',
    file: '#909399'
  };
  return colors[type] || colors.file;
}

function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    emit('refresh');
  }, 500);
}

onMounted(() => {
  if (props.config?.showType) {
    showType.value = props.config.showType;
  }
  if (props.config?.column) {
    columnCount.value = props.config.column;
  }
  currentData.value = tableData.value;
});
</script>

<template>
  <PanelContainer title="文件面板" icon="i-carbon-folder" :loading="loading" @refresh="handleRefresh">
    <div class="file-panel">
      <!-- 顶部Tab -->
      <div class="panel-header">
        <NTabs type="line" :value="activeTab" size="small" @update:value="handleTabChange">
          <NTabPane v-for="item in fileList" :key="item.key" :name="item.key" :tab="item.title" />
        </NTabs>

        <NButton text class="more-btn" @click="goToFile">
          <template #icon>
            <NIcon :component="EllipsisHorizontalOutline" :size="20" aria-hidden="true" />
          </template>
        </NButton>
      </div>

      <!-- 文件列表-盒子模式 -->
      <div v-if="showType === 'box'" class="file-box-container">
        <NEmpty v-if="currentData.length === 0" description="暂无文件" size="small" />

        <div v-else class="file-box-list">
          <div
            v-for="item in currentData"
            :key="item.id"
            class="file-box-item"
            role="button"
            tabindex="0"
            @click="openFile(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NBadge :value="item.childTotal" :max="99" :offset="[10, -5]">
              <div class="file-thumbnail" :class="getFileType(item.fileShowName)">
                <NIcon
                  :component="getFileIcon(item.fileShowName)"
                  :size="32"
                  :color="getFileTypeColor(item.fileShowName)"
                  aria-hidden="true"
                />
              </div>
            </NBadge>
            <div class="file-name" :title="item.fileShowName">{{ item.fileShowName }}</div>
          </div>
        </div>
      </div>

      <!-- 文件列表-列表模式 -->
      <div v-else class="file-list-container">
        <NEmpty v-if="currentData.length === 0" description="暂无文件" size="small" />

        <div v-else class="file-list">
          <div
            v-for="item in currentData"
            :key="item.id"
            class="file-list-item"
            role="button"
            tabindex="0"
            @click="openFile(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NAvatar :size="24" :style="{ backgroundColor: getFileTypeColor(item.fileShowName) }">
              <NIcon :component="getFileIcon(item.fileShowName)" :size="14" aria-hidden="true" />
            </NAvatar>
            <span class="file-list-name">{{ item.fileShowName }}</span>
            <NTooltip v-if="item.childTotal > 0">
              <template #trigger>
                <span class="file-count">({{ item.childTotal }})</span>
              </template>
              包含 {{ item.childTotal }} 个子项
            </NTooltip>
          </div>
        </div>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.file-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.panel-header {
  position: relative;
  display: flex;
  align-items: flex-start;
}

.panel-header :deep(.n-tabs) {
  flex: 1;
}

.more-btn {
  position: absolute;
  right: 0;
  top: 0;
  color: var(--text-4);
}

.more-btn:hover {
  color: rgb(var(--primary-color));
}

.file-box-container {
  max-height: 300px;
  overflow: auto;
}

.file-box-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.file-box-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 80px;
  padding: 8px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.file-box-item:hover {
  background: rgb(var(--primary-color) / 0.06);
}

.file-thumbnail {
  width: 64px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.file-thumbnail.image {
  background: rgb(var(--primary-color) / 0.06);
}

.file-thumbnail.word {
  background: rgb(var(--primary-color) / 0.06);
}

.file-thumbnail.excel {
  background: #f6ffed;
}

.file-thumbnail.ppt {
  background: #fff7e6;
}

.file-thumbnail.pdf {
  background: #fff1f0;
}

.file-name {
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-1);
  text-align: center;
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-list-container {
  max-height: 300px;
  overflow: auto;
}

.file-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.file-list-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.file-list-item:hover {
  background: rgb(var(--primary-color) / 0.06);
}

.file-list-name {
  flex: 1;
  font-size: 14px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-count {
  font-size: 12px;
  color: var(--text-3);
}
</style>
