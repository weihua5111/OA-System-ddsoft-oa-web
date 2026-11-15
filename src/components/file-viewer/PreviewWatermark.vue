<script setup lang="ts">
/**
 * 20261115-chenweihua：P2-02 预览动态水印。
 * 在文件预览上叠加「当前用户 + 日期」平铺水印，用于泄露溯源（威慑+溯源，非防截屏）。
 * canvas 生成单块水印 → dataURL 作为重复背景，pointer-events:none 不影响预览交互。
 * 仅前端叠加；服务端 PDF 盖章为后续增强（清单 P2-02 已注明）。
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useAuthStore } from '@/store/modules/auth';

const props = withDefaults(defineProps<{ text?: string }>(), { text: '' });

const authStore = useAuthStore();
const watermarkUrl = ref('');
let timer: ReturnType<typeof setInterval> | null = null;

const watermarkText = computed(() => {
  if (props.text) return props.text;
  const user = (authStore.userInfo as any)?.user;
  const name = user?.nickName || user?.userName || user?.userId || 'user';
  const date = new Date().toISOString().slice(0, 10);
  return `${name} ${date}`;
});

function renderWatermark() {
  const canvas = document.createElement('canvas');
  const size = 260;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, size, size);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = 'rgba(120, 120, 120, 0.16)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(size / 2, size / 2);
  ctx.rotate((-25 * Math.PI) / 180);
  ctx.fillText(watermarkText.value, 0, 0);
  watermarkUrl.value = canvas.toDataURL('image/png');
}

onMounted(() => {
  renderWatermark();
  // 跨天/跨用户时刷新水印文本（低频，60s 足够）
  timer = setInterval(renderWatermark, 60000);
});
onUnmounted(() => {
  if (timer) clearInterval(timer);
});
</script>

<template>
  <div class="preview-watermark" :style="{ backgroundImage: `url(${watermarkUrl})` }" aria-hidden="true" />
</template>

<style scoped>
.preview-watermark {
  position: absolute;
  inset: 0;
  z-index: 30;
  pointer-events: none;
  background-repeat: repeat;
}
</style>
