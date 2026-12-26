<script setup lang="ts">
// 20261115-mavis：项目详情「评审」页签（评标委员会、评分与偏离预警）。
// 依赖：demo/procurement（评标/字典）。被依赖：project-detail/index.vue。
// 约束：只读演示数据；状态一律经 evaluationStatusLabel 映射中文；委员会名单展开查看。
import { type ComponentPublicInstance, computed, h } from 'vue';
import { type DataTableColumns, NDataTable, NTag } from 'naive-ui';
import { evalMethodLabel, evaluationStatusLabel, lotOf, pdb } from '../../demo/procurement';
import type { CommitteeMember, Evaluation } from '../../demo/procurement';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';

const props = defineProps<{ projectId: string }>();

const evaluations = computed(() => pdb.evaluations.filter(e => e.projectId === props.projectId));
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => evaluations.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function lotNo(lotId: string): string {
  return lotOf(lotId)?.lotNo ?? lotId;
}

const committeeColumns: DataTableColumns<CommitteeMember> = [
  { title: '专家', key: 'name', width: 120 },
  { title: '单位', key: 'org', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '专业', key: 'major', width: 120 },
  {
    title: '角色',
    key: 'role',
    width: 100,
    render: m => (m.role === 'chair' ? '主任委员' : '委员')
  },
  {
    title: '回避',
    key: 'avoided',
    width: 100,
    render: m => (m.avoided ? (m.avoidReason ?? '已回避') : '无')
  }
];

function statusType(status: Evaluation['status']): 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error' {
  if (status === 'reported') return 'success';
  if (status === 'scored') return 'info';
  if (status === 'reviewing') return 'warning';
  return 'default';
}

const columns: DataTableColumns<Evaluation> = [
  { title: '标段', key: 'lotId', width: 110, render: e => lotNo(e.lotId) },
  { title: '评标办法', key: 'method', width: 180, render: e => evalMethodLabel[e.method] },
  {
    title: '状态',
    key: 'status',
    width: 130,
    render: e =>
      h(NTag, { size: 'small', bordered: false, type: statusType(e.status) }, () => evaluationStatusLabel[e.status])
  },
  { title: '委员会人数', key: 'committee', width: 120, render: e => `${e.committee.length} 人` },
  {
    title: '专家名单',
    key: 'members',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: e => e.committee.map(m => m.name).join('、') || '—'
  },
  { title: '评分份数', key: 'scores', width: 100, render: e => `${e.scores.length} 份` },
  {
    title: '偏离预警',
    key: 'deviations',
    width: 100,
    render: e => `${e.deviations.filter(d => d.level === 'warn').length} 条`
  },
  { title: '抽取批次', key: 'drawBatch', minWidth: 160, ellipsis: { tooltip: true }, render: e => e.drawBatch ?? '—' },
  {
    type: 'expand',
    // naive-ui 展开列字段为 renderExpand（原 render 字段会被忽略，展开内容不渲染）
    renderExpand: (e: Evaluation) =>
      h('div', { class: 'expand-box' }, [
        h(NDataTable, {
          columns: committeeColumns,
          data: e.committee,
          size: 'small',
          bordered: false,
          rowKey: (row: CommitteeMember) => row.expertId
        })
      ])
  }
];
</script>

<template>
  <NDataTable
    :ref="setTable"
    :columns="columns"
    :data="evaluations"
    :row-key="(row: Evaluation) => row.id"
    :bordered="false"
    size="small"
    :max-height="560"
    :pagination="pagination"
  />
</template>

<style scoped>
.expand-box {
  padding: 8px 0;
}
</style>
