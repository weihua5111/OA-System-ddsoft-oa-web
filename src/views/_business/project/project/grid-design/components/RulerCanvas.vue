<script setup lang="ts">
/**
 * Canvas 标尺组件
 * 水平/垂直刻度标尺，使用 Canvas 绘制
 */
import { ref, onMounted, onUnmounted, watch } from 'vue';

interface Props {
  /** 方向：horizontal | vertical */
  direction?: 'horizontal' | 'vertical';
  /** 标尺长度 */
  length?: number;
  /** 刻度间隔（像素） */
  scaleInterval?: number;
  /** 标尺尺寸 */
  rulerSize?: number;
}

const props = withDefaults(defineProps<Props>(), {
  direction: 'horizontal',
  length: 10000,
  scaleInterval: 5,
  rulerSize: 50
});

const emit = defineEmits<{
  (e: 'scale-click', position: number): void;
  (e: 'scale-hover', position: number | null): void;
}>();

/** Canvas 引用 */
const canvasRef = ref<HTMLCanvasElement | null>(null);

/** 绘制标尺 */
function drawRuler() {
  const canvas = canvasRef.value;
  if (!canvas) return;
  
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  
  const isHorizontal = props.direction === 'horizontal';
  const size = props.rulerSize;
  
  // 设置画布尺寸
  if (isHorizontal) {
    canvas.width = props.length;
    canvas.height = size;
  } else {
    canvas.width = size;
    canvas.height = props.length;
  }
  
  // 清空画布
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  // 绘制背景
  ctx.fillStyle = '#f6f6f6';
  if (isHorizontal) {
    ctx.fillRect(0, 0, canvas.width, size);
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(0, size - 1, canvas.width, 1);
  } else {
    ctx.fillRect(0, 0, size, canvas.height);
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(size - 1, 0, 1, canvas.height);
  }
  
  // 设置刻度样式
  ctx.strokeStyle = '#c4c4c5';
  ctx.fillStyle = '#99a0b5';
  ctx.font = '10px sans-serif';
  
  const totalScales = Math.floor(props.length / props.scaleInterval);
  
  for (let i = 0; i <= totalScales; i++) {
    const pos = i * props.scaleInterval;
    const isLong = i % 10 === 0;
    
    ctx.beginPath();
    
    if (isHorizontal) {
      const y = size;
      const tickHeight = isLong ? 30 : 15;
      ctx.moveTo(pos, y);
      ctx.lineTo(pos, y - tickHeight);
      ctx.stroke();
      
      if (isLong) {
        ctx.fillText(String(pos), pos - 8, 12);
      }
    } else {
      const x = size;
      const tickWidth = isLong ? 30 : 15;
      ctx.moveTo(x, pos);
      ctx.lineTo(x - tickWidth, pos);
      ctx.stroke();
      
      if (isLong) {
        ctx.save();
        ctx.translate(10, pos + 4);
        ctx.fillText(String(pos), 0, 0);
        ctx.restore();
      }
    }
  }
}

/** 处理鼠标移动 */
function handleMouseMove(event: MouseEvent) {
  const canvas = canvasRef.value;
  if (!canvas) return;
  
  const rect = canvas.getBoundingClientRect();
  let position: number;
  
  if (props.direction === 'horizontal') {
    position = event.clientX - rect.left;
  } else {
    position = event.clientY - rect.top;
  }
  
  emit('scale-hover', position);
}

/** 处理鼠标离开 */
function handleMouseLeave() {
  emit('scale-hover', null);
}

/** 处理点击 */
function handleClick(event: MouseEvent) {
  const canvas = canvasRef.value;
  if (!canvas) return;
  
  const rect = canvas.getBoundingClientRect();
  let position: number;
  
  if (props.direction === 'horizontal') {
    position = event.clientX - rect.left;
  } else {
    position = event.clientY - rect.top;
  }
  
  emit('scale-click', position);
}

/** 监听尺寸变化 */
let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  drawRuler();
  
  resizeObserver = new ResizeObserver(() => {
    drawRuler();
  });
  
  if (canvasRef.value?.parentElement) {
    resizeObserver.observe(canvasRef.value.parentElement);
  }
});

onUnmounted(() => {
  resizeObserver?.disconnect();
});

watch(() => [props.length, props.scaleInterval, props.rulerSize], () => {
  drawRuler();
});
</script>

<template>
  <div 
    class="ruler-canvas"
    :class="{ 'is-horizontal': direction === 'horizontal', 'is-vertical': direction === 'vertical' }"
  >
    <canvas
      ref="canvasRef"
      @mousemove="handleMouseMove"
      @mouseleave="handleMouseLeave"
      @click="handleClick"
    />
  </div>
</template>

<style scoped>
.ruler-canvas {
  position: relative;
  background: #f6f6f6;
}

.ruler-canvas.is-horizontal {
  width: 100%;
  height: 50px;
}

.ruler-canvas.is-vertical {
  width: 50px;
  height: 100%;
}

.ruler-canvas canvas {
  display: block;
  pointer-events: auto;
  cursor: crosshair;
}
</style>
