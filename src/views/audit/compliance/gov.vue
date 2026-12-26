<script setup lang="ts">
// 20261225-chenweihua：FE-W15-01 合规治理（合规组织 / 年度合规计划 / SMART 目标）。
// 数据出口：complianceApi.gov；演示态内存读写，无占位空态。
import { computed, defineOptions, h, onMounted, ref } from 'vue';
import { NDataTable, NEmpty, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { complianceApi } from '../api/compliance-core-ext-api';
import { errText, toastError } from '../feedback';
import type { ComplianceGoal, ComplianceOrg, CompliancePlan } from '../demo/ext/compliance-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';

defineOptions({ name: 'ComplianceGov' });

const loading = ref(false);
const err = ref('');
const orgs = ref<ComplianceOrg[]>([]);
const plans = ref<CompliancePlan[]>([]);
const goals = ref<ComplianceGoal[]>([]);

const ROLE_MAP: Record<string, string> = {
  COMMITTEE: '决策机构',
  COO: '合规官',
  LIAISON: '联络员'
};

const PLAN_STATUS_MAP: Record<string, { label: string; type: 'success' | 'warning' | 'default' | 'error' }> = {
  PLANNING: { label: '规划中', type: 'default' },
  PENDING: { label: '待启动', type: 'default' },
  IN_PROGRESS: { label: '进行中', type: 'warning' },
  DONE: { label: '已完成', type: 'success' },
  OVERDUE: { label: '超期', type: 'error' }
};

const MILESTONE_STATUS_MAP: Record<string, string> = {
  DONE: '已完成',
  IN_PROGRESS: '进行中',
  PENDING: '待启动',
  OVERDUE: '已超期'
};

const GOAL_STATUS_MAP: Record<string, { label: string; type: 'success' | 'warning' | 'default' }> = {
  ON_TRACK: { label: '正常推进', type: 'success' },
  AT_RISK: { label: '存在风险', type: 'warning' },
  DONE: { label: '已完成', type: 'default' }
};

function milestoneTagType(status: string): 'success' | 'warning' | 'default' {
  if (status === 'DONE') return 'success';
  if (status === 'IN_PROGRESS') return 'warning';
  return 'default';
}

const activeOrgCount = computed(() => orgs.value.filter(o => o.status === 'ACTIVE').length);
const inProgressPlanCount = computed(() => plans.value.filter(p => p.status === 'IN_PROGRESS').length);
const openGoalCount = computed(() => goals.value.filter(g => g.status !== 'DONE').length);

const orgColumns = [
  {
    title: '角色',
    key: 'roleType',
    width: 110,
    render: (o: ComplianceOrg) =>
      h(NTag, { size: 'small', bordered: false, type: 'info' }, () => ROLE_MAP[o.roleType] || o.roleType)
  },
  {
    title: '组织 / 部门',
    key: 'orgName',
    minWidth: 180,
    render: (o: ComplianceOrg) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'cell-name' }, o.orgName),
        h('div', { class: 'cell-sub' }, o.department)
      ])
  },
  { title: '责任人', key: 'personName', width: 90 },
  { title: '职务', key: 'title', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '主要职责', key: 'duties', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (o: ComplianceOrg) =>
      h(NTag, { size: 'small', bordered: false, type: o.status === 'ACTIVE' ? 'success' : 'default' }, () =>
        o.status === 'ACTIVE' ? '在岗' : '停用'
      )
  }
];

