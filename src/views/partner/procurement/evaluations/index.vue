<script setup lang="ts">
// 20261115-mavis：采购门户内部作业台 · 评标管理列表（筛选 + 评审详情入口）。
// 依赖：demo/procurement（评标记录与字典）、PqEvalDetail.vue（详情抽屉与抽取/打分/报告动作）。
// 被依赖：路由 /partner/procurement/evaluations。
// 约束：状态推进全部在 PqEvalDetail 内走数据层动作函数；颜色只用 --pv-* 变量。
import { computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import PvPage from '@/views/partner/components/PvPage.vue';
import PvSearchBar from '@/views/partner/components/PvSearchBar.vue';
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

// ---------------------------------------------------------------- 列表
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

// ---------------------------------------------------------------- 筛选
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

// ---------------------------------------------------------------- 详情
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
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: row => h('div', [h('div', { class: 't-sub' }, row.lotNo), h('div', row.lotTitle)])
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

    <NDataTable
      :columns="columns"
      :data="filtered"
      :row-key="(r: EvalRow) => r.id"
      :pagination="{ pageSize: 10 }"
      :scroll-x="950"
      :bordered="false"
      size="small"
      :max-height="560"
    />

    <PqEvalDetail :evaluation-id="detailId" :show="showDetail" @update:show="(v: boolean) => (showDetail = v)" />
  </PvPage>
</template>

<style scoped>
.t-sub {
  font-size: 12px;
  color: var(--pv-faint);
}
.row-actions {
  display: flex;
  gap: 2px;
}
</style>
