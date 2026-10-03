<script setup lang="ts">
/**
 * 企业微信 - 视频培训库独立路由页面
 * 路由：/wecom/training（constant route，layout.blank）
 * 进入方式：
 *   1) SPA 内：wecom-services.vue 的「查看更多」 → router.push('/wecom/training')
 *   2) 新窗口：window.open('/wecom/training')，layout.blank 渲染空白外壳，
 *      与 /wecom 主页体验一致：不带系统导航框架，只有自己的内容。
 */
import WecomTraining from '@/views/wecom/components/wecom-training.vue';
</script>

<template>
  <div class="wecom-training-page">
    <WecomTraining />
  </div>
</template>

<style scoped>
.wecom-training-page {
  width: 100%;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.wecom-training-page > :deep(.video-library) {
  flex: 1;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  margin: 16px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
  overflow: hidden;
}
</style>
