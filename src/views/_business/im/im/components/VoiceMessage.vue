<script setup lang="ts">
/**
 * FlowEngine IM 语音消息组件
 * 支持播放、波形显示、时长显示
 * @author chenweihua
 */
import { computed, onUnmounted, ref, watch } from 'vue';
import { resolveImStaticUrl } from '../utils/media-url';

interface Props {
  /** 语音文件 URL */
  url?: string;
  /** 语音文件 Blob */
  blob?: Blob;
  /** 语音时长（秒） */
  duration?: number;
  /** 是否为发送方（我发送的） */
  isMine?: boolean;
  /** 最大宽度 */
  maxWidth?: number;
}

const props = withDefaults(defineProps<Props>(), {
  url: '',
  blob: undefined,
  duration: 0,
  isMine: false,
  maxWidth: 200
});

const emit = defineEmits<{
  (e: 'play', url: string): void;
  (e: 'ended'): void;
}>();

// ========== 播放状态 ==========

/** 是否正在播放 */
const isPlaying = ref(false);

/** 当前播放的音频元素 */
const audioRef = ref<HTMLAudioElement | null>(null);

/** 音频源 URL */
const audioSrc = computed(() => {
  if (props.url) {
    return resolveImStaticUrl(props.url);
  }
  if (props.blob) {
    return URL.createObjectURL(props.blob);
  }
  return '';
});

/** 格式化时长显示 */
const durationText = computed(() => {
  const seconds = props.duration || 0;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins > 0) {
    return `${mins}'${secs.toString().padStart(2, '0')}"`;
  }
  return `${secs}"`;
});

// ========== 播放控制 ==========

/** 播放/暂停 */
function togglePlay() {
  if (!audioRef.value) return;

  if (isPlaying.value) {
    audioRef.value.pause();
    isPlaying.value = false;
  } else {
    // 暂停其他音频
    pauseAllAudio();
    audioRef.value.play();
    isPlaying.value = true;
    emit('play', audioSrc.value);
  }
}

/** 音频播放结束 */
function handleEnded() {
  isPlaying.value = false;
  emit('ended');
}

/** 音频播放出错 */
function handleError() {
  isPlaying.value = false;
  console.error('音频播放失败');
}

// ========== 全局音频管理 ==========

/** 暂停所有音频 */
function pauseAllAudio() {
  const audios = document.querySelectorAll('audio');
  audios.forEach(audio => {
    if (audio !== audioRef.value) {
      audio.pause();
    }
  });
}

// 监听其他音频播放事件
function handleGlobalAudioPlay(event: Event) {
  const target = event.target as HTMLAudioElement;
  if (target !== audioRef.value && isPlaying.value) {
    isPlaying.value = false;
  }
}

// ========== 波形绘制 ==========

const canvasRef = ref<HTMLCanvasElement | null>(null);

/** 绘制静态波形 */
function drawWaveform() {
  const canvas = canvasRef.value;
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const width = canvas.width;
  const height = canvas.height;
  const barCount = 20;
  const barWidth = 2;
  const gap = 2;

  ctx.clearRect(0, 0, width, height);

  // 生成静态波形数据
  const seed = props.duration + (props.isMine ? 1 : 0);
  for (let i = 0; i < barCount; i++) {
    // 使用伪随机数生成波形
    const pseudoRandom = Math.sin(seed * (i + 1) * 0.5) * 0.5 + 0.5;
    const barHeight = (0.3 + pseudoRandom * 0.7) * height * 0.8;
    const x = i * (barWidth + gap);
    const y = (height - barHeight) / 2;

    ctx.fillStyle = props.isMine ? 'rgba(255, 255, 255, 0.8)' : 'rgba(24, 144, 255, 0.8)';
    ctx.beginPath();
    ctx.roundRect(x, y, barWidth, barHeight, 1);
    ctx.fill();
  }
}

// ========== 清理 ==========

onUnmounted(() => {
  if (audioRef.value) {
    audioRef.value.pause();
    audioRef.value = null;
  }
});

// 监听 src 变化绘制波形
watch(
  audioSrc,
  () => {
    setTimeout(drawWaveform, 0);
  },
  { immediate: true }
);
</script>

<template>
  <div
    class="voice-message"
    :class="{ 'is-mine': isMine }"
    :style="{ maxWidth: `${maxWidth}px` }"
    role="button"
    tabindex="0"
    @click="togglePlay"
    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
  >
    <!-- 隐藏的音频元素 -->
    <audio ref="audioRef" :src="audioSrc" @ended="handleEnded" @error="handleError" />

    <!-- 波形画布 -->
    <canvas ref="canvasRef" class="waveform-canvas" width="80" height="28" />

    <!-- 时长显示 -->
    <span class="duration-text">{{ durationText }}</span>

    <!-- 播放按钮 -->
    <div class="play-btn">
      <svg v-if="!isPlaying" viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
        <path d="M8 5v14l11-7z" />
      </svg>
      <svg v-else viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
        <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
      </svg>
    </div>
  </div>
</template>

<style scoped>
.voice-message {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: #f3f3f3;
  border-radius: 8px;
  cursor: pointer;
  user-select: none;
  min-width: 120px;
  transition: background-color 0.2s;
}

.voice-message:hover {
  background: var(--hover-bg-color);
}

.voice-message.is-mine {
  background: rgba(255, 255, 255, 0.15);
  flex-direction: row;
}

.voice-message.is-mine:hover {
  background: rgba(255, 255, 255, 0.25);
}

.waveform-canvas {
  flex-shrink: 0;
}

.duration-text {
  font-size: 12px;
  color: var(--text-2);
  min-width: 32px;
  text-align: center;
}

.is-mine .duration-text {
  color: rgba(255, 255, 255, 0.9);
}

.play-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  background: rgb(var(--primary-color));
  border-radius: 50%;
  color: #fff;
  flex-shrink: 0;
  transition: transform 0.2s;
}

.voice-message:hover .play-btn {
  transform: scale(1.1);
}

.is-mine .play-btn {
  background: rgba(255, 255, 255, 0.3);
}
</style>
