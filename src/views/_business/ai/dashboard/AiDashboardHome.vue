<script setup lang="ts">
/**
 * AI 工作台首页。20261228-chenweihua：
 * 参考 /partner/dashboard 的行动优先布局，管理员展示全局 KPI、趋势、热门问题与今日关注；
 * 普通员工（嵌入 /workai 时）展示个人用量、最近运行、可用智能体与待审批。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NIcon, NSpin, NTooltip, useMessage } from 'naive-ui';
import { HelpCircleOutline } from '@vicons/ionicons5';
import {
  createWorkflowFromHot,
  crystallizeWorkflowFromHot,
  fetchApprovals,
  fetchChatAgents,
  fetchDashboard,
  fetchHotPaths,
  fetchMyApprovals,
  fetchMyUsage,
  fetchRuns,
  fetchUsage
} from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type {
  AiApproval,
  AiChatAgent,
  AiDashboardData,
  AiHotQuestion,
  AiMyUsage,
  AiRun,
  AiUsage
} from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { errText, formatCost, formatNumber } from '../shared';
import AdminDashboardView from './AdminDashboardView.vue';
import DashboardKpis from './DashboardKpis.vue';
import PersonalDashboardView from './PersonalDashboardView.vue';
import { dist } from './format';
import type { KpiItem, QuickLink } from './types';

const props = withDefaults(defineProps<{ mode?: 'auto' | 'admin' | 'personal'; active?: 'overview' | 'chat' }>(), {
  mode: 'auto',
  active: 'overview'
});
const emit = defineEmits<{ (e: 'startChat'): void }>();

defineOptions({ name: 'AiDashboardHome' });

const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();

const isAdminView = computed(
  () => props.mode === 'admin' || (props.mode === 'auto' && hasAuth(AI_PERMS.overviewList.code))
);
const canAssistant = computed(() => hasAuth(AI_PERMS.assistantList.code));
const canPersonal = computed(() => hasAuth(AI_PERMS.personalList.code));
const canDraftWorkflow = computed(() => hasAuth(AI_PERMS.workflowAdd.code));
const canCrystallize = computed(() => hasAuth(AI_PERMS.workflowPublish.code));

const loading = ref(false);
const loaded = ref(false);
const dashboard = ref<AiDashboardData | null>(null);
const usage = ref<AiUsage | null>(null);
const hotPaths = ref<AiHotQuestion[]>([]);
const pendingApprovals = ref<AiApproval[]>([]);
const failedRuns = ref<AiRun[]>([]);
const recentRuns = ref<AiRun[]>([]);

const personalUsage = ref<AiMyUsage | null>(null);
const personalApprovals = ref<AiApproval[]>([]);
const personalPendingCount = ref(0);
const agents = ref<AiChatAgent[]>([]);

const creatingQuestion = ref('');
const crystallizingQuestion = ref('');

const summary = computed(() => dashboard.value?.summary ?? null);
const trendSeries = computed(() =>
  (dashboard.value?.trend ?? []).map(p => ({ label: p.day.slice(0, 5), value: p.runs }))
);
const trendRuns = computed(() => (dashboard.value?.trend ?? []).reduce((total, p) => total + p.runs, 0));
const trendFailed = computed(() => (dashboard.value?.trend ?? []).reduce((total, p) => total + p.failed, 0));
const hotTop = computed(() => hotPaths.value.slice(0, 5));
const personalPending = computed(() => personalApprovals.value.filter(a => a.status === 'PENDING').slice(0, 3));
const personalRecent = computed(() => (personalUsage.value?.recent ?? []).slice(0, 5));

const todayText = new Date().toLocaleDateString('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long'
});
const headDesc = computed(() =>
  isAdminView.value
    ? `今天是${todayText}，优先处理待审批与异常运行`
    : `今天是${todayText}，查看你的对话、用量与待办审批`
);

const modelDist = computed(() => dist(usage.value?.byModel));
const agentDist = computed(() => dist(usage.value?.byAgent));

function linkWithPerm(code: string, path: string): string | undefined {
  return hasAuth(code) ? path : undefined;
}

const adminKpis = computed<KpiItem[]>(() => {
  const s = summary.value;
  return [
    {
      label: '智能体',
      value: formatNumber(s?.agentTotal),
      unit: '个',
      sub: `已发布 ${formatNumber(s?.agentPublished)} · 知识库 ${formatNumber(s?.knowledgeTotal)}`,
      icon: 'agent',
      tone: 'primary',
      to: linkWithPerm(AI_PERMS.agentList.code, '/ai/agent')
    },
    {
      label: '今日运行',
      value: formatNumber(s?.todayRuns),
      unit: '次',
      sub: `活跃用户 ${formatNumber(s?.todayUsers)} · 失败 ${formatNumber(s?.todayFailed)}`,
      icon: 'run',
      tone: 'info',
      to: linkWithPerm(AI_PERMS.runList.code, '/ai/run')
    },
    {
      label: '今日 Token',
      value: formatNumber(s?.todayTokens),
      unit: 'Token',
      sub: `费用 ${formatCost(s?.todayCost)} · 工具调用 ${formatNumber(s?.todayTools)}`,
      icon: 'token',
      tone: 'success',
      to: linkWithPerm(AI_PERMS.runList.code, '/ai/run')
    },
    {
      label: '待审批',
      value: formatNumber(s?.pendingApprovals),
      unit: '条',
      sub: '写操作审批',
      icon: 'approval',
      tone: 'warning',
      to: linkWithPerm(AI_PERMS.approvalList.code, '/ai/approval')
    }
  ];
});

const personalKpis = computed<KpiItem[]>(() => {
  const u = personalUsage.value;
  return [
    {
      label: '近 30 天对话',
      value: formatNumber(u?.totalRuns),
      unit: '次',
      sub: `失败 ${formatNumber(u?.failedRuns)} 次`,
      icon: 'run',
      tone: 'primary',
      to: canPersonal.value ? '/ai/personal' : undefined
    },
    {
      label: 'Token 消耗',
      value: formatNumber(u?.totalTokens),
      unit: 'Token',
      sub: '近 30 天累计',
      icon: 'token',
      tone: 'success',
      to: canPersonal.value ? '/ai/personal' : undefined
    },
    {
      label: '待我审批',
      value: formatNumber(personalPendingCount.value),
      unit: '条',
      sub: '写操作待确认',
      icon: 'approval',
      tone: 'warning',
      to: canPersonal.value ? '/ai/personal' : undefined
    },
    {
      label: '可用智能体',
      value: formatNumber(agents.value.length),
      unit: '个',
      sub: canAssistant.value ? '点击开始对话' : '当前未开通智能助手',
      icon: 'agent',
      tone: 'info',
      to: canAssistant.value ? '/ai/assistant' : undefined
    }
  ];
});

const personalQuickLinks = computed<QuickLink[]>(() => {
  const list: QuickLink[] = [{ label: '开始对话', action: 'start-chat' }];
  if (canAssistant.value) list.push({ label: '智能助手', to: '/ai/assistant' });
  if (canPersonal.value) list.push({ label: '个人空间', to: '/ai/personal' });
  return list;
});

function go(path?: string): void {
  if (path) router.push(path);
}

function openQuick(link: QuickLink): void {
  if (link.action === 'start-chat') {
    emit('startChat');
    return;
  }
  go(link.to);
}

async function loadAdmin(): Promise<void> {
  const canApproval = hasAuth(AI_PERMS.approvalList.code);
  const canRun = hasAuth(AI_PERMS.runList.code);
  const [dash, usageRes, hot, approvals, failed, recent] = await Promise.all([
    fetchDashboard(),
    fetchUsage().catch((): AiUsage | null => null),
    fetchHotPaths({ days: 30, limit: 10 }).catch((): AiHotQuestion[] => []),
    canApproval
      ? fetchApprovals({ status: 'PENDING', pageNum: 1, pageSize: 3 }).catch(() => null)
      : Promise.resolve(null),
    canRun ? fetchRuns({ status: 'FAILED', pageNum: 1, pageSize: 3 }).catch(() => null) : Promise.resolve(null),
    canRun ? fetchRuns({ pageNum: 1, pageSize: 6 }).catch(() => null) : Promise.resolve(null)
  ]);
  dashboard.value = dash;
  usage.value = usageRes;
  hotPaths.value = hot;
  pendingApprovals.value = approvals?.rows ?? [];
  failedRuns.value = failed?.rows ?? [];
  recentRuns.value = recent?.rows ?? [];
}

async function loadPersonal(): Promise<void> {
  const [approvals, myUsage, agentList] = await Promise.all([
    fetchMyApprovals('PENDING').catch(() => null),
    fetchMyUsage(30).catch((): AiMyUsage | null => null),
    canAssistant.value ? fetchChatAgents().catch((): AiChatAgent[] => []) : Promise.resolve<AiChatAgent[]>([])
  ]);
  personalApprovals.value = approvals?.rows ?? [];
  personalPendingCount.value = approvals?.pendingCount ?? 0;
  personalUsage.value = myUsage;
  agents.value = agentList;
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    if (isAdminView.value) {
      await loadAdmin();
    } else {
      await loadPersonal();
    }
  } catch (e) {
    message.error(errText(e));
  } finally {
    loading.value = false;
    loaded.value = true;
  }
}

/** 20261230-chenweihua：返回执行结果，供页面助手动作判断成功/失败并回传原因 */
async function draftFromHot(question: string): Promise<{ ok: boolean; message: string }> {
  if (!canDraftWorkflow.value) return { ok: false, message: '当前账号无工作流新增权限，无法生成草稿' };
  if (crystallizingQuestion.value) return { ok: false, message: '正在一键固化工作流，请稍后再试' };
  creatingQuestion.value = question;
  try {
    const wf = await createWorkflowFromHot({ question });
    message.success('工作流草稿已生成，请编辑后发布');
    router.push({ path: '/ai/workflow', query: { id: wf.id } });
    return { ok: true, message: `已生成工作流草稿（ID ${wf.id}）并打开工作流编辑页` };
  } catch (e) {
    const text = errText(e);
    message.error(text);
    return { ok: false, message: text };
  } finally {
    creatingQuestion.value = '';
  }
}

