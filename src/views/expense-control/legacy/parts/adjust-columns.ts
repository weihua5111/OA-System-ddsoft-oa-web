// 20261229-chenweihua：预算调整列表的表格列与导出列定义（从 adjust.vue 抽离，控制单文件行数）。
import { h } from 'vue';
import { NButton, NPopconfirm } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { BudgetAdjust } from '@/types/api/expense-control';
import ExpBadge from '../../components/ExpBadge.vue';
import type { CsvColumn } from '../../components/csv';
import { ADJUST_STATUS_LABEL, ADJUST_STATUS_TONE, ADJUST_TYPE_LABEL, ADJUST_TYPE_TONE } from '../../components/labels';
import { formatAmount } from '../../ai-native/semantic';

export interface AdjustColumnHandlers {
  openDetail: (row: BudgetAdjust) => void;
  openEdit: (row: BudgetAdjust) => void;
  submitOne: (row: BudgetAdjust) => Promise<void>;
  approveOne: (row: BudgetAdjust) => Promise<void>;
  rejectOne: (row: BudgetAdjust) => Promise<void>;
  cancelOne: (row: BudgetAdjust) => Promise<void>;
}

function confirmButton(
  row: BudgetAdjust,
  config: {
    text: string;
    type?: 'success' | 'error';
    positiveText: string;
    message: string;
    onOk: (row: BudgetAdjust) => Promise<void>;
  }
): ReturnType<typeof h> {
  const buttonProps = config.type
    ? { size: 'tiny' as const, quaternary: true, type: config.type }
    : { size: 'tiny' as const, quaternary: true };
  return h(
    NPopconfirm,
    { positiveText: config.positiveText, negativeText: '取消', onPositiveClick: () => config.onOk(row) },
    {
      trigger: () => h(NButton, buttonProps, { default: () => config.text }),
      default: () => config.message
    }
  );
}

function rowActionsOf(row: BudgetAdjust, handlers: AdjustColumnHandlers): ReturnType<typeof h>[] {
  const buttons: ReturnType<typeof h>[] = [
    h(
      NButton,
      { size: 'tiny', quaternary: true, type: 'primary', onClick: () => handlers.openDetail(row) },
      { default: () => '详情' }
    )
  ];
  if (row.status === 'DRAFT') {
    buttons.push(
      h(NButton, { size: 'tiny', quaternary: true, onClick: () => handlers.openEdit(row) }, { default: () => '编辑' }),
      confirmButton(row, {
        text: '提交',
        type: 'success',
        positiveText: '确认提交',
        message: `提交调整单 ${row.code} 进入审批，提交后不可编辑，确认提交？`,
        onOk: handlers.submitOne
      })
    );
  }
  if (row.status === 'PENDING') {
    buttons.push(
      confirmButton(row, {
        text: '通过',
        type: 'success',
        positiveText: '审批通过',
        message: `通过后调整单 ${row.code} 生效，额度账与预算可用额度立即更新，确认通过？`,
        onOk: handlers.approveOne
      }),
      confirmButton(row, {
        text: '驳回',
        type: 'error',
        positiveText: '确认驳回',
        message: `驳回后调整单 ${row.code} 不生效，被拦截单据保持拦截；可在详情中填写驳回意见，确认驳回？`,
        onOk: handlers.rejectOne
      })
    );
  }
  if (row.status === 'DRAFT' || row.status === 'PENDING') {
    buttons.push(
      confirmButton(row, {
        text: '撤回',
        positiveText: '确认撤回',
        message: `撤回后 ${row.code} 作废且不可恢复，确认撤回？`,
        onOk: handlers.cancelOne
      })
    );
  }
  return buttons;
}

export function createAdjustColumns(handlers: AdjustColumnHandlers): DataTableColumns<BudgetAdjust> {
  return [
    { title: '调整单号', key: 'code', width: 132, fixed: 'left' },
    {
      title: '类型',
      key: 'type',
      width: 76,
      render: row => h(ExpBadge, { text: ADJUST_TYPE_LABEL[row.type], tone: ADJUST_TYPE_TONE[row.type] })
    },
    { title: '期间', key: 'periodName', width: 96 },
    { title: '目标部门', key: 'deptName', width: 100, ellipsis: { tooltip: true } },
    { title: '目标科目', key: 'subjectName', width: 150, ellipsis: { tooltip: true } },
    {
      title: '调出方',
      key: 'from',
      width: 150,
      render: row => (row.type === 'TRANSFER' ? `${row.fromDeptName || '—'} / ${row.fromSubjectName || '—'}` : '—')
    },
    {
      title: '金额',
      key: 'amount',
      width: 112,
      align: 'right',
      render: row => h('span', { class: 'ec-num' }, formatAmount(row.amount))
    },
    {
      title: '来源单据',
      key: 'sourceBizNo',
      width: 128,
      render: row => (row.sourceBizNo ? h('span', { class: 'ec-num' }, row.sourceBizNo) : '—')
    },
    { title: '申请人', key: 'applicant', width: 90 },
    { title: '申请日期', key: 'applyDate', width: 100 },
    {
      title: '状态',
      key: 'status',
      width: 84,
      render: row => h(ExpBadge, { text: ADJUST_STATUS_LABEL[row.status], tone: ADJUST_STATUS_TONE[row.status] })
    },
    {
      title: '操作',
      key: 'actions',
      width: 280,
      fixed: 'right',
      render: row => h('div', { class: 'ec-row-actions' }, rowActionsOf(row, handlers))
    }
  ];
}

export const ADJUST_EXPORT_COLUMNS: CsvColumn<BudgetAdjust>[] = [
  { key: 'code', label: '调整单号' },
  { label: '类型', format: row => ADJUST_TYPE_LABEL[row.type] },
  { key: 'periodName', label: '期间' },
  { key: 'deptName', label: '目标部门' },
  { key: 'subjectName', label: '目标科目' },
  { label: '调出部门', format: row => row.fromDeptName ?? '' },
  { label: '调出科目', format: row => row.fromSubjectName ?? '' },
  { label: '金额', format: row => row.amount.toFixed(2) },
  { key: 'reason', label: '原因' },
  { key: 'sourceBizNo', label: '来源单据' },
  { key: 'applicant', label: '申请人' },
  { key: 'applyDate', label: '申请日期' },
  { label: '状态', format: row => ADJUST_STATUS_LABEL[row.status] },
  { label: '审批人', format: row => row.approver ?? '' },
  { label: '审批时间', format: row => row.approvedAt ?? '' }
];
