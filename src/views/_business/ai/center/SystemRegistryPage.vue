<script setup lang="ts">
/**
 * 系统接入台账。20261225-chenweihua：
 * 100+ 业务系统的接入情况分散在 Action Manifest、语义资产注册表与 Agent Mesh 三处，
 * 跨系统核对时没有统一入口；本页按业务域把三处已注册数据并到同一张台账里，
 * 只做汇总、筛选与中文状态映射，不复制后端口径，数据源缺失时只降级告警、不补假数据。
 */
import { computed, h, ref, resolveComponent } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { useAuth } from '@/hooks/business/auth';
import type { AiCenterActionManifest, AiCenterMeshAgent } from '@/types/api/ai-center';
import { AI_PERMS } from '../perms';
import { formatNumber } from '../shared';
import DomainLedgerPanel from './DomainLedgerPanel.vue';
import {
  deriveGovernanceKpis,
  domainLabel,
  domainOf,
  groupActionsByDomain,
  groupOntologyByKind,
  isControlledAction,
  riskLevelOf
} from './model';
import type { DomainRow, OntologyKindRow, RiskLevel } from './model';
import { useCenterData } from './useCenterData';

defineOptions({ name: 'AiCenterSystemRegistryPage' });

type TagTone = 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error';
interface KpiItem {
  key: string;
  label: string;
  value: string;
  sub: string;
  warn?: boolean;
}
type SelectOption = {
  label: string;
  value: string;
};

/** 渲染函数里的 Naive 组件由 unplugin-vue-components 在编译期按需导入；双引号写法用于命中插件匹配，勿改为单引号 */
// prettier-ignore
const Tag = resolveComponent("NTag");

const RISK_TONE: Record<RiskLevel, TagTone> = { L0: 'default', L1: 'info', L2: 'warning', L3: 'warning', L4: 'error' };
const RISK_OPTIONS: SelectOption[] = ['', 'L0', 'L1', 'L2', 'L3', 'L4'].map(value => ({
  label: value || '全部风险等级',
  value
}));
const ACTION_PAGINATION = { pageSize: 15 };
const WARN_STYLE = { color: 'var(--pv-warning)', fontVariantNumeric: 'tabular-nums' };
const TAG_STYLE = { borderRadius: '4px' };

const { hasAuth } = useAuth();
const { loading, actions, stats, ontology, meshAgents, warnings, reload } = useCenterData();

const canView = computed(() => hasAuth(AI_PERMS.overviewList.code));

const activeTab = ref('domain');
const domainFilter = ref('');
const riskFilter = ref('');
const keyword = ref('');
const agentOnly = ref(false);

const kpiSource = computed(() => deriveGovernanceKpis(actions.value, ontology.value, stats.value));

const kpis = computed<KpiItem[]>(() => {
  const k = kpiSource.value;
  const callablePct = k.actionTotal === 0 ? 0 : Math.round((k.agentCallable / k.actionTotal) * 100);
  return [
    {
      key: 'domains',
      label: '接入业务域',
      value: formatNumber(k.domainTotal),
      sub: `已注册能力 ${formatNumber(k.actionTotal)} 项`
    },
    { key: 'callable', label: 'Agent 可调用', value: formatNumber(k.agentCallable), sub: `占比 ${callablePct}%` },
    { key: 'controlled', label: '受控写入', value: formatNumber(k.controlledWrites), sub: '需确认或人工审批' },
    { key: 'highRisk', label: '高风险 L3+', value: formatNumber(k.highRisk), sub: 'L3 起必须走确认/审批', warn: true }
  ];
});

const warningText = computed(() => warnings.value.map(w => `${w.source}（${w.message}）`).join('；'));

const domainRows = computed<DomainRow[]>(() => groupActionsByDomain(actions.value));
const domainOptions = computed<SelectOption[]>(() => [
  { label: '全部业务域', value: '' },
  ...domainRows.value.map(row => ({ label: row.label, value: row.domain }))
]);
const ontologyRows = computed<OntologyKindRow[]>(() => groupOntologyByKind(ontology.value));
const hasFilter = computed(() =>
  Boolean(domainFilter.value || riskFilter.value || agentOnly.value || (keyword.value || '').trim())
);

const filteredActions = computed<AiCenterActionManifest[]>(() => {
  const kw = (keyword.value || '').trim().toLowerCase();
  return actions.value.filter(action => {
    if (domainFilter.value && domainOf(action.action) !== domainFilter.value) return false;
    if (riskFilter.value && riskLevelOf(action) !== riskFilter.value) return false;
    if (agentOnly.value && !action.agent_allowed) return false;
    if (!kw) return true;
    const name = String(action.display_name || '').toLowerCase();
    return action.action.toLowerCase().includes(kw) || name.includes(kw);
  });
});

