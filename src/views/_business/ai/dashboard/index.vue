<script setup lang="ts">
/**
 * 20261229-chenweihua：AI 工作台（整合原 /workai 独立页面）
 *
 * 结构：
 * - 工作台概览：管理员看运营总览 + 用量统计，普通员工看个人工作台
 * - 智能对话：原 WorkAi 的模型/技能/常用模板已去重融合进 /ai/assistant 智能助手，
 *   本页按钮直接打开智能助手页面，不再额外维护一套对话工作台。
 */
import { computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth } from '@/hooks/business/auth';
import { AI_PERMS } from '../perms';
import { useAiPageBridge } from '../embed/pageBridge';
import AiDashboardHome from './AiDashboardHome.vue';
import UsagePanel from './UsagePanel.vue';

defineOptions({ name: 'AiDashboardPage' });

const route = useRoute();
const router = useRouter();
const { hasAuth } = useAuth();

/** 仅管理员展示用量统计，普通员工展示个人工作台 */
const isAdmin = computed(() => hasAuth(AI_PERMS.overviewList.code));

/** 打开 /ai 下已去重的对应页面 */
function openPage(path: string): void {
  router.push(path);
}

/** 打开智能助手页面（兼容概览页「打开智能助手 / 开始对话」与顶部「智能对话」按钮） */
function openAssistant(): void {
  router.push('/ai/assistant');
}

/** 概览页「打开智能助手 / 开始对话」统一直达 /ai/assistant */
function startChat(): void {
  openAssistant();
}

// 兼容旧地址 /ai/dashboard?tab=chat，直接重定向到智能助手页面
onMounted(() => {
  if (route.query.tab === 'chat') router.replace('/ai/assistant');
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
    <!-- 20261229-chenweihua：页签与 header 同一行；「智能对话」直接打开 /ai/assistant 智能助手页面 -->
    <AiDashboardHome mode="auto" @start-chat="startChat">
      <template #tabs>
        <div class="dashboard-tabs" role="tablist" aria-label="AI 工作台视图">
          <button type="button" role="tab" class="dashboard-tab is-active" aria-selected="true">工作台概览</button>
          <button type="button" role="tab" class="dashboard-tab" aria-selected="false" @click="openAssistant">
            智能对话
          </button>
        </div>
      </template>
    </AiDashboardHome>

    <UsagePanel v-if="isAdmin" />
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
@media (max-width: 900px) {
  .dashboard-page :deep(.home-head) {
    flex-wrap: wrap;
  }
}
</style>
