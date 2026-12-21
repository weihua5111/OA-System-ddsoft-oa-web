<script setup lang="ts">
// 20261220-chenweihua：标签二维码渲染（复用既有 beautify-qrcode，不新增依赖）。
// 依赖：beautify-qrcode（src/typings/third-party.d.ts 已声明）。被依赖：DetailLabels.vue。
// 约束：二维码固定黑码白底（保证任何主题下可被扫码识别）。
import { computed } from 'vue';
import { encodeData, rendererRect } from 'beautify-qrcode';

const props = withDefaults(defineProps<{ text: string; size?: number }>(), { size: 160 });

defineOptions({ name: 'DetailQrCode' });

const dataUrl = computed(() => {
  if (!props.text) return '';
  try {
    const svg = rendererRect(
      encodeData({ text: props.text, width: 220, height: 220, correctLevel: 0, isSpace: false })
    );
    return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
  } catch {
    return '';
  }
});
</script>

<template>
  <div class="detail-qr" :style="{ width: `${size}px`, height: `${size}px` }">
    <img v-if="dataUrl" :src="dataUrl" alt="资产标签二维码" draggable="false" />
    <span v-else class="detail-qr-fallback">二维码生成失败</span>
  </div>
</template>

<style scoped>
.detail-qr {
  display: grid;
  place-items: center;
  padding: 8px;
  box-sizing: border-box;
  /* 二维码必须白底黑码才能被扫码识别，不随明暗主题变化 */
  background: rgb(255 255 255);
  border-radius: 6px;
}

.detail-qr img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.detail-qr-fallback {
  font-size: 12px;
  color: rgb(120 120 120);
}
</style>
