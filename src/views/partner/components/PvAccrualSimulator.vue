<script setup lang="ts">
// 20261114-chenweihua：统一激励台账·计提区（选政策 → 试算命中明细 → 确认计提写入台账）。
// 依赖：demo/incentive(simulateAccrual/runAccrual/idb)。被依赖：incentive.vue。
// 约束：计提金额只能来自 simulateAccrual，页面不得自算返利公式；按动销(sell_out)的政策若伙伴无动销数据，
//       必须提示"未导入动销数据不计提"，不得回退按进货(sell-in)计提。
import { type ComponentPublicInstance, computed, h, ref, watch } from 'vue';
import { type DataTableColumns, NButton, NPopconfirm } from 'naive-ui';
import { idb, incentiveTypeLabel, runAccrual, simulateAccrual } from '../demo/incentive';
import type { IncentivePolicy } from '../demo/incentive';
import { db } from '../demo/store';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import { useFitPageSize } from './useFitPageSize';

interface SimLine {
  partnerId: string;
  baseAmount: number;
  accrualAmount: number;
  hitNote: string;
}

const props = defineProps<{ policies: IncentivePolicy[] }>();

const selectedId = ref<string | null>(null);
const lines = ref<SimLine[]>([]);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => lines.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};
const tried = ref(false);

const policyOptions = computed(() =>
  props.policies.map(p => ({ label: `${incentiveTypeLabel[p.type]}｜${p.name}（${p.period}）`, value: p.id }))
);

const policy = computed(() => props.policies.find(p => p.id === selectedId.value) ?? null);

/** 政策适用范围内、本期有进货但没有动销的伙伴：这些伙伴按动销口径不计提 */
const missingSellOut = computed(() => {
  const p = policy.value;
  if (!p || p.baseType !== 'sell_out') return [];
  const period = p.period;
  const sellIn = new Set(idb.txns.filter(t => t.txnType === 'sell_in' && t.period === period).map(t => t.partnerId));
  const sellOut = new Set(idb.txns.filter(t => t.txnType === 'sell_out' && t.period === period).map(t => t.partnerId));
  return [...sellIn].filter(pid => !sellOut.has(pid));
});

function partnerName(id: string): string {
  return db.partners.find(p => p.id === id)?.name ?? id;
}

/** 命中单据：从交易表里按伙伴+基准+周期回溯，用来告诉用户"哪几笔交易命中了哪条政策" */
function hitDocs(partnerId: string): string {
  const p = policy.value;
  if (!p) return '—';
  const docs = idb.txns
    .filter(t => t.partnerId === partnerId && t.txnType === p.baseType && t.period === p.period)
    .map(t => t.sourceDoc);
  if (!docs.length) return '—';
  const head = docs.slice(0, 3).join('、');
  return docs.length > 3 ? `${head} 等 ${docs.length} 笔` : head;
}

function onPolicyChange(id: string): void {
  selectedId.value = id;
  lines.value = [];
  tried.value = false;
}

function simulate(): void {
  const p = policy.value;
  if (!p) return;
  lines.value = simulateAccrual(p);
  tried.value = true;
}

async function confirm(): Promise<void> {
  const p = policy.value;
  if (!p) return;
  await runAccrual(p.id);
}

watch(
  () => props.policies.map(p => p.id),
  ids => {
    // 20261114-chenweihua：政策被删除后原选中项会变成"悬空 id"，
    // 下拉框只能显示原始 id 且试算会算到不存在的政策，这里回落到第一个政策。
    if (selectedId.value && !ids.includes(selectedId.value)) {
      selectedId.value = ids[0] ?? null;
      lines.value = [];
      tried.value = false;
    }
    if (!selectedId.value && ids.length) selectedId.value = ids[0];
  },
  { immediate: true }
);

const columns: DataTableColumns<SimLine> = [
  {
    title: '伙伴',
    key: 'partnerId',
    width: 160,
    render: l => h('span', { class: 's-partner' }, partnerName(l.partnerId))
  },
  {
    title: '计提基数（万）',
    key: 'baseAmount',
    width: 120,
    render: l => h('span', { class: 's-num' }, l.baseAmount.toFixed(2))
  },
  {
    title: '计提金额（万）',
    key: 'accrualAmount',
    width: 120,
    render: l => h('span', { class: 's-amount' }, l.accrualAmount.toFixed(4))
  },
  {
    title: '命中说明',
    key: 'hitNote',
    minWidth: 240,
    render: l => h('span', { class: 's-note' }, l.hitNote)
  },
  {
    title: '命中单据',
    key: 'docs',
    minWidth: 200,
    render: l => h('span', { class: 's-docs' }, hitDocs(l.partnerId))
  }
];
</script>

<template>
  <div class="sim">
    <div class="sim-bar">
      <NSelect
        :value="selectedId"
        :options="policyOptions"
        placeholder="选择要计提的政策"
        class="sim-select"
        @update:value="(v: string | number | null) => onPolicyChange(String(v))"
      />
      <NButton type="primary" :disabled="!policy" @click="simulate">试算</NButton>
      <NPopconfirm :disabled="!lines.length" @positive-click="confirm">
        <template #trigger>
          <NButton type="warning" :disabled="!lines.length">确认计提</NButton>
        </template>
        确认按当前政策写入计提台账？同一政策同期重新计提会覆盖既有计提记录。
      </NPopconfirm>
      <span class="sim-current">当前政策：{{ policy ? `${policy.name}（${policy.period}）` : '未选择' }}</span>
      <!-- 20261226-chenweihua：计提口径由工具栏说明文字收成行末的问号悬停提示，不再占版面 -->
      <PvHelpTip>
        计提口径统一在数据层（simulateAccrual / runAccrual），页面不实现返利公式；一笔交易可被多条政策引用。
      </PvHelpTip>
    </div>

    <NAlert v-if="missingSellOut.length" type="warning" title="未导入动销数据不计提">
      以下伙伴本期有进货但没有动销（POS）数据，按动销口径不计提，也不会回退按进货计提：
      {{ missingSellOut.map(partnerName).join('、') }}
    </NAlert>

    <NAlert
      v-if="tried && policy && policy.baseType === 'sell_out' && !lines.length"
      type="error"
      title="未导入动销数据不计提"
    >
      该政策按终端动销（sell-through）计提，当前无匹配动销交易，因此本期计提为空。请先在「渠道库存与 POS
      导入」完成动销数据导入。
    </NAlert>

    <NEmpty
      v-if="!tried"
      description="选择政策后点击「试算」，查看命中明细（伙伴 / 计提基数 / 计提金额 / 命中说明 / 命中单据）"
    />
    <NDataTable
      v-else
      :ref="setTable"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="lines"
      :row-key="(r: SimLine) => r.partnerId"
      :pagination="pagination"
      :max-height="360"
    />
  </div>
</template>

<style scoped>
.sim {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.sim-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.sim-current {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.sim-select {
  width: 320px;
}
:deep(.s-partner) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.s-num) {
  font-size: 13px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
:deep(.s-amount) {
  font-size: 13px;
  font-weight: 700;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
}
:deep(.s-note) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.s-docs) {
  font-size: 12px;
  color: var(--pv-faint);
}
</style>