function resetFilters(): void {
  domainFilter.value = '';
  riskFilter.value = '';
  keyword.value = '';
  agentOnly.value = false;
}
function domainRowKey(row: DomainRow): string {
  return row.domain;
}
function actionRowKey(row: AiCenterActionManifest): string {
  return `${row.action}@${row.version || '-'}`;
}
function ontologyRowKey(row: OntologyKindRow): string {
  return row.kind;
}
function meshRowKey(row: AiCenterMeshAgent): string {
  return String(row.agentId ?? row.code);
}
function isActiveStatus(status?: string): boolean {
  return String(status || '').toUpperCase() === 'ACTIVE';
}
function yesNo(flag?: boolean): string {
  return flag ? '是' : '否';
}

const domainColumns = computed<DataTableColumns<DomainRow>>(() => [
  { title: '业务域', key: 'label', minWidth: 140, ellipsis: { tooltip: true } },
  { title: '能力数', key: 'total', width: 96, align: 'right', render: row => formatNumber(row.total) },
  {
    title: 'Agent 可调用',
    key: 'agentCallable',
    width: 120,
    align: 'right',
    render: row => formatNumber(row.agentCallable)
  },
  { title: '受控写入', key: 'controlled', width: 100, align: 'right', render: row => formatNumber(row.controlled) },
  {
    title: '高风险',
    key: 'highRisk',
    width: 96,
    align: 'right',
    render: row =>
      row.highRisk > 0 ? h('span', { style: WARN_STYLE }, formatNumber(row.highRisk)) : formatNumber(row.highRisk)
  },
  {
    title: '占比',
    key: 'share',
    width: 96,
    align: 'right',
    render: row => {
      const total = kpiSource.value.actionTotal;
      return `${total === 0 ? 0 : Math.round((row.total / total) * 100)}%`;
    }
  }
]);

const actionColumns = computed<DataTableColumns<AiCenterActionManifest>>(() => [
  { title: '动作编码', key: 'action', minWidth: 220, ellipsis: { tooltip: true } },
  {
    title: '名称',
    key: 'display_name',
    minWidth: 160,
    ellipsis: { tooltip: true },
    render: row => row.display_name || '-'
  },
  {
    title: '业务域',
    key: 'domain',
    minWidth: 120,
    ellipsis: { tooltip: true },
    render: row => domainLabel(domainOf(row.action))
  },
  {
    title: '风险',
    key: 'risk',
    width: 88,
    render: row => {
      const level = riskLevelOf(row);
      return h(
        Tag,
        { size: 'small', type: RISK_TONE[level], bordered: false, style: TAG_STYLE },
        { default: () => level }
      );
    }
  },
  { title: 'Agent 可调用', key: 'agent_allowed', width: 112, render: row => yesNo(row.agent_allowed) },
  { title: '受控写入', key: 'controlled', width: 96, render: row => yesNo(isControlledAction(row)) },
  {
    title: '能力类型',
    key: 'capability_type',
    minWidth: 132,
    ellipsis: { tooltip: true },
    render: row => row.capability_type || '-'
  }
]);

const ontologyColumns = computed<DataTableColumns<OntologyKindRow>>(() => [
  { title: '资产类型', key: 'label', minWidth: 140, ellipsis: { tooltip: true } },
  { title: '资产数', key: 'total', width: 100, align: 'right', render: row => formatNumber(row.total) },
  { title: '已激活', key: 'active', width: 100, align: 'right', render: row => formatNumber(row.active) },
  {
    title: '未激活',
    key: 'inactive',
    width: 100,
    align: 'right',
    render: row => formatNumber(Math.max(row.total - row.active, 0))
  }
]);

const meshColumns = computed<DataTableColumns<AiCenterMeshAgent>>(() => [
  { title: '编码', key: 'code', minWidth: 140, ellipsis: { tooltip: true }, render: row => row.code || '-' },
  { title: '名称', key: 'name', minWidth: 160, ellipsis: { tooltip: true }, render: row => row.name || '-' },
  {
    title: '能力',
    key: 'capabilities',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: row => (row.capabilities?.length ? row.capabilities.join('、') : '-')
  },
  {
    title: '权限数',
    key: 'permissions',
    width: 96,
    align: 'right',
    render: row => formatNumber(row.permissions?.length ?? 0)
  },
  { title: '归属', key: 'owner', minWidth: 120, ellipsis: { tooltip: true }, render: row => row.owner || '-' },
  {
    title: '状态',
    key: 'status',
    width: 88,
    render: row =>
      h(
        Tag,
        { size: 'small', type: isActiveStatus(row.status) ? 'success' : 'default', bordered: false, style: TAG_STYLE },
        { default: () => (isActiveStatus(row.status) ? '启用' : '停用') }
      )
  },
  { title: '版本', key: 'version', width: 88, render: row => row.version || '-' }
]);
</script>

