<script setup lang="ts">
/**
 * 20261229-chenweihua：AI 工作台（整合原 /workai 独立页面）
 *
 * 结构：
 * - 工作台概览：管理员看运营总览 + 用量统计，普通员工看个人工作台
 * - 智能对话：原 WorkAi 的会话/流式对话/模型/技能/常用模板，统一收口到本页
 * 去重：原 WorkAi 的助理/自动化/模板管理入口已移除，分别由 /ai/assistant、/ai/automation、/ai/team-space 承载。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth } from '@/hooks/business/auth';
import { AI_PERMS } from '../perms';
import { useAiPageBridge } from '../embed/pageBridge';
import AiDashboardHome from './AiDashboardHome.vue';
import UsagePanel from './UsagePanel.vue';
import ChatWorkspace from './chat/ChatWorkspace.vue';

defineOptions({ name: 'AiDashboardPage' });

type DashboardTab = 'overview' | 'chat';

const route = useRoute();
const router = useRouter();
const { hasAuth } = useAuth();

/** 仅管理员展示用量统计，普通员工展示个人工作台 */
const isAdmin = computed(() => hasAuth(AI_PERMS.overviewList.code));

/** 默认展示工作台概览；支持 /ai/dashboard?tab=chat 直达智能对话 */
const activeTab = ref<DashboardTab>(route.query.tab === 'chat' ? 'chat' : 'overview');
/** 对话组件懒挂载：首次切到智能对话时再加载，之后用 v-show 保留会话状态 */
const chatMounted = ref(activeTab.value === 'chat');
watch(activeTab, tab => {
  if (tab === 'chat') chatMounted.value = true;
});
// 支持从外部导航到 /ai/dashboard?tab=chat 时同步切换页签
watch(
  () => route.query.tab,
  tab => {
    activeTab.value = tab === 'chat' ? 'chat' : 'overview';
  }
);

/** 打开 /ai 下已去重的对应页面 */
function openPage(path: string): void {
  router.push(path);
}

/** 概览页「打开智能助手 / 开始对话」统一切到本页智能对话 */
function startChat(): void {
  activeTab.value = 'chat';
}

useAiPageBridge({
  context: () => ({
    page: '运营概览',
    routePath: '/ai/dashboard',
    canOpenAssistant: hasAuth(AI_PERMS.assistantList.code),
    activeTab: activeTab.value
  }),
  actions: [
    {
      code: 'dashboard.open_assistant',
      name: '打开智能对话',
      description: '切换到 AI 工作台「智能对话」页签，参数：{}',
      confirmText: '确认打开智能对话？',
      run: () => {
        startChat();
        return '已切换到智能对话';
      }
    },
    {
      code: 'dashboard.open_page',
      name: '打开智能功能页',
      description: '跳转到智能助手/自动化/模板中心，参数：{"page":"assistant|automation|team-space"}',
      run: args => {
        const map: Record<string, string> = {
          assistant: '/ai/assistant',
          automation: '/ai/automation',
          'team-space': '/ai/team-space'
        };
        const path = map[String(args.page || '')];
        if (!path) throw new Error('page 仅支持 assistant / automation / team-space');
        openPage(path);
        return '已打开对应页面';
      }
    }
  ]
});
</script>

<template>
  <div class="ai-page dashboard-page">
    <!-- 20261229-chenweihua：页签通过插槽渲染进 AiDashboardHome 的 header 同一行；对话页签下保留 header、隐藏概览主体 -->
    <AiDashboardHome
      mode="auto"
      class="dashboard-home"
      :class="{ 'is-chat': activeTab === 'chat' }"
      @start-chat="startChat"
    >
      <template #tabs>
        <div class="dashboard-tabs" role="tablist" aria-label="AI 工作台视图">
          <button
            type="button"
            role="tab"
            class="dashboard-tab"
            :class="{ 'is-active': activeTab === 'overview' }"
            :aria-selected="activeTab === 'overview'"
            @click="activeTab = 'overview'"
          >
            工作台概览
          </button>
          <button
            type="button"
            role="tab"
            class="dashboard-tab"
            :class="{ 'is-active': activeTab === 'chat' }"
            :aria-selected="activeTab === 'chat'"
            @click="activeTab = 'chat'"
          >
            智能对话
          </button>
        </div>
      </template>
    </AiDashboardHome>

    <UsagePanel v-if="isAdmin" v-show="activeTab === 'overview'" />

    <div v-if="chatMounted" v-show="activeTab === 'chat'" class="dashboard-chat">
      <ChatWorkspace />
    </div>
  </div>
</template>

<style scoped>
.ai-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
}
.dashboard-tabs {
  display: inline-flex;
  flex: 0 0 auto;
  gap: 4px;
  padding: 3px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid rgb(var(--base-text-color, 31 41 55) / 0.1);
  border-radius: 9px;
}
.dashboard-tab {
  padding: 4px 12px;
  font-size: 13px;
  color: rgb(var(--base-text-color, 31 41 55));
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 7px;
  transition:
    color 0.15s ease,
    background 0.15s ease;
}
.dashboard-tab:hover {
  background: rgb(var(--primary-color, 47 124 246) / 0.08);
}
.dashboard-tab.is-active {
  font-weight: 600;
  color: #fff;
  background: rgb(var(--primary-color, 47 124 246));
}
/* 智能对话页签：隐藏概览主体，只保留头部标题/页签/操作按钮 */
.dashboard-page :deep(.ai-home.is-chat .ai-home-body) {
  display: none;
}
.dashboard-chat {
  display: flex;
  height: calc(100vh - 156px);
  min-height: 520px;
}
@media (max-width: 900px) {
  .dashboard-page :deep(.home-head) {
    flex-wrap: wrap;
  }
}
.dashboard-chat :deep(.workbuddy-page) {
  flex: 1;
  width: 100%;
  height: 100%;
  border: 1px solid rgb(var(--base-text-color, 31 41 55) / 0.1);
  border-radius: 12px;
}
</style>
