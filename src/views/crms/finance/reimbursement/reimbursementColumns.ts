/**
 * 报销单列表列定义（结构级 1:1 对齐原型《全部报销单》）
 *
 * 20261027-chenweihua：原型表头逐列照抄，顺序不动：
 * 报销单号 / 报销金额 / 报销人员 / 报销部门 / 提交时间 / 审批状态 / 备注信息 / 操作。
 *
 * 20261027-chenweihua：「报销部门」表里只有 dept_id，没有部门名，
 * 这里按「报销人员 → 人员目录里的部门」反查；查不到时退回显示 dept_id，
 * 不静默留空 —— 空白列比一串 id 更容易被误读成「没填」。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_FINANCE_DOC_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/crms/utils/format';
import { crmActionColumnWidth } from '@/views/crms/utils/column';
import type { CrmReimbursement } from '@/types/api/crms';

/** 报销单行上可触发的动作 */
export interface ReimbursementActionHandlers {
  onDetail?: (row: CrmReimbursement) => void;
  onRemove?: (row: CrmReimbursement) => void;
}

/**
 * 列设置面板的可选列（Axure 注释的「自定义列项」）。
 *
 * 20261027-chenweihua：原型「列表⌄」面板给的是一份比表格更长的清单 ——
 * 这里按 Axure 注释原文照抄；表格默认可见的列由各文件的 DEFAULT_COLUMN_KEYS 决定。
 */
export const REIMBURSEMENT_COLUMN_DEFS = [
  { key: 'reimbursementNo', title: '报销单号' },
  { key: 'amount', title: '报销金额' },
  { key: 'applicantName', title: '报销人员' },
  { key: 'deptId', title: '报销部门' },
  { key: 'status', title: '审批状态' },
  { key: 'applyTime', title: '提交时间' },
  { key: 'approveTime', title: '审批时间' },
  { key: 'remark', title: '备注信息' }
];

/** 列渲染需要的外部上下文 */
export interface ReimbursementColumnContext {
  /** 报销人 id → 部门名（取不到时退回显示 dept_id） */
  deptNameByUserId: Map<string, string>;
}

/** 报销单表格列 */
export function buildReimbursementColumns(
  handlers: ReimbursementActionHandlers,
  context: ReimbursementColumnContext
): DataTableColumns<CrmReimbursement> {
  const columns: DataTableColumns<CrmReimbursement> = [
    { title: '报销单号', key: 'reimbursementNo', width: 170, fixed: 'left' },
    {
      title: '报销金额',
      key: 'amount',
      width: 130,
      align: 'right',
      render: (row: CrmReimbursement) => formatCrmMoney(row.amount)
    },
    {
      title: '报销人员',
      key: 'applicantName',
      width: 110,
      render: (row: CrmReimbursement) => formatCrmText(row.applicantName)
    },
    {
      title: '报销部门',
      key: 'deptId',
      width: 120,
      render: (row: CrmReimbursement) => {
        if (!row.deptId) return '—';
        const name = row.applicantId ? context.deptNameByUserId.get(row.applicantId) : undefined;
        return formatCrmText(name ?? row.deptId);
      }
    },
    {
      title: '提交时间',
      key: 'applyTime',
      width: 170,
      render: (row: CrmReimbursement) => formatCrmDateTime(row.applyTime)
    },
    {
      title: '审批状态',
      key: 'status',
      width: 100,
      render: (row: CrmReimbursement) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_FINANCE_DOC_STATUS_LABEL, row.status) })
    },
    {
      title: '备注信息',
      key: 'remark',
      width: 160,
      ellipsis: { tooltip: true },
      render: (row: CrmReimbursement) => formatCrmText(row.remark)
    },
    // ---- 以下是「列表⌄」面板里的可选列，默认不展示 ----
    {
      title: '审批时间',
      key: 'approveTime',
      width: 170,
      render: (row: CrmReimbursement) => formatCrmDateTime(row.approveTime)
    }
  ];

  const actions: { key: keyof ReimbursementActionHandlers; label: string; type?: 'primary' | 'error' | 'warning' }[] = [
    { key: 'onDetail', label: '详情' },
    { key: 'onRemove', label: '删除', type: 'error' }
  ];
  const specs = actions.filter(spec => handlers[spec.key]);
  if (!specs.length) return columns;

  columns.push({
    title: '操作',
    key: 'actions',
    width: crmActionColumnWidth(specs.map(spec => spec.label)),
    fixed: 'right',
    render: (row: CrmReimbursement) =>
      h(
        NSpace,
        { size: 'small', wrap: false },
        {
          default: () =>
            specs.map(spec =>
              h(
                NButton,
                {
                  size: 'tiny',
                  text: true,
                  type: spec.type ?? 'default',
                  onClick: () => handlers[spec.key]?.(row)
                },
                { default: () => spec.label }
              )
            )
        }
      )
  });

  return columns;
}

/** 固定列（不参与列设置勾选）：操作列固定显示并排在最后 */
export const REIMBURSEMENT_FIXED_COLUMN_KEYS = ['actions'];

/**
 * 不参与导出的列。
 *
 * 20261027-chenweihua：「报销部门」在前端按人员目录反查成部门名，
 * 报销单实体上只有 dept_id —— 导出时按 dept_id 取值会得到一串 id，
 * 与页面上看到的部门名对不上，所以这一列不进导出列（BP 包补部门冗余列后放开）。
 */
export const REIMBURSEMENT_NON_EXPORT_COLUMN_KEYS = ['deptId'];

/** 默认可见列（原型默认列顺序） */
export const REIMBURSEMENT_DEFAULT_COLUMN_KEYS = [
  'reimbursementNo',
  'amount',
  'applicantName',
  'deptId',
  'applyTime',
  'status',
  'remark',
  'actions'
];
