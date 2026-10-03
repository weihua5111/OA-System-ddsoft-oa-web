<!---->
<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';

const props = defineProps<{
  images: string[];
  initialIndex?: number;
}>();

const dialogRef = ref<HTMLDialogElement | null>(null);
const currentIndex = ref(props.initialIndex ?? 0);
const total = ref(props.images.length);
const currentSrc = ref(props.images[currentIndex.value] ?? '');

// 切换时的值：
const scale = ref(1); // 缩放系数，范围 [0.1, 5]
const flipX = ref(false); // 水平翻转
const flipY = ref(false); // 垂直翻转

// 异步外部传入 images
watch(
  () => props.images,
  imgs => {
    total.value = imgs.length;
    if (currentIndex.value >= imgs.length) currentIndex.value = 0;
    currentSrc.value = imgs[currentIndex.value] ?? '';
    resetTransform();
  }
);

// 切换图片时重置变量状态
const resetOnSwitch = () => {
  scale.value = 1;
  flipX.value = false;
  flipY.value = false;
};

// CSS transform 字符串
const imgTransform = computed(
  () => `transform: scaleX(${flipX.value ? -1 : 1}) scaleY(${flipY.value ? -1 : 1}) scale(${scale.value});`
);

// 操作方法
const zoomIn = () => {
  scale.value = Math.min(5, Number.parseFloat((scale.value + 0.2).toFixed(2)));
};
const zoomOut = () => {
  scale.value = Math.max(0.1, Number.parseFloat((scale.value - 0.2).toFixed(2)));
};
const toggleFlipX = () => {
  flipX.value = !flipX.value;
};
const toggleFlipY = () => {
  flipY.value = !flipY.value;
};
const resetTransform = () => {
  scale.value = 1;
  flipX.value = false;
  flipY.value = false;
};

// 滚轮缩放（放大缩小）
const onWheel = (e: WheelEvent) => {
  if (e.deltaY < 0) zoomIn();
  else zoomOut();
};

// 外部通过 ref.open(index) 触发
const open = (index = 0) => {
  currentIndex.value = Math.min(index, total.value - 1);
  currentSrc.value = props.images[currentIndex.value] ?? '';
  resetTransform();
  nextTick(() => dialogRef.value?.showModal());
};

const closeViewer = () => {
  dialogRef.value?.close();
};

const prev = () => {
  currentIndex.value = (currentIndex.value - 1 + total.value) % total.value;
  currentSrc.value = props.images[currentIndex.value] ?? '';
  resetOnSwitch();
};

const next = () => {
  currentIndex.value = (currentIndex.value + 1) % total.value;
  currentSrc.value = props.images[currentIndex.value] ?? '';
  resetOnSwitch();
};

// 键盘快捷键
const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') closeViewer();
  if (e.key === 'ArrowLeft') prev();
  if (e.key === 'ArrowRight') next();
  if (e.key === '+' || e.key === '=') zoomIn();
  if (e.key === '-') zoomOut();
};

const formatPercent = (value: number) => {
  return Math.round(value * 100);
};

defineExpose({ open, closeViewer });
</script>

