<script setup lang="ts">
/**
 * 客户关系管理中台 · 工作台
 *
 * 20261123-chenweihua-重做（对齐 /crm/dashboard 的信息密度）：
 *   原版只有「六张指标卡 + 漏斗 + 两个待办数字 + 运营汇总 + 快捷入口」，
 *   信息层级扁平、卡片小而散，看起来像统计页的缩水版。
 *
 *   这次按 /crm/dashboard 的版式重组，但**不复制它的数据** ——
 *   /crm 那套 pages 的 api.ts 全部是 mockData + setTimeout 的假数据
 *   （收支对比、7 日渐变趋势、待办、活跃客户动态全是硬编码），
 *   工作台一旦接上它，运营看到的就是编出来的数字。
 *   所以：版式借它，数据全部走 /crm/** 真实接口。
 *
 * 页面结构（从上到下）：
 *   ① 经营概览带：6 张指标卡 + 2 张可点待办卡（共 8 格自适应）
 *   ② 销售漏斗（ECharts 漏斗）+ 销售排行 Top 8（周期口径）
 *   ③ 我的待办任务 / 逾期回款 / 最新跟进 —— 三列等高
 *   ④ 运营汇总（8 个读数）+ 快捷入口
 *
 * 周期切换（本月 / 本季度 / 本年）只作用于**漏斗与排行**：
 *   overview 与 summary 两个端点的契约里没有日期参数（返回累计量），
 *   给它们套周期会变成「前端假装按周期取数」，不如在文案里写明是累计值。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  crmFollowupApi,
  crmTaskApi,
  fetchCrmDashboard,
  fetchCrmFunnel,
  fetchCrmRank,
  fetchCrmSummary,
  fetchOverdueCrmPaymentPlans
} from '@/service/api/crms';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import type { ECOption } from '@/hooks/common/echarts';
import type {
  CrmDashboardVO,
  CrmFollowup,
  CrmFunnelVO,
  CrmPaymentPlan,
  CrmRankVO,
  CrmSummaryVO,
  CrmTask,
  CrmTaskStatus
} from '@/types/api/crms';
import { CRM_BIZ_TYPE_LABEL, CRM_TASK_STATUS_LABEL } from '@/types/api/crms';
import { formatCrmDate, formatCrmDateTime, formatCrmNumber, formatCrmPercent } from '@/views/crms/utils/format';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmEChart from '@/views/crms/stat/components/CrmEChart.vue';
import { STAT_PERMS } from '@/views/crms/stat/perms';
import DashboardMetricCard from './components/DashboardMetricCard.vue';

defineOptions({ name: 'CrmDashboard' });

const router = useRouter();
const { hasAuth } = useAuth();
const authStore = useAuthStore();

/** 工作台的聚合数据都在 /crm/stat/** 下，没有查看权限时整页取不到数 */
const canView = computed(() => hasAuth(STAT_PERMS.view.code));

const currentUserId = computed(() => {
  const userId = authStore.userInfo.user?.userId;
  return userId === undefined || userId === null ? '' : String(userId);
});

/* ---------------- 周期 ---------------- */

type DashPeriod = 'month' | 'quarter' | 'year';

const PERIOD_OPTIONS: { label: string; value: DashPeriod }[] = [
  { label: '本月', value: 'month' },
  { label: '本季度', value: 'quarter' },
  { label: '本年', value: 'year' }
];

const period = ref<DashPeriod>('month');

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** 周期起始月：本年从 1 月起，本季度从季首月起，本月即当月 */
function periodStartMonth(current: DashPeriod, monthIndex: number): number {
  if (current === 'year') return 1;
  if (current === 'quarter') return Math.floor(monthIndex / 3) * 3 + 1;
  return monthIndex + 1;
}

