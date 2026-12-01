<script setup lang="ts">
// 20261201-全局页脚默认关闭（不是删掉）：它只放一个「技术支持」，对日常使用是打扰，
// 所以 theme/settings.ts 把 footer.visible 默认设为 false，用户可在主题抽屉「页脚设置」里打开。
//
// 许可不受影响：LICENSE 第 2.2 条要求的两处标识是「登录页页脚」与「登录后右上角
// 用户头像下拉菜单」，本组件从未在其中，故默认不显示不触及许可条件。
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
