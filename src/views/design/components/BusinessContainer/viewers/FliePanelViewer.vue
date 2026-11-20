<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  Document,
  Download,
  Files,
  Folder,
  FolderOpened,
  MoreFilled,
  Picture,
  Share,
  UploadFilled,
  VideoCamera
} from '@element-plus/icons-vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

const searchKeyword = ref('');
const activeTab = ref('all');
const currentPage = ref(1);
const pageSize = ref(12);
const totalCount = ref(0);
const showUpload = ref(false);
const showPreview = ref(false);
const previewFileData = ref<any>(null);

const uploadRef = ref();

const uploaderColors: Record<string, string> = {
  张三: '#409EFF',
  李四: '#67C23A',
  王五: '#E6A23C',
  赵六: '#909399',
  钱七: '#F56C6C'
};

const allFiles = ref([
  { id: 1, name: '产品需求文档V2.1.docx', type: 'doc', size: '2.5MB', uploadDate: '2026-04-25', uploader: '张三' },
  { id: 2, name: 'UI设计稿.png', type: 'image', size: '15.8MB', uploadDate: '2026-04-24', uploader: '李四' },
  { id: 3, name: '项目启动会议记录.docx', type: 'doc', size: '1.2MB', uploadDate: '2026-04-23', uploader: '王五' },
  { id: 4, name: '产品演示视频.mp4', type: 'video', size: '128.5MB', uploadDate: '2026-04-22', uploader: '张三' },
  { id: 5, name: '技术架构图.jpg', type: 'image', size: '3.2MB', uploadDate: '2026-04-21', uploader: '赵六' },
  { id: 6, name: '代码备份.zip', type: 'archive', size: '256MB', uploadDate: '2026-04-20', uploader: '钱七' },
  { id: 7, name: 'API接口文档.docx', type: 'doc', size: '890KB', uploadDate: '2026-04-19', uploader: '李四' },
  { id: 8, name: '用户手册.pdf', type: 'doc', size: '4.5MB', uploadDate: '2026-04-18', uploader: '王五' },
  { id: 9, name: '团队合照.jpg', type: 'image', size: '8.2MB', uploadDate: '2026-04-17', uploader: '张三' },
  { id: 10, name: '培训视频教程.mp4', type: 'video', size: '256MB', uploadDate: '2026-04-16', uploader: '李四' },
  { id: 11, name: '素材包.rar', type: 'archive', size: '512MB', uploadDate: '2026-04-15', uploader: '赵六' },
  { id: 12, name: '测试报告.docx', type: 'doc', size: '1.8MB', uploadDate: '2026-04-14', uploader: '王五' },
  { id: 13, name: '数据库设计.sql', type: 'doc', size: '156KB', uploadDate: '2026-04-13', uploader: '钱七' },
  { id: 14, name: '宣传海报.png', type: 'image', size: '5.6MB', uploadDate: '2026-04-12', uploader: '张三' }
]);

const docFiles = computed(() => allFiles.value.filter(f => f.type === 'doc'));
const imageFiles = computed(() => allFiles.value.filter(f => f.type === 'image'));
const videoFiles = computed(() => allFiles.value.filter(f => f.type === 'video'));
const archiveFiles = computed(() => allFiles.value.filter(f => f.type === 'archive'));

const displayFiles = computed(() => {
  let result: any[];
  switch (activeTab.value) {
    case 'doc':
      result = docFiles.value;
      break;
    case 'image':
      result = imageFiles.value;
      break;
    case 'video':
      result = videoFiles.value;
      break;
    case 'archive':
      result = archiveFiles.value;
      break;
    default:
      result = allFiles.value;
  }
  if (searchKeyword.value) {
    result = result.filter(f => f.name.includes(searchKeyword.value) || f.uploader.includes(searchKeyword.value));
  }
  totalCount.value = result.length;
  const start = (currentPage.value - 1) * pageSize.value;
  return result.slice(start, start + pageSize.value);
});

function getUploaderColor(name: string) {
  return uploaderColors[name] || '#409EFF';
}

function downloadFile(file: any) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

