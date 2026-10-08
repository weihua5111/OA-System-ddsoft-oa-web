<!--
  2026-10-08 chenweihua
  PageConfigBlock — 页面 URL 配置
  对齐 design/editor PageConfig.vue：URL 输入，改用 Naive UI NInput，行式布局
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
  <div class="config-row">
    <span class="config-label">URL：</span>
    <NInput
      v-model:value="url"
      placeholder="请输入URL (如:https://www.example.com)"
      class="flex-1"
      clearable
      @update:value="onChange"
    />
  </div>
</template>

<style scoped></style>
