/**
 * 订单列表列定义与状态机动作（结构级 1:1 对齐 Axure 原型《全部订单》）
 *
 * 20261027-chenweihua：
 * - 原型的表头是「订单编号 / 订单标题 / 关联客户 / 审批状态 / 订单总金额 / 已回款金额 / 已开票金额 / 操作」，
 *   行内是「跟进 / 编辑 / 置顶 / 删除」；早先的版本是「订单名称 / 客户名称 / 金额 / 订单状态 / 付款状态…」，
 *   与原型对不上，这一版以原型为准，付款/交付状态降到可选列池。
 * - 行操作仍按订单状态机给，不是所有状态都给同一组按钮：
 *   未提交可改可交可删，审批中只能撤销，终态只留通用 CRUD。
 * - 「置顶」后端没有对应字段，所以行内只做 跟进 / 编辑 / 删除。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_DELIVERY_STATUS_LABEL, CRM_PAY_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmAmount, formatCrmDate, formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmColumnDef } from '@/views/crms/utils/column';
import type { CrmOrder, CrmOrderStatus } from '@/types/api/crms';

/** 行上可触发的订单动作 */
export interface CrmOrderActionHandlers {
  onDetail?: (row: CrmOrder) => void;
  onEdit?: (row: CrmOrder) => void;
  onRemove?: (row: CrmOrder) => void;
  onSubmit?: (row: CrmOrder) => void;
  onRevoke?: (row: CrmOrder) => void;
  onFollowup?: (row: CrmOrder) => void;
  /**
   * 置顶 / 取消置顶。
   *
   * 20261105-chenweihua（BP-14）：原型行内第四个按钮就是「置顶」，
   * 后端补了 is_top 标记列（迁移 V20261105_01）—— 这里接真接口。
   */
  onToggleTop?: (row: CrmOrder) => void;
}

/** 动作 key */
export type CrmOrderActionKey = keyof CrmOrderActionHandlers;

/**
 * 订单状态机 → 可用动作。
 *
 * 未提交：可改可交可删；审批中：只能撤销（审批动作在审批管理页做，审批结果会同步回订单状态）；
 * 被驳回：后端允许重新提交（submit 只接受 unsubmitted / returned）；
 * 已通过 / 被否决 / 已撤销：终态，只留契约 §4.3 的通用 CRUD。
 */
export function orderActionKeys(status: CrmOrderStatus): CrmOrderActionKey[] {
  switch (status) {
    case 'unsubmitted':
      return ['onEdit', 'onSubmit', 'onRemove'];
    case 'approving':
      return ['onRevoke'];
    case 'returned':
      return ['onEdit', 'onSubmit', 'onRemove'];
    default:
      return ['onEdit', 'onRemove'];
  }
}

/** 动作文案 */
const ACTION_LABELS: Record<CrmOrderActionKey, string> = {
  onDetail: '详情',
  onEdit: '编辑',
  onRemove: '删除',
  onSubmit: '提交审批',
  onRevoke: '撤销审批',
  onFollowup: '跟进',
  // 20261105-chenweihua（BP-14）：置顶的文案随行状态变（置顶 / 取消置顶），
  // 这里的静态文案只是兜底 —— 渲染时用 row.isTop 覆盖。
  onToggleTop: '置顶'
};

/** 订单表格列；传入的动作决定「操作」列出现哪些按钮 */
/**
 * 审批状态的列文案。
 *
 * 20261030-chenweihua：原型《全部订单》的审批状态列写的是「待审批(待1级审批)」——
 * 待审批的单据标了当前卡在第几级审批，这里给字面量表。
 */
export const ORDER_APPROVAL_STATUS_LABELS: Record<string, string> = {
  unsubmitted: '待审批(待1级审批)',
  approving: '审批中',
  approved: '已通过',
  revoked: '已撤销',
  rejected: '被否决',
  returned: '被驳回'
};

