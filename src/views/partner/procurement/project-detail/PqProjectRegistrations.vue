<script setup lang="ts">
// 20261115-mavis：项目详情「报名」页签（各标段报名与资格审核情况）。
// 依赖：demo/procurement（报名/保证金/字典）。被依赖：project-detail/index.vue。
// 约束：只读演示数据；状态与枚举一律经字典映射中文；审核结论为空时显示占位符。
import { type ComponentPublicInstance, computed, h } from 'vue';
import { type DataTableColumns, NTag } from 'naive-ui';
import {
  depositOf,
  depositStatusLabel,
  lotOf,
  pdb,
  registrationStatusLabel,
  supplierName
} from '../../demo/procurement';
import type { Registration } from '../../demo/procurement';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';

const props = defineProps<{ projectId: string }>();

const registrations = computed(() => pdb.registrations.filter(r => r.projectId === props.projectId));
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => registrations.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function day(value: string): string {
  return new Date(value).toLocaleDateString('zh-CN');
}

function lotNo(lotId: string): string {
  return lotOf(lotId)?.lotNo ?? lotId;
}

function registrationType(
  status: Registration['status']
): 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error' {
  if (status === 'rejected') return 'error';
  if (status === 'qualified') return 'success';
  if (status === 'qualifying') return 'info';
  return 'warning';
}

const columns: DataTableColumns<Registration> = [
  { title: '标段', key: 'lotId', width: 110, render: r => lotNo(r.lotId) },
  {
    title: '供应商',
    key: 'supplier',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: r => supplierName(r.supplierId)
  },
  { title: '报名时间', key: 'appliedAt', width: 120, render: r => day(r.appliedAt) },
  { title: '渠道', key: 'channel', width: 90, render: r => (r.channel === 'public' ? '公开报名' : '定向邀请') },
  {
    title: '资格状态',
    key: 'status',
    width: 120,
    render: r =>
      h(
        NTag,
        { size: 'small', bordered: false, type: registrationType(r.status) },
        () => registrationStatusLabel[r.status]
      )
  },
  {
    title: '保证金',
    key: 'deposit',
    width: 140,
    render: r => {
      // depositOf 按 Deposit.registrationId 关联，报名记录主键即 r.id（原 r.registrationId 不存在，运行时恒为 undefined）
      const deposit = r.depositId ? depositOf(r.id) : undefined;
      if (!deposit) return '—';
      return `${depositStatusLabel[deposit.status]} ${deposit.amount} 万元`;
    }
  },
  {
    title: '资格结论',
    key: 'qualifyResult',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: r => r.qualifyResult ?? r.rejectReason ?? '—'
  }
];
</script>

<template>
  <NDataTable
    :ref="setTable"
    :columns="columns"
    :data="registrations"
    :row-key="(row: Registration) => row.id"
    :bordered="false"
    size="small"
    :max-height="560"
    :pagination="pagination"
  />
</template>
