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
import { buildDashboardActions, readDashboardPerms } from './assistantBridge';
import type { DashboardPageTarget } from './assistantBridge';
import { buildDashboardAssistantContext } from './assistantContext';
import type { DashboardHomeSnapshot, GovernancePanelSnapshot, UsagePanelSnapshot } from './assistantContext';

defineOptions({ name: 'AiDashboardPage' });

const route = useRoute();
const router = useRouter();
const { hasAuth } = useAuth();

/** 当前工作台页签：概览 / 智能对话（同页切换，保持当前路由不变） */
const activeTab = ref<'overview' | 'chat'>('overview');

/** 仅管理员展示用量统计，普通员工展示个人工作台 */
const isAdmin = computed(() => hasAuth(AI_PERMS.overviewList.code));

/** 20261230-chenweihua：子组件引用，用于页面助手读取当前展示数据并执行页面操作 */
const homeRef = ref<InstanceType<typeof AiDashboardHome> | null>(null);
const usageRef = ref<InstanceType<typeof UsagePanel> | null>(null);
const governanceRef = ref<InstanceType<typeof GovernancePanel> | null>(null);

/** 打开 /ai 下已去重的对应页面 */
function openPath(target: DashboardPageTarget): string {
  router.push(target.path);
  return `已打开「${target.label}」页面：${target.path}`;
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

/** 页面助手动作：切换页签并返回结果说明 */
function switchTab(tab: 'overview' | 'chat'): string {
  setActiveTab(tab);
  return tab === 'chat' ? '已切换到「智能对话」页签' : '已切换到「工作台概览」页签';
}

/** 从首页组件收集只读快照，组件未挂载时返回 null */
function buildHomeSnapshot(): DashboardHomeSnapshot | null {
  const home = homeRef.value;
  if (!home) return null;
  return {
    isAdminView: home.isAdminView,
    loaded: home.loaded,
    loading: home.loading,
    summary: home.summary,
    trendSeries: home.trendSeries,
    trendRuns: home.trendRuns,
    trendFailed: home.trendFailed,
    modelDist: home.modelDist,
    agentDist: home.agentDist,
    hotTop: home.hotTop,
    pendingApprovals: home.pendingApprovals,
    failedRuns: home.failedRuns,
    recentRuns: home.recentRuns,
    personalUsage: home.personalUsage,
    personalPending: home.personalPending,
    personalPendingCount: home.personalPendingCount,
    personalRecent: home.personalRecent,
    agents: home.agents,
    personalQuickLinks: home.personalQuickLinks
  };
}

function buildUsageSnapshot(): UsagePanelSnapshot | null {
  const panel = usageRef.value;
  if (!panel) return null;
  return { data: panel.data, range: panel.range, activeTab: panel.activeTab, loading: panel.loading };
}

function buildGovernanceSnapshot(): GovernancePanelSnapshot | null {
  const panel = governanceRef.value;
  if (!panel) return null;
  return {
    loading: panel.loading,
    kpiCells: panel.kpiCells,
    riskBuckets: panel.riskBuckets,
    domainRows: panel.domainRows,
    deptRows: panel.deptRows,
    warnings: panel.warnings
  };
}

/** 刷新当前已挂载的工作台数据（概览 / 用量 / 治理） */
async function refreshAll(): Promise<string> {
  const tasks: Promise<unknown>[] = [];
  if (homeRef.value) tasks.push(homeRef.value.load());
  if (usageRef.value) tasks.push(usageRef.value.load());
  if (governanceRef.value) tasks.push(governanceRef.value.reload());
  await Promise.all(tasks);
  return `已刷新工作台数据（当前页签：${activeTab.value === 'chat' ? '智能对话' : '工作台概览'}）`;
}

/** 校验热门问题是否存在并且当前账号有草稿权限，返回原问题文本 */
function requireHotQuestion(question: string, code: string, permError: string): string {
  if (!hasAuth(code)) throw new Error(permError);
  const home = homeRef.value;
  if (!home) throw new Error('工作台概览尚未加载，请稍后重试');
  const target = home.hotTop.find(item => item.question === question);
  if (!target) throw new Error('仅支持当前页面「热门问题」列表中的问题，请先查看页面热门问题');
  return target.question;
}

async function runDraftWorkflow(question: string): Promise<string> {
  const text = requireHotQuestion(question, AI_PERMS.workflowAdd.code, '当前账号无工作流新增权限，无法生成草稿');
  const res = await homeRef.value!.draftFromHot(text);
  if (!res.ok) throw new Error(res.message);
  return res.message;
}

async function runCrystallizeWorkflow(question: string): Promise<string> {
  const text = requireHotQuestion(question, AI_PERMS.workflowPublish.code, '当前账号无工作流发布权限，无法一键固化');
  const res = await homeRef.value!.crystallizeFromHot(text);
  if (!res.ok) throw new Error(res.message);
  return res.message;
}

/** 用量统计面板仅在管理员概览页签渲染，其他状态拒绝操作，与页面按钮可用性一致 */
function requireUsagePanel(): InstanceType<typeof UsagePanel> {
  if (!hasAuth(AI_PERMS.overviewList.code)) throw new Error('当前账号无运营概览权限');
  if (activeTab.value !== 'overview') throw new Error('请先切换到「工作台概览」页签，用量统计面板仅在概览页签展示');
  const panel = usageRef.value;
  if (!panel) throw new Error('用量统计面板尚未加载，请稍后重试');
  return panel;
}

async function runUsageQuery(from?: string, to?: string): Promise<string> {
  const res = await requireUsagePanel().applyDateRange(from, to);
  if (!res.ok) throw new Error(res.message);
  return res.message;
}

async function runUsageTab(tab: string): Promise<string> {
  const res = requireUsagePanel().switchTab(tab);
  if (!res.ok) throw new Error(res.message);
  return res.message;
}

async function runUsageExport(): Promise<string> {
  const res = await requireUsagePanel().exportCsv();
  if (!res.ok) throw new Error(res.message);
  return res.message;
}

async function runGovernanceRefresh(): Promise<string> {
  if (!hasAuth(AI_PERMS.overviewList.code)) throw new Error('当前账号无运营概览权限');
  if (activeTab.value !== 'overview') throw new Error('请先切换到「工作台概览」页签，AI 治理总览仅在概览页签展示');
  const panel = governanceRef.value;
  if (!panel) throw new Error('AI 治理总览尚未加载，请稍后重试');
  await panel.reload();
  return '已刷新 AI 治理总览';
}

// 兼容旧地址 /ai/dashboard?tab=chat，直接在当前页切到智能对话页签
onMounted(() => {
  if (route.query.tab === 'chat') activeTab.value = 'chat';
});

useAiPageBridge({
  // 上下文每次发送时实时组装，只包含当前页面展示且当前账号有权限查看的数据
  context: () =>
    buildDashboardAssistantContext({
      perms: readDashboardPerms(hasAuth),
      activeTab: activeTab.value,
      home: buildHomeSnapshot(),
      usage: buildUsageSnapshot(),
      governance: buildGovernanceSnapshot()
    }),
  // 动作按当前账号权限注册（无权限动作不暴露），执行时动作内部再次校验权限与页面状态
  actions: buildDashboardActions(hasAuth, {
    switchTab,
    openPath,
    refresh: refreshAll,
    draftWorkflow: runDraftWorkflow,
    crystallizeWorkflow: runCrystallizeWorkflow,
    usageQuery: runUsageQuery,
    usageTab: runUsageTab,
    usageExport: runUsageExport,
    governanceRefresh: runGovernanceRefresh
  })
});
</script>

<template>
  <div class="ai-page dashboard-page">
    <!-- 20261229-chenweihua：页签与 header 同一行；点击「智能对话」在当前页签内展示智能助手，不跳路由 -->
    <AiDashboardHome ref="homeRef" mode="auto" :active="activeTab" @start-chat="startChat">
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
    <UsagePanel v-if="isAdmin && activeTab === 'overview'" ref="usageRef" />
    <!-- 20261225-chenweihua：治理总览以独立组件追加在运营概览之下，不改动既有 KPI 与用量面板 -->
    <GovernancePanel v-if="isAdmin && activeTab === 'overview'" ref="governanceRef" />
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
