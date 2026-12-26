<script setup lang="ts">
/**
 * 续签管道 —— 按最晚决策日（到期日 - 通知期）驱动的预警与处置
 *
 * 依赖：仓储引擎数据、续签引擎、ContractPage
 * 被依赖：合同中心路由
 * 约束：预警口径来自引擎的 window/decision，页面不自己减日期；
 *       每个决策可下钻看到到期日、通知期、最晚决策日三个来源字段。
 */
import { computed, h, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NTag } from 'naive-ui';
import { contractRepository } from '../adapters';
import type { EngineData } from '../adapters';
import ContractPage from '../components/ContractPage.vue';
import { formatAmount } from '../model/metrics';
import type { RenewalWindow } from '../model/engines/renewal-engine';

defineOptions({ name: 'ContractHubRenewals' });

const router = useRouter();
const data = ref<EngineData | null>(null);
contractRepository.loadEngineData().then(d => {
  data.value = d;
});

const WINDOW_META: Record<
  RenewalWindow,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  EXPIRED: { label: '已过决策日', type: 'error' },
  CRITICAL: { label: '紧急(≤30天)', type: 'error' },
  ACTION: { label: '需行动(≤60天)', type: 'warning' },
  PLANNING: { label: '规划中(≤90天)', type: 'info' },
  NORMAL: { label: '正常', type: 'default' },
  NONE: { label: '不续签', type: 'default' }
};
const RECOMMEND_LABEL: Record<string, string> = {
  renew: '启动续签',
  renegotiate: '重新议价',
  exit: '评估退出',
  monitor: '持续监控'
};

const columns = computed(() => [
  {
    title: '合同',
    key: 'name',
    minWidth: 200,
    render: (row: EngineData['renewalPipeline'][number]) =>
      h('div', [h('div', { class: 'rn-name' }, row.name), h('div', { class: 'rn-no' }, row.contractNo)])
  },
  { title: '到期日', key: 'endDate', width: 110 },
  {
    title: '通知期',
    key: 'noticeDays',
    width: 80,
    render: (row: EngineData['renewalPipeline'][number]) => h('span', { class: 'ch-num' }, `${row.noticeDays} 天`)
  },
  {
    title: '最晚决策日',
    key: 'action',
    width: 120,
    render: (row: EngineData['renewalPipeline'][number]) =>
      h('span', { class: 'rn-action ch-num' }, row.decision.actionRequiredBy)
  },
  {
    title: '剩余',
    key: 'days',
    width: 90,
    render: (row: EngineData['renewalPipeline'][number]) =>
      h('span', { class: row.decision.daysToAction < 0 ? 'rn-overdue' : 'ch-num' }, `${row.decision.daysToAction} 天`)
  },
  {
    title: '窗口',
    key: 'window',
    width: 120,
    render: (row: EngineData['renewalPipeline'][number]) =>
      h(
        NTag,
        { size: 'small', type: WINDOW_META[row.decision.window].type, bordered: false },
        { default: () => WINDOW_META[row.decision.window].label }
      )
  },
  {
    title: '续签方式',
    key: 'renewalType',
    width: 100,
    render: (row: EngineData['renewalPipeline'][number]) => h('span', { class: 'rn-muted' }, row.renewalType)
  },
  { title: '负责人', key: 'owner', width: 90 },
  {
    title: '建议',
    key: 'recommend',
    width: 130,
    render: (row: EngineData['renewalPipeline'][number]) =>
      h(
        NButton,
        { size: 'tiny', secondary: true, onClick: () => router.push(`/contract-hub/detail/${row.contractId}`) },
        { default: () => RECOMMEND_LABEL[row.decision.recommended] }
      )
  }
]);

const criticalCount = computed(
  () =>
    data.value?.renewalPipeline.filter(p => p.decision.window === 'CRITICAL' || p.decision.window === 'EXPIRED')
      .length ?? 0
);
const exposure = computed(() => {
  const amount = data.value?.renewalPipeline.reduce((s, p) => s + p.amount, 0) ?? 0;
  const f = formatAmount(amount);
  return `${f.value} ${f.unit}`;
});
</script>

