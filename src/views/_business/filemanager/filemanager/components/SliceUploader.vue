<template>
  <div class="slice-uploader">
    <!-- 上传区域 -->
    <div
      class="upload-zone"
      :class="{ 'drag-over': isDragOver }"
      @dragover.prevent="handleDragOver"
      @dragleave="handleDragLeave"
      @drop.prevent="handleDrop"
      @click="triggerFileInput"
     role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
      <input
        ref="fileInputRef"
        type="file"
        :multiple="multiple"
        :accept="accept"
        style="display: none"
        @change="handleFileChange"
      />
      <n-icon class="upload-icon" aria-hidden="true"><Upload /></n-icon>
      <div class="upload-text">
        <p>将文件拖拽到此处，或<span class="link">点击上传</span></p>
        <p class="hint">支持大文件分片上传，自动秒传（相同文件不重复上传）</p>
      </div>
    </div>

    <!-- 上传队列 -->
    <div v-if="uploadQueue.length > 0" class="upload-queue">
      <div
        v-for="item in uploadQueue"
        :key="item.id"
        class="upload-item"
      >
        <div class="item-info">
          <FileIcons :type="getFileIconType(item.file.name)" :size="24" :style="{ color: getFileIconColor(item.file.name) }" class="file-icon" />
          <div class="file-detail">
            <div class="file-name">{{ item.file.name }}</div>
            <div class="file-size">{{ formatSize(item.file.size) }}</div>
          </div>
        </div>
        
        <div class="item-status">
          <!-- 待上传 -->
          <template v-if="item.status === 'pending'">
            <n-tag type="info" size="small">等待上传</n-tag>
          </template>
          
          <!-- 秒传成功 -->
          <template v-else-if="item.status === 'quick'">
            <n-tag type="success" size="small">
              <template #icon>
                <n-icon aria-hidden="true"><Check /></n-icon>
              </template>
              秒传成功
            </n-tag>
          </template>
          
          <!-- 上传中 -->
          <template v-else-if="item.status === 'uploading'">
            <div class="progress-wrapper">
              <n-progress
                type="line"
                :percentage="item.progress"
                :stroke-width="6"
                :show-indicator="true"
                :format="(val: number) => `${val}%`"
              />
              <span class="progress-text">
                {{ item.uploadedSlices }}/{{ item.totalSlices }} 分片
              </span>
            </div>
          </template>
          
          <!-- 合并中 -->
          <template v-else-if="item.status === 'merging'">
            <n-tag type="warning" size="small">合并中...</n-tag>
          </template>
          
          <!-- 上传成功 -->
          <template v-else-if="item.status === 'success'">
            <n-tag type="success" size="small">
              <template #icon>
                <n-icon aria-hidden="true"><Check /></n-icon>
              </template>
              上传成功
            </n-tag>
          </template>
          
          <!-- 上传失败 -->
          <template v-else-if="item.status === 'error'">
            <n-tag type="error" size="small">上传失败</n-tag>
            <n-button text type="primary" size="small" @click="retryUpload(item)">
              重试
            </n-button>
          </template>
        </div>
        
        <div class="item-actions">
          <n-button
            v-if="item.status === 'uploading'"
            text
            type="error"
            size="small"
            @click="cancelUpload(item)"
          >
            取消
          </n-button>
          <n-button
            v-if="item.status === 'success'"
            text
            type="primary"
            size="small"
            @click="removeFromQueue(item)"
          >
            移除
          </n-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { Upload, Check } from '@element-plus/icons-vue';
import FileIcons from './FileIcons.vue';
import {
  sliceQuickUploadCheck,
  sliceInit,
  sliceUpload,
  sliceUploaded,
  sliceMerge,
  sliceCancel
} from '@/service/api/filemanager';

// ==================== 类型定义 ====================
interface UploadItem {
  id: string;
  file: File;
  status: 'pending' | 'quick' | 'uploading' | 'merging' | 'success' | 'error';
  progress: number;
  uploadedSlices: number;
  totalSlices: number;
  uploadId?: string;
  fileId?: number;
  error?: string;
}

interface Props {
  multiple?: boolean;
  accept?: string;
  maxSize?: number; // MB
  parentId?: number;
}

interface Emits {
  (e: 'success', file: { id: number; name: string; url: string }): void;
  (e: 'error', error: string): void;
}

// ==================== 常量 ====================

const DEFAULT_SLICE_SIZE = 5 * 1024 * 1024; // 5MB
const CHUNK_SIZE = 1024 * 1024; // 1MB for progress calculation

// ==================== 组件状态 ====================

const props = withDefaults(defineProps<Props>(), {
  multiple: true,
  accept: '',
  maxSize: 500, // 500MB
  parentId: 0,
});

