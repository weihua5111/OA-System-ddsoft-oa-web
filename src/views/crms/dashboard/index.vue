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
 *
 * 20261103-chenweihua-改卡片式布局：
 *   原来整页被一张 NCard 包住（外层 CrmPageShell 本身就是卡片），
 *   里面又嵌三张 `:bordered="false"` 的 NCard —— 嵌套卡片没有自己的底色与描边，
 *   三块内容糊在同一张白卡里，分不出「漏斗」「待办」「快捷入口」是三块东西。
 *
 *   改成：
 *   ① 外层用 CrmPageShell 的 variant="plain"，不再套外壳卡；
 *   ② 每个区块是**独立的**面板卡（.crm-panel），有各自的底色、圆角与阴影；
 *   ③ 区块标题从 NCard 的 title 换成 h3.crm-section-title + 说明文字，
 *      层级从 h2（页面标题）到 h3（区块标题），读屏和视觉都对得上；
 *   ④ 区块之间靠 16px 间距分开，不再靠一张大卡把它们圈在一起。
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
  <CrmPageShell variant="plain" title="工作台" description="客户、商机、订单与待办的当日概览">
    <template #extra>
      <NButton :loading="loading" @click="loadData">刷新</NButton>
    </template>

    <NAlert v-if="!canView" type="warning" :bordered="false">
      当前账号没有查看工作台数据的权限（{{ STAT_PERMS.view.code }}）。
    </NAlert>

    <template v-else>
      <!-- 经营概览：六张指标卡 -->
      <section class="crm-dashboard__section">
        <h3 class="crm-section-title">经营概览</h3>
        <p class="crm-section-desc">客户、线索、商机、订单与成交回款的当前总量</p>
        <div class="crm-dashboard__metrics">
          <DashboardMetricCard
            v-for="card in overviewCards"
            :key="card.label"
            :label="card.label"
            :value="card.value"
            :hint="card.hint"
            :tone="card.tone"
          />
        </div>
      </section>

      <!-- 漏斗 + 我的待办 -->
      <div class="crm-dashboard__grid">
        <section class="crm-panel crm-dashboard__card">
          <h3 class="crm-section-title">销售漏斗</h3>
          <p class="crm-section-desc">各阶段的在谈商机数量分布</p>
          <DashboardFunnel v-if="funnel.length" :stages="funnel" />
          <NEmpty v-else-if="!loading" description="暂无漏斗数据" size="small" />
        </section>

        <section class="crm-panel crm-dashboard__card">
          <h3 class="crm-section-title">我的待办</h3>
          <p class="crm-section-desc">需要我处理的事项，点一下直接进对应页面</p>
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
        </section>
      </div>

      <!-- 运营汇总 -->
      <section class="crm-panel crm-dashboard__card">
        <h3 class="crm-section-title">运营汇总</h3>
        <p class="crm-section-desc">各类单据与触达动作的当期数量</p>
        <div class="crm-dashboard__summary">
          <div v-for="item in summaryCards" :key="item.label" class="crm-dashboard__summary-item">
            <span class="crm-dashboard__summary-label">{{ item.label }}</span>
            <span class="crm-dashboard__summary-count">{{ formatCrmNumber(item.count) }}</span>
          </div>
        </div>
      </section>

      <!-- 快捷入口 -->
      <section class="crm-panel crm-dashboard__card">
        <h3 class="crm-section-title">快捷入口</h3>
        <p class="crm-section-desc">常用的几个业务页面</p>
        <div class="crm-dashboard__links">
          <NButton v-for="link in quickLinks" :key="link.path" size="small" @click="go(link.path)">
            {{ link.label }}
          </NButton>
        </div>
      </section>
    </template>
  </CrmPageShell>
</template>

<style scoped>
/**
 * 区块：标题 + 说明 + 内容。
 *
 * 工作台是 plain 模式（外壳不出卡），所以每个区块自己是一张 .crm-panel 面板卡，
 * 区块之间靠 16px 间距分开 —— 不再是「一张大卡里塞三块」。
 */
.crm-dashboard__section {
  display: flex;
  flex-direction: column;
  gap: var(--crm-space-field);
}

.crm-dashboard__metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: var(--crm-space-gap);
  margin-top: var(--crm-space-field);
}

.crm-dashboard__grid {
  display: grid;
  grid-template-columns: 3fr 2fr;
  gap: var(--crm-space-section);
  align-items: stretch;
}

.crm-dashboard__card {
  gap: var(--crm-space-field);
}

/**
 * 待办条目：整块可点，所以做成「卡片里的卡片」。
 * hover 时浮起一点 + 主色描边，鼠标移上去就知道能点。
 */
.crm-dashboard__todo {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: var(--crm-space-gap);
  margin-top: var(--crm-space-field);
}

.crm-dashboard__todo-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px;
  border: 1px solid var(--crm-hairline);
  border-left: 3px solid var(--crm-hairline-strong);
  border-radius: var(--crm-radius-panel);
  background: var(--crm-surface-muted);
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}

.crm-dashboard__todo-item:hover {
  border-color: var(--crm-hairline-strong);
  border-left-color: #2080f0;
  box-shadow: var(--crm-shadow-pop);
}

.crm-dashboard__todo-label {
  color: var(--crm-text-secondary);
  font-size: var(--crm-font-caption-size);
  line-height: var(--crm-font-caption-line);
}

.crm-dashboard__todo-count {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.crm-dashboard__todo-count--warning {
  color: #d97706;
}

.crm-dashboard__todo-hint {
  color: var(--crm-text-tertiary);
  font-size: var(--crm-font-caption-size);
  line-height: var(--crm-font-caption-line);
}

/**
 * 运营汇总：八个读数排成一行网格。
 * 读数用等宽数字（tabular-nums），位数不同的数字上下才齐平。
 */
.crm-dashboard__summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(96px, 1fr));
  gap: var(--crm-space-gap);
  margin-top: var(--crm-space-field);
}

.crm-dashboard__summary-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border-radius: var(--crm-radius-panel);
  background: var(--crm-surface-muted);
}

.crm-dashboard__summary-label {
  color: var(--crm-text-secondary);
  font-size: var(--crm-font-caption-size);
  line-height: var(--crm-font-caption-line);
}

.crm-dashboard__summary-count {
  color: var(--crm-text);
  font-size: 18px;
  font-weight: 600;
  line-height: 24px;
  font-variant-numeric: tabular-nums;
}

.crm-dashboard__links {
  display: flex;
  flex-wrap: wrap;
  gap: var(--crm-space-field);
  margin-top: var(--crm-space-field);
}

@media (max-width: 1100px) {
  .crm-dashboard__grid {
    grid-template-columns: 1fr;
  }
}
</style>
