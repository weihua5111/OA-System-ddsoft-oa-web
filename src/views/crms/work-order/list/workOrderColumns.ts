/**
 * 工单列表列定义
 *
 * 20261027-chenweihua：列**逐条照抄原型《工单管理》**：
 * - 表格默认可见 8 列：工单编号 / 工单标题 / 工单类型 / 处理人员 / 发起时间 / 工单状态 / 紧急程度 / 操作；
 * - 「列表⌄」列设置面板的可选列（Axure 注释里的「自定义列项」11 项）：
 *   工单编号 / 工单标题 / 发起人员 / 处理人员 / 发起时间 / 工单状态 /
 *   评论记录 / 发起部门 / 处理部门 / 处理时间 / 工单内容。
 * 两份清单不完全一样 —— 原型就是这样，这里两份都给全。
 *
 * <p>20261027-chenweihua：后端没有的列（评论记录 / 处理部门）**保留列位并显示「—」**，
 * 但不进导出列 —— 导出多两列空白比不导更像出错。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { workOrderPriorityLabel } from '@/views/crms/work-order/components/workOrderDict';
import { CRM_WORK_ORDER_STATUS_LABEL, CRM_WORK_ORDER_TYPE_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { crmActionColumnWidth } from '@/views/crms/utils/column';
import type { CrmWorkOrder } from '@/types/api/crms';

/** 列定义（列设置面板用） */
export interface WorkOrderColumnDef {
  key: string;
  title: string;
}

/** 全部可选列（Axure 注释的 11 项 + 表格里的工单类型 / 紧急程度） */
export const WORK_ORDER_COLUMN_DEFS: WorkOrderColumnDef[] = [
  { key: 'orderNo', title: '工单编号' },
  { key: 'title', title: '工单标题' },
  { key: 'orderType', title: '工单类型' },
  { key: 'creatorName', title: '发起人员' },
  { key: 'handlerName', title: '处理人员' },
  { key: 'createTime', title: '发起时间' },
  { key: 'status', title: '工单状态' },
  { key: 'priority', title: '紧急程度' },
  { key: 'commentCount', title: '评论记录' },
  { key: 'creatorDept', title: '发起部门' },
  { key: 'handlerDept', title: '处理部门' },
  { key: 'finishTime', title: '处理时间' },
  { key: 'content', title: '工单内容' }
];

/** 表格默认可见列（原型表格里的 8 列） */
export const WORK_ORDER_DEFAULT_COLUMN_KEYS = [
  'orderNo',
  'title',
  'orderType',
  'handlerName',
  'createTime',
  'status',
  'priority'
];

/** 固定列（不参与列设置） */
export const WORK_ORDER_FIXED_COLUMN_KEYS = ['actions'];

/** 后端暂无字段的列：不进导出列 */
export const WORK_ORDER_NON_EXPORT_COLUMN_KEYS = ['commentCount', 'handlerDept'];

/** 工单行上可触发的动作 */
export interface WorkOrderActionHandlers {
  onDetail?: (row: CrmWorkOrder) => void;
  onRemove?: (row: CrmWorkOrder) => void;
}

/** 列渲染的外部数据（部门 id → 部门名；后端只存了 dept_id） */
export interface WorkOrderColumnContext {
  deptNameById?: Map<string, string>;
}

/** 工单表格列 */
export function buildWorkOrderColumns(
  handlers: WorkOrderActionHandlers,
  context: WorkOrderColumnContext = {}
): DataTableColumns<CrmWorkOrder> {
  const columns: DataTableColumns<CrmWorkOrder> = [
    { title: '工单编号', key: 'orderNo', width: 170, fixed: 'left' },
    { title: '工单标题', key: 'title', width: 200, ellipsis: { tooltip: true } },
    {
      title: '工单类型',
      key: 'orderType',
      width: 110,
      render: (row: CrmWorkOrder) => crmLabel(CRM_WORK_ORDER_TYPE_LABEL, row.orderType)
    },
    {
      title: '处理人员',
      key: 'handlerName',
      width: 110,
      render: (row: CrmWorkOrder) => formatCrmText(row.handlerName)
    },
    {
      title: '发起时间',
      key: 'createTime',
      width: 160,
      render: (row: CrmWorkOrder) => formatCrmDateTime(row.createTime)
    },
    {
      title: '工单状态',
      key: 'status',
      width: 110,
      render: (row: CrmWorkOrder) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_WORK_ORDER_STATUS_LABEL, row.status) })
    },
    {
      title: '紧急程度',
      key: 'priority',
      width: 100,
      render: (row: CrmWorkOrder) =>
        // 20261027-chenweihua：紧急程度用状态标签的语义色 ——
        // 紧急工单只印一个文字，值班的人要在表格里逐行找；带颜色后一眼能挑出要处理的。
        h(CrmStatusTag, { code: row.priority, label: workOrderPriorityLabel(row.priority) })
    },
    // ---- 以下是「列表⌄」面板里的可选列，默认不展示 ----
    {
      title: '发起人员',
      key: 'creatorName',
      width: 110,
      render: (row: CrmWorkOrder) => formatCrmText(row.creatorName)
    },
    { title: '评论记录', key: 'commentCount', width: 100, render: () => '—' },
    {
      title: '发起部门',
      key: 'creatorDept',
      width: 110,
      render: (row: CrmWorkOrder) => formatCrmText(context.deptNameById?.get(String(row.deptId ?? '')))
    },
    { title: '处理部门', key: 'handlerDept', width: 110, render: () => '—' },
    {
      title: '处理时间',
      key: 'finishTime',
      width: 160,
      render: (row: CrmWorkOrder) => formatCrmDateTime(row.finishTime)
    },
    { title: '工单内容', key: 'content', width: 220, ellipsis: { tooltip: true } }
  ];

  const actions: { key: keyof WorkOrderActionHandlers; label: string; type?: 'primary' | 'error' }[] = [
    { key: 'onDetail', label: '详情', type: 'primary' },
    { key: 'onRemove', label: '删除', type: 'error' }
  ];
  const specs = actions.filter(spec => handlers[spec.key]);
  if (!specs.length) return columns;

  columns.push({
    title: '操作',
    key: 'actions',
    width: crmActionColumnWidth(specs.map(spec => spec.label)),
    fixed: 'right',
    render: (row: CrmWorkOrder) => {
      // 20261027-chenweihua：待处理的工单后端不允许删除（还没人处理就删掉，
      // 发起人和抄送人都收不到交代），所以这一行不给删除入口。
      const visible = row.status === 'pending' ? specs.filter(spec => spec.key !== 'onRemove') : specs;
      if (!visible.length) return h(NSpace, { size: 'small' }, { default: () => '—' });
      return h(
        NSpace,
        { size: 'small', wrap: false },
        {
          default: () =>
            visible.map(spec =>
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
      );
    }
  });

  return columns;
}