/** 20261230-chenweihua：返回执行结果，供页面助手动作判断成功/失败并回传原因 */
async function crystallizeFromHot(question: string): Promise<{ ok: boolean; message: string }> {
  if (!canDraftWorkflow.value || !canCrystallize.value) {
    return { ok: false, message: '当前账号无工作流新增/发布权限，无法一键固化' };
  }
  if (creatingQuestion.value) return { ok: false, message: '正在生成工作流草稿，请稍后再试' };
  crystallizingQuestion.value = question;
  try {
    const wf = await crystallizeWorkflowFromHot({ question });
    message.success('已一键固化并发布直达工作流');
    router.push({ path: '/ai/workflow', query: { id: wf.id } });
    return { ok: true, message: `已一键固化并发布直达工作流（ID ${wf.id}），并打开工作流编辑页` };
  } catch (e) {
    const text = errText(e);
    message.error(text);
    return { ok: false, message: text };
  } finally {
    crystallizingQuestion.value = '';
  }
}

// 20261229-chenweihua：切到「智能对话」tab 时只展示智能助手，不重复请求概览数据；首次切回概览再补加载
onMounted(() => {
  if (props.active !== 'chat') load();
});
watch(
  () => props.active,
  value => {
    if (value !== 'chat' && !loaded.value && !loading.value) load();
  }
);