<template>
  <div class="reg-page">
    <NResult
      v-if="!canView"
      status="403"
      title="无访问权限"
      description="系统接入台账需要 AI 运营概览权限（ai:overview:list）"
    />
    <template v-else>
      <header class="reg-head">
        <h1 class="reg-title">系统接入台账</h1>
        <span class="reg-desc">按业务域汇总已注册 Action、语义资产与 Agent Mesh，作为跨系统接入的唯一台账</span>
        <NButton class="reg-refresh" size="small" :loading="loading" @click="reload">刷新</NButton>
      </header>

      <div class="reg-kpis">
        <div v-for="item in kpis" :key="item.key" class="reg-kpi">
          <span class="reg-kpi-label">{{ item.label }}</span>
          <span class="reg-kpi-value" :class="{ 'is-warn': item.warn }">{{ item.value }}</span>
          <span class="reg-kpi-sub">{{ item.sub }}</span>
        </div>
      </div>

      <p v-if="warnings.length > 0" class="reg-warn" :title="warningText">部分治理数据源不可用：{{ warningText }}</p>

      <div class="reg-filter">
        <NSelect v-model:value="domainFilter" class="reg-filter-select" size="small" :options="domainOptions" />
        <NSelect v-model:value="riskFilter" class="reg-filter-select" size="small" :options="RISK_OPTIONS" />
        <NInput
          v-model:value="keyword"
          class="reg-filter-keyword"
          size="small"
          clearable
          placeholder="搜索动作编码或名称（仅筛选能力明细）"
        />
        <span class="reg-filter-switch">
          <NSwitch v-model:value="agentOnly" size="small" />
          <span>仅 Agent 可调用</span>
        </span>
        <NButton v-if="hasFilter" class="reg-filter-reset" size="small" quaternary @click="resetFilters">
          重置筛选
        </NButton>
      </div>

      <section class="reg-panel">
        <div v-if="loading" class="reg-spin">
          <NSpin size="small" />
        </div>
        <NTabs v-else v-model:value="activeTab" type="line" size="small">
          <NTabPane name="domain" tab="业务域汇总">
            <NDataTable
              :columns="domainColumns"
              :data="domainRows"
              size="small"
              :bordered="false"
              :max-height="560"
              :row-key="domainRowKey"
              :pagination="false"
            >
              <template #empty>
                <NEmpty description="暂无已注册 Action，请先确认 Action Manifest 已接入" />
              </template>
            </NDataTable>
          </NTabPane>
          <NTabPane name="action" tab="能力明细">
            <NDataTable
              :columns="actionColumns"
              :data="filteredActions"
              size="small"
              :bordered="false"
              :max-height="560"
              :row-key="actionRowKey"
              :pagination="ACTION_PAGINATION"
            >
              <template #empty>
                <NEmpty :description="hasFilter ? '当前筛选条件下没有匹配的 Action' : '暂无已注册 Action'" />
              </template>
            </NDataTable>
          </NTabPane>
          <NTabPane name="ontology" tab="语义资产">
            <NDataTable
              :columns="ontologyColumns"
              :data="ontologyRows"
              size="small"
              :bordered="false"
              :max-height="560"
              :row-key="ontologyRowKey"
              :pagination="false"
            >
              <template #empty>
                <NEmpty description="暂无已注册语义资产，请先确认本体注册表已接入" />
              </template>
            </NDataTable>
          </NTabPane>
          <NTabPane name="mesh" tab="Agent Mesh">
            <NDataTable
              :columns="meshColumns"
              :data="meshAgents"
              size="small"
              :bordered="false"
              :max-height="560"
              :row-key="meshRowKey"
              :pagination="false"
            >
              <template #empty>
                <NEmpty description="暂无 Agent Mesh 注册记录" />
              </template>
            </NDataTable>
          </NTabPane>
          <NTabPane name="ledger" tab="接入域登记">
            <DomainLedgerPanel :derived="domainRows" />
          </NTabPane>
        </NTabs>
      </section>
    </template>
  </div>
</template>

<style scoped src="./styles/system-registry.css"></style>
