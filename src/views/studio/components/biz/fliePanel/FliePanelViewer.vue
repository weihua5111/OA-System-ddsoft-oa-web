<!--
  20261006-chenweihua
  FliePanelViewer — 文件分享
  全部/文档/图片/视频/压缩包 五 Tab + 搜索 + 卡片网格 + 上传/预览弹窗 + 分页
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface FileItem {
  id: number;
  name: string;
  type: 'doc' | 'image' | 'video' | 'archive';
  size: string;
  uploadDate: string;
  uploader: string;
}
interface FliePanelConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: FliePanelConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 680, height: 540 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const uploaderColors: Record<string, string> = {
  张三: '#409EFF',
  李四: '#67C23A',
  王五: '#E6A23C',
  赵六: '#909399',
  钱七: '#F56C6C'
};

const tabs = [
  { key: 'all', label: '全部' },
  { key: 'doc', label: '文档' },
  { key: 'image', label: '图片' },
  { key: 'video', label: '视频' },
  { key: 'archive', label: '压缩包' }
] as const;

const searchKeyword = ref('');
const activeTab = ref<(typeof tabs)[number]['key']>('all');
const currentPage = ref(1);
const pageSize = 12;
const showUpload = ref(false);
const showPreview = ref(false);
const previewFile = ref<FileItem | null>(null);

const allFiles = ref<FileItem[]>([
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

const title = computed(() => props.config?.title || '文件分享');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#fff'
}));

function countOf(key: string) {
  if (key === 'all') return allFiles.value.length;
  return allFiles.value.filter(f => f.type === key).length;
}
function switchTab(key: (typeof tabs)[number]['key']) {
  activeTab.value = key;
  currentPage.value = 1;
}
function extText(type: string) {
  const map: Record<string, string> = { doc: 'DOC', image: 'IMG', video: 'VID', archive: 'ZIP' };
  return map[type] || 'FILE';
}
function getUploaderColor(name: string) {
  return uploaderColors[name] || '#409EFF';
}

const displayFiles = computed(() => {
  let result = activeTab.value === 'all' ? [...allFiles.value] : allFiles.value.filter(f => f.type === activeTab.value);
  if (searchKeyword.value) {
    result = result.filter(f => f.name.includes(searchKeyword.value) || f.uploader.includes(searchKeyword.value));
  }
  const start = (currentPage.value - 1) * pageSize;
  return result.slice(start, start + pageSize);
});
const pageCount = computed(() => {
  const total =
    activeTab.value === 'all' ? allFiles.value.length : allFiles.value.filter(f => f.type === activeTab.value).length;
  return Math.max(1, Math.ceil(total / pageSize));
});

function preview(file: FileItem) {
  previewFile.value = file;
  showPreview.value = true;
}
function downloadFile(_file: FileItem) {
  /* 预留：下载文件入口 */
}
function shareFile(_file: FileItem) {
  /* 预留：分享文件入口 */
}
function deleteFile(id: number) {
  allFiles.value = allFiles.value.filter(f => f.id !== id);
}
function fileKindOf(f: File): FileItem['type'] {
  if (f.type.startsWith('image/')) return 'image';
  if (f.type.startsWith('video/')) return 'video';
  if (/zip|rar|7z/.test(f.name)) return 'archive';
  return 'doc';
}

