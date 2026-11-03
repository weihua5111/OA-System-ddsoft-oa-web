<script setup lang="ts">
/**
 * 客户关系管理中台 · 工作台
 *
 * 20261026-chenweihua：
 * - 三个接口各管一块：概览（/crm/stat/dashboard）给主体指标，
 *   汇总（/crm/stat/summary）给运营侧的量，漏斗（/crm/stat/funnel）给销售过程；
 *   拼在一页是因为工作台要的是「一眼看完」，不是「每个数字都能点进去」；
 * - 三个接口并发取，任一失败都不清空其它两块 —— 工作台挂掉一半比全挂更难排查；
 * - 图表用 CSS 横条：这里要画的只是几条带标签的横条，
 *   为它引一套图表运行时不划算，CSS 条还能跟着暗色主题走；
 * - 本页没有筛选区与数据表格：/crm/stat/dashboard 返回的是一组概览计数而不是行数据，
 *   工作台的形态是「指标卡 + 漏斗 + 待办」，不是一张可以排序翻页的清单。
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { fetchCrmDashboard, fetchCrmFunnel, fetchCrmSummary } from '@/service/api/crms';
import { useAuth } from '@/hooks/business/auth';
import type { CrmDashboardVO, CrmFunnelVO, CrmSummaryVO } from '@/types/api/crms';
import { formatCrmAmount, formatCrmNumber } from '@/views/crms/utils/format';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import { STAT_PERMS } from '@/views/crms/stat/perms';
import DashboardFunnel from './components/DashboardFunnel.vue';
import DashboardMetricCard from './components/DashboardMetricCard.vue';

defineOptions({ name: 'CrmDashboard' });

const router = useRouter();
const { hasAuth } = useAuth();

/** 工作台的三个接口都在 /crm/stat/** 下，没有查看权限时整页数据都取不到 */
const canView = computed(() => hasAuth(STAT_PERMS.view.code));

const overview = ref<CrmDashboardVO | null>(null);
const summary = ref<CrmSummaryVO | null>(null);
const funnel = ref<CrmFunnelVO[]>([]);
const loading = ref(false);

/** 快捷入口：工作台的价值之一是少点几次鼠标 */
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

async function loadData(): Promise<void> {
  if (!canView.value) return;
  loading.value = true;
  // 三个接口并发：任一失败由请求层冒泡，页面里不清空其它两块
  const [overviewResult, summaryResult, funnelResult] = await Promise.allSettled([
    fetchCrmDashboard(),
    fetchCrmSummary(),
    fetchCrmFunnel()
  ]);
  if (overviewResult.status === 'fulfilled') overview.value = overviewResult.value;
  if (summaryResult.status === 'fulfilled') summary.value = summaryResult.value;
  if (funnelResult.status === 'fulfilled') funnel.value = funnelResult.value;
  loading.value = false;
}

/** 经营主体指标 */
const overviewCards = computed(() => {
  const value = overview.value;
  return [
    { label: '客户数', value: formatCrmNumber(value?.customerCount), hint: '客户库总数', tone: 'primary' as const },
    { label: '线索数', value: formatCrmNumber(value?.leadCount), hint: '销售线索总数', tone: 'info' as const },
    { label: '商机数', value: formatCrmNumber(value?.opportunityCount), hint: '商机总数', tone: 'primary' as const },
    { label: '订单数', value: formatCrmNumber(value?.orderCount), hint: '订单总数', tone: 'info' as const },
    { label: '成交额', value: formatCrmAmount(value?.dealAmount), hint: '已成交金额', tone: 'success' as const },
    { label: '回款额', value: formatCrmAmount(value?.receivedAmount), hint: '已回款金额', tone: 'success' as const }
  ];
});

/** 待办事项 */
const todoCards = computed(() => {
  const value = overview.value;
  return [
    { label: '待办任务', count: value?.pendingTaskCount ?? 0, path: '/crms/office/task', tone: 'warning' as const },
    { label: '待审批', count: value?.pendingApprovalCount ?? 0, path: '/crms/approval/list', tone: 'warning' as const }
  ];
});

