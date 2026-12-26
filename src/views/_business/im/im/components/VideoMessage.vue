<script setup lang="ts">
/**
 * FlowEngine IM 视频消息组件
 * 功能：视频缩略图显示、播放控制、进度条
 * @author chenweihua
 */
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import { NImage } from 'naive-ui';
import type { Message } from '../types/im';
import { resolveImStaticUrl } from '../utils/media-url';

interface Props {
  /** 消息数据 */
  message: Message;
  /** 是否为我的消息 */
  isMine?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isMine: false
});

const emit = defineEmits<{
  (e: 'download', message: Message): void;
}>();

/** 视频消息在标准 Message 之外可能携带的媒体扩展字段（后端/归一化层下发） */
type VideoMessageData = Message & {
  thumbnailUrl?: string;
  thumbUrl?: string;
  videoSize?: string | number;
  duration?: number | string;
};
const videoMsg = computed(() => props.message as VideoMessageData);

// 视频预览状态

/** 视频预览弹窗显示状态 */
const previewVisible = ref(false);

/** 视频播放器引用 */
const videoRef = ref<HTMLVideoElement | null>(null);

/** 当前播放状态 */
const isPlaying = ref(false);

/** 视频加载状态 */
const isLoading = ref(true);

/** 视频加载错误 */
const loadError = ref(false);

/** 缩略图 URL */
const thumbnailUrl = computed(() => {
  const thumb = videoMsg.value.thumbnailUrl || videoMsg.value.thumbUrl;
  return thumb ? resolveImStaticUrl(String(thumb)) : '';
});

/** 视频 URL：优先 fileUrl / url，再 content */
const videoUrl = computed(() => {
  const msg = props.message as any;
  for (const raw of [msg?.fileUrl, msg?.url, msg?.videoUrl, msg?.content]) {
    const s = raw != null ? String(raw).trim() : '';
    if (!s) continue;
    return resolveImStaticUrl(s);
  }
  return '';
});

/** 视频时长（格式化） */
const durationFormatted = computed(() => {
  const duration = Number(videoMsg.value.duration) || 0;
  const seconds = Math.floor(duration);
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
});

/** 文件大小（格式化） */
const fileSizeFormatted = computed(() => {
  const size = props.message.fileSize || videoMsg.value.videoSize || 0;
  const units = ['B', 'KB', 'MB', 'GB'];
  let unitIndex = 0;
  let fileSize = Number(size);

  while (fileSize >= 1024 && unitIndex < units.length - 1) {
    fileSize /= 1024;
    unitIndex++;
  }

  return `${fileSize.toFixed(1)} ${units[unitIndex]}`;
});

// 视频缩略图生成

/** 生成视频缩略图 */
async function generateThumbnail(): Promise<string> {
  return new Promise(resolve => {
    const video = document.createElement('video');
    video.src = videoUrl.value;
    video.crossOrigin = 'anonymous';
    video.currentTime = 1; // 取第1秒的帧

    video.onloadedmetadata = () => {
      video.currentTime = Math.min(1, video.duration / 2); // 取中间位置
    };

    video.onseeked = () => {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const thumbnail = canvas.toDataURL('image/jpeg', 0.7);
        resolve(thumbnail);
      } else {
        resolve('');
      }
    };

    video.onerror = () => {
      resolve('');
    };

    // 超时处理
    setTimeout(() => resolve(''), 5000);
  });
}

/** 组件挂载时尝试生成缩略图 */
onMounted(async () => {
  if (!thumbnailUrl.value && videoUrl.value) {
    const thumb = await generateThumbnail();
    if (thumb) {
      // 可以存储到 message 对象中
      (props.message as any).generatedThumbnail = thumb;
    }
  }
});

// 视频播放控制

/** 打开视频预览 */
function openPreview() {
  previewVisible.value = true;
  isLoading.value = true;
  loadError.value = false;
}

/** 关闭视频预览 */
function closePreview() {
  previewVisible.value = false;
  isPlaying.value = false;
  if (videoRef.value) {
    videoRef.value.pause();
    videoRef.value.currentTime = 0;
  }
}

/** 视频加载完成 */
function handleLoaded() {
  isLoading.value = false;
}

/** 视频加载错误 */
function handleError() {
  isLoading.value = false;
  loadError.value = true;
}

/** 播放/暂停切换 */
function togglePlay() {
  if (!videoRef.value) return;

  if (isPlaying.value) {
    videoRef.value.pause();
  } else {
    videoRef.value.play();
  }
}

/** 视频播放状态变化 */
function handlePlayState() {
  if (videoRef.value) {
    isPlaying.value = !videoRef.value.paused;
  }
}

/** 下载视频 */
function handleDownload() {
  emit('download', props.message);
  const link = document.createElement('a');
  link.href = videoUrl.value;
  link.download = props.message.fileName || 'video.mp4';
  link.click();
}

// 获取动态缩略图

/** 获取缩略图（优先使用预生成的） */
function getThumbnail(): string {
  // 优先使用预存的缩略图
  if (thumbnailUrl.value) return thumbnailUrl.value;
  // 其次使用动态生成的缩略图
  const generated = (props.message as any).generatedThumbnail;
  if (generated) return generated;
  // 最后使用默认图标
  return '';
}

