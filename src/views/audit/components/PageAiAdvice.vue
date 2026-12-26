<script setup lang="ts">
// 20261225-chenweihua：页面级 AI 解读轻量包装。
// 各一级菜单分组代表页只需挂载 <PageAiAdvice page-key="nav/path" />；
// 预设集中在 demo/ext/copilot-global.ts 的 PAGE_ADVICE，未配置的页面不渲染，避免空占位。
// 底层复用既有 AiAdvice.vue（建议态只读，采纳仅写人工备注，不改业务字段）。
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { PAGE_ADVICE } from '../demo/ext/copilot-global';
import AiAdvice from './AiAdvice.vue';

const props = defineProps<{
  /** nav.ts 中去掉 /audit/ 前缀的路径；不传时按当前路由推导 */
  pageKey?: string;
}>();

const route = useRoute();
const key = computed(() => {
  if (props.pageKey) return props.pageKey;
  return (route.path || '').replace(/^\/audit\//, '');
});
const advice = computed(() => PAGE_ADVICE[key.value] || null);
</script>

<template>
  <!-- 演示态使用 PAGE_ADVICE 预设；后台数据态由 AiAdvice 携带页面实际接口数据调用模型生成 -->
  <AiAdvice v-if="advice" :advice="advice" :page-key="key" />
</template>