<template>
  <dialog ref="dialogRef" class="utd-img-viewer" @click.self="closeViewer" @keydown="onKeydown">
    <div class="utd-iv-inner" @click.stop>
      <!-- 工具栏：关闭 -->
      <button class="utd-iv-close" aria-label="关闭" @click="closeViewer">×</button>

      <!-- 工具栏：缩放 + 旋转固定在图片上方居中：-->
      <div class="utd-iv-toolbar">
        <button class="utd-iv-btn" title="缩小 (-)" @click="zoomOut">−</button>
        <span class="utd-iv-scale-label">{{ formatPercent(scale) }}%</span>
        <button class="utd-iv-btn" title="放大 (+)" @click="zoomIn">+</button>
        <div class="utd-iv-divider" />
        <!-- 翻转/镜像统一为横屏。SVG滤镜与缩放 和 灰度偏移。Unicode 字符？？？-->
        <button class="utd-iv-btn utd-iv-btn-icon" title="水平翻转" :class="{ active: flipX }" @click="toggleFlipX">
          <svg
            class="utd-iv-svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M8 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h3" />
            <path d="M16 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3" />
            <path d="M12 20v-4M12 8V4" />
          </svg>
        </button>
        <button class="utd-iv-btn utd-iv-btn-icon" title="垂直翻转" :class="{ active: flipY }" @click="toggleFlipY">
          <svg
            class="utd-iv-svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7" />
            <path d="M13 20h7a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-7" />
            <path d="M12 4v16" />
          </svg>
        </button>
        <div class="utd-iv-divider" />
        <button class="utd-iv-btn utd-iv-btn-icon" title="重置" @click="resetTransform">
          <svg
            class="utd-iv-svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
        </button>
      </div>

      <!-- 图片 -->
      <img class="utd-iv-img" :src="currentSrc" alt="" :style="imgTransform" @wheel.prevent="onWheel" />

      <!-- 左右切换 -->
      <button v-if="total > 1" class="utd-iv-prev" aria-label="上一张" @click="prev">‹</button>
      <button v-if="total > 1" class="utd-iv-next" aria-label="下一张" @click="next">›</button>
    </div>
    <!-- 页码 -->
    <div v-if="total > 1" class="utd-iv-counter">{{ currentIndex + 1 }} / {{ total }}</div>
  </dialog>
</template>

<style scoped>
/* 背景 */
.utd-img-viewer::backdrop {
  background: rgba(0, 0, 0, 0.88);
  backdrop-filter: blur(3px);
}

.utd-img-viewer {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: 100%;
  max-height: 100%;
  margin: 0;
  padding: 0;
  border: none;
  background: transparent;
  z-index: 9999;
}

.utd-iv-inner {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 图片最大尺寸由 CSS 决定，在 scale 基础上再加 */
.utd-iv-img {
  max-width: calc(100vw - 140px);
  max-height: calc(100vh - 80px);
  object-fit: contain;
  border-radius: 4px;
  box-shadow: 0 8px 40px rgba(0, 0, 0, 0.6);
  cursor: grab;
  transform-origin: center center;
  user-select: none;
}

/* 工具栏：固定在图片正上方 */
.utd-iv-toolbar {
  position: fixed;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  background: rgba(20, 20, 20, 0.7);
  backdrop-filter: blur(8px);
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  z-index: 10;
  user-select: none;
}

.utd-iv-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.8);
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    background 0.12s,
    color 0.12s;
}

/* 边框按钮与 SVG 尺寸统一，避免图标与按钮排版 */
.utd-iv-btn-icon {
  font-size: 0;
}
.utd-iv-svg {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  display: block;
}
.utd-iv-btn:hover {
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
}
.utd-iv-btn.active {
  background: rgba(64, 158, 255, 0.35);
  color: #409eff;
}

.utd-iv-scale-label {
  color: rgba(255, 255, 255, 0.75);
  font-size: 13px;
  font-family: -apple-system, sans-serif;
  min-width: 42px;
  text-align: center;
  line-height: 1;
}

.utd-iv-divider {
  width: 1px;
  height: 20px;
  background: rgba(255, 255, 255, 0.15);
  margin: 0 2px;
}

/* 关闭按钮 */
.utd-iv-close {
  position: fixed;
  top: 20px;
  right: 28px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(20, 20, 20, 0.6);
  backdrop-filter: blur(4px);
  color: rgba(255, 255, 255, 0.8);
  font-size: 18px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s;
  z-index: 10;
}
.utd-iv-close:hover {
  background: rgba(255, 255, 255, 0.18);
}

/* 左右切换按钮 */
.utd-iv-prev,
.utd-iv-next {
  position: fixed;
  top: 50%;
  transform: translateY(-50%);
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(20, 20, 20, 0.6);
  backdrop-filter: blur(4px);
  color: rgba(255, 255, 255, 0.8);
  font-size: 28px;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s;
  z-index: 10;
}
.utd-iv-prev {
  left: 20px;
}
.utd-iv-next {
  right: 20px;
}
.utd-iv-prev:hover,
.utd-iv-next:hover {
  background: rgba(255, 255, 255, 0.18);
}

/* 页码 */
.utd-iv-counter {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  color: rgba(255, 255, 255, 0.6);
  font-size: 14px;
  font-family: -apple-system, sans-serif;
  pointer-events: none;
}
</style>
