<script setup lang="ts">
/**
 * AI 治理总览面板。20261225-chenweihua：
 * 管理员需要在一屏内看到 Action 契约、本体注册表、网关统计与部门成本；
 * 数据全部由 useCenterData 统一装载并各自降级，本组件只做派生展示，不另发请求、不重算业务口径；
 * 指标格跳转按目标页既有权限点门控，无权限时降级为静态数字，避免点进无权限页面被拦截。
 */
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth } from '@/hooks/business/auth';
import { AI_PERMS } from '../perms';
import { formatCost, formatNumber } from '../shared';
import { buildDeptCostRows, buildRiskBuckets, deriveGovernanceKpis, groupActionsByDomain } from './model';
import type { RiskLevel } from './model';
import { useCenterData } from './useCenterData';

defineOptions({ name: 'AiCenterGovernancePanel' });

interface KpiCell {
  key: string;
  label: string;
  value: string;
  hint?: string;
  note?: string;
  tone?: 'warn';
  path?: string;
  allowed?: boolean;
}

const router = useRouter();
const { hasAuth } = useAuth();
const { loading, usage, actions, stats, ontology, warnings, reload } = useCenterData();

const canCapability = computed(() => hasAuth(AI_PERMS.capabilityList.code));
const canAgent = computed(() => hasAuth(AI_PERMS.agentList.code));
/** 系统接入台账路由复用 ai:overview:list，未新增后端权限码 */
const canRegistry = computed(() => hasAuth(AI_PERMS.overviewList.code));

const kpis = computed(() => deriveGovernanceKpis(actions.value, ontology.value, stats.value));
const riskBuckets = computed(() => buildRiskBuckets(actions.value));
const domainRows = computed(() => groupActionsByDomain(actions.value).slice(0, 6));
const deptRows = computed(() => buildDeptCostRows(usage.value?.byDept ?? [], 5));

const kpiCells = computed<KpiCell[]>(() => {
  const k = kpis.value;
  return [
    {
      key: 'actions',
      label: '已注册能力',
      value: formatNumber(k.actionTotal),
      path: '/ai/capability',
      allowed: canCapability.value
    },
    {
      key: 'callable',
      label: 'Agent 可调用',
      value: formatNumber(k.agentCallable),
      path: '/ai/agent',
      allowed: canAgent.value
    },
    { key: 'controlled', label: '受控写入', value: formatNumber(k.controlledWrites), note: '需确认/审批' },
    { key: 'highRisk', label: '高风险 L3+', value: formatNumber(k.highRisk), tone: 'warn' },
    {
      key: 'ontology',
      label: '语义资产（已激活）',
      value: formatNumber(k.ontologyActive),
      hint: `/ ${formatNumber(k.ontologyTotal)}`
    },
    {
      key: 'domains',
      label: '接入域',
      value: formatNumber(k.domainTotal),
      path: '/ai/system-registry',
      allowed: canRegistry.value
    }
  ];
});

/** 契约目录为空且有数据源告警时，多半是缺 system:config:list 权限，直接点明排查方向 */
const riskEmptyText = computed(() =>
  warnings.value.length > 0 ? 'Action 契约目录不可用，请检查 system:config:list 权限' : '暂无已注册的 Action 契约'
);

function riskTone(level: RiskLevel): 'warn' | 'danger' | 'neutral' {
  if (level === 'L4') return 'danger';
  if (level === 'L3') return 'warn';
  return 'neutral';
}

function barStyle(share: number): { width: string } {
  return { width: `${Math.min(100, Math.max(0, share))}%` };
}

function openKpi(cell: KpiCell): void {
  if (cell.path && cell.allowed) router.push(cell.path);
}

// 20261230-chenweihua：暴露治理总览状态与刷新方法，供 /ai/dashboard 页面助手组装上下文与执行刷新
defineExpose({ loading, kpis, riskBuckets, domainRows, deptRows, warnings, kpiCells, reload });
</script>

