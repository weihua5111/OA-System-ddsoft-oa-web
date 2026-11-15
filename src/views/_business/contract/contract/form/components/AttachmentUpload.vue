<script setup lang="ts">
/**
 * 附件上传组件
 *
 * 提供合同附件的上传和管理功能
 */
import { computed, ref } from 'vue';
import {
  NButton,
  NCard,
  NIcon,
  NList,
  NListItem,
  NPopconfirm,
  NProgress,
  NSpace,
  NTag,
  NUpload,
  NUploadDragger,
  useMessage
} from 'naive-ui';
import type { UploadCustomRequestOptions, UploadInst } from 'naive-ui';
// 2026-11-04 chenweihua：上传/预览/下载/删除等按钮图标未引入导致 NIcon 渲染为空 <i>，SVG 不显示
import { CloudUploadOutline, DocumentOutline, DownloadOutline, EyeOutline, TrashOutline } from '@vicons/ionicons5';
import { openFilePreview } from '@/components/file-viewer';
import type { ContractFile, ContractFormData } from '../../types';
import { deleteContractFile, uploadContractFile } from '../../api';

interface Props {
  /** 表单数据 */
  modelValue: ContractFormData;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: ContractFormData): void;
}>();

const message = useMessage();

/** 上传组件引用 */
const uploadRef = ref<UploadInst | null>(null);

/** 上传中的文件列表 */
const uploadingFiles = ref<Array<{ name: string; percent: number }>>([]);

/** 附件列表 */
const fileList = computed({
  get: () => props.modelValue.fileList || [],
  set: val => {
    emit('update:modelValue', {
      ...props.modelValue,
      fileList: val
    });
  }
});

/**
 * 处理文件上传（NUpload 的 custom-request）
 *
 * 20261104-chenweihua 为什么必须换成 custom-request：
 * 1. 原来走 action="/api/fe/FileUploadServer/uploadFile"，新后端没有这个端点，必 404；
 * 2. 回调挂在 @change 上，第一个参数是 { file: UploadFileInfo, fileList }，
 *    代码却按 { file: File } 取值，等于把 UploadFileInfo 整个对象塞进 FormData，
 *    后端收到的 file 是空的——就算端点存在也传不上去。
 * custom-request 才给得到真正的 File（options.file.file），并且复用 api 层统一携带的登录态请求头。
 * 上传成功不落库：附件行随合同一起保存，所以这里不伪造 id——
 * 伪造的 id 会让「删除」去打一条根本不存在的 sys_contract_file 记录。
 */
async function handleUpload(options: UploadCustomRequestOptions) {
  const { file, onFinish, onError } = options;
  const raw = file.file;
  if (!raw) {
    onError();
    return;
  }

  uploadingFiles.value.push({ name: raw.name, percent: 0 });

  let uploaded = false;
  try {
    const res = await uploadContractFile(raw);
    if (res?.code === '0' || res?.code === 0) {
      uploaded = true;
      fileList.value = [
        ...fileList.value,
        {
          fileName: res.data.name,
          filePath: res.data.relativeUrl,
          url: res.data.url,
          status: 'done'
        }
      ];
      message.success(`${raw.name} 上传成功`);
    } else {
      message.error(res?.message || `${raw.name} 上传失败`);
    }
  } catch (error) {
    console.error('上传失败:', error);
    message.error(`${raw.name} 上传失败`);
  }

  // 成败都要摘掉这条「上传中」记录，否则进度条会一直挂在列表里
  const index = uploadingFiles.value.findIndex(f => f.name === raw.name);
  if (index > -1) {
    uploadingFiles.value.splice(index, 1);
  }

  if (uploaded) {
    onFinish();
  } else {
    onError();
  }
}

/** 删除附件 */
async function handleDelete(file: ContractFile, index: number) {
  try {
    // 如果有文件ID，调用后端删除
    if (file.id) {
      await deleteContractFile(file.id);
    }

    // 从列表移除
    const list = [...fileList.value];
    list.splice(index, 1);
    fileList.value = list;

    message.success('删除成功');
  } catch (error) {
    console.error('删除失败:', error);
    message.error('删除失败');
  }
}

/** 预览附件 */
function handlePreview(file: any) {
  const filePath = file?.filePath || file?.url || file?.fileHref || '';
  if (!filePath) return;
  openFilePreview({
    fileName: file.fileName || file.name || '文件',
    fileHref: filePath,
    fileId: file.fileId || null,
    fileSize: file.fileSize ?? file.size ?? null
  });
}

/** 下载附件 */
function handleDownload(file: ContractFile) {
  // 已入库的附件由后端返回，只有 url 没有 filePath，两者都要认
  const filePath = file.filePath || file.url || '';
  if (!filePath) return;
  const fileName = file.fileName || '下载文件';

  const link = document.createElement('a');
  link.href = `/api${filePath}`;
  link.download = fileName;
  link.click();
}

