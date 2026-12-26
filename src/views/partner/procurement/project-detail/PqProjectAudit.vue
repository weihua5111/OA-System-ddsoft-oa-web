<script setup lang="ts">
// 20261115-mavis：项目详情「留痕」页签（流程操作日志）。
// 依赖：demo/procurement（留痕/字典）、demo/identity(ROLE_LABEL)。被依赖：project-detail/index.vue。
// 约束：只读演示数据；角色与结果一律映射中文；IP 与追踪号原样展示便于对账。
import { type ComponentPublicInstance, computed, h } from 'vue';
import { type DataTableColumns, NTag } from 'naive-ui';
import { ROLE_LABEL } from '../../demo/identity';
import type { PortalRole } from '../../demo/identity';
import { auditResultLabel, lotsOf, pdb } from '../../demo/procurement';
import type { AuditEntry } from '../../demo/procurement';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';

const props = defineProps<{ projectId: string }>();

/** 留痕目标可能是项目本身，也可能是本项目的标段 */
const audits = computed(() => {
  const lotIds = lotsOf(props.projectId).map(l => l.id);
  return pdb.audits.filter(a => a.target === props.projectId || lotIds.includes(a.target));
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => audits.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function roleText(role: string): string {
  if (role in ROLE_LABEL) return ROLE_LABEL[role as PortalRole];
  return role;
}

function timeText(value: string): string {
  return new Date(value).toLocaleString('zh-CN', { hour12: false });
}

const columns: DataTableColumns<AuditEntry> = [
  { title: '时间', key: 'at', width: 170, render: a => timeText(a.at) },
  { title: '操作人', key: 'actor', width: 120 },
  { title: '角色', key: 'role', width: 110, render: a => roleText(a.role) },
  { title: '动作', key: 'action', minWidth: 140, ellipsis: { tooltip: true } },
  { title: '对象', key: 'target', minWidth: 140, ellipsis: { tooltip: true } },
  {
    title: '结果',
    key: 'result',
    width: 100,
    render: a =>
      h(
        NTag,
        { size: 'small', bordered: false, type: a.result === 'success' ? 'success' : 'error' },
        () => auditResultLabel[a.result]
      )
  },
  { title: 'IP', key: 'ip', width: 140 },
  { title: '追踪号', key: 'traceId', minWidth: 150, ellipsis: { tooltip: true } }
];
</script>

<template>
  <NDataTable
    :ref="setTable"
    :columns="columns"
    :data="audits"
    :row-key="(row: AuditEntry) => row.id"
    :bordered="false"
    size="small"
    :max-height="560"
    :pagination="pagination"
  />
</template>