<template>
  <section class="gov">
    <header class="gov-head">
      <h2 class="gov-title">AI 治理总览</h2>
      <span class="gov-source">来源：Action Manifest · 本体注册表 · 网关统计</span>
      <NButton text size="small" :loading="loading" @click="reload()">刷新</NButton>
    </header>

    <div v-if="loading" class="gov-kpis gov-kpis-loading">
      <NSpin size="small" />
    </div>
    <div v-else class="gov-kpis">
      <button
        v-for="cell in kpiCells"
        :key="cell.key"
        type="button"
        class="kpi"
        :class="{ 'kpi-link': cell.allowed }"
        :disabled="!cell.allowed"
        @click="openKpi(cell)"
      >
        <span class="kpi-value" :class="{ 'kpi-value-risk': cell.tone === 'warn' }">
          {{ cell.value }}
          <span v-if="cell.hint" class="kpi-unit">{{ cell.hint }}</span>
        </span>
        <span class="kpi-label">{{ cell.label }}</span>
        <span v-if="cell.note" class="kpi-note">{{ cell.note }}</span>
      </button>
    </div>

    <div class="gov-grid">
      <section class="panel">
        <header class="panel-head">
          <h3 class="panel-title">风险分级分布</h3>
        </header>
        <div v-if="loading" class="panel-state">
          <NSpin size="small" />
        </div>
        <div v-else-if="actions.length === 0" class="panel-state">
          <NEmpty :description="riskEmptyText" />
        </div>
        <template v-else>
          <div class="risk-list">
            <div v-for="bucket in riskBuckets" :key="bucket.level" class="risk-row">
              <span class="risk-badge" :class="`tone-${riskTone(bucket.level)}`">{{ bucket.level }}</span>
              <span class="risk-count">{{ formatNumber(bucket.count) }}</span>
              <div class="bar">
                <div class="bar-fill" :class="`fill-${riskTone(bucket.level)}`" :style="barStyle(bucket.share)" />
              </div>
              <span class="risk-share">{{ bucket.share }}%</span>
            </div>
          </div>

          <div class="sub-block">
            <h4 class="sub-title">域接入 Top 6</h4>
            <div class="domain-list">
              <div v-for="row in domainRows" :key="row.domain" class="domain-row">
                <div class="domain-main">
                  <span class="domain-name">{{ row.label }}</span>
                  <span class="domain-note">
                    Agent 可用 {{ formatNumber(row.agentCallable) }} · 高风险 {{ formatNumber(row.highRisk) }}
                  </span>
                </div>
                <span class="domain-count">{{ formatNumber(row.total) }}</span>
              </div>
            </div>
          </div>
        </template>
      </section>

      <div class="gov-rail">
        <section class="panel">
          <header class="panel-head">
            <h3 class="panel-title">部门成本归属</h3>
          </header>
          <div v-if="loading" class="panel-state">
            <NSpin size="small" />
          </div>
          <div v-else-if="deptRows.length === 0" class="panel-state">
            <NEmpty description="暂无部门用量数据" />
          </div>
          <template v-else>
            <div class="dept-list">
              <div v-for="(row, index) in deptRows" :key="`${row.name}-${index}`" class="dept-row">
                <div class="dept-head">
                  <span class="dept-name">{{ row.name }}</span>
                  <span class="dept-cost">{{ formatCost(row.cost) }}</span>
                </div>
                <div class="dept-track">
                  <div class="bar">
                    <div class="bar-fill fill-neutral" :style="barStyle(row.share)" />
                  </div>
                  <span class="dept-share">{{ row.share }}%</span>
                </div>
              </div>
            </div>
            <p class="dept-total">近 30 天合计费用 {{ formatCost(usage?.summary?.cost) }}</p>
          </template>
        </section>

        <section v-if="warnings.length > 0" class="panel">
          <header class="panel-head">
            <h3 class="panel-title">数据源提示</h3>
          </header>
          <ul class="warn-list">
            <li v-for="(item, index) in warnings" :key="`${item.source}-${index}`" class="warn-row">
              {{ item.source }}：{{ item.message }}
            </li>
          </ul>
        </section>
      </div>
    </div>
  </section>
</template>

<style scoped src="./styles/governance.css"></style>
