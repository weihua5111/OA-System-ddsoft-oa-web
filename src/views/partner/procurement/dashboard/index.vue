<script setup lang="ts">
// 20261115-mavis：采购总览页（采购门户内部作业台首页）。
// 依赖：demo/procurement、demo/procurement-metrics、demo/identity、PvPage/PvStatCard/PvChart。
// 被依赖：路由 /partner/procurement/dashboard。
// 约束：指标全部由数据层实时计算，页面不自造口径；枚举一律经字典映射中文；演示数据不支持的写操作只提示不落库。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import PvChart from '../../components/PvChart.vue';
import PvPage from '../../components/PvPage.vue';
import PvStatCard from '../../components/PvStatCard.vue';
import { currentIdentity } from '../../demo/identity';
import { noticeTypeLabel, pdb, pendingActionsOf } from '../../demo/procurement';
import { overviewMetrics, projectTypeMetrics, stageFunnel } from '../../demo/procurement-metrics';

defineOptions({ name: 'PqProcurementDashboard' });

const router = useRouter();

const overview = computed(() => overviewMetrics());
const funnel = computed(() => stageFunnel());
const categories = computed(() => projectTypeMetrics());
const pendingCount = computed(() => pendingActionsOf(currentIdentity.value));

/** 金额统一带单位，避免各指标口径不一致 */
function amount(value: number): string {
  return `${value.toLocaleString('zh-CN', { maximumFractionDigits: 1 })} 万元`;
}

function dateText(value: string): string {
  return new Date(value).toLocaleDateString('zh-CN');
}

/** 各阶段待办：按采购员日常动作口径统计未完成项 */
const stageTodos = computed(() => [
  {
    label: '公告待发布',
    value: pdb.notices.filter(n => n.status === 'draft').length
  },
  {
    label: '报名待资格审核',
    value: pdb.registrations.filter(r => r.status === 'applied' || r.status === 'qualifying').length
  },
  {
    label: '保证金待核验',
    value: pdb.deposits.filter(d => d.status === 'paid').length
  },
  {
    label: '评标委员会待组建',
    value: pdb.evaluations.filter(e => e.status === 'committee_formed').length
  },
  {
    label: '评标待出报告',
    value: pdb.evaluations.filter(e => e.status === 'reviewing' || e.status === 'scored').length
  },
  {
    label: '待定标',
    value: pdb.awards.filter(a => a.status === 'approving').length
  },
  {
    label: '异议待处理',
    value: pdb.awards.filter(a => a.status === 'objected').length
  }
]);

/** 最新公告：按发布时间倒序取前 6 条 */
const latestNotices = computed(() =>
  [...pdb.notices].sort((a, b) => b.publishAt.localeCompare(a.publishAt)).slice(0, 6)
);

const categoryChart = computed(() => categories.value.map(c => ({ label: c.name, value: c.count })));

function openNoticeList(): void {
  router.push('/partner/procurement/notices');
}
</script>

<template>
  <PvPage title="采购总览" desc="指标来自采购门户演示数据，由采购项目、报名、投标与定标记录实时计算">
    <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi>
        <PvStatCard
          :label="`在线项目（${amount(overview.onlineAmount)}）`"
          :value="`${overview.onlineCount} 个`"
          icon="mdi:briefcase-outline"
          tone="primary"
        />
      </NGi>
      <NGi>
        <PvStatCard
          :label="`成交项目（${amount(overview.dealAmount)}）`"
          :value="`${overview.dealCount} 个`"
          icon="mdi:check-decagram-outline"
          tone="success"
        />
      </NGi>
      <NGi>
        <PvStatCard label="报名供应商" :value="`${overview.supplierCount} 家`" icon="mdi:factory" tone="info" />
      </NGi>
      <NGi>
        <PvStatCard
          label="待处理事项"
          :value="`${pendingCount} 项`"
          icon="mdi:clipboard-alert-outline"
          tone="warning"
        />
      </NGi>
    </NGrid>

    <div class="pv-row">
      <section class="pv-panel">
        <div class="p-head">阶段流转漏斗</div>
        <PvChart type="funnel" :data="funnel" :height="180" unit="个" />
      </section>

      <section class="pv-panel">
        <div class="p-head">各阶段待办</div>
        <div v-if="stageTodos.length" class="todo-list">
          <div v-for="item in stageTodos" :key="item.label" class="todo-row">
            <span class="todo-label">{{ item.label }}</span>
            <span class="todo-value">{{ item.value }}</span>
          </div>
        </div>
        <NEmpty v-else description="暂无待办事项" />
      </section>
    </div>

    <div class="pv-row pv-row-wide">
      <section class="pv-panel">
        <div class="p-head">
          <span>最新公告</span>
          <NButton size="small" quaternary type="primary" @click="openNoticeList">全部公告</NButton>
        </div>
        <div v-if="latestNotices.length" class="notice-list">
          <div v-for="notice in latestNotices" :key="notice.id" class="notice-row" @click="openNoticeList">
            <div class="notice-main">
              <div class="notice-title">{{ notice.title }}</div>
              <div class="notice-sub">{{ noticeTypeLabel[notice.type] }} · {{ dateText(notice.publishAt) }}</div>
            </div>
            <NTag size="small" :bordered="false">{{ notice.scope === 'public' ? '公开' : '邀请' }}</NTag>
          </div>
        </div>
        <NEmpty v-else description="暂无公告" />
      </section>

      <section class="pv-panel">
        <div class="p-head">项目类型分布</div>
        <PvChart type="donut" :data="categoryChart" :height="180" unit="个" />
        <div class="amount-note">
          在线金额 {{ amount(overview.onlineAmount) }}；成交金额 {{ amount(overview.dealAmount) }}
        </div>
      </section>
    </div>
  </PvPage>
</template>

<style scoped>
.pv-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.pv-row-wide {
  grid-template-columns: 1.4fr 1fr;
}

.pv-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}

.p-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}

.todo-list,
.notice-list {
  display: flex;
  flex-direction: column;
}

.todo-row,
.notice-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 4px;
  font-size: 13px;
  border-bottom: 1px solid var(--pv-border-soft);
  transition: background-color 0.15s ease;
}

.notice-row {
  cursor: pointer;
}

.todo-row:hover,
.notice-row:hover {
  background-color: var(--pv-fill);
}

.todo-label {
  color: var(--pv-text-2);
}

.todo-value {
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}

.notice-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.notice-title {
  overflow: hidden;
  font-weight: 600;
  color: var(--pv-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notice-sub {
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-faint);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.amount-note {
  font-size: 12px;
  color: var(--pv-muted);
}

@media (max-width: 1100px) {
  .pv-row,
  .pv-row-wide {
    grid-template-columns: 1fr;
  }
}
</style>
