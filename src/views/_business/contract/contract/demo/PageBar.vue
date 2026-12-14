<script setup lang="ts">
/**
 * 合同模块演示页通用页头（薄封装）
 *
 * 20261204-chenweihua：早期 4 个演示页用本组件，后续迁入的页面直接用
 * components/page-header.vue。这里转调 PageHeader，保证两条路径视觉完全一致，
 * 也避免已有页面为了换组件再改一遍模板。
 */
import PageHeader from './components/page-header.vue';

defineProps<{
  title: string;
  subtitle?: string;
  kicker?: string;
}>();
</script>

<template>
  <PageHeader :title="title" :subtitle="subtitle" :kicker="kicker" :refresh="false">
    <slot />
  </PageHeader>
</template>
