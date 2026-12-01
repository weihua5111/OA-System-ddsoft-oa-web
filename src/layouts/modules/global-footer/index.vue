<script setup lang="ts">
// 20261201-【已停用】全局页脚不再挂载：它原本只放一个「技术支持」，对日常使用是打扰，
// 按需求移除。base-layout 已去掉 footer 插槽并固定 footer-visible=false，
// theme/settings.ts 的 footer.visible 默认改为 false，主题抽屉里的「页脚设置」一并下线。
//
// 许可不受影响：LICENSE 第 2.2 条要求的两处标识是「登录页页脚」与「登录后右上角
// 用户头像下拉菜单」，本组件从未在其中，故移除不触及许可条件。
//
// 如需恢复页脚：在 base-layout 重新 import 本组件、加回 #footer 插槽并把
// :footer-visible 改回 themeStore.footer.visible 即可。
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