// 20261230-chenweihua：暴露页面状态与操作给 /ai/dashboard，供页面助手组装上下文与执行动作
defineExpose({
  load,
  draftFromHot,
  crystallizeFromHot,
  loading,
  loaded,
  isAdminView,
  canAssistant,
  canPersonal,
  canDraftWorkflow,
  canCrystallize,
  summary,
  trendSeries,
  trendRuns,
  trendFailed,
  modelDist,
  agentDist,
  hotTop,
  pendingApprovals,
  failedRuns,
  recentRuns,
  personalUsage,
  personalPending,
  personalPendingCount,
  personalRecent,
  agents,
  personalQuickLinks
});
</script>

<template>
  <div class="ai-home">
    <header class="home-head">
      <h2 class="home-title">AI 工作台</h2>
      <NTooltip trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '420px' }">
        <template #trigger>
          <NIcon class="home-help" :size="15" :component="HelpCircleOutline" />
        </template>
        {{ headDesc }}
      </NTooltip>
      <!-- 20261229-chenweihua：页签插槽，供 /ai/dashboard 把「工作台概览 / 智能对话」放到同一行 -->
      <slot name="tabs" />
      <div class="home-actions">
        <NButton size="small" :loading="loading" @click="load">刷新数据</NButton>
        <NButton v-if="isAdminView" size="small" type="primary" :disabled="!canAssistant" @click="emit('startChat')">
          打开智能助手
        </NButton>
        <NButton v-else size="small" type="primary" @click="emit('startChat')">开始对话</NButton>
      </div>
    </header>

    <NSpin :show="loading">
      <div class="ai-home-body">
        <!-- 20261229-chenweihua：当前页签为智能对话时，直接在页面内展示智能助手，不再跳转外部路由 -->
        <template v-if="active === 'chat'">
          <slot name="assistant" />
        </template>
        <template v-else>
          <DashboardKpis :items="isAdminView ? adminKpis : personalKpis" />
          <AdminDashboardView
            v-if="isAdminView"
            :summary="summary"
            :trend-series="trendSeries"
            :trend-runs="trendRuns"
            :trend-failed="trendFailed"
            :model-dist="modelDist"
            :agent-dist="agentDist"
            :hot-top="hotTop"
            :pending-approvals="pendingApprovals"
            :failed-runs="failedRuns"
            :recent-runs="recentRuns"
            :creating-question="creatingQuestion"
            :crystallizing-question="crystallizingQuestion"
            :can-draft-workflow="canDraftWorkflow"
            :can-crystallize="canCrystallize"
            @draft="draftFromHot"
            @crystallize="crystallizeFromHot"
          />
          <PersonalDashboardView
            v-else
            :recent-runs="personalRecent"
            :agents="agents"
            :pending-approvals="personalPending"
            :pending-count="personalPendingCount"
            :can-personal="canPersonal"
            :can-assistant="canAssistant"
            :quick-links="personalQuickLinks"
            @quick="openQuick"
          />
        </template>
      </div>
    </NSpin>
  </div>
</template>

<style src="./home.css"></style>
