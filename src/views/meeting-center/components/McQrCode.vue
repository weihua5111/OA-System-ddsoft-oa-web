<script setup lang="ts">
// 20261218-chenweihua：二维码渲染（签到二维码等）。复用项目既有 beautify-qrcode，不新增依赖。
// 依赖：beautify-qrcode（src/typings/third-party.d.ts 已声明）。被依赖：execute.vue 签到二维码弹层。
// 约束：二维码固定黑码白底（保证任何主题下可被扫码识别），外层留白由组件自身负责。
import { computed } from 'vue';
import { encodeData, rendererRect } from 'beautify-qrcode';

const props = withDefaults(defineProps<{ text: string; size?: number }>(), { size: 200 });

defineOptions({ name: 'McQrCode' });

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
  <div class="mc-qr" :style="{ width: `${size}px`, height: `${size}px` }">
    <img v-if="dataUrl" :src="dataUrl" alt="签到二维码" draggable="false" />
    <span v-else class="mc-qr-fallback">二维码生成失败</span>
  </div>
</template>

<style scoped>
.mc-qr {
  display: grid;
  place-items: center;
  padding: 10px;
  box-sizing: border-box;
  /* 二维码必须白底黑码才能被扫码识别，不随明暗主题变化 */
  background: rgb(255 255 255);
  border-radius: 10px;
  box-shadow: 0 0 0 1px rgb(var(--base-text-color) / 0.08);
}
.mc-qr img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.mc-qr-fallback {
  font-size: 12px;
  color: rgb(120 120 120);
}
</style>
