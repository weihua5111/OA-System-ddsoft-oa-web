<script setup lang="ts">
/**
 * 20261229-chenweihua：AI 工作台「智能对话」工作区（由原 /workai 独立页面整合而来）
 *
 * 仅保留原 WorkAi 独有的会话列表 + 流式对话 + 模型/技能/模板带入能力；
 * 工作台概览与用量已合并到 /ai/dashboard 页面，助理/自动化/模板管理统一走 /ai 对应页面。
 * 企业微信工作台 tab 同样复用本组件，不再保留独立的 /workai 页面外壳。
 */
import './chat-workspace.scss';

import { ref } from 'vue';
import { addCollection } from '@iconify/vue';
import ionIcons from '@iconify-json/ion/icons.json';
import ChatMain from './ChatMain.vue';
import ChatSidebar from './ChatSidebar.vue';
import { provideChatStore } from './use-chat-store';

// 直接注册本地 @iconify-json/ion 图标集，避免离线/代理未配置时图标空白
addCollection(ionIcons as never);

defineOptions({
  name: 'AiDashboardChatWorkspace'
});

/** 左侧会话栏是否收起 */
const sidebarCollapsed = ref(false);

provideChatStore();
</script>

<template>
  <div class="workbuddy-page" :class="{ 'is-sidebar-collapsed': sidebarCollapsed }">
    <ChatSidebar v-model:collapsed="sidebarCollapsed" />
    <ChatMain />
  </div>
</template>
