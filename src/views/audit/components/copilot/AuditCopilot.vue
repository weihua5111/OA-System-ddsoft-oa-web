<!--
  20261227-chenweihua：审计 Copilot 独立抽屉壳。
  - 已登录 /audit 页面：统一悬浮入口 → IM 浮层 → 首位「AI 助手」内嵌 AuditCopilotPanel（界面与审计 Copilot 一致，同时可用 IM）；
  - 匿名演示 /audit 页面：仍由全局悬浮入口通过 floatingProvider 直接打开本抽屉。
  - 面板主体与逻辑已抽到 AuditCopilotPanel.vue，两处复用同一实现，避免双份维护。
-->
<script setup lang="ts">
import { NDrawer, NDrawerContent } from 'naive-ui';
import AuditCopilotPanel from './AuditCopilotPanel.vue';
import { copilotUi } from './copilot-ui';

defineOptions({ name: 'AuditCopilot' });
</script>

<template>
  <NDrawer v-model:show="copilotUi.open" :width="440" placement="right" :z-index="2000">
    <NDrawerContent closable :native-scrollbar="false" class="cp-drawer">
      <AuditCopilotPanel :active="copilotUi.open" />
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.cp-drawer :deep(.n-drawer-body-content-wrapper) {
  padding: 0;
}
</style>
