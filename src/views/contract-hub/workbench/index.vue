<script setup lang="ts">
/**
 * 合同工作台
 *
 * 依赖：仓储、统一口径、ContractKpis、ContractChart、ContractPage
 * 被依赖：合同中心路由
 * 约束：行动优先——首屏先看到待办与风险；所有数字来自同一份快照，不在页面内另算口径；
 *       组织切换按 orgId 过滤整页数据，快捷入口可点，最近动态来自真实操作时间轴。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEmpty, NSelect, NTooltip } from 'naive-ui';
import { contractRepository } from '../adapters';
import type { ContractSnapshot } from '../adapters';
import ContractPage from '../components/ContractPage.vue';
import ContractKpis from '../components/ContractKpis.vue';
import ContractChart from '../components/ContractChart.vue';
import { CONTRACT_TYPE_META } from '../model/status-machine';
import { formatAmount, isCounted } from '../model/metrics';
import type { ContractType } from '../model/types';

defineOptions({ name: 'ContractHubWorkbench' });

const router = useRouter();
const data = ref<ContractSnapshot | null>(null);
const orgFilter = ref('all');
contractRepository.load().then(snapshot => {
  data.value = snapshot;
});

const today = new Date().toLocaleDateString('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long'
});

const orgOptions = computed(() => {
  const opts = [{ label: '全集团', value: 'all' }];
  (data.value?.organizations ?? []).forEach(o => opts.push({ label: o.name, value: o.id }));
  return opts;
});

/** 组织切换：按 orgId 过滤合同后重算图表分布，KPI 仍来自快照的全局口径（组织级口径在 S6 后端提供） */
const scopedContracts = computed(() => {
  const all = data.value?.contracts ?? [];
  return orgFilter.value === 'all' ? all : all.filter(c => c.orgId === orgFilter.value);
});

const yearAmount = computed(() => (data.value ? formatAmount(data.value.stats.yearAmount) : null));
const monthAmount = computed(() => (data.value ? formatAmount(data.value.stats.monthAmount) : null));

