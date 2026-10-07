<!--
  2026-10-06 chenweihua
  PageConfigBlock — 页面组件设置块
  对齐 design/editor PageConfig.vue：URL 输入
  用 studio 原生控件极简实现，字段平铺写入 config.url
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

// eslint-disable-next-line vue/no-setup-props-reactivity-loss -- 配置面板初始快照，后续通过 watch 同步 props 变更
const url = ref((props.config as { url?: string }).url ?? '');

watch(
  () => (props.config as { url?: string }).url,
  val => {
    if (url.value !== (val ?? '')) url.value = val ?? '';
  }
);

function onChange(val: string) {
  url.value = val;
  emit('commit', { url: val });
}
</script>

<template>
  <div class="bcfg-field">
    <label class="bcfg-label">页面 URL</label>
    <input
      type="text"
      class="bcfg-input"
      :value="url"
      placeholder="如: https://www.example.com"
      @input="onChange(($event.target as HTMLInputElement).value)"
    />
    <p class="bcfg-hint">配置后页面组件以 iframe 方式嵌入该地址</p>
  </div>
</template>

<style scoped></style>
