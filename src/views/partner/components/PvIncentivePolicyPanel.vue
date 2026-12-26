<script setup lang="ts">
// 20261114-chenweihua：统一激励台账·政策区（政策清单、计提基准/计算方式/预算使用率、新增编辑删除入口）。
// 依赖：demo/incentive(idb/removePolicy/字典)、demo/governance(gdb 分层名)、demo/store(db 伙伴主档)。被依赖：incentive.vue。
// 约束：删除只走 removePolicy（自带撤销 toast），本页不直接改数组；预算使用率只做汇总，提现金额一律由数据层产出。
import { type ComponentPublicInstance, computed, h } from 'vue';
import { type DataTableColumns, NButton, NPopconfirm, NSpace } from 'naive-ui';
import { baseTypeLabel, calcTypeLabel, idb, incentiveTypeLabel, removePolicy } from '../demo/incentive';
import type { IncentivePolicy } from '../demo/incentive';
import { gdb } from '../demo/governance';
import { useFitPageSize } from './useFitPageSize';

const props = defineProps<{
  policies: IncentivePolicy[];
  filter: 'all' | 'active' | 'over';
}>();

const emit = defineEmits<{
  (e: 'edit', policy: IncentivePolicy): void;
}>();

const policyStatusLabel: Record<IncentivePolicy['status'], string> = {
  draft: '草稿',
  active: '生效中',
  paused: '已暂停',
  expired: '已过期'
};

/** 政策里的适用范围是分层码（T1/T2），展示时换成分层名称，便于业务方看懂"给谁返" */
function tierName(code: string): string {
  return gdb.tiers.find(t => t.tierCode === code)?.tierName ?? code;
}
function scopeText(p: IncentivePolicy): string {
  if (p.partnerScope === 'all') return '全部伙伴';
  return p.partnerScope.split(',').map(tierName).join('、');
}
/**
 * 已计提金额只是把台账里该政策本期的计提行加起来，不在此重算任何返利公式。
 * 只取政策自身周期，避免跨周期计提混进本期预算使用率。
 */
function usedAmount(p: IncentivePolicy): number {
  return Number(
    idb.accruals
      .filter(a => a.policyId === p.id && a.period === p.period)
      .reduce((s, a) => s + a.accrualAmount, 0)
      .toFixed(2)
  );
}
function usageRate(p: IncentivePolicy): number {
  return p.budget > 0 ? usedAmount(p) / p.budget : 0;
}

/** 分层加成只在阶梯口径下生效，展示时要让业务方看清"哪一层拿额外加成" */
function bonusText(p: IncentivePolicy): string {
  if (p.calcType !== 'tier' || !p.tierBonusRate) return '无';
  const scope = p.bonusTierScope ? p.bonusTierScope.split(',').map(tierName).join('、') : '未指定分层';
  return `${(p.tierBonusRate * 100).toFixed(2)}%（${scope}）`;
}

/** 预算使用率分档：≥80% 预警、≥50% 关注 */
function usageTone(rate: number): string {
  if (rate >= 0.8) return 'over';
  if (rate >= 0.5) return 'mid';
  return 'ok';
}

const rows = computed(() =>
  props.policies.filter(p => {
    if (props.filter === 'active') return p.status === 'active';
    if (props.filter === 'over') return usageRate(p) >= 0.8;
    return true;
  })
);

// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 6 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 6, count: () => rows.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const columns: DataTableColumns<IncentivePolicy> = [
  {
    title: '政策',
    key: 'name',
    minWidth: 210,
    render: p => h('div', { class: 'p-name' }, [h('strong', p.name), h('span', p.desc)])
  },
  {
    title: '类型',
    key: 'type',
    width: 110,
    render: p => h('span', { class: 'p-tag' }, incentiveTypeLabel[p.type])
  },
  {
    title: '适用伙伴范围',
    key: 'partnerScope',
    width: 120,
    render: p => h('span', { class: 'p-scope' }, scopeText(p))
  },
  {
    title: '计提基准',
    key: 'baseType',
    width: 120,
    render: p => h('span', { class: p.baseType === 'sell_out' ? 'p-base-warn' : 'p-base' }, baseTypeLabel[p.baseType])
  },
  { title: '计算方式', key: 'calcType', width: 100, render: p => h('span', {}, calcTypeLabel[p.calcType]) },
  {
    title: '门槛',
    key: 'threshold',
    width: 90,
    render: p => h('span', {}, p.threshold > 0 ? `${p.threshold} 万` : '无门槛')
  },
  { title: '比例', key: 'rate', width: 80, render: p => h('span', {}, `${(p.rate * 100).toFixed(2)}%`) },
  { title: '分层加成', key: 'tierBonusRate', width: 150, render: p => h('span', { class: 'p-bonus' }, bonusText(p)) },
  { title: '周期', key: 'period', width: 90 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: p => h('span', { class: `p-status st-${p.status}` }, policyStatusLabel[p.status])
  },
  {
    title: '本期预算 / 已计提',
    key: 'budget',
    width: 150,
    render: p => {
      const rate = usageRate(p);
      return h('div', { class: 'p-usage' }, [
        h('span', `${p.budget} / ${usedAmount(p)} 万`),
        h('em', { class: usageTone(rate) }, `${(rate * 100).toFixed(0)}%`)
      ]);
    }
  },
  {
    title: '操作',
    key: 'act',
    width: 120,
    fixed: 'right',
    render: p =>
      h(NSpace, { size: 4 }, () => [
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => emit('edit', p) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removePolicy(p.id) },
          {
            trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除'),
            default: () => '确认删除该政策？删除后可在提示条中撤销。'
          }
        )
      ])
  }
];
</script>

<template>
  <NDataTable
    :ref="setTable"
    size="small"
    :bordered="false"
    :columns="columns"
    :data="rows"
    :row-key="(r: IncentivePolicy) => r.id"
    :pagination="pagination"
    :max-height="420"
  />
</template>

<style scoped>
:deep(.p-name) {
  display: flex;
  flex-direction: column;
}
:deep(.p-name strong) {
  font-size: 13px;
  color: var(--pv-text);
}
:deep(.p-name span) {
  overflow: hidden;
  max-width: 260px;
  font-size: 11px;
  color: var(--pv-faint);
  text-overflow: ellipsis;
  white-space: nowrap;
}
:deep(.p-tag) {
  padding: 1px 6px;
  font-size: 12px;
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
  border-radius: var(--pv-radius-sm);
}
:deep(.p-scope) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.p-bonus) {
  font-size: 12px;
  color: var(--pv-primary);
}
:deep(.p-base) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.p-base-warn) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-warning);
}
:deep(.p-status) {
  font-size: 12px;
  color: var(--pv-muted);
}
:deep(.p-status.st-active) {
  color: var(--pv-success);
}
:deep(.p-status.st-paused) {
  color: var(--pv-warning);
}
:deep(.p-status.st-expired) {
  color: var(--pv-error);
}
:deep(.p-usage) {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
:deep(.p-usage span) {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
:deep(.p-usage em) {
  font-size: 11px;
  font-style: normal;
  color: var(--pv-muted);
}
:deep(.p-usage em.mid) {
  color: var(--pv-warning);
}
:deep(.p-usage em.over) {
  font-weight: 700;
  color: var(--pv-error);
}
</style>
