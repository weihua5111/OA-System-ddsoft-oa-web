<script setup lang="ts">
// 20261114-chenweihua：外部核验（KYB）面板。
// 依赖：demo/governance（gdb.kyb / kybCheckTypeLabel / recheckKyb）、demo/store（伙伴主档与 pushToast）。
// 被依赖：compliance.vue。约束：fail 必须标红并给出可执行的闭环动作；核验是持续筛查，不是一次准入动作。
//       闭环动作只能走数据层 recheckKyb，处理说明必填——没有依据的结论无法追溯，也会让退出清单阻塞项无法解除。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton, NTooltip } from 'naive-ui';
import type { KybCheck } from '../demo/governance';
import { gdb, kybCheckTypeLabel, recheckKyb } from '../demo/governance';
import { db, pushToast } from '../demo/store';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import { useFitPageSize } from './useFitPageSize';

const keyword = ref('');
const resultFilter = ref<string | null>(null);

function setKeyword(v: string | number | null): void {
  keyword.value = v === null ? '' : String(v);
}

function setResultFilter(v: string | number | null): void {
  resultFilter.value = v === null ? null : String(v);
}

function pName(id: string): string {
  return db.partners.find(p => p.id === id)?.shortName ?? '—';
}

const resultLabel: Record<string, string> = { pass: '通过', fail: '不通过', pending: '待返回' };

/** 处置建议：不同异常类型对应不同的处置动作，不能只写「异常待处理」 */
function closeAction(k: KybCheck): string {
  if (k.result !== 'fail') return '—';
  if (k.checkType === 'abnormal_operation') return '限制新增订单 + 人工核实经营异常';
  if (k.checkType === 'judicial') return '冻结交易并转法务核查失信记录';
  if (k.checkType === 'equity_penetration') return '补充股权穿透材料后重新准入';
  if (k.checkType === 'litigation') return '要求提供涉诉说明，必要时调整付款条件';
  return '转人工复核并纳入月度复筛';
}

/** 排序权重：不通过最前，待返回次之 */
function resultWeight(r: KybCheck): number {
  if (r.result === 'fail') return 0;
  if (r.result === 'pending') return 1;
  return 2;
}

const rows = computed(() =>
  gdb.kyb
    .filter(
      k =>
        (!resultFilter.value || k.result === resultFilter.value) &&
        (!keyword.value || `${pName(k.partnerId)}${k.detail}`.includes(keyword.value))
    )
    .slice()
    .sort((a, b) => resultWeight(a) - resultWeight(b) || b.checkedAt.localeCompare(a.checkedAt))
);

// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => rows.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

// 闭环动作（重筛 / 人工闭环）：处理说明是闭环依据，必填

/** 每条核验的处理说明草稿，键为核验 id；闭环成功后清空 */
const drafts = reactive<Record<string, string>>({});

function noteOf(k: KybCheck): string {
  return (drafts[k.id] ?? '').trim();
}

function setNote(k: KybCheck, v: string): void {
  drafts[k.id] = v;
}

async function applyRecheck(k: KybCheck, result: 'pass' | 'fail'): Promise<void> {
  const note = noteOf(k);
  if (!note) {
    pushToast('warning', '请先填写处理说明：闭环结论必须有依据');
    return;
  }
  await recheckKyb(k.id, result, note);
  drafts[k.id] = '';
}

/** 按钮禁用原因要能被看到，否则使用者只会以为按钮坏了 */
function actionCell(k: KybCheck) {
  const canSubmit = Boolean(noteOf(k));
  const tip = '请先填写处理说明：闭环结论必须有依据';
  const mk = (label: string, result: 'pass' | 'fail', type: 'primary' | 'error') =>
    h(
      NTooltip,
      { disabled: canSubmit },
      {
        trigger: () =>
          h(
            'span',
            { class: 'ky-act-wrap' },
            h(
              NButton,
              { size: 'tiny', type, disabled: !canSubmit, onClick: () => applyRecheck(k, result) },
              () => label
            )
          ),
        default: () => tip
      }
    );
  return h('div', { class: 'ky-actions' }, [mk('重筛通过', 'pass', 'primary'), mk('人工闭环·不通过', 'fail', 'error')]);
}

