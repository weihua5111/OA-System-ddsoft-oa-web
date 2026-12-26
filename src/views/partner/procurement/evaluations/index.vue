<script setup lang="ts">
// 20261115-mavis：采购门户内部作业台 · 评标管理列表（筛选 + 评审详情入口）。
// 依赖：demo/procurement（评标记录与字典）、PqEvalDetail.vue（详情抽屉与抽取/打分/报告动作）。
// 被依赖：路由 /partner/procurement/evaluations。
// 约束：状态推进全部在 PqEvalDetail 内走数据层动作函数；颜色只用 --pv-* 变量。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import PvPage from '@/views/partner/components/PvPage.vue';
import PvSearchBar from '@/views/partner/components/PvSearchBar.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '@/views/partner/components/useFitPageSize';
import { evalMethodLabel, evaluationOf, evaluationStatusLabel, pdb, projectOf } from '@/views/partner/demo/procurement';
import PqEvalDetail from './PqEvalDetail.vue';

defineOptions({ name: 'PqEvaluations' });

interface EvalRow {
  id: string;
  lotId: string;
  lotNo: string;
  lotTitle: string;
  projectName: string;
  method: string;
  committeeSize: number;
  status: string;
}

// 列表
const allRows = computed<EvalRow[]>(() =>
  pdb.evaluations.map(evaluation => {
    const lot = pdb.lots.find(l => l.id === evaluation.lotId);
    const project = projectOf(evaluation.projectId);
    return {
      id: evaluation.id,
      lotId: evaluation.lotId,
      lotNo: lot ? lot.lotNo : '—',
      lotTitle: lot ? lot.title : '—',
      projectName: project ? project.name : '—',
      method: evalMethodLabel[evaluation.method],
      committeeSize: evaluation.committee.length,
      status: evaluationStatusLabel[evaluation.status]
    };
  })
);

// 筛选
const keyword = ref('');
const statusFilter = ref<string | null>(null);
const methodFilter = ref<string | null>(null);
const searchValues = ref<Record<string, string | null>>({ status: null, method: null });

const statusOptions = Object.entries(evaluationStatusLabel).map(([value, label]) => ({ label, value }));
const methodOptions = Object.entries(evalMethodLabel).map(([value, label]) => ({ label, value }));
const filterDefs = [
  { key: 'status', label: '评标状态', options: statusOptions },
  { key: 'method', label: '评标办法', options: methodOptions }
];

function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'status') statusFilter.value = value;
  if (key === 'method') methodFilter.value = value;
}

function onReset(): void {
  keyword.value = '';
  statusFilter.value = null;
  methodFilter.value = null;
  searchValues.value = { status: null, method: null };
}

const filtered = computed<EvalRow[]>(() => {
  const k = keyword.value.trim().toLowerCase();
  return allRows.value.filter(row => {
    const evaluation = evaluationOf(row.lotId);
    if (statusFilter.value && evaluation?.status !== statusFilter.value) return false;
    if (methodFilter.value && evaluation?.method !== methodFilter.value) return false;
    if (!k) return true;
    return (
      row.lotNo.toLowerCase().includes(k) ||
      row.lotTitle.toLowerCase().includes(k) ||
      row.projectName.toLowerCase().includes(k)
    );
  });
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

// 详情
const detailId = ref<string>('');
const showDetail = ref(false);

function openDetail(row: EvalRow): void {
  detailId.value = row.id;
  showDetail.value = true;
}

function renderActions(row: EvalRow) {
  const btns = [
    h(NButton, { size: 'tiny', tertiary: true, onClick: () => openDetail(row) }, { default: () => '评审详情' })
  ];
  return h('div', { class: 'row-actions' }, btns);
}

const columns: DataTableColumns<EvalRow> = [
  {
    title: '标段',
    key: 'lotNo',
    minWidth: 220,
    ellipsis: { tooltip: true },
    // 20261226-chenweihua：标段号与标段名称同一行显示，中间用 | 隔开（与样品页同一写法），两侧各自单行省略
    render: row =>
      h('div', { class: 't-line' }, [
        h('span', { class: 't-sub' }, row.lotNo),
        h('span', { class: 't-sep' }, '|'),
        h('span', { class: 't-name' }, row.lotTitle)
      ])
  },
  { title: '关联项目', key: 'projectName', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '评标办法', key: 'method', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '委员会人数', key: 'committeeSize', width: 110, render: row => `${row.committeeSize} 人` },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: row => h(NTag, { size: 'small', bordered: false }, () => row.status)
  },
  { title: '操作', key: 'actions', width: 110, fixed: 'right', render: renderActions }
];
</script>

<template>
  <PvPage title="评标管理" desc="评委随机抽取与回避剔除留痕、专家打分与偏离度预警、评标报告出具。">
    <template #nav>
      <PvSearchBar
        placeholder="搜索标段号 / 标段名称 / 关联项目"
        :keyword="keyword"
        :filters="filterDefs"
        :values="searchValues"
        keyword-width="240px"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="onReset"
      />
    </template>

    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="filtered"
      :row-key="(r: EvalRow) => r.id"
      :pagination="pagination"
      :scroll-x="950"
      :bordered="false"
      size="small"
      :max-height="560"
    />

    <PqEvalDetail :evaluation-id="detailId" :show="showDetail" @update:show="(v: boolean) => (showDetail = v)" />
  </PvPage>
</template>

<style scoped>
/* 20261226-chenweihua：标段号与标段名称同行，| 分隔；名称可压缩省略，标段号与 | 不压缩 */
.t-line {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}
.t-name {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.t-sub,
.t-sep {
  flex: 0 0 auto;
  color: var(--pv-faint);
}
.t-sub {
  font-size: 12px;
}
.row-actions {
  display: flex;
  gap: 2px;
}
</style>