const planColumns = [
  { title: '计划编号', key: 'code', width: 130, render: (p: CompliancePlan) => h('span', { class: 'mono' }, p.code) },
  {
    title: '计划事项',
    key: 'title',
    minWidth: 240,
    render: (p: CompliancePlan) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'cell-name' }, p.title),
        h(
          'div',
          { class: 'milestones' },
          p.milestones.map(m =>
            h(
              NTag,
              {
                key: m.name,
                size: 'tiny',
                bordered: false,
                type: milestoneTagType(m.status)
              },
              () => `${MILESTONE_STATUS_MAP[m.status] || m.status} · ${m.name}`
            )
          )
        )
      ])
  },
  { title: '责任人', key: 'ownerName', width: 90 },
  {
    title: '起止时间',
    key: 'dateRange',
    width: 170,
    render: (p: CompliancePlan) => h('span', { class: 'cell-sub' }, `${p.startDate} ~ ${p.endDate}`)
  },
  {
    title: '进度',
    key: 'progress',
    width: 170,
    render: (p: CompliancePlan) =>
      h('div', { class: 'bar' }, [
        h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${p.progress}%` } })]),
        h('span', { class: 'bar-num' }, `${p.progress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (p: CompliancePlan) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: PLAN_STATUS_MAP[p.status].type },
        () => PLAN_STATUS_MAP[p.status].label
      )
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [orgList, planList, goalList] = await Promise.all([
      complianceApi.gov.orgs(),
      complianceApi.gov.plans(),
      complianceApi.gov.goals()
    ]);
    orgs.value = orgList;
    plans.value = planList;
    goals.value = goalList;
  } catch (e) {
    err.value = errText(e);
    toastError(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <AuditPage
    title="合规治理"
    desc="合规组织架构、年度合规计划节点与 SMART 目标分解；覆盖决策机构、合规官与部门联络员三层"
  >
    <PageAiAdvice page-key="compliance/gov" />
    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-num">{{ activeOrgCount }}</span>
          <span class="kpi-label">在册合规角色成员</span>
          <span class="kpi-sub">决策机构 / 合规官 / 部门联络员</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ plans.length }}</span>
          <span class="kpi-label">年度合规计划</span>
          <span class="kpi-sub">{{ inProgressPlanCount }} 项正在推进</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ goals.length }}</span>
          <span class="kpi-label">SMART 目标</span>
          <span class="kpi-sub">{{ openGoalCount }} 项目标待收尾</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ inProgressPlanCount }}</span>
          <span class="kpi-label">进行中计划</span>
          <span class="kpi-sub">按里程碑节点跟踪闭环</span>
        </div>
      </div>

      <PanelCard title="合规组织" extra="三层合规治理架构：决策机构 → 合规官 → 部门联络员">
        <NDataTable
          class="dt"
          :columns="orgColumns"
          :data="orgs"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ComplianceOrg) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无合规组织" size="small" />
          </template>
        </NDataTable>
      </PanelCard>

      <PanelCard title="年度合规计划" extra="节点状态与完成进度">
        <NDataTable
          class="dt"
          :columns="planColumns"
          :data="plans"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: CompliancePlan) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无年度合规计划" size="small" />
          </template>
        </NDataTable>
      </PanelCard>

      <PanelCard title="SMART 目标" extra="具体 / 可衡量 / 可达成 / 相关性 / 时限 五维评价">
        <div v-if="goals.length" class="goal-grid">
          <div v-for="g in goals" :key="g.id" class="goal-card">
            <div class="goal-head">
              <div class="goal-name">{{ g.name }}</div>
              <NTag size="small" :bordered="false" :type="GOAL_STATUS_MAP[g.status].type">
                {{ GOAL_STATUS_MAP[g.status].label }}
              </NTag>
            </div>
            <div class="goal-meta">
              <span class="mono">{{ g.code }}</span>
              <span>责任人：{{ g.ownerName }}</span>
              <span>{{ g.period }}</span>
            </div>
            <div class="bar">
              <div class="bar-track">
                <div class="bar-fill" :style="{ width: `${g.progress}%` }"></div>
              </div>
              <span class="bar-num">{{ g.progress }}%</span>
            </div>
            <dl class="smart-list">
              <div class="smart-row">
                <dt>具体</dt>
                <dd>{{ g.specific }}</dd>
              </div>
              <div class="smart-row">
                <dt>可衡量</dt>
                <dd>{{ g.measurable }}</dd>
              </div>
              <div class="smart-row">
                <dt>可达成</dt>
                <dd>{{ g.achievable }}</dd>
              </div>
              <div class="smart-row">
                <dt>相关性</dt>
                <dd>{{ g.relevant }}</dd>
              </div>
              <div class="smart-row">
                <dt>时限</dt>
                <dd>{{ g.timeBound }}</dd>
              </div>
            </dl>
          </div>
        </div>
        <NEmpty v-else description="暂无 SMART 目标" size="small" class="goal-empty" />
      </PanelCard>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  min-width: 0;
}
.kpi-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-text-2);
}
.kpi-sub {
  font-size: 12px;
  color: var(--pv-muted);
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.cell-name) {
  font-size: 12px;
  color: var(--pv-text);
}
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.milestones) {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}
.bar {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.bar) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.bar-track {
  flex: 1 1 auto;
  min-width: 80px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.bar-track) {
  flex: 1 1 auto;
  min-width: 80px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.bar-num {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.dt :deep(.bar-num) {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.goal-empty {
  padding: 24px 0;
}
.goal-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 16px;
}
.goal-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
  min-width: 0;
}
.goal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.goal-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.4;
}
.goal-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.goal-meta .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
}
.smart-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
}
.smart-row {
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr);
  gap: 10px;
  font-size: 12px;
}
.smart-row dt {
  color: var(--pv-muted);
}
.smart-row dd {
  margin: 0;
  color: var(--pv-text-2);
  line-height: 1.5;
}
</style>
