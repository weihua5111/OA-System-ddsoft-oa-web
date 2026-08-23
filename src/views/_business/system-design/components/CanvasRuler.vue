/**
 * Canvas标尺组件
 * 用于页面设计器中的水平和垂直标尺绘制
 */
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';

defineOptions({ name: 'CanvasRuler' });

interface Props {
  /** 方向：horizontal-水平，vertical-垂直 */
  direction?: 'horizontal' | 'vertical';
  /** 标尺尺寸 */
  size?: number;
  /** 刻度间隔（像素） */
  scale?: number;
  /** 起始值 */
  startValue?: number;
  /** 当前滚动位置 */
  scrollOffset?: number;
  /** 缩放比例 */
  zoom?: number;
  /** 标尺颜色 */
  color?: string;
  /** 刻度颜色 */
  tickColor?: string;
  /** 文字颜色 */
  textColor?: string;
}

const props = withDefaults(defineProps<Props>(), {
  direction: 'horizontal',
  size: 24,
  scale: 10,
  startValue: 0,
  scrollOffset: 0,
  zoom: 1,
  color: '#f5f5f5',
  tickColor: '#d9d9d9',
  textColor: '#666'
});

const canvasRef = ref<HTMLCanvasElement | null>(null);
const containerRef = ref<HTMLDivElement | null>(null);

// 计算后的尺寸
const canvasSize = computed(() => {
  const baseSize = props.direction === 'horizontal' ? 1440 : 900;
  return Math.max(baseSize, window.innerWidth);
});

// 绘制标尺
function drawRuler() {
  const canvas = canvasRef.value;
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const width = canvas.width;
  const height = canvas.height;

  // 清空画布
  ctx.clearRect(0, 0, width, height);

  // 绘制背景
  ctx.fillStyle = props.color;
  ctx.fillRect(0, 0, width, height);

  // 设置文字样式
  ctx.fillStyle = props.textColor;
  ctx.font = `${10 * dpr}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (props.direction === 'horizontal') {
    // 水平标尺
    const effectiveScale = props.scale * props.zoom;
    const startX = -(props.scrollOffset % effectiveScale);

    for (let x = startX; x < width; x += effectiveScale) {
      const value = Math.floor((props.scrollOffset + x) / effectiveScale) * props.scale + props.startValue;

      // 绘制主刻度
      ctx.strokeStyle = props.tickColor;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height * 0.6);
      ctx.stroke();

      // 绘制次刻度
      for (let i = 1; i < 5; i++) {
        const subX = x + (effectiveScale / 5) * i;
        if (subX < width) {
          ctx.beginPath();
          ctx.moveTo(subX, 0);
          ctx.lineTo(subX, height * 0.3);
          ctx.stroke();
        }
      }

      // 绘制刻度值
      if (value >= 0 && value % (props.scale * 5) === 0) {
        ctx.fillText(String(value), x, height * 0.85);
      }
    }

    // 绘制边框
    ctx.strokeStyle = props.tickColor;
    ctx.beginPath();
    ctx.moveTo(0, height - 0.5);
    ctx.lineTo(width, height - 0.5);
    ctx.stroke();
  } else {
    // 垂直标尺
    const effectiveScale = props.scale * props.zoom;
    const startY = -(props.scrollOffset % effectiveScale);

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let y = startY; y < height; y += effectiveScale) {
      const value = Math.floor((props.scrollOffset + y) / effectiveScale) * props.scale + props.startValue;

      // 绘制主刻度
      ctx.strokeStyle = props.tickColor;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width * 0.6, y);
      ctx.stroke();

      // 绘制次刻度
      for (let i = 1; i < 5; i++) {
        const subY = y + (effectiveScale / 5) * i;
        if (subY < height) {
          ctx.beginPath();
          ctx.moveTo(0, subY);
          ctx.lineTo(width * 0.3, subY);
          ctx.stroke();
        }
      }

      // 绘制刻度值
      if (value >= 0 && value % (props.scale * 5) === 0) {
        ctx.save();
        ctx.translate(width * 0.85, y);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText(String(value), 0, 0);
        ctx.restore();
      }
    }

    // 绘制边框
    ctx.strokeStyle = props.tickColor;
    ctx.beginPath();
    ctx.moveTo(width - 0.5, 0);
    ctx.lineTo(width - 0.5, height);
    ctx.stroke();
  }
}

// 初始化画布尺寸
function initCanvasSize() {
  const canvas = canvasRef.value;
  if (!canvas) return;

  const dpr = window.devicePixelRatio || 1;

  if (props.direction === 'horizontal') {
    canvas.width = canvasSize.value * dpr;
    canvas.height = props.size * dpr;
    canvas.style.width = `${canvasSize.value}px`;
    canvas.style.height = `${props.size}px`;
  } else {
    canvas.width = props.size * dpr;
    canvas.height = canvasSize.value * dpr;
    canvas.style.width = `${props.size}px`;
    canvas.style.height = `${canvasSize.value}px`;
  }
}

// 处理窗口大小变化
function handleResize() {
  initCanvasSize();
  drawRuler();
}

// 监听属性变化
watch(
  () => [props.scrollOffset, props.zoom, props.scale, props.startValue],
  () => {
    drawRuler();
  },
  { deep: true }
);

// 生命周期
onMounted(() => {
  initCanvasSize();
  drawRuler();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
});

defineExpose({
  /** 重新绘制标尺 */
  redraw: drawRuler
});
</script>

<template>
  <div
    ref="containerRef"
    class="canvas-ruler"
    :class="direction"
  >
    <canvas ref="canvasRef" />
  </div>
</template>

<style scoped lang="scss">
.canvas-ruler {
  position: relative;
  overflow: hidden;

  &.horizontal {
    width: 100%;
    height: v-bind('`${size}px`');
  }

  &.vertical {
    width: v-bind('`${size}px`');
    height: 100%;
  }

  canvas {
    display: block;
  }
}
</style>