/** 获取文件类型图标 */
function getFileIcon(fileName?: string): string {
  if (!fileName) return DocumentOutline;

  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const iconMap: Record<string, string> = {
    pdf: 'pdf',
    doc: 'word',
    docx: 'word',
    xls: 'excel',
    xlsx: 'excel',
    ppt: 'ppt',
    pptx: 'ppt',
    jpg: 'image',
    jpeg: 'image',
    png: 'image',
    gif: 'image',
    zip: 'archive',
    rar: 'archive'
  };

  return iconMap[ext] || 'file';
}

/** 获取文件类型颜色 */
function getFileColor(fileName?: string): string {
  if (!fileName) return '#909399';

  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const colorMap: Record<string, string> = {
    pdf: '#f56c6c',
    doc: '#0088fe',
    docx: '#0088fe',
    xls: '#67c23a',
    xlsx: '#67c23a',
    ppt: '#e6a23c',
    pptx: '#e6a23c',
    jpg: '#909399',
    jpeg: '#909399',
    png: '#909399',
    gif: '#909399',
    zip: '#722ed1',
    rar: '#722ed1'
  };

  return colorMap[ext] || '#909399';
}

/** 获取文件大小显示 */
function getFileSizeDisplay(fileName?: string): string {
  // 模拟文件大小，实际应该从后端获取
  return '';
}
</script>

<template>
  <div class="attachment-upload">
    <!-- 2026-11-04 chenweihua：附件不再需要单独标题，移除卡片标题与头部个数标签 -->
    <NCard :bordered="false" size="small">
      <!-- 上传区域 -->
      <NUpload ref="uploadRef" :custom-request="handleUpload" :show-file-list="false" :multiple="true" accept="*">
        <NUploadDragger>
          <div class="upload-area">
            <NIcon :component="CloudUploadOutline" :size="48" depth="3" aria-hidden="true" />
            <p class="upload-text">点击或拖拽文件到此区域上传</p>
            <p class="upload-hint">支持所有文件类型，单个文件不超过 50MB</p>
          </div>
        </NUploadDragger>
      </NUpload>

      <!-- 上传中文件 -->
      <div v-if="uploadingFiles.length > 0" class="uploading-list">
        <div class="section-title">上传中</div>
        <div v-for="(item, index) in uploadingFiles" :key="index" class="uploading-item">
          <NIcon :component="DocumentOutline" :size="20" aria-hidden="true" />
          <span class="file-name">{{ item.name }}</span>
          <NProgress type="line" :percentage="item.percent" :show-indicator="false" :height="4" style="width: 100px" />
        </div>
      </div>

      <!-- 已上传文件列表 -->
      <div v-if="fileList.length > 0" class="file-list-section">
        <div class="section-title">已上传文件</div>
        <div class="file-list">
          <div v-for="(file, index) in fileList" :key="file.id || index" class="file-item">
            <div class="file-icon" :style="{ color: getFileColor(file.fileName) }">
              <NIcon :component="DocumentOutline" :size="32" aria-hidden="true" />
            </div>
            <div class="file-info">
              <div class="file-name" :title="file.fileName">
                {{ file.fileName || '未知文件' }}
              </div>
              <div class="file-meta">
                <NTag v-if="file.status === 'done'" type="success" size="tiny">已上传</NTag>
                <NTag v-else-if="file.status === 'uploading'" type="warning" size="tiny">上传中</NTag>
              </div>
            </div>
            <div class="file-actions">
              <NButton size="tiny" text type="primary" @click="handlePreview(file)">
                <template #icon>
                  <NIcon :component="EyeOutline" aria-hidden="true" />
                </template>
                查看
              </NButton>
              <NButton size="tiny" text type="info" @click="handleDownload(file)">
                <template #icon>
                  <NIcon :component="DownloadOutline" aria-hidden="true" />
                </template>
                下载
              </NButton>
              <NPopconfirm @positive-click="handleDelete(file, index)">
                <template #trigger>
                  <NButton size="tiny" text type="error">
                    <template #icon>
                      <NIcon :component="TrashOutline" aria-hidden="true" />
                    </template>
                    删除
                  </NButton>
                </template>
                <template #default><span>确定删除该附件？</span></template>
              </NPopconfirm>
            </div>
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
/* 2026-11-04 chenweihua：卡片布局下只保留与上方表单的少量间隔，上传区自身内边距同步收紧 */
.attachment-upload {
  padding: 8px 0 0;
}

.upload-area {
  padding: 20px 0;
  text-align: center;
}

.upload-text {
  font-size: 14px;
  color: var(--text-2);
  margin: 12px 0 4px;
}

.upload-hint {
  font-size: 12px;
  color: var(--text-3);
}

.uploading-list,
.file-list-section {
  margin-top: 16px;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
}

.uploading-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  background: #f9f9f9;
  border-radius: 8px;
  margin-bottom: 8px;
}

.uploading-item .file-name {
  flex: 1;
  font-size: 13px;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.file-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 8px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.file-item:hover {
  border-color: #e0e0e0;
  background: var(--hover-bg-color);
}

.file-icon {
  flex-shrink: 0;
}

.file-info {
  flex: 1;
  min-width: 0;
}

.file-info .file-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-meta {
  margin-top: 4px;
}

.file-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
</style>