/** 点击播放按钮 */
function handlePlayClick() {
  openPreview();
  nextTick(() => {
    if (videoRef.value && !loadError.value) {
      videoRef.value.play();
    }
  });
}
</script>

<template>
  <div class="video-message" :class="{ 'is-mine': isMine }">
    <!-- 视频缩略图 -->
    <div
      class="video-thumbnail"
      role="button"
      tabindex="0"
      @click="handlePlayClick"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <!-- 缩略图或默认图标 -->
      <div v-if="getThumbnail()" class="thumbnail-image">
        <img :src="getThumbnail()" alt="视频缩略图" />
      </div>
      <div v-else class="thumbnail-placeholder">
        <i class="i-carbon-video" />
      </div>

      <!-- 播放按钮 -->
      <div class="play-button">
        <i class="i-carbon-play-filled" />
      </div>

      <!-- 时长标签 -->
      <div v-if="durationFormatted !== '0:00'" class="duration-badge">
        {{ durationFormatted }}
      </div>
    </div>

    <!-- 视频信息 -->
    <div class="video-info">
      <span class="video-name">{{ message.fileName || '视频' }}</span>
      <span class="video-size">{{ fileSizeFormatted }}</span>
    </div>

    <!-- 视频预览弹窗 -->
    <Teleport to="body">
      <div
        v-if="previewVisible"
        class="video-preview-modal"
        role="button"
        tabindex="0"
        @click.self="closePreview"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="video-preview-content">
          <!-- 关闭按钮 -->
          <div
            class="preview-close"
            role="button"
            tabindex="0"
            @click="closePreview"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <i class="i-carbon-close" />
          </div>

          <!-- 加载状态（叠在播放器上，避免 isLoading 挡住 <video> 永远无法 loadeddata） -->
          <div v-if="isLoading && !loadError" class="preview-loading preview-overlay">
            <i class="i-carbon-in-progress" />
            <span>视频加载中...</span>
          </div>

          <!-- 加载错误 -->
          <div v-if="loadError" class="preview-error">
            <i class="i-carbon-warning" />
            <span>视频加载失败</span>
          </div>

          <!-- 视频播放器 -->
          <video
            v-show="!loadError"
            ref="videoRef"
            :src="videoUrl"
            class="preview-video"
            controls
            playsinline
            @loadeddata="handleLoaded"
            @error="handleError"
            @play="handlePlayState"
            @pause="handlePlayState"
          />

          <!-- 下载按钮 -->
          <div
            class="preview-download"
            role="button"
            tabindex="0"
            @click="handleDownload"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <i class="i-carbon-download" />
            <span>下载视频</span>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.video-message {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 280px;
}

/* 视频缩略图 */
.video-thumbnail {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
  background: #1a1a1a;
}

.thumbnail-image {
  width: 100%;
  height: 100%;
}

.thumbnail-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.thumbnail-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.thumbnail-placeholder i {
  font-size: 48px;
  color: rgba(255, 255, 255, 0.8);
}

/* 播放按钮 */
.play-button {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}

.play-button i {
  font-size: 28px;
  color: #fff;
  margin-left: 4px;
}

.video-thumbnail:hover .play-button {
  background: rgba(0, 122, 255, 0.9);
  transform: translate(-50%, -50%) scale(1.1);
}

/* 时长标签 */
.duration-badge {
  position: absolute;
  bottom: 8px;
  right: 8px;
  padding: 2px 6px;
  background: rgba(0, 0, 0, 0.7);
  border-radius: 4px;
  font-size: 12px;
  color: #fff;
}

/* 视频信息 */
.video-info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 4px;
}

.video-name {
  font-size: 12px;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.video-size {
  font-size: 12px;
  color: var(--text-3);
  flex-shrink: 0;
}

/* 我的消息样式 */
.is-mine .video-name {
  color: rgba(255, 255, 255, 0.8);
}

.is-mine .video-size {
  color: rgba(255, 255, 255, 0.6);
}

/* 视频预览弹窗 */

.video-preview-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
}

.video-preview-content {
  position: relative;
  max-width: 90vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.preview-close {
  position: absolute;
  top: -40px;
  right: 0;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.2s;
}

.preview-close:hover {
  background: rgba(255, 255, 255, 0.2);
}

.preview-close i {
  font-size: 20px;
  color: #fff;
}

.preview-video {
  max-width: 100%;
  max-height: 80vh;
  border-radius: 8px;
  outline: none;
}

.preview-loading,
.preview-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  min-width: 200px;
  min-height: 150px;
  color: #fff;
}

.preview-overlay {
  position: absolute;
  inset: 0;
  z-index: 2;
  background: rgba(0, 0, 0, 0.45);
  border-radius: 8px;
}

.preview-loading i,
.preview-error i {
  font-size: 36px;
  color: #fff;
}

.preview-loading i {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.preview-download {
  margin-top: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 20px;
  cursor: pointer;
  transition: background 0.2s;
}

.preview-download:hover {
  background: rgba(255, 255, 255, 0.2);
}

.preview-download i {
  font-size: 18px;
  color: #fff;
}

.preview-download span {
  font-size: 14px;
  color: #fff;
}
</style>
