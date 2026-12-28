<script setup lang="ts">
/**
 * 20261229-chenweihua：AI 工作台（整合原 /workai 独立页面）
 *
 * 结构：
 * - 工作台概览：管理员看运营总览 + 用量统计，普通员工看个人工作台
 * - 智能对话：同页签内直接展示智能助手，不再跳转到 /ai/assistant 路由。
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth } from '@/hooks/business/auth';
import { AI_PERMS } from '../perms';
import { useAiPageBridge } from '../embed/pageBridge';
import AiAssistantPage from '../assistant/index.vue';
import GovernancePanel from '../center/GovernancePanel.vue';
import AiDashboardHome from './AiDashboardHome.vue';
import UsagePanel from './UsagePanel.vue';

defineOptions({ name: 'AiDashboardPage' });

const route = useRoute();
const router = useRouter();
const { hasAuth } = useAuth();

/** 当前工作台页签：概览 / 智能对话（同页切换，保持当前路由不变） */
const activeTab = ref<'overview' | 'chat'>('overview');

/** 仅管理员展示用量统计，普通员工展示个人工作台 */
const isAdmin = computed(() => hasAuth(AI_PERMS.overviewList.code));

/** 打开 /ai 下已去重的对应页面 */
function openPage(path: string): void {
  router.push(path);
}

/** 切换到智能对话页签（兼容概览页「打开智能助手 / 开始对话」与顶部「智能对话」按钮） */
function openAssistant(): void {
  activeTab.value = 'chat';
}

/** 概览页「打开智能助手 / 开始对话」统一在当前页切换到智能助手 */
function startChat(): void {
  openAssistant();
}

/** 切换工作台概览 / 智能对话页签 */
function setActiveTab(tab: 'overview' | 'chat'): void {
  activeTab.value = tab;
}

// 兼容旧地址 /ai/dashboard?tab=chat，直接在当前页切到智能对话页签
onMounted(() => {
  if (route.query.tab === 'chat') activeTab.value = 'chat';
});

useAiPageBridge({
  context: () => ({
    page: '运营概览',
    routePath: '/ai/dashboard',
    canOpenAssistant: hasAuth(AI_PERMS.assistantList.code)
  }),
  actions: [
    {
      code: 'dashboard.open_assistant',
      name: '打开智能助手',
      description: '跳转到 /ai/assistant 智能助手页面，参数：{}',
      confirmText: '确认打开智能助手？',
      run: () => {
        openAssistant();
        return '已打开智能助手';
      }
    },
    {
      code: 'dashboard.open_page',
      name: '打开智能功能页',
      description: '跳转到智能助手/自动化/模板中心，参数：{"page":"assistant|automation|team-space"}',
      run: args => {
        const page = String(args.page || '');
        // 当前工作台已内置智能助手页签，assistant 直接同页切换
        if (page === 'assistant') {
          openAssistant();
          return '已打开智能助手';
        }
        const map: Record<string, string> = {
          automation: '/ai/automation',
          'team-space': '/ai/team-space'
        };
        const path = map[page];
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
    <!-- 20261229-chenweihua：页签与 header 同一行；点击「智能对话」在当前页签内展示智能助手，不跳路由 -->
    <AiDashboardHome mode="auto" :active="activeTab" @start-chat="startChat">
      <template #tabs>
        <div class="dashboard-tabs" role="tablist" aria-label="AI 工作台视图">
          <button
            type="button"
            role="tab"
            class="dashboard-tab"
            :class="{ 'is-active': activeTab === 'overview' }"
            :aria-selected="activeTab === 'overview'"
            @click="setActiveTab('overview')"
          >
            工作台概览
          </button>
          <button
            type="button"
            role="tab"
            class="dashboard-tab"
            :class="{ 'is-active': activeTab === 'chat' }"
            :aria-selected="activeTab === 'chat'"
            @click="setActiveTab('chat')"
          >
            智能对话
          </button>
        </div>
      </template>
      <template #assistant>
        <AiAssistantPage class="dashboard-assistant" hide-head />
      </template>
    </AiDashboardHome>

    <!-- 用量统计仅在概览页签展示 -->
    <UsagePanel v-if="isAdmin && activeTab === 'overview'" />
    <!-- 20261225-chenweihua：治理总览以独立组件追加在运营概览之下，不改动既有 KPI 与用量面板 -->
    <GovernancePanel v-if="isAdmin && activeTab === 'overview'" />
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
/* 20261229-chenweihua：内嵌智能助手去掉自身内边距以贴合工作台内容区，高度扣除外壳顶栏、页面 header 与间距，避免整页出现纵向滚动条 */
.dashboard-page :deep(.assistant-page.dashboard-assistant) {
  height: calc(100vh - 136px);
  min-height: 480px;
  padding: 0;
}
@media (max-width: 900px) {
  .dashboard-page :deep(.home-head) {
    flex-wrap: wrap;
  }
}
</style>