const emit = defineEmits<Emits>();

const message = useMessage();
const fileInputRef = ref<HTMLInputElement>();
const isDragOver = ref(false);
const uploadQueue = ref<UploadItem[]>([]);

// ==================== 方法 ====================

/**
 * 20260401-触发文件选择
 */
const triggerFileInput = () => {
  fileInputRef.value?.click();
};

/**
 * 20260401-处理文件选择
 */
const handleFileChange = (event: Event) => {
  const input = event.target as HTMLInputElement;
  if (input.files && input.files.length > 0) {
    addFilesToQueue(Array.from(input.files));
    input.value = ''; // 清空以便重复选择相同文件
  }
};

/**
 * 20260401-处理拖拽悬停
 */
const handleDragOver = () => {
  isDragOver.value = true;
};

/**
 * 20260401-处理拖拽离开
 */
const handleDragLeave = () => {
  isDragOver.value = false;
};

/**
 * 20260401-处理文件拖放
 */
const handleDrop = (event: DragEvent) => {
  isDragOver.value = false;
  if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
    addFilesToQueue(Array.from(event.dataTransfer.files));
  }
};

/**
 * 20260401-添加文件到上传队列
 */
const addFilesToQueue = async (files: File[]) => {
  for (const file of files) {
    // 检查文件大小
    if (file.size > props.maxSize * 1024 * 1024) {
      message.warning(`文件 ${file.name} 超过最大限制 ${props.maxSize}MB`);
      continue;
    }
    
    const item: UploadItem = {
      id: generateId(),
      file,
      status: 'pending',
      progress: 0,
      uploadedSlices: 0,
      totalSlices: 0,
    };
    
    uploadQueue.value.push(item);
    
    // 自动开始上传
    await startUpload(item);
  }
};

/**
 * 20260401-开始上传
 */
const startUpload = async (item: UploadItem) => {
  try {
    // 计算文件MD5
    item.status = 'uploading';
    const fileMd5 = await calculateFileMd5(item.file);
    
    // 1. 秒传验证
    // ✅ 20260604-已对齐：统一参数名
    const quickCheckResult = await sliceQuickUploadCheck({
      fileName: item.file.name,
      fileSize: item.file.size,
      fileMd5: fileMd5,  // 保持原名，后端查询用
      parentId: props.parentId || undefined,
    });
    
    if (quickCheckResult.data?.quickUpload) {
      // 秒传成功
      item.status = 'quick';
      item.progress = 100;
      item.fileId = quickCheckResult.data.fileId;
      emit('success', {
        id: quickCheckResult.data.fileId,
        name: item.file.name,
        url: quickCheckResult.data.filePath,
      });
      message.success(`文件 ${item.file.name} 秒传成功`);
      return;
    }
    
    // 2. 初始化分片上传
    // ✅ 20260604-已对齐：补充参数并与后端 SliceInitResult 保持一致
    const fileSuffix = item.file.name.split('.').pop() || '';
    const fileType = getFileType(fileSuffix);
    const totalSlices = Math.ceil(item.file.size / DEFAULT_SLICE_SIZE);
    
    const initResult = await sliceInit({
      fileName: item.file.name,
      fileSize: item.file.size,
      fileHash: fileMd5,           // ✅ 20260604-已对齐：改名为 fileHash
      fileSuffix,                  // ✅ 补充
      fileType,                    // ✅ 补充
      sliceSize: DEFAULT_SLICE_SIZE,
      chunkTotal: totalSlices,     // ✅ 20260604-已对齐：添加 chunkTotal
      parentId: props.parentId || undefined,
    });
    
    // ✅ 20260604-已对齐：处理新的返回结构 SliceInitResult
    // 旧系统返回 String (uploadId)，新系统返回 {uploadId, sliceSize, totalSlices, uploadedSlices, message}
    const initData = initResult.data;
    if (typeof initData === 'string') {
      // 兼容旧格式
      item.uploadId = initData;
      item.totalSlices = totalSlices;
      item.uploadedSlices = 0;
    } else {
      // 新格式
      item.uploadId = initData.uploadId;
      item.totalSlices = initData.totalSlices;
      item.uploadedSlices = Array.isArray(initData.uploadedSlices) ? initData.uploadedSlices.length : 0;
    }
    
    if (item.uploadedSlices > 0) {
      item.progress = Math.round((item.uploadedSlices / item.totalSlices) * 100);
    }
    
    // 3. 查询已上传分片（断点续传）
    if (item.uploadedSlices > 0) {
      const uploadedList = await sliceUploaded(item.uploadId!);
      item.uploadedSlices = uploadedList.data?.length || 0;
    }
    
    // 4. 上传剩余分片
    await uploadSlices(item, fileMd5);
    
    // 5. 合并分片
    await mergeSlices(item);
    
  } catch (error: any) {
    item.status = 'error';
    item.error = error.message || '上传失败';
    emit('error', item.error);
  }
};