function shareFile(file: any) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

function previewFile(file: any) {
  previewFileData.value = file;
  showPreview.value = true;
}

function copyLink(file: any) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

function deleteFile(id: number) {
  allFiles.value = allFiles.value.filter(f => f.id !== id);
}

function handleUpload() {
  showUpload.value = false;
}

function handlePageChange(page: number) {
  currentPage.value = page;
}

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};
</script>

<template>
  <div class="file-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '文件分享' }}</span>
      <div class="header-actions">
        <ElInput
          v-model="searchKeyword"
          placeholder="搜索文件"
          size="small"
          prefix-icon="Search"
          style="width: 160px"
        />
        <ElButton size="small" type="primary" @click="showUpload = true">上传文件</ElButton>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <ElTabs v-model="activeTab">
        <ElTabPane label="全部文件" name="all">
          <template #label>
            <span class="tab-label">
              全部
              <ElBadge :value="allFiles.length" />
            </span>
          </template>
        </ElTabPane>
        <ElTabPane label="文档" name="doc">
          <template #label>
            <span class="tab-label">
              文档
              <ElBadge :value="docFiles.length" />
            </span>
          </template>
        </ElTabPane>
        <ElTabPane label="图片" name="image">
          <template #label>
            <span class="tab-label">
              图片
              <ElBadge :value="imageFiles.length" />
            </span>
          </template>
        </ElTabPane>
        <ElTabPane label="视频" name="video">
          <template #label>
            <span class="tab-label">
              视频
              <ElBadge :value="videoFiles.length" />
            </span>
          </template>
        </ElTabPane>
        <ElTabPane label="压缩包" name="archive">
          <template #label>
            <span class="tab-label">
              压缩包
              <ElBadge :value="archiveFiles.length" />
            </span>
          </template>
        </ElTabPane>
      </ElTabs>
      <div class="file-grid">
        <div v-for="file in displayFiles" :key="file.id" class="file-card">
          <div class="file-preview" :class="file.type">
            <ElIcon v-if="file.type === 'doc'" class="file-icon"><Document /></ElIcon>
            <ElIcon v-else-if="file.type === 'image'" class="file-icon"><Picture /></ElIcon>
            <ElIcon v-else-if="file.type === 'video'" class="file-icon"><VideoCamera /></ElIcon>
            <ElIcon v-else-if="file.type === 'archive'" class="file-icon"><Folder /></ElIcon>
            <ElIcon v-else class="file-icon"><Files /></ElIcon>
          </div>
          <div class="file-info">
            <div class="file-name" :title="file.name">{{ file.name }}</div>
            <div class="file-meta">
              <span class="file-size">{{ file.size }}</span>
              <span class="file-date">{{ file.uploadDate }}</span>
            </div>
            <div class="file-uploader">
              <ElAvatar :size="20" :style="{ background: getUploaderColor(file.uploader) }">
                {{ file.uploader[0] }}
              </ElAvatar>
              <span>{{ file.uploader }}</span>
            </div>
          </div>
          <div class="file-actions">
            <ElButton size="small" text @click="downloadFile(file)">
              <ElIcon><Download /></ElIcon>
            </ElButton>
            <ElButton size="small" text @click="shareFile(file)">
              <ElIcon><Share /></ElIcon>
            </ElButton>
            <ElDropdown trigger="click">
              <ElButton size="small" text>
                <ElIcon><MoreFilled /></ElIcon>
              </ElButton>
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem @click="previewFile(file)">预览</ElDropdownItem>
                  <ElDropdownItem @click="copyLink(file)">复制链接</ElDropdownItem>
                  <ElDropdownItem divided @click="deleteFile(file.id)">删除</ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
          </div>
        </div>
        <div v-if="displayFiles.length === 0" class="empty-state">
          <ElIcon><FolderOpened /></ElIcon>
          <span>暂无文件</span>
        </div>
      </div>
      <div class="pagination-wrapper">
        <ElPagination
          v-model:current-page="currentPage"
          :page-size="pageSize"
          :total="totalCount"
          layout="total, prev, pager, next"
          @current-change="handlePageChange"
        />
      </div>
    </div>
    <ElDialog v-model="showUpload" title="上传文件" width="400px">
      <ElUpload ref="uploadRef" class="upload-area" drag action="#" :auto-upload="false" :limit="10" multiple>
        <ElIcon class="upload-icon"><UploadFilled /></ElIcon>
        <div class="upload-text">
          将文件拖拽到此处，或
          <span class="link">点击上传</span>
        </div>
        <div class="upload-hint">支持文档、图片、视频、压缩包等，单个文件不超过100MB</div>
      </ElUpload>
      <template #footer>
        <ElButton @click="showUpload = false">取消</ElButton>
        <ElButton type="primary" @click="handleUpload">上传</ElButton>
      </template>
    </ElDialog>
    <ElDialog v-model="showPreview" title="文件预览" width="700px">
      <div class="preview-content">
        <div v-if="previewFileData" class="preview-info">
          <div class="preview-name">{{ previewFileData.name }}</div>
          <div class="preview-meta">
            <span>大小: {{ previewFileData.size }}</span>
            <span>上传者: {{ previewFileData.uploader }}</span>
            <span>上传时间: {{ previewFileData.uploadDate }}</span>
          </div>
        </div>
        <div class="preview-placeholder">
          <ElIcon><Document /></ElIcon>
          <span>预览功能开发中</span>
        </div>
      </div>
      <template #footer>
        <ElButton @click="showPreview = false">关闭</ElButton>
        <ElButton
          type="primary"
          @click="
            downloadFile(previewFileData);
            showPreview = false;
          "
        >
          下载
        </ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.file-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow-y: auto;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.title {
  font-weight: 600;
  font-size: 16px;
  color: var(--text-1, rgb(26, 26, 26));
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.tab-label {
  display: flex;
  align-items: center;
  gap: 4px;
}
.panel-content {
  padding: 12px 16px;
}
.file-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
  margin-top: 12px;
}
.file-card {
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding: 12px;
  transition: all 0.2s;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.file-card:hover {
  border-color: #409eff;
  box-shadow: 0 2px 8px rgba(64, 158, 255, 0.15);
}
.file-preview {
  width: 80px;
  height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 10px;
}
.file-preview.doc {
  background: #ecf5ff;
}
.file-preview.image {
  background: #f0f9eb;
}
.file-preview.video {
  background: #fdf6ec;
}
.file-preview.archive {
  background: #f4f4f5;
}
.file-preview .file-icon {
  font-size: 40px;
  color: var(--text-3, rgb(136, 136, 136));
}
.file-preview.doc .file-icon {
  color: #409eff;
}
.file-preview.image .file-icon {
  color: #67c23a;
}
.file-preview.video .file-icon {
  color: #e6a23c;
}
.file-preview.archive .file-icon {
  color: var(--text-3, rgb(136, 136, 136));
}
.file-info {
  width: 100%;
  text-align: center;
}
.file-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.file-meta {
  display: flex;
  justify-content: center;
  gap: 8px;
  font-size: 11px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-bottom: 6px;
}
.file-uploader {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 11px;
  color: #666;
}
.file-actions {
  display: flex;
  gap: 4px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  width: 100%;
  justify-content: center;
}
.empty-state {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px;
  color: #999;
}
.empty-state .el-icon {
  font-size: 48px;
  margin-bottom: 12px;
}
.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
.upload-area {
  text-align: center;
  padding: 20px;
}
.upload-icon {
  font-size: 48px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-bottom: 12px;
}
.upload-text {
  font-size: 14px;
  color: #666;
  margin-bottom: 8px;
}
.upload-text .link {
  color: #409eff;
  cursor: pointer;
}
.upload-hint {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.preview-content {
  padding: 12px 0;
}
.preview-info {
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.preview-name {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 8px;
}
.preview-meta {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.preview-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 300px;
  background: var(--fill-2, rgb(247, 248, 250));
  color: var(--text-3, rgb(136, 136, 136));
}
.preview-placeholder .el-icon {
  font-size: 48px;
  margin-bottom: 12px;
}
</style>