/** 周期区间：[起日, 今天]，后端按 date 比较，不需要时分 */
const periodRange = computed(() => {
  const today = new Date();
  const startMonth = periodStartMonth(period.value, today.getMonth());
  const dateEnd = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`;
  return { dateStart: `${today.getFullYear()}-${pad2(startMonth)}-01`, dateEnd };
});

const periodLabel = computed(() => PERIOD_OPTIONS.find(item => item.value === period.value)?.label ?? '本月');

/* ---------------- 数据 ---------------- */

const overview = ref<CrmDashboardVO | null>(null);
const summary = ref<CrmSummaryVO | null>(null);
const funnel = ref<CrmFunnelVO[]>([]);
const rankRows = ref<CrmRankVO[]>([]);
const pendingTasks = ref<CrmTask[]>([]);
const overduePlans = ref<CrmPaymentPlan[]>([]);
const followups = ref<CrmFollowup[]>([]);
const loading = ref(false);

/**
 * 单块失败只吞掉自己：工作台挂一部分比整页白屏更难排查，
 * 成功的那几块照常渲染；失败的块保留上一次的数据（首屏则显示空态）。
 */
async function settle<T>(task: Promise<T>): Promise<T | null> {
  try {
    return await task;
  } catch {
    return null;
  }
}

/** 未完成的四种状态；已完成 / 已取消不该占待办位置 */
const PENDING_STATUS: CrmTaskStatus[] = ['not_started', 'doing', 'timeout', 'unfinished'];

/** 取 5 条最紧急的待办：按截止时间升序，没有截止时间的排最后 */
function pickPendingTasks(rows: CrmTask[]): CrmTask[] {
  return rows
    .filter(row => PENDING_STATUS.includes(row.status))
    .sort((a, b) => (a.deadline ?? '\uFFFF').localeCompare(b.deadline ?? '\uFFFF'))
    .slice(0, 5);
}

async function loadData(): Promise<void> {
  if (!canView.value) return;

  loading.value = true;
  const range = periodRange.value;
  const userId = currentUserId.value;

  const [overviewData, summaryData, funnelData, rankData, taskPage, overdueData, followupPage] = await Promise.all([
    settle(fetchCrmDashboard()),
    settle(fetchCrmSummary()),
    settle(fetchCrmFunnel(range)),
    // dimension 是指标口径（成交金额），groupBy 是分组维度（按人），两者不能混用
    settle(
      fetchCrmRank({ dimension: 'dealAmount', groupBy: 'personal', dateStart: range.dateStart, dateEnd: range.dateEnd })
    ),
    // 没有当前用户 id 时不发请求：不带 ownerId 会返回他人任务
    settle(userId ? crmTaskApi.page({ pageNum: 1, pageSize: 20, ownerId: userId }) : Promise.resolve(null)),
    settle(fetchOverdueCrmPaymentPlans()),
    settle(crmFollowupApi.page({ pageNum: 1, pageSize: 6 }))
  ]);

  if (overviewData) overview.value = overviewData;
  if (summaryData) summary.value = summaryData;
  if (funnelData) funnel.value = funnelData;
  if (rankData) rankRows.value = rankData;
  if (taskPage) pendingTasks.value = pickPendingTasks(taskPage.rows);
  if (overdueData) overduePlans.value = overdueData;
  if (followupPage) followups.value = followupPage.rows;

  loading.value = false;
}

/* ---------------- 经营概览 ---------------- */

/**
 * 卡片里的金额用「万 / 亿」缩写：
 * null 显示 '—'，四位数以内保留原值。
 * 公共的 formatCrmAmount 是全精度展示，放指标卡里会换行（2,062,000.00 在 150px 卡宽里断成两行）。
 */
function compactAmount(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const abs = Math.abs(value);
  if (abs >= 100000000) return `${(value / 100000000).toFixed(2)} 亿`;
  if (abs >= 10000) return `${(value / 10000).toFixed(2)} 万`;
  return value.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

const overviewCards = computed(() => {
  const value = overview.value;
  return [
    { label: '客户数', value: formatCrmNumber(value?.customerCount), hint: '客户库累计', tone: 'primary' as const },
    { label: '线索数', value: formatCrmNumber(value?.leadCount), hint: '销售线索累计', tone: 'info' as const },
    { label: '商机数', value: formatCrmNumber(value?.opportunityCount), hint: '商机累计', tone: 'primary' as const },
    { label: '订单数', value: formatCrmNumber(value?.orderCount), hint: '订单累计', tone: 'info' as const },
    { label: '成交额', value: compactAmount(value?.dealAmount), hint: '已成交金额（元）', tone: 'success' as const },
    { label: '回款额', value: compactAmount(value?.receivedAmount), hint: '已回款金额（元）', tone: 'success' as const }
  ];
});

const todoCards = computed(() => {
  const value = overview.value;
  return [
    { label: '待办任务', count: value?.pendingTaskCount ?? 0, path: '/crms/office/task' },
    { label: '待审批', count: value?.pendingApprovalCount ?? 0, path: '/crms/approval/list' }
  ];
});

/* ---------------- 销售漏斗 ---------------- */

/** 漏斗阶段配色：蓝 → 紫，与统计域的图表口径一致 */
const FUNNEL_COLORS = ['#2080f0', '#4b6ef5', '#6d5bf5', '#8b5cf6', '#a855f7', '#c084fc'];

const funnelOption = computed<ECOption>(() => ({
  tooltip: { trigger: 'item' },
  series: [
    {
      type: 'funnel',
      left: '6%',
      right: '6%',
      top: 4,
      bottom: 12,
      minSize: '38%',
      maxSize: '100%',
      sort: 'none',
      gap: 2,
      label: {
        show: true,
        position: 'inside',
        color: '#fff',
        fontSize: 12,
        formatter: '{b}\n{c} 个'
      },
      itemStyle: {
        borderWidth: 0,
        borderRadius: 4,
        color: params => FUNNEL_COLORS[params.dataIndex % FUNNEL_COLORS.length]
      },
      emphasis: { label: { fontSize: 13 } },
      data: funnel.value.map(stage => ({ name: stage.label, value: stage.count }))
    }
  ]
}));

/** 漏斗尾部汇总：在谈商机总数与按赢率加权的预计金额 */
const funnelTotals = computed(() => ({
  count: funnel.value.reduce((acc, stage) => acc + stage.count, 0),
  probabilityAmount: funnel.value.reduce((acc, stage) => acc + stage.probabilityAmount, 0)
}));

/** 有阶段但全是 0 时不该画一张空漏斗；文案里把总额一起说清楚 */
const funnelDesc = computed(
  () =>
    `${periodLabel.value}各阶段的在谈商机分布，共 ${formatCrmNumber(funnelTotals.value.count)} 个，加权预计 ${compactAmount(funnelTotals.value.probabilityAmount)}元`
);

const funnelHasData = computed(() => funnel.value.length > 0 && funnelTotals.value.count > 0);

/* ---------------- 销售排行 ---------------- */

const RANK_LIMIT = 8;

const rankTop = computed(() => rankRows.value.slice(0, RANK_LIMIT));

/** 条长基准：第一名金额，全为 0 时按 1 兜底避免除零 */
const rankMaxAmount = computed(() => Math.max(1, ...rankTop.value.map(row => row.amount ?? 0)));

function rankBarWidth(row: CrmRankVO): string {
  const ratio = Math.max(0, Math.min(1, (row.amount ?? 0) / rankMaxAmount.value));
  return `${ratio * 100}%`;
}

function rankSub(row: CrmRankVO): string {
  return [
    row.deptName,
    `成交 ${formatCrmNumber(row.count ?? 0)} 单`,
    row.finishRate === null || row.finishRate === undefined ? null : `完成率 ${formatCrmPercent(row.finishRate)}`
  ]
    .filter(Boolean)
    .join(' · ');
}

/* ---------------- 我的待办任务 ---------------- */

/** 状态配色：超时 / 未完成才是需要立刻处理的 */
const TASK_STATUS_TONE: Partial<Record<CrmTaskStatus, 'error' | 'warning' | 'info' | 'default'>> = {
  timeout: 'error',
  unfinished: 'warning',
  not_started: 'info',
  doing: 'default'
};

function taskDeadlineText(task: CrmTask): string {
  return task.deadline ? `截止 ${formatCrmDateTime(task.deadline)}` : '未设置截止时间';
}

function openTask(task: CrmTask): void {
  router.push({ path: '/crms/office/task/detail', query: { id: task.id } });
}

/* ---------------- 逾期回款 ---------------- */

function parseDay(value?: string | null): Date | null {
  if (!value) return null;
  const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function overdueText(plan: CrmPaymentPlan): string {
  const planDay = parseDay(plan.planDate);
  if (!planDay) return '计划日缺失';
  const today = new Date();
  const todayDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((todayDay.getTime() - planDay.getTime()) / 86400000);
  return days > 0 ? `逾期 ${days} 天` : '今日到期';
}

/** 未回金额 = 计划金额 − 已回款金额，与回款计划页的「逾期计划」口径一致 */
function planRemain(plan: CrmPaymentPlan): number {
  return (plan.planAmount ?? 0) - (plan.receivedAmount ?? 0);
}

const overdueRows = computed(() =>
  [...overduePlans.value].sort((a, b) => String(a.planDate ?? '').localeCompare(String(b.planDate ?? ''))).slice(0, 5)
);

function openPlan(plan: CrmPaymentPlan): void {
  router.push({ path: '/crms/finance/payment-plan/detail', query: { id: plan.id } });
}

/* ---------------- 最新跟进 ---------------- */

/** 跟进挂在哪个业务对象上，就跳哪个详情页 */
const FOLLOWUP_DETAIL_PATH: Record<string, string> = {
  lead: '/crms/lead/detail',
  customer: '/crms/customer/detail',
  opportunity: '/crms/opportunity/detail',
  order: '/crms/order/detail'
};

function followupBizText(row: CrmFollowup): string {
  const label = CRM_BIZ_TYPE_LABEL[row.bizType] ?? row.bizType;
  return row.bizName ? `${label} · ${row.bizName}` : label;
}

function openFollowup(row: CrmFollowup): void {
  const path = FOLLOWUP_DETAIL_PATH[row.bizType];
  if (!path || !row.bizId) return;
  router.push({ path, query: { id: row.bizId } });
}

/* ---------------- 运营汇总 / 快捷入口 ---------------- */

const summaryCards = computed(() => {
  const value = summary.value;
  return [
    { label: '审批单', count: value?.approvalCount },
    { label: '任务', count: value?.taskCount },
    { label: '工作报告', count: value?.workReportCount },
    { label: '工单', count: value?.workOrderCount },
    { label: '短信发送', count: value?.smsSentCount },
    { label: '邮件发送', count: value?.emailSentCount },
    { label: '通话', count: value?.callCount },
    // 考勤数后端在数据源不可用时返回 null，补 0 等于宣称「本期没人打卡」
    { label: '考勤', count: value?.attendanceCount ?? undefined }
  ];
});

const quickLinks = [
  { label: '客户列表', path: '/crms/customer/list' },
  { label: '商机管理', path: '/crms/opportunity/list' },
  { label: '订单管理', path: '/crms/order/list' },
  { label: '审批管理', path: '/crms/approval/list' },
  { label: '办工申请', path: '/crms/request/list' },
  { label: '业绩目标', path: '/crms/marketing/target' },
  { label: '营销活动', path: '/crms/marketing/campaign' },
  { label: '综合统计', path: '/crms/stat/summary' }
];

function go(path: string): void {
  router.push(path);
}

/* ---------------- 生命周期 ---------------- */

watch(period, () => {
  loadData().catch(() => undefined);
});

onMounted(() => {
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell variant="plain" title="工作台" description="客户、商机、订单与待办的经营概览">
    <template #center>
      <!-- 快捷入口放页头中间：工作台是「先看再点」，入口摆在第一屏正中最省一次滚动 -->
      <div class="dash-quick">
        <NButton v-for="link in quickLinks" :key="link.path" size="small" quaternary @click="go(link.path)">
          {{ link.label }}
        </NButton>
      </div>
    </template>

    <template #extra>
      <NRadioGroup v-model:value="period" size="small" name="crm-dashboard-period">
        <NRadioButton v-for="item in PERIOD_OPTIONS" :key="item.value" :value="item.value">
          {{ item.label }}
        </NRadioButton>
      </NRadioGroup>
      <NButton :loading="loading" @click="loadData">刷新</NButton>
    </template>

    <NAlert v-if="!canView" type="warning" :bordered="false">
      当前账号没有查看工作台数据的权限（{{ STAT_PERMS.view.code }}）。
    </NAlert>

    <template v-else>
      <!-- ① 经营概览：6 张指标卡 + 2 张待办卡 -->
      <section class="dash-section">
        <div class="dash-section__head">
          <h3 class="crm-section-title">经营概览</h3>
          <p class="crm-section-desc">客户、线索、商机、订单与成交回款的累计总量</p>
        </div>
        <div class="dash-metrics">
          <DashboardMetricCard
            v-for="card in overviewCards"
            :key="card.label"
            :label="card.label"
            :value="card.value"
            :hint="card.hint"
            :tone="card.tone"
          />
          <button v-for="card in todoCards" :key="card.label" type="button" class="dash-todo" @click="go(card.path)">
            <span class="dash-todo__label">{{ card.label }}</span>
            <span class="dash-todo__value">{{ formatCrmNumber(card.count) }}</span>
            <span class="dash-todo__hint">点击进入处理 →</span>
          </button>
        </div>
      </section>

      <!-- ② 漏斗 + 排行 -->
      <div class="dash-split">
        <section class="crm-panel dash-card">
          <div class="dash-section__head">
            <h3 class="crm-section-title">销售漏斗</h3>
            <p class="crm-section-desc">{{ funnelDesc }}</p>
          </div>
          <CrmEChart v-if="funnelHasData" :option="funnelOption" height="300px" />
          <NEmpty v-else-if="!loading" :description="`${periodLabel}暂无漏斗数据`" size="small" />
        </section>

        <section class="crm-panel dash-card">
          <div class="dash-section__head">
            <h3 class="crm-section-title">销售排行</h3>
            <p class="crm-section-desc">{{ periodLabel }}成交金额排名，取前 8 名</p>
          </div>
          <ul v-if="rankTop.length" class="dash-rank">
            <li v-for="row in rankTop" :key="`${row.rank}-${row.ownerId}`" class="dash-rank__item">
              <span class="dash-rank__no" :class="{ 'dash-rank__no--top': row.rank <= 3 }">{{ row.rank }}</span>
              <div class="dash-rank__body">
                <div class="dash-rank__line">
                  <span class="dash-rank__name">{{ row.ownerName }}</span>
                  <span class="dash-rank__amount">{{ compactAmount(row.amount ?? 0) }}</span>
                </div>
                <div class="dash-rank__track">
                  <span class="dash-rank__bar" :style="{ width: rankBarWidth(row) }" />
                </div>
                <p class="dash-rank__sub">{{ rankSub(row) }}</p>
              </div>
            </li>
          </ul>
          <NEmpty v-else-if="!loading" description="暂无排行数据" size="small" />
        </section>
      </div>

      <!-- ③ 待办任务 / 逾期回款 / 最新跟进 -->
      <div class="dash-trio">
        <section class="crm-panel dash-card">
          <div class="dash-section__head">
            <h3 class="crm-section-title">我的待办任务</h3>
            <p class="crm-section-desc">我负责且未完成的任务，按截止时间排序</p>
          </div>
          <ul v-if="pendingTasks.length" class="dash-list">
            <li v-for="task in pendingTasks" :key="task.id">
              <button type="button" class="dash-row" @click="openTask(task)">
                <span class="dash-row__main">
                  <span class="dash-row__title">{{ task.title }}</span>
                  <span class="dash-row__meta">
                    <NTag size="tiny" :bordered="false" :type="TASK_STATUS_TONE[task.status] ?? 'default'">
                      {{ CRM_TASK_STATUS_LABEL[task.status] }}
                    </NTag>
                    <span>{{ taskDeadlineText(task) }}</span>
                  </span>
                </span>
              </button>
            </li>
          </ul>
          <NEmpty v-else-if="!loading" description="没有待办任务" size="small" />
        </section>

        <section class="crm-panel dash-card">
          <div class="dash-section__head">
            <h3 class="crm-section-title">逾期回款</h3>
            <p class="crm-section-desc">已过计划回款日且未收回的计划，按计划日排序</p>
          </div>
          <ul v-if="overdueRows.length" class="dash-list">
            <li v-for="plan in overdueRows" :key="plan.id">
              <button type="button" class="dash-row" @click="openPlan(plan)">
                <span class="dash-row__main">
                  <span class="dash-row__title">{{ plan.customerName || plan.planNo }}</span>
                  <span class="dash-row__meta">
                    <span>{{ formatCrmDate(plan.planDate) }}</span>
                    <span class="dash-row__danger">{{ overdueText(plan) }}</span>
                  </span>
                </span>
                <span class="dash-row__value">{{ compactAmount(planRemain(plan)) }}</span>
              </button>
            </li>
          </ul>
          <NEmpty v-else-if="!loading" description="没有逾期回款" size="small" />
        </section>

        <section class="crm-panel dash-card">
          <div class="dash-section__head">
            <h3 class="crm-section-title">最新跟进</h3>
            <p class="crm-section-desc">团队最近登记的跟进记录</p>
          </div>
          <ul v-if="followups.length" class="dash-list">
            <li v-for="row in followups" :key="row.id">
              <button type="button" class="dash-row dash-row--stack" @click="openFollowup(row)">
                <span class="dash-row__main">
                  <span class="dash-row__meta">
                    <span>{{ row.creatorName || '—' }}</span>
                    <span>{{ followupBizText(row) }}</span>
                    <span>{{ formatCrmDateTime(row.followTime) }}</span>
                  </span>
                  <span class="dash-row__content">{{ row.content }}</span>
                </span>
              </button>
            </li>
          </ul>
          <NEmpty v-else-if="!loading" description="暂无跟进记录" size="small" />
        </section>
      </div>

      <!-- ④ 运营汇总 -->
      <section class="crm-panel dash-card">
        <div class="dash-section__head">
          <h3 class="crm-section-title">运营汇总</h3>
          <p class="crm-section-desc">各类单据与触达动作的当期数量</p>
        </div>
        <div class="dash-summary">
          <div v-for="item in summaryCards" :key="item.label" class="dash-summary__item">
            <span class="dash-summary__label">{{ item.label }}</span>
            <span class="dash-summary__count">{{ formatCrmNumber(item.count) }}</span>
          </div>
        </div>
      </section>
    </template>
  </CrmPageShell>
</template>

<style scoped>
/**
 * 面板内的区块：标题 + 说明 + 内容。
 * 工作台是 plain 模式（外壳不出卡），每个区块自己是一张 .crm-panel 面板卡。
 */
.dash-section {
  display: flex;
  flex-direction: column;
  gap: var(--crm-space-gap);
}

.dash-section__head {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

/**
 * 面板卡内部用纵向 flex：同行卡片被 grid 拉伸到等高后，
 * 内容照常顶部排列，空态在剩余高度里居中，不会贴在标题下面留一大截白。
 */
.dash-card {
  display: flex;
  flex-direction: column;
  gap: var(--crm-space-field);
}

.dash-card :deep(.n-empty) {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
}

/* 经营概览带：8 格自适应，窄屏两列、宽屏一行排满 */
.dash-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: var(--crm-space-gap);
  margin-top: var(--crm-space-field);
}

/**
 * 待办卡：与指标卡同一套底色 / 圆角 / 描边，左侧色带换成警示色，
 * 整块可点，hover 浮起 —— 让人一眼看出它和纯读数卡不是一类东西。
 */
.dash-todo {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 12px 14px;
  border: 1px solid var(--crm-hairline);
  border-left: 3px solid #d97706;
  border-radius: var(--crm-radius-panel);
  background: var(--crm-surface-muted);
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}

.dash-todo:hover {
  border-color: var(--crm-hairline-strong);
  box-shadow: var(--crm-shadow-pop);
}

.dash-todo__label {
  color: var(--crm-text-secondary);
  font-size: var(--crm-font-caption-size);
  line-height: var(--crm-font-caption-line);
}

/* 行内留白与 DashboardMetricCard 对齐：两张卡换行后不在同一行时，
   也要保持同一 intrinsic 高度（否则最后一行会矮 2px，看着像没对齐） */
.dash-todo__value {
  margin-top: 4px;
  color: #d97706;
  font-size: 22px;
  font-weight: 600;
  line-height: 28px;
  font-variant-numeric: tabular-nums;
}

.dash-todo__hint {
  margin-top: 2px;
  color: var(--crm-text-tertiary);
  font-size: var(--crm-font-caption-size);
  line-height: var(--crm-font-caption-line);
}

/* 同一行的卡片必须等高：grid 用默认 stretch，行高由最高的那张决定，
   短内容卡的空白留在卡片内部（空态/列表在其中居中或顶部对齐），不外溢成错落。 */
.dash-split {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: var(--crm-space-section);
  align-items: stretch;
}

.dash-split > .crm-panel {
  min-height: 360px;
}

.dash-trio {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--crm-space-section);
  align-items: stretch;
}

.dash-trio > .crm-panel {
  min-height: 268px;
}

/* 销售排行：名次徽标 + 金额条，条长按第一名归一 */
.dash-rank {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: var(--crm-space-field) 0 0;
  padding: 0;
  list-style: none;
}

.dash-rank__item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.dash-rank__no {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: var(--crm-surface-sunken);
  color: var(--crm-text-secondary);
  font-size: 12px;
  font-weight: 600;
  line-height: 22px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.dash-rank__no--top {
  background: rgb(32 128 240 / 12%);
  color: #2080f0;
}

.dash-rank__body {
  flex: 1;
  min-width: 0;
}

.dash-rank__line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.dash-rank__name {
  overflow: hidden;
  color: var(--crm-text);
  font-size: 13px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dash-rank__amount {
  flex-shrink: 0;
  color: var(--crm-text);
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.dash-rank__track {
  overflow: hidden;
  height: 6px;
  margin-top: 4px;
  border-radius: 999px;
  background: var(--crm-surface-sunken);
}

.dash-rank__bar {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: #2080f0;
  transition: width 0.2s ease;
}

.dash-rank__sub {
  overflow: hidden;
  margin: 3px 0 0;
  color: var(--crm-text-tertiary);
  font-size: 12px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 列表：整行可点，hover 只换底色，不做位移动画（列表里位移动画会晃眼） */
.dash-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: var(--crm-space-field) 0 0;
  padding: 0;
  list-style: none;
}

.dash-row {
  display: flex;
  width: 100%;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 10px;
  border: none;
  border-radius: 8px;
  background: var(--crm-surface-muted);
  text-align: left;
  cursor: pointer;
  transition: background 0.15s;
}

.dash-row:hover {
  background: var(--crm-surface-sunken);
}

.dash-row__main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.dash-row__title {
  overflow: hidden;
  color: var(--crm-text);
  font-size: 13px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dash-row__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  color: var(--crm-text-tertiary);
  font-size: 12px;
  line-height: 16px;
}

.dash-row__content {
  display: -webkit-box;
  overflow: hidden;
  color: var(--crm-text-secondary);
  font-size: 12px;
  line-height: 17px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.dash-row__value {
  flex-shrink: 0;
  color: var(--crm-text);
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.dash-row__danger {
  color: #d03050;
}

.dash-row--stack .dash-row__main {
  width: 100%;
}

/* 运营汇总：八个读数排一行，等宽数字保证上下对齐 */
.dash-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(96px, 1fr));
  gap: var(--crm-space-gap);
  margin-top: var(--crm-space-field);
}

.dash-summary__item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border-radius: var(--crm-radius-panel);
  background: var(--crm-surface-muted);
}

.dash-summary__label {
  color: var(--crm-text-secondary);
  font-size: var(--crm-font-caption-size);
  line-height: var(--crm-font-caption-line);
}

.dash-summary__count {
  color: var(--crm-text);
  font-size: 18px;
  font-weight: 600;
  line-height: 24px;
  font-variant-numeric: tabular-nums;
}

/**
 * 页头快捷入口：不用实心按钮，quaternary 无描边、hover 才出底，
 * 八个入口挤在页头才不会把「工作台」标题压成配角。
 */
.dash-quick {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 2px 4px;
}

@media (max-width: 1280px) {
  .dash-split {
    grid-template-columns: 1fr;
  }

  .dash-trio {
    grid-template-columns: 1fr;
  }
}
</style>
