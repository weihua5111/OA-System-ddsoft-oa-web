<script setup lang="ts">
/**
 * FlowEngine IM 设置页面（路径 /im/settings）
 * 20260819-功能已迁移到基础设置页(/svc/basic)的【IM设置】菜单，由公共组件 im-settings.vue 单源维护；
 * 本页保留路由兼容，直接渲染同一组件，二者功能一致。
 */
import ImSettings from '@/views/_common/basic-settings/components/im-settings.vue';
</script>

<template>
  <div class="im-settings-page">
    <ImSettings />
  </div>
</template>

<style scoped>
.im-settings-page {
  padding: 24px;
  background: #f5f7fa;
  min-height: 100vh;
  box-sizing: border-box;
}
</style>