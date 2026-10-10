<script setup lang="ts">
/**
 * OKR 模块落地页
 * 20261010-chenweihua:customRoutes 里 /okr 已 redirect 到 /okr/dashboard，
 * 本文件只是 elegant-router 视图扫描的兜底入口，直接给出跳转而不是渲染空白页。
 */
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';

const router = useRouter();

onMounted(() => {
  router.replace('/okr/dashboard');
});
</script>

<template>
  <div class="okr-entry">
    <NSpin description="正在进入 OKR 总览看板…" />
  </div>
</template>

<style scoped>
.okr-entry {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 240px;
}
</style>
