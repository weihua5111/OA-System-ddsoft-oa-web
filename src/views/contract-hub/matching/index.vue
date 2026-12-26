<script setup lang="ts">
/**
 * 三单匹配与对账 —— 合同控资金：超合同金额/超付款比例的异常拦截
 *
 * 依赖：仓储引擎数据、匹配引擎、ContractPage
 * 被依赖：合同中心路由
 * 约束：passed/discrepancies/payableAmount 全部来自匹配引擎，页面只展示；
 *       拦截项（block）与提示项（warn）用语义色区分，不新增硬编码颜色。
 */
import { computed, h, ref } from 'vue';
import { NDataTable, NTag } from 'naive-ui';
import { contractRepository } from '../adapters';
import type { EngineData } from '../adapters';
import ContractPage from '../components/ContractPage.vue';
import { formatAmount } from '../model/metrics';
import type { MatchDiscrepancy } from '../model/engines/matching-engine';

defineOptions({ name: 'ContractHubMatching' });

const data = ref<EngineData | null>(null);
contractRepository.loadEngineData().then(d => {
  data.value = d;
});

const blockedCount = computed(() => data.value?.matches.filter(m => !m.result.passed).length ?? 0);

function money(n: number): string {
  const f = formatAmount(n);
  return `${f.value} ${f.unit}`;
}

const columns = computed(() => [
  {
    title: '合同',
    key: 'contract',
    minWidth: 180,
    render: (row: EngineData['matches'][number]) =>
      h('div', [
        h('div', { class: 'mt-name' }, row.contract.reference),
        h('div', { class: 'mt-name-sub' }, `合同额 ${money(row.contract.amount)}`)
      ])
  },
  {
    title: '订单金额',
    key: 'order',
    width: 120,
    render: (row: EngineData['matches'][number]) =>
      h('span', { class: 'ch-num' }, money(row.others.find(o => o.type === 'order')?.amount ?? 0))
  },
  {
    title: '入库金额',
    key: 'receipt',
    width: 120,
    render: (row: EngineData['matches'][number]) =>
      h('span', { class: 'ch-num' }, money(row.others.find(o => o.type === 'receipt')?.amount ?? 0))
  },
  {
    title: '发票金额',
    key: 'invoice',
    width: 120,
    render: (row: EngineData['matches'][number]) =>
      h('span', { class: 'ch-num' }, money(row.others.find(o => o.type === 'invoice')?.amount ?? 0))
  },
  {
    title: '可付金额',
    key: 'payable',
    width: 120,
    render: (row: EngineData['matches'][number]) =>
      h('span', { class: 'mt-payable ch-num' }, money(row.result.payableAmount))
  },
  {
    title: '匹配结果',
    key: 'result',
    width: 110,
    render: (row: EngineData['matches'][number]) =>
      h(
        NTag,
        {
          size: 'small',
          type: row.result.passed ? 'success' : 'error',
          bordered: false
        },
        { default: () => (row.result.passed ? '通过' : '拦截') }
      )
  }
]);

function severityType(s: MatchDiscrepancy['severity']): 'error' | 'warning' {
  return s === 'block' ? 'error' : 'warning';
}
</script>

<template>
  <ContractPage
    title="三单匹配与对账"
    desc="以合同为基准，比对采购订单、入库单、发票的金额与数量。金额超合同且超过容差一律拦截（block），短差或数量分批差异仅提示（warn）。可付金额取合同额与发票额的较小值，从源头防止超额付款。"
  >
    <div class="mt-kpis">
      <div class="ch-panel mt-kpi">
        <span class="mt-label">匹配单据组</span>
        <strong class="mt-value ch-num">{{ data?.matches.length ?? 0 }}</strong>
        <span class="mt-sub">合同 / 订单 / 入库 / 发票</span>
      </div>
      <div class="ch-panel mt-kpi">
        <span class="mt-label">异常拦截</span>
        <strong class="mt-value ch-num mt-danger">{{ blockedCount }}</strong>
        <span class="mt-sub">超合同金额，需拦截</span>
      </div>
      <div class="ch-panel mt-kpi">
        <span class="mt-label">匹配容差</span>
        <strong class="mt-value ch-num">2%</strong>
        <span class="mt-sub">超过容差视为异常</span>
      </div>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">匹配结果</h3>
        <span class="ch-panel-extra">可付金额 = min(合同额, 发票额)</span>
      </div>
      <NDataTable
        :columns="columns"
        :data="data?.matches ?? []"
        :row-key="(row: EngineData['matches'][number]) => row.contract.id"
        :pagination="false"
        :bordered="false"
        size="small"
      />
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">差异明细</h3>
        <span class="ch-panel-extra">拦截项与提示项分级展示</span>
      </div>
      <div class="mt-diffs">
        <template v-for="m in data?.matches ?? []" :key="m.contract.id">
          <div v-for="(d, i) in m.result.discrepancies" :key="`${m.contract.id}-${i}`" class="mt-diff-row">
            <NTag size="small" :type="severityType(d.severity)" :bordered="false">
              {{ d.severity === 'block' ? '拦截' : '提示' }}
            </NTag>
            <span class="mt-diff-contract">{{ m.contract.reference }}</span>
            <span class="mt-diff-msg">{{ d.message }}</span>
          </div>
        </template>
        <div v-if="blockedCount === 0 && data" class="mt-empty">当前无异常拦截</div>
      </div>
    </div>
  </ContractPage>
</template>

<style scoped>
.mt-kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.mt-kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
}
.mt-label {
  color: var(--ch-muted);
  font-size: 12px;
}
.mt-value {
  color: var(--ch-text);
  font-size: 26px;
  font-weight: 600;
  line-height: 1.2;
}
.mt-sub {
  color: var(--ch-faint);
  font-size: 11px;
}
.mt-danger {
  color: var(--ch-error);
}
.mt-name {
  color: var(--ch-text);
  font-size: 13px;
  font-weight: 500;
}
.mt-name-sub {
  color: var(--ch-faint);
  font-size: 11px;
}
.mt-payable {
  color: var(--ch-primary);
  font-weight: 500;
}
.mt-diffs {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 4px 0;
}
.mt-diff-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--ch-border-soft);
}
.mt-diff-contract {
  flex: 0 0 120px;
  color: var(--ch-muted);
  font-size: 12px;
}
.mt-diff-msg {
  color: var(--ch-text-2);
  font-size: 12px;
}
.mt-empty {
  padding: 12px;
  color: var(--ch-faint);
  font-size: 12px;
}
</style>