/** 运营侧汇总量 */
const summaryCards = computed(() => {
  const value = summary.value;
  return [
    { label: '审批单', count: value?.approvalCount ?? 0 },
    { label: '任务', count: value?.taskCount ?? 0 },
    { label: '工作报告', count: value?.workReportCount ?? 0 },
    { label: '工单', count: value?.workOrderCount ?? 0 },
    { label: '短信发送', count: value?.smsSentCount ?? 0 },
    { label: '邮件发送', count: value?.emailSentCount ?? 0 },
    { label: '通话', count: value?.callCount ?? 0 },
    // 考勤数不补 0：后端在数据源不可用时返回 null，补 0 就等于宣称「本期没人打卡」。
    // formatCrmNumber 会把 null 渲染成「—」。
    { label: '考勤', count: value?.attendanceCount }
  ];
});

function go(path: string): void {
  router.push(path);
}

onMounted(() => loadData().catch(() => undefined));
</script>

<template>
  <CrmPageShell title="工作台" description="客户、商机、订单与待办的当日概览">
    <template #extra>
      <NButton :loading="loading" @click="loadData">刷新</NButton>
    </template>

    <NAlert v-if="!canView" type="warning" :bordered="false">
      当前账号没有查看工作台数据的权限（{{ STAT_PERMS.view.code }}）。
    </NAlert>

    <template v-else>
      <div class="crm-dashboard__cards">
        <DashboardMetricCard
          v-for="card in overviewCards"
          :key="card.label"
          :label="card.label"
          :value="card.value"
          :hint="card.hint"
          :tone="card.tone"
        />
      </div>

      <div class="crm-dashboard__grid">
        <NCard title="销售漏斗" :bordered="false" size="small" class="crm-dashboard__card">
          <DashboardFunnel v-if="funnel.length" :stages="funnel" />
          <NEmpty v-else-if="!loading" description="暂无漏斗数据" size="small" />
        </NCard>

        <NCard title="我的待办" :bordered="false" size="small" class="crm-dashboard__card">
          <div class="crm-dashboard__todo">
            <button
              v-for="item in todoCards"
              :key="item.label"
              type="button"
              class="crm-dashboard__todo-item"
              @click="go(item.path)"
            >
              <span class="crm-dashboard__todo-label">{{ item.label }}</span>
              <span class="crm-dashboard__todo-count" :class="`crm-dashboard__todo-count--${item.tone}`">
                {{ formatCrmNumber(item.count) }}
              </span>
              <span class="crm-dashboard__todo-hint">点击进入处理 →</span>
            </button>
          </div>
          <NDivider class="crm-dashboard__divider" />
          <div class="crm-dashboard__summary">
            <div v-for="item in summaryCards" :key="item.label" class="crm-dashboard__summary-item">
              <span class="crm-dashboard__summary-label">{{ item.label }}</span>
              <span class="crm-dashboard__summary-count">{{ formatCrmNumber(item.count) }}</span>
            </div>
          </div>
        </NCard>
      </div>
    </template>

    <NCard title="快捷入口" :bordered="false" size="small" class="crm-dashboard__links">
      <NSpace :size="8">
        <NButton v-for="link in quickLinks" :key="link.path" size="small" @click="go(link.path)">
          {{ link.label }}
        </NButton>
      </NSpace>
    </NCard>
  </CrmPageShell>
</template>

<style scoped>
.crm-dashboard__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}

.crm-dashboard__grid {
  display: grid;
  grid-template-columns: 3fr 2fr;
  gap: 12px;
  align-items: start;
}

.crm-dashboard__card {
  margin-bottom: 12px;
}

.crm-dashboard__todo {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 12px;
}

.crm-dashboard__todo-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  border: 1px solid var(--n-border-color, rgba(128, 128, 128, 0.16));
  border-radius: 8px;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.crm-dashboard__todo-item:hover {
  border-color: #2080f0;
}

.crm-dashboard__todo-label {
  font-size: 13px;
  opacity: 0.7;
}

.crm-dashboard__todo-count {
  font-size: 24px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.crm-dashboard__todo-count--warning {
  color: #d97706;
}

.crm-dashboard__todo-hint {
  font-size: 12px;
  opacity: 0.5;
}

.crm-dashboard__divider {
  margin: 12px 0;
}

.crm-dashboard__summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
  gap: 8px;
}

.crm-dashboard__summary-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.crm-dashboard__summary-label {
  font-size: 12px;
  opacity: 0.6;
}

.crm-dashboard__summary-count {
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.crm-dashboard__links {
  margin-top: 12px;
}

@media (max-width: 1100px) {
  .crm-dashboard__grid {
    grid-template-columns: 1fr;
  }
}
</style>