const columns: DataTableColumns<KybCheck> = [
  {
    title: '伙伴',
    key: 'partnerId',
    minWidth: 120,
    render: k => h('span', { class: 'ky-partner' }, pName(k.partnerId))
  },
  {
    title: '核验类型',
    key: 'checkType',
    width: 120,
    render: k => kybCheckTypeLabel[k.checkType] ?? k.checkType
  },
  {
    title: '核验时间',
    key: 'checkedAt',
    width: 110,
    sorter: (a, b) => a.checkedAt.localeCompare(b.checkedAt)
  },
  {
    title: '结论',
    key: 'result',
    width: 90,
    render: k => h('span', { class: ['ky-result', `res-${k.result}`] }, resultLabel[k.result] ?? k.result)
  },
  { title: '核验说明', key: 'detail', minWidth: 240, render: k => h('span', { class: 'ky-detail' }, k.detail) },
  {
    title: '处置建议',
    key: 'action',
    minWidth: 200,
    render: k => h('span', { class: k.result === 'fail' ? 'ky-action' : 'ky-detail' }, closeAction(k))
  },
  {
    title: '处理说明',
    key: 'note',
    minWidth: 220,
    render: k =>
      h(NInput, {
        size: 'small',
        value: drafts[k.id] ?? '',
        placeholder: '必填：重筛或人工闭环的依据',
        'onUpdate:value': (v: string) => setNote(k, v)
      })
  },
  {
    title: '闭环操作',
    key: 'ops',
    width: 190,
    fixed: 'right',
    render: k => actionCell(k)
  }
];
</script>

<template>
  <div class="ky-panel">
    <!-- 20261226-chenweihua：高风险持续筛查口径由整块 NAlert 收成检索条末尾的问号悬停提示，不再占版面 -->
    <div class="ky-bar">
      <NInput
        :value="keyword"
        size="small"
        placeholder="搜索伙伴 / 核验说明"
        clearable
        class="ky-input"
        @update:value="setKeyword"
      />
      <NSelect
        :value="resultFilter"
        size="small"
        placeholder="核验结果"
        clearable
        class="ky-select"
        :options="[
          { label: '通过', value: 'pass' },
          { label: '不通过', value: 'fail' },
          { label: '待返回', value: 'pending' }
        ]"
        @update:value="setResultFilter"
      />
      <!-- 20261226-chenweihua：检索条末尾静态说明并入问号悬停提示，不再占版面 -->
      <PvHelpTip>
        高风险伙伴持续筛查，而非只在准入查一次：工商存续、经营异常、司法失信、股权穿透与涉诉信息需要按周期反复核验；
        任一记录不通过都必须闭环（限制下单 / 冻结交易 /
        补充材料），并纳入下月复筛清单。闭环通过「重筛」或「人工闭环」落结论，处理说明必填。不通过记录置顶，填完处理说明后可重筛或人工闭环。
      </PvHelpTip>
    </div>
    <NDataTable
      :ref="setTable"
      remote
      :columns="columns"
      :data="rows"
      :row-key="(k: KybCheck) => k.id"
      :bordered="false"
      size="small"
      :pagination="pagination"
      :scroll-x="1400"
    />
  </div>
</template>

<style scoped>
.ky-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ky-bar {
  display: flex;
  gap: 8px;
  align-items: center;
}
.ky-input {
  width: 220px;
}
.ky-select {
  width: 130px;
}
:deep(.ky-partner) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.ky-result) {
  display: inline-flex;
  padding: 1px 7px;
  font-size: 12px;
  border: 1px solid var(--pv-border);
  border-radius: 4px;
  color: var(--pv-text-2);
}
:deep(.res-fail) {
  color: var(--pv-error);
  border-color: color-mix(in srgb, var(--pv-error) 45%, transparent);
  background: color-mix(in srgb, var(--pv-error) 10%, transparent);
}
:deep(.res-pass) {
  color: var(--pv-success);
  border-color: color-mix(in srgb, var(--pv-success) 45%, transparent);
}
:deep(.res-pending) {
  color: var(--pv-warning);
  border-color: color-mix(in srgb, var(--pv-warning) 45%, transparent);
}
:deep(.ky-detail) {
  font-size: 12px;
  color: var(--pv-muted);
}
:deep(.ky-action) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-error);
}
:deep(.ky-actions) {
  display: flex;
  gap: 6px;
  align-items: center;
}
:deep(.ky-act-wrap) {
  display: inline-flex;
}
</style>