/**
 * 20260401-上传分片
 */
const uploadSlices = async (item: UploadItem, fileMd5: string) => {
  const totalSlices = item.totalSlices;
  const sliceSize = DEFAULT_SLICE_SIZE;
  
  for (let i = 0; i < totalSlices; i++) {
    // 检查是否已上传
    if (item.uploadedSlices > i) {
      continue;
    }
    
    const start = i * sliceSize;
    const end = Math.min(start + sliceSize, item.file.size);
    const slice = item.file.slice(start, end);
    
    try {
      await sliceUpload(item.uploadId!, i, slice as File);
      item.uploadedSlices = i + 1;
      item.progress = Math.round((item.uploadedSlices / totalSlices) * 100);
    } catch (error: any) {
      throw new Error(STR.`分片\{i}上传失败: \{error.message}`);
    }
  }
};

/**
 * ✅ 20260604-已对齐：合并分片
 * 旧系统返回 {fileId}，新系统返回 {id, filePath}
 * 前端兼容两种格式
 */
const mergeSlices = async (item: UploadItem) => {
  item.status = 'merging';
  
  const result = await sliceMerge({
    uploadId: item.uploadId!,
    parentId: props.parentId || undefined,
  });
  
  item.status = 'success';
  item.progress = 100;
  
  // ✅ 20260604-已对齐：兼容旧系统和新系统返回格式
  // 旧系统返回 {fileId}，新系统返回 {id, filePath}
  const fileId = result.data?.id ?? result.data?.fileId;
  const filePath = result.data?.filePath;
  
  item.fileId = fileId;
  
  emit('success', {
    id: fileId,
    name: item.file.name,
    url: filePath,
  });

  message.success(`文件 ${item.file.name} 上传成功`);
};

/**
 * 20260401-重试上传
 */
const retryUpload = async (item: UploadItem) => {
  item.status = 'pending';
  item.progress = 0;
  item.uploadedSlices = 0;
  item.error = undefined;
  await startUpload(item);
};

/**
 * 20260401-取消上传
 */
const cancelUpload = async (item: UploadItem) => {
  if (item.uploadId) {
    try {
      await sliceCancel({ uploadId: item.uploadId });
    } catch (error) {
      // 忽略取消失败
    }
  }
  removeFromQueue(item);
};

/**
 * 20260401-从队列移除
 */
const removeFromQueue = (item: UploadItem) => {
  const index = uploadQueue.value.findIndex(i => i.id === item.id);
  if (index > -1) {
    uploadQueue.value.splice(index, 1);
  }
};

// ==================== 工具方法 ====================

/**
 * 20260401-生成唯一ID
 */
const generateId = (): string => {
  return STR.`\{Date.now()}_\{Math.random().toString(36).substring(2, 9)}`;
};

/**
 * ✅ 20260604-100%对齐：计算文件MD5（简化版）
 * 格式：前16KB的hex字符串 + "_" + 文件大小 + "_" + 文件名长度
 * 示例：a1b2c3d4e5f6..._1234567_10
 * 与后端 FeSliceUploadService 保持一致
 */
const calculateFileMd5 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const sliceReader = new FileReader();
    // 只读取前16KB用于快速验证
    const checkSize = Math.min(16 * 1024, file.size);
    const slice = file.slice(0, checkSize);
    
    sliceReader.onload = () => {
      const hashBuffer = sliceReader.result as ArrayBuffer;
      const hashArray = new Uint8Array(hashBuffer);
      // 将字节转为16进制字符串
      let hash = '';
      for (let i = 0; i < hashArray.length; i++) {
        hash += hashArray[i].toString(16).padStart(2, '0');
      }
      // ✅ 20260604-统一格式：hex(前16KB) + "_" + 文件大小 + "_" + 文件名长度
      const fullHash = hash + '_' + file.size + '_' + file.name.length;
      resolve(fullHash);
    };
    
    sliceReader.onerror = () => reject(new Error('MD5计算失败'));
    sliceReader.readAsArrayBuffer(slice);
  });
};

/**
 * 20260604-已对齐：获取文件类型
 * 根据文件后缀判断类型，与后端 FeSliceUploadService.getFileType() 保持一致
 */