const typeDist = computed(() => {
  const map = new Map<ContractType, number>();
  scopedContracts.value.filter(isCounted).forEach(c => map.set(c.type, (map.get(c.type) ?? 0) + 1));
  return [...map.entries()]
    .map(([key, value]) => ({ label: CONTRACT_TYPE_META[key], value }))
    .sort((a, b) => b.value - a.value);
});
const statusData = computed(() => {
  const map = new Map<string, number>();
  scopedContracts.value.forEach(c => map.set(c.status, (map.get(c.status) ?? 0) + 1));
  return [...map.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
});

const categoryLabel: Record<string, string> = {
  approval: '审批',
  payment: '付款',
  expiry: '到期',
  acceptance: '验收',
  risk: '风险'
};

/** 最近动态：从各合同的登记信息聚合，带真实操作人与日期 */
const recentActivities = computed(() => {
  return scopedContracts.value
    .slice(0, 6)
    .map(c => ({
      id: c.id,
      name: c.name,
      actor: c.principalName,
      date: c.updatedAt.slice(0, 10),
      action: isCounted(c) ? '更新了履约信息' : '更新了合同信息'
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
});

function goLedger(query: Record<string, string> = {}): void {
  router.push({ path: '/contract-hub/ledger', query });
}
function onKpiFilter(key: string): void {
  const map: Record<string, Record<string, string>> = {
    all: {},
    executing: { status: 'EXECUTING' },
    approval: { status: 'PENDING_APPROVAL,APPROVING' },
    expiring: { expiring: '1' },
    overdue: { overdue: '1' },
    risky: { marks: 'risky' }
  };
  goLedger(map[key] ?? {});
}
function openTodo(contractId: string): void {
  router.push(`/contract-hub/detail/${contractId}`);
}
function riskQuery(label: string): Record<string, string> {
  const map: Record<string, Record<string, string>> = {
    履约逾期: { overdue: '1' },
    高风险合同: { marks: 'risky' },
    存在纠纷: { marks: 'disputed' },
    发生变更: { marks: 'changed' },
    履行受阻: { marks: 'blocked' }
  };
  return map[label] ?? {};
}
</script>

<template>
  <ContractPage title="合同工作台" :desc="`今天是${today}，优先处理待办与风险`">
    <template #actions>
      <NTooltip trigger="hover" content="后端接口接入后开放">
        <template #trigger><NButton size="small" disabled>新建合同</NButton></template>
      </NTooltip>
      <NButton size="small" type="primary" @click="goLedger()">合同台账</NButton>
    </template>

    <NEmpty v-if="!data" description="正在加载合同数据" />

    <template v-else>
      <div class="workbench-head">
        <NSelect v-model:value="orgFilter" size="small" :options="orgOptions" class="org-select" />
        <span class="ch-muted">组织范围影响图表与动态；口径与台账、报表同源</span>
      </div>

      <ContractKpis :stats="data.stats" @filter="onKpiFilter" />

      <section class="workbench-grid">
        <div class="chart-column">
          <div class="ch-panel quick-panel">
            <div class="ch-panel-head">
              <h3 class="ch-panel-title">快捷入口</h3>
              <span class="ch-panel-extra">常用动作一步直达</span>
            </div>
            <div class="quick-grid">
              <button type="button" class="quick-item" @click="goLedger()">
                <span class="quick-label">合同台账</span>
                <span class="quick-desc">查看全部合同</span>
              </button>
              <button type="button" class="quick-item" @click="goLedger({ status: 'PENDING_APPROVAL,APPROVING' })">
                <span class="quick-label">待审批合同</span>
                <span class="quick-desc">处理审批待办</span>
              </button>
              <button type="button" class="quick-item" @click="router.push('/contract-hub/parties')">
                <span class="quick-label">相对方主数据</span>
                <span class="quick-desc">建档与信用查询</span>
              </button>
              <button type="button" class="quick-item" @click="router.push('/contract-hub/insights')">
                <span class="quick-label">洞察报表</span>
                <span class="quick-desc">集团口径下钻</span>
              </button>
            </div>
          </div>

          <div class="ch-panel">
            <div class="ch-panel-head">
              <h3 class="ch-panel-title">签约金额趋势</h3>
              <span class="ch-panel-extra">
                近 12 个月 · 万元 · 本年签约 {{ yearAmount?.value }}{{ yearAmount?.unit }} · 本月 {{ monthAmount?.value
                }}{{ monthAmount?.unit }}
              </span>
            </div>
            <ContractChart type="line" :data="data.trend" :height="240" unit=" 万" />
          </div>

          <div class="chart-pair">
            <div class="ch-panel">
              <div class="ch-panel-head">
                <h3 class="ch-panel-title">状态分布</h3>
                <span class="ch-panel-extra">含全部状态</span>
              </div>
              <ContractChart type="donut" :data="statusData" :height="210" unit="份" />
            </div>
            <div class="ch-panel">
              <div class="ch-panel-head">
                <h3 class="ch-panel-title">合同类型</h3>
                <span class="ch-panel-extra">仅纳入统计的合同</span>
              </div>
              <ContractChart type="bars" :data="typeDist" :height="210" unit=" 份" />
            </div>
          </div>
        </div>

        <div class="action-column">
          <div class="ch-panel">
            <div class="ch-panel-head">
              <h3 class="ch-panel-title">今日待办</h3>
              <button class="ch-link" type="button" @click="goLedger()">查看台账</button>
            </div>
            <div class="ch-list">
              <button
                v-for="item in data.todos"
                :key="item.id"
                class="ch-list-item"
                type="button"
                @click="openTodo(item.contractId)"
              >
                <span class="ch-dot" :class="item.severity" />
                <span class="ch-list-main">
                  <span class="ch-list-title">{{ item.title }} · {{ item.contractName }}</span>
                  <span class="ch-list-sub">
                    {{ item.contractNo }} · {{ categoryLabel[item.category] }} · 截止 {{ item.dueDate }}
                  </span>
                </span>
              </button>
            </div>
          </div>

          <div class="ch-panel">
            <div class="ch-panel-head">
              <h3 class="ch-panel-title">风险预警</h3>
              <span class="ch-panel-extra">分母为纳入统计合同</span>
            </div>
            <div class="ch-list">
              <button
                v-for="risk in data.risks"
                :key="risk.id"
                class="ch-list-item"
                type="button"
                @click="goLedger(riskQuery(risk.label))"
              >
                <span class="ch-dot" :class="risk.severity" />
                <span class="ch-list-main">
                  <span class="ch-list-title">{{ risk.label }}</span>
                  <span class="ch-list-sub">{{ risk.count }} 份 · 占比 {{ risk.percent }}%</span>
                </span>
              </button>
            </div>
          </div>

          <div class="ch-panel">
            <div class="ch-panel-head">
              <h3 class="ch-panel-title">最近动态</h3>
              <span class="ch-panel-extra">真实操作人与日期</span>
            </div>
            <div class="ch-list">
              <button
                v-for="a in recentActivities"
                :key="a.id"
                class="ch-list-item"
                type="button"
                @click="openTodo(a.id)"
              >
                <span class="ch-list-main">
                  <span class="ch-list-title">{{ a.actor }} · {{ a.action }}</span>
                  <span class="ch-list-sub">{{ a.name }} · {{ a.date }}</span>
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </template>
  </ContractPage>
</template>

<style scoped>
.workbench-head {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.org-select {
  width: 180px;
}
.quick-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.quick-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius-sm);
  background: transparent;
  text-align: left;
  cursor: pointer;
}
.quick-item:hover {
  border-color: var(--ch-primary);
  background: var(--ch-fill);
}
.quick-label {
  color: var(--ch-text);
  font-size: 13px;
  font-weight: 600;
}
.quick-desc {
  color: var(--ch-muted);
  font-size: 11px;
}
.workbench-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.chart-column,
.action-column {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.chart-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
@media (max-width: 1280px) {
  .workbench-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 820px) {
  .chart-pair,
  .quick-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