<template>
  <ContractPage
    title="续签管道"
    desc="预警基于最晚决策日（到期日减通知期），而不是到期当天——这是避免『发现时已来不及终止』的关键。管道按紧急度排序，90/60/30 天分档，每条都可下钻核对到期日、通知期与决策日三个来源字段。"
  >
    <div class="rn-kpis">
      <div class="ch-panel rn-kpi">
        <span class="rn-label">需处置合同</span>
        <strong class="rn-value ch-num">{{ data?.renewalPipeline.length ?? 0 }}</strong>
        <span class="rn-sub">已进入通知窗口</span>
      </div>
      <div class="ch-panel rn-kpi">
        <span class="rn-label">紧急/已过期</span>
        <strong class="rn-value ch-num rn-danger">{{ criticalCount }}</strong>
        <span class="rn-sub">决策日 ≤ 30 天或已过</span>
      </div>
      <div class="ch-panel rn-kpi">
        <span class="rn-label">在管道金额</span>
        <strong class="rn-value ch-num">{{ exposure }}</strong>
        <span class="rn-sub">可下钻到单份合同</span>
      </div>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">续签决策清单</h3>
        <span class="ch-panel-extra">按距最晚决策日升序 · 越紧急越靠前</span>
      </div>
      <NDataTable
        :columns="columns"
        :data="data?.renewalPipeline ?? []"
        :row-key="(row: EngineData['renewalPipeline'][number]) => row.contractId"
        :pagination="false"
        :bordered="false"
        size="small"
      />
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">决策字段可核对</h3>
        <span class="ch-panel-extra">任意一条都能回溯到三个来源字段</span>
      </div>
      <div class="rn-trace">
        <div v-for="d in (data?.renewalDecisions ?? []).slice(0, 6)" :key="d.profile.contractId" class="rn-trace-row">
          <span class="rn-trace-name">{{ d.profile.name }}</span>
          <span class="rn-trace-field">到期 {{ d.profile.endDate }}</span>
          <span class="rn-trace-sep">−</span>
          <span class="rn-trace-field">通知期 {{ d.profile.noticeDays }} 天</span>
          <span class="rn-trace-sep">=</span>
          <span class="rn-trace-result">决策日 {{ d.decision.actionRequiredBy }}</span>
          <NTag size="small" :type="WINDOW_META[d.decision.window].type" :bordered="false">
            {{ WINDOW_META[d.decision.window].label }}
          </NTag>
        </div>
      </div>
    </div>
  </ContractPage>
</template>

<style scoped>
.rn-kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.rn-kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
}
.rn-label {
  color: var(--ch-muted);
  font-size: 12px;
}
.rn-value {
  color: var(--ch-text);
  font-size: 26px;
  font-weight: 600;
  line-height: 1.2;
}
.rn-sub {
  color: var(--ch-faint);
  font-size: 11px;
}
.rn-danger {
  color: var(--ch-error);
}
.rn-name {
  color: var(--ch-text);
  font-size: 13px;
  font-weight: 500;
}
.rn-no {
  color: var(--ch-faint);
  font-size: 11px;
}
.rn-action {
  color: var(--ch-primary);
  font-weight: 500;
}
.rn-overdue {
  color: var(--ch-error);
  font-size: 12px;
  font-weight: 500;
}
.rn-muted {
  color: var(--ch-muted);
  font-size: 12px;
}
.rn-trace {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 4px 0;
}
.rn-trace-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--ch-border-soft);
}
.rn-trace-name {
  flex: 1 1 180px;
  color: var(--ch-text);
  font-size: 12px;
  font-weight: 500;
}
.rn-trace-field {
  color: var(--ch-muted);
  font-size: 12px;
}
.rn-trace-sep {
  color: var(--ch-faint);
  font-size: 12px;
}
.rn-trace-result {
  color: var(--ch-primary);
  font-size: 12px;
  font-weight: 500;
}
</style>