const getFileType = (suffix: string): string => {
  const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'];
  const videoExts = ['mp4', 'avi', 'mov', 'wmv', 'flv', 'mkv'];
  const audioExts = ['mp3', 'wav', 'flac', 'aac', 'ogg', 'wma'];
  const docExts = ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'pdf', 'txt'];
  const zipExts = ['zip', 'rar', '7z', 'tar', 'gz'];
  
  suffix = suffix.toLowerCase();
  if (imageExts.includes(suffix)) return 'image';
  if (videoExts.includes(suffix)) return 'video';
  if (audioExts.includes(suffix)) return 'audio';
  if (docExts.includes(suffix)) return 'doc';
  if (zipExts.includes(suffix)) return 'zip';
  return 'file';
};

/**
 * 20260401-格式化文件大小
 */
const formatSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

/**
 * 20260401-获取文件图标类型
 */
const getFileIconType = (fileName: string) => {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  const iconMap: Record<string, string> = {
    // 图片
    jpg: 'image',
    jpeg: 'image',
    png: 'image',
    gif: 'image',
    bmp: 'image',
    webp: 'image',
    svg: 'image',
    // 文档
    doc: 'word',
    docx: 'word',
    pdf: 'pdf',
    txt: 'text',
    xls: 'excel',
    xlsx: 'excel',
    ppt: 'ppt',
    pptx: 'ppt',
    // 视频
    mp4: 'video',
    avi: 'video',
    mov: 'video',
    wmv: 'video',
    flv: 'video',
    // 音频
    mp3: 'audio',
    wav: 'audio',
    flac: 'audio',
    // 压缩
    zip: 'zip',
    rar: 'zip',
    '7z': 'zip',
    tar: 'zip',
    gz: 'zip',
    // 文件夹
    folder: 'folder',
  };

  return iconMap[ext] || 'file';
};

/**
 * 获取文件图标颜色
 */
const getFileIconColor = (fileName: string) => {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  const colorMap: Record<string, string> = {
    // 图片
    jpg: '#10B981',
    jpeg: '#10B981',
    png: '#10B981',
    gif: '#10B981',
    bmp: '#10B981',
    webp: '#10B981',
    svg: '#10B981',
    // 文档
    doc: '#3B82F6',
    docx: '#3B82F6',
    pdf: '#EF4444',
    txt: '#6B7280',
    xls: '#22C55E',
    xlsx: '#22C55E',
    ppt: '#F97316',
    pptx: '#F97316',
    // 视频
    mp4: '#8B5CF6',
    avi: '#8B5CF6',
    mov: '#8B5CF6',
    wmv: '#8B5CF6',
    flv: '#8B5CF6',
    // 音频
    mp3: '#EC4899',
    wav: '#EC4899',
    flac: '#EC4899',
    // 压缩
    zip: '#8B5CF6',
    rar: '#8B5CF6',
    '7z': '#8B5CF6',
    tar: '#8B5CF6',
    gz: '#8B5CF6',
    // 文件夹
    folder: '#FBBF24',
  };

  return colorMap[ext] || '#6B7280';
};
</script>

<style scoped lang="scss">
.slice-uploader {
  width: 100%;
}

.upload-zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  border: 2px dashed #dcdfe6;
  border-radius: 8px;
  background-color: var(--hover-bg-color);
  cursor: pointer;
  transition: transform 0.3s ease, opacity 0.3s ease, background-color 0.3s ease, border-color 0.3s ease, color 0.3s ease, box-shadow 0.3s ease;

  &:hover,
  &.drag-over {
    border-color: #18a058;
    background-color: #e6f4ea;
  }

  .upload-icon {
    font-size: 48px;
    color: #909399;
    margin-bottom: 16px;
  }

  .upload-text {
    text-align: center;
    color: #606266;

    p {
      margin: 4px 0;
    }

    .link {
      color: #18a058;
    }

    .hint {
      font-size: 12px;
      color: #909399;
      margin-top: 8px;
    }
  }
}

.upload-queue {
  margin-top: 20px;
}

.upload-item {
  display: flex;
  align-items: center;
  padding: 12px;
  border: 1px solid #ebeef5;
  border-radius: 4px;
  margin-bottom: 8px;
  background-color: rgb(var(--container-bg-color));

  &:hover {
    background-color: var(--surface-bg-color);
  }

  .item-info {
    display: flex;
    align-items: center;
    flex: 1;
    min-width: 0;

    .file-icon {
      font-size: 24px;
      margin-right: 12px;
      color: #18a058;
    }

    .file-detail {
      min-width: 0;

      .file-name {
        font-size: 14px;
        color: #303133;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .file-size {
        font-size: 12px;
        color: #909399;
      }
    }
  }

  .item-status {
    display: flex;
    align-items: center;
    width: 200px;
    margin: 0 16px;

    .progress-wrapper {
      width: 100%;

      .progress-text {
        display: block;
        font-size: 11px;
        color: #909399;
        text-align: center;
        margin-top: 4px;
      }
    }
  }

  .item-actions {
    width: 80px;
    text-align: right;
  }
}
</style>