export function buildOrderColumns(handlers: CrmOrderActionHandlers): DataTableColumns<CrmOrder> {
  const columns: DataTableColumns<CrmOrder> = [
    {
      title: '订单编号',
      key: 'orderNo',
      width: 170,
      fixed: 'left',
      render: (row: CrmOrder) => formatCrmText(row.orderNo)
    },
    {
      title: '订单标题',
      key: 'orderName',
      width: 160,
      render: (row: CrmOrder) =>
        handlers.onDetail
          ? h(
              NButton,
              { text: true, type: 'primary', onClick: () => handlers.onDetail?.(row) },
              { default: () => row.orderName }
            )
          : row.orderName
    },
    {
      title: '关联客户',
      key: 'customerName',
      width: 150,
      ellipsis: { tooltip: true },
      render: (row: CrmOrder) => formatCrmText(row.customerName)
    },
    {
      title: '审批状态',
      key: 'orderStatus',
      width: 130,
      render: (row: CrmOrder) =>
        h(CrmStatusTag, { code: row.orderStatus, label: ORDER_APPROVAL_STATUS_LABELS[row.orderStatus ?? ''] ?? '—' })
    },
    {
      title: '订单总金额',
      key: 'amount',
      width: 130,
      align: 'right',
      render: (row: CrmOrder) => `¥ ${formatCrmAmount(row.amount)}`
    },
    {
      title: '已回款金额',
      key: 'paidAmount',
      width: 130,
      align: 'right',
      render: (row: CrmOrder) => `¥ ${formatCrmAmount(row.paidAmount)}`
    },
    {
      title: '已开票金额',
      key: 'invoicedAmount',
      width: 130,
      align: 'right',
      render: (row: CrmOrder) => `¥ ${formatCrmAmount(row.invoicedAmount)}`
    },
    // ---- 以下是可选列池 ----
    {
      title: '付款状态',
      key: 'payStatus',
      width: 100,
      render: (row: CrmOrder) =>
        h(CrmStatusTag, { code: row.payStatus, label: crmLabel(CRM_PAY_STATUS_LABEL, row.payStatus) })
    },
    {
      title: '执行状态',
      key: 'deliveryStatus',
      width: 100,
      render: (row: CrmOrder) =>
        h(CrmStatusTag, { code: row.deliveryStatus, label: crmLabel(CRM_DELIVERY_STATUS_LABEL, row.deliveryStatus) })
    },
    { title: '签单日期', key: 'orderDate', width: 120, render: (row: CrmOrder) => formatCrmDate(row.orderDate) },
    {
      title: '关联商机',
      key: 'opportunityName',
      width: 150,
      ellipsis: { tooltip: true },
      render: (row: CrmOrder) => formatCrmText(row.opportunityName)
    },
    { title: '归属人员', key: 'ownerName', width: 110, render: (row: CrmOrder) => formatCrmText(row.ownerName) },
    {
      title: '创建时间',
      key: 'createTime',
      width: 160,
      render: (row: CrmOrder) => formatCrmDateTime(row.createTime)
    },
    {
      title: '备注信息',
      key: 'remark',
      width: 200,
      ellipsis: { tooltip: true },
      render: (row: CrmOrder) => formatCrmText(row.remark)
    }
  ];

  columns.push({
    title: '操作',
    key: 'action',
    width: 200,
    fixed: 'right',
    render: (row: CrmOrder) => {
      const keys = orderActionKeys(row.orderStatus).filter(key => handlers[key]);
      const followup = handlers.onFollowup;
      const toggleTop = handlers.onToggleTop;
      return h(
        NSpace,
        { size: 'small', wrap: false },
        {
          default: () => [
            ...(followup
              ? [
                  h(
                    NButton,
                    { size: 'tiny', text: true, type: 'primary', onClick: () => followup(row) },
                    { default: () => ACTION_LABELS.onFollowup }
                  )
                ]
              : []),
            // 20261105-chenweihua（BP-14）：置顶与审批状态无关（终态单据也能置顶），
            // 所以它不进 orderActionKeys 的状态机，而是固定排在「跟进」之后。
            ...(toggleTop
              ? [
                  h(
                    NButton,
                    { size: 'tiny', text: true, onClick: () => toggleTop(row) },
                    { default: () => (row.isTop ? '取消置顶' : '置顶') }
                  )
                ]
              : []),
            ...keys.map(key =>
              h(
                NButton,
                {
                  size: 'tiny',
                  text: true,
                  type: key === 'onRemove' ? 'error' : 'default',
                  onClick: () => handlers[key]?.(row)
                },
                { default: () => ACTION_LABELS[key] }
              )
            )
          ]
        }
      );
    }
  });

  return columns;
}

/**
 * 订单可选列（列设置面板用；操作列固定显示，不参与配置）。
 *
 * 20261027-chenweihua：顺序 = 原型的「默认列 → 可选列池」。
 */
export const ORDER_COLUMN_DEFS: CrmColumnDef[] = [
  { title: '订单编号', key: 'orderNo' },
  { title: '订单标题', key: 'orderName' },
  { title: '关联客户', key: 'customerName' },
  { title: '审批状态', key: 'orderStatus' },
  { title: '订单总金额', key: 'amount' },
  { title: '已回款金额', key: 'paidAmount' },
  { title: '已开票金额', key: 'invoicedAmount' },
  { title: '付款状态', key: 'payStatus' },
  { title: '执行状态', key: 'deliveryStatus' },
  { title: '签单日期', key: 'orderDate' },
  { title: '关联商机', key: 'opportunityName' },
  { title: '归属人员', key: 'ownerName' },
  { title: '创建时间', key: 'createTime' },
  { title: '备注信息', key: 'remark' }
];

/** 默认可见列：原型的默认 7 列（去掉固定显示的「操作」列） */
export const ORDER_DEFAULT_COLUMN_KEYS: string[] = [
  'orderNo',
  'orderName',
  'customerName',
  'orderStatus',
  'amount',
  'paidAmount',
  'invoicedAmount'
];

/**
 * 可排序字段（原型「排序」面板里的清单）。
 *
 * 20261030-chenweihua（BP-02）：字段与后端排序白名单一一对应 —— 白名单外的字段服务端会忽略。
 */
export const ORDER_SORT_FIELDS = [
  { key: 'orderNo', label: '订单编号' },
  { key: 'orderName', label: '订单标题' },
  { key: 'customerName', label: '关联客户' },
  { key: 'amount', label: '订单总金额' },
  { key: 'orderDate', label: '签单日期' }
];
