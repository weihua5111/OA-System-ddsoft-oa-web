<script setup lang="ts">
// 20261123-页脚「技术支持」改为点击弹框：复用登录页同一个共用弹框模块，
// 内容（源码仓库/著作权说明/许可文件/支持邮箱）与登录页完全一致
import { openTechSupportDialog } from '@/views/_common/svc-login-settings/tech-support-dialog';

defineOptions({
  name: 'GlobalFooter'
});
</script>

<template>
  <DarkModeContainer class="h-full flex items-center justify-center">
    <!-- 20261123-原先是跳外链的 <a>，按需求改为点击弹出「技术支持」弹框（与登录页一致） -->
    <!-- 20261126-chenweihua：按需求只保留「技术支持」四个字（许可要求保留的正是该字样，弹框与链接不变） -->
    <span class="cursor-pointer" @click="openTechSupportDialog()">技术支持</span>
  </DarkModeContainer>
</template>

<style scoped></style>