function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement;
  if (input.files && input.files.length > 0) {
    for (const f of Array.from(input.files)) {
      const type = fileKindOf(f);
      allFiles.value.push({
        id: Date.now() + Math.random(),
        name: f.name,
        type,
        size: formatSize(f.size),
        uploadDate: new Date().toISOString().slice(0, 10),
        uploader: '当前用户'
      });
    }
  }
  input.value = '';
  switchTab(activeTab.value);
}
function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="fl" :style="rootStyle">
    <div class="fl__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="fl__header-actions">
        <input v-model="searchKeyword" class="fl__search" type="text" placeholder="搜索文件" />
        <button class="fl__primary" type="button" @click="showUpload = true">上传文件</button>
      </div>
    </div>
    <div class="fl__body">
      <div class="fl__tabs">
        <button
          v-for="t in tabs"
          :key="t.key"
          class="fl__tab"
          :class="{ 'fl__tab--active': activeTab === t.key }"
          type="button"
          @click="switchTab(t.key)"
        >
          {{ t.label }}
          <span class="fl__tab-count">{{ countOf(t.key) }}</span>
        </button>
      </div>
      <div class="fl__grid">
        <div v-for="file in displayFiles" :key="file.id" class="fl__card">
          <div class="fl__preview" :class="`fl__preview--${file.type}`">
            <span class="fl__ext">{{ extText(file.type) }}</span>
          </div>
          <div class="fl__name" :title="file.name">{{ file.name }}</div>
          <div class="fl__meta">
            <span>{{ file.size }}</span>
            <span>{{ file.uploadDate }}</span>
          </div>
          <div class="fl__uploader">
            <span class="fl__avatar" :style="{ background: getUploaderColor(file.uploader) }">
              {{ file.uploader[0] }}
            </span>
            <span>{{ file.uploader }}</span>
          </div>
          <div class="fl__actions">
            <button class="fl__action" type="button" @click="preview(file)">预览</button>
            <button class="fl__action" type="button" @click="downloadFile(file)">下载</button>
            <button class="fl__action" type="button" @click="shareFile(file)">分享</button>
            <button class="fl__action fl__action--danger" type="button" @click="deleteFile(file.id)">删除</button>
          </div>
        </div>
        <div v-if="displayFiles.length === 0" class="fl__empty">暂无文件</div>
      </div>
      <div class="fl__pager">
        <button
          v-for="p in pageCount"
          :key="p"
          class="fl__page"
          :class="{ 'fl__page--active': currentPage === p }"
          type="button"
          @click="currentPage = p"
        >
          {{ p }}
        </button>
      </div>
    </div>

    <div v-if="showUpload" class="fl__mask" @click.self="showUpload = false">
      <div class="fl__dialog">
        <div class="fl__dialog-header">
          <span>上传文件</span>
          <button class="fl__close" type="button" @click="showUpload = false">×</button>
        </div>
        <div class="fl__upload-area">
          <div class="fl__upload-icon">上传</div>
          <div class="fl__upload-text">将文件拖拽到此处，或点击选择文件</div>
          <div class="fl__upload-hint">支持文档、图片、视频、压缩包等</div>
          <input class="fl__file-input" type="file" multiple @change="onFileChange" />
        </div>
        <div class="fl__dialog-footer">
          <button class="fl__btn" type="button" @click="showUpload = false">取消</button>
          <button class="fl__btn fl__btn--primary" type="button" @click="showUpload = false">上传</button>
        </div>
      </div>
    </div>

    <div v-if="showPreview && previewFile" class="fl__mask" @click.self="showPreview = false">
      <div class="fl__dialog fl__dialog--lg">
        <div class="fl__dialog-header">
          <span>文件预览</span>
          <button class="fl__close" type="button" @click="showPreview = false">×</button>
        </div>
        <div class="fl__preview-content">
          <div class="fl__preview-name">{{ previewFile.name }}</div>
          <div class="fl__preview-meta">
            <span>大小: {{ previewFile.size }}</span>
            <span>上传者: {{ previewFile.uploader }}</span>
            <span>上传时间: {{ previewFile.uploadDate }}</span>
          </div>
          <div class="fl__preview-placeholder">
            <span class="fl__preview-big">{{ extText(previewFile.type) }}</span>
            <span>该文件类型暂不支持在线预览</span>
          </div>
        </div>
        <div class="fl__dialog-footer">
          <button class="fl__btn" type="button" @click="showPreview = false">关闭</button>
          <button class="fl__btn fl__btn--primary" type="button" @click="showPreview = false">下载</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.fl {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.fl__header {
  display: flex;
  align-items: center;
  background: rgb(var(--container-bg-color, 255 255 255));
  gap: 8px;
}
.fl__header :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.fl__header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-right: 16px;
  flex-shrink: 0;
}
.fl__search {
  width: 160px;
  padding: 5px 10px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-1, rgb(26, 26, 26));
  outline: none;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.fl__search:focus {
  border-color: #409eff;
}
.fl__primary {
  padding: 5px 12px;
  border: none;
  border-radius: 4px;
  background: #409eff;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.fl__body {
  flex: 1;
  padding: 12px 16px;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.fl__tabs {
  display: flex;
  gap: 4px;
  border-bottom: 2px solid var(--line-color, rgba(0, 0, 0, 0.08));
  margin-bottom: 12px;
}
.fl__tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.fl__tab--active {
  color: #409eff;
  border-bottom-color: #409eff;
  font-weight: 600;
}
.fl__tab-count {
  padding: 0 6px;
  border-radius: 8px;
  background: var(--fill-3, rgb(240, 241, 245));
  color: var(--text-3, rgb(136, 136, 136));
  font-size: 11px;
  line-height: 16px;
}
.fl__grid {
  flex: 1;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
  align-content: start;
}
.fl__card {
  padding: 12px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  transition: box-shadow 0.2s;
}
.fl__card:hover {
  box-shadow: 0 2px 8px rgba(64, 158, 255, 0.15);
  border-color: #409eff;
}
.fl__preview {
  width: 64px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
}
.fl__preview--doc {
  background: #ecf5ff;
}
.fl__preview--image {
  background: #f0f9eb;
}
.fl__preview--video {
  background: #fdf6ec;
}
.fl__preview--archive {
  background: #f4f4f5;
}
.fl__ext {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 1px;
}
.fl__preview--doc .fl__ext {
  color: #409eff;
}
.fl__preview--image .fl__ext {
  color: #67c23a;
}
.fl__preview--video .fl__ext {
  color: #e6a23c;
}
.fl__preview--archive .fl__ext {
  color: var(--text-3, rgb(136, 136, 136));
}
.fl__name {
  width: 100%;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fl__meta {
  display: flex;
  gap: 8px;
  font-size: 11px;
  color: var(--text-3, rgb(136, 136, 136));
}
.fl__uploader {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #666;
}
.fl__avatar {
  display: inline-flex;
  width: 18px;
  height: 18px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  color: #fff;
  font-size: 10px;
}
.fl__actions {
  display: flex;
  gap: 6px;
  width: 100%;
  justify-content: center;
  padding-top: 6px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.fl__action {
  border: none;
  background: none;
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
  padding: 0 2px;
}
.fl__action--danger {
  color: #f56c6c;
}
.fl__empty {
  grid-column: 1 / -1;
  padding: 48px;
  text-align: center;
  color: var(--text-4, rgb(187, 187, 187));
}
.fl__pager {
  display: flex;
  gap: 4px;
  justify-content: flex-end;
  padding-top: 10px;
}
.fl__page {
  min-width: 26px;
  height: 26px;
  padding: 0 6px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.fl__page--active {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
.fl__mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.fl__dialog {
  width: 420px;
  max-width: calc(100vw - 32px);
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.fl__dialog--lg {
  width: 600px;
}
.fl__dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.fl__close {
  border: none;
  background: none;
  font-size: 20px;
  color: var(--text-3, rgb(136, 136, 136));
  cursor: pointer;
}
.fl__upload-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 32px 20px;
  margin: 16px;
  border: 1px dashed #c0c4cc;
  border-radius: 6px;
  cursor: pointer;
  position: relative;
}
.fl__upload-area:hover {
  border-color: #409eff;
}
.fl__upload-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #ecf5ff;
  color: #409eff;
  font-size: 13px;
  font-weight: 600;
}
.fl__upload-text {
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
}
.fl__upload-hint {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.fl__file-input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}
.fl__preview-content {
  padding: 16px;
}
.fl__preview-name {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 8px;
  color: var(--text-1, rgb(26, 26, 26));
}
.fl__preview-meta {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.fl__preview-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  height: 240px;
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 6px;
  color: var(--text-3, rgb(136, 136, 136));
  font-size: 13px;
}
.fl__preview-big {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-4, rgb(187, 187, 187));
}
.fl__dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.fl__btn {
  padding: 7px 14px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.fl__btn--primary {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
</style>
