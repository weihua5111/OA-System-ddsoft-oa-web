/**
 * 订单详情各页签的表格列
 *
 * 20261029-chenweihua：列定义与页面分离，页面只留布局；
 * 列名与列序逐项照 Axure《订单详情_已通过_》的页签表格来（截图是地面真相）：
 * - 产品记录：产品名称 / 产品编号 / 标准单价 / 实际售价 / 数量 / 折扣 / 总价 / 产品规格 / 礼品 / 备注 / 操作
 * - 工单记录：工单编号 / 工单标题 / 发起人员 / 处理人员 / 发起时间 / 工单状态 / 评论记录 / 操作
 * - 回款记录：回款日期 / 回款金额 / 付款方式 / 审批状态 / 收款人员 / 备注 / 操作
 * - 发票记录：开票日期 / 开票金额 / 发票类型 / 发票经手人 / 录入时间 / 关联订单 / 操作
 * - 退款记录：退款编号 / 退款金额 / 退款方式 / 退款日期 / 创建时间 / 关联订单 / 操作
 * - 费用记录：费用名称 / 费用金额 / 费用类型 / 发生时间 / 报销状态 / 负责人员 / 操作
 * - 相关附件：附件名称 / 附件格式 / 文件大小 / 上传时间 / 上传人员 / 备注 / 操作
 * - 操作日志：操作时间 / 操作人员 / 操作类型 / 字段名 / 旧字段值 / 新字段值 / 备注
 *
 * 20261029-chenweihua：行内动作按原型逐个补齐 ——
 * 工单 / 发票 / 退款的「操作」列原型是「详情 / 删除」，
 * 回款记录的「操作」列原型是「详情 / 驳回」，
 * 产品记录的「操作」列原型是一格「-」（没有动作），这里显示「—」而不是画个点不动的按钮。
 *
 * 20261029-chenweihua：后端没有的列保留列位并显示「—」，不删列 ——
 * 删掉一列，页面上看不出「这里本来该有东西」，补起来时没人记得要补。
 */
import { h } from 'vue';
import { NButton, NSpace, NTooltip } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import {
  CRM_EXPENSE_STATUS_LABEL,
  CRM_FINANCE_DOC_STATUS_LABEL,
  CRM_INVOICE_TYPE_LABEL,
  CRM_PAYMENT_METHOD_LABEL,
  CRM_WORK_ORDER_STATUS_LABEL
} from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmAmount, formatCrmDate, formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type {
  CrmAttachment,
  CrmExpense,
  CrmInvoice,
  CrmPayment,
  CrmProductItem,
  CrmRefund,
  CrmWorkOrder
} from '@/types/api/crms';

/** 费用行内动作 */
export interface OrderExpenseColumnHandlers {
  onOpen: (row: CrmExpense) => void;
  onRemove: (row: CrmExpense) => void;
}

/** 附件行内动作 */
export interface OrderAttachmentColumnHandlers {
  onPreview: (row: CrmAttachment) => void;
  onDownload: (row: CrmAttachment) => void;
}

/**
 * 操作日志行。
 *
 * 20261029-chenweihua：后端本轮没有操作日志接口，
 * 这里只把原型的列位定义出来，页面拿到的是空列表 —— 列位留着，接上接口即用。
 */
export interface CrmOrderActionLogRow {
  id: string;
  /** 操作时间 */
  operateTime?: string | null;
  /** 操作人员 */
  operatorName?: string | null;
  /** 操作类型 */
  operateType?: string | null;
  /** 字段名 */
  fieldName?: string | null;
  /** 旧字段值 */
  oldValue?: string | null;
  /** 新字段值 */
  newValue?: string | null;
  /** 备注 */
  remark?: string | null;
}

/** 从附件链接里取扩展名（附件格式）；取不到就显示「—」 */
function fileFormat(url?: string | null): string {
  if (!url) return '—';
  const clean = url.split('?')[0];
  const index = clean.lastIndexOf('.');
  if (index === -1) return '—';
  const ext = clean.slice(index + 1);
  return ext ? ext.toUpperCase() : '—';
}

/** 产品记录列 */
export function buildProductColumns(): DataTableColumns<CrmProductItem> {
  return [
    { title: '产品名称', key: 'productName', minWidth: 160 },
    { title: '产品编号', key: 'productNo', width: 120, render: (row: CrmProductItem) => formatCrmText(row.productNo) },
    {
      title: '标准单价',
      key: 'standardPrice',
      width: 120,
      align: 'right',
      render: (row: CrmProductItem) => `¥ ${formatCrmAmount(row.standardPrice)}`
    },
    {
      title: '实际售价',
      key: 'price',
      width: 120,
      align: 'right',
      render: (row: CrmProductItem) => `¥ ${formatCrmAmount(row.price)}`
    },
    { title: '数量', key: 'quantity', width: 80, align: 'right' },
    {
      title: '折扣',
      key: 'discount',
      width: 90,
      align: 'right',
      render: (row: CrmProductItem) => (row.discount === null || row.discount === undefined ? '—' : `${row.discount}%`)
    },
    {
      title: '总价',
      key: 'amount',
      width: 120,
      align: 'right',
      render: (row: CrmProductItem) => `¥ ${formatCrmAmount(row.amount)}`
    },
    { title: '产品规格', key: 'spec', width: 120, render: (row: CrmProductItem) => formatCrmText(row.spec) },
    { title: '礼品', key: 'gift', width: 100, render: (row: CrmProductItem) => formatCrmText(row.gift) },
    {
      title: '备注',
      key: 'remark',
      minWidth: 120,
      ellipsis: { tooltip: true },
      render: (row: CrmProductItem) => formatCrmText(row.remark)
    },
    // 20261029-chenweihua：原型的这一格是一枚「-」，没有动作；这里显示「—」，不画死按钮。
    { title: '操作', key: 'actions', width: 90, render: () => '—' }
  ];
}

/** 工单记录列 */
export function buildWorkOrderColumns(
  onOpen: (row: CrmWorkOrder) => void,
  onRemove: (row: CrmWorkOrder) => void
): DataTableColumns<CrmWorkOrder> {
  return [
    { title: '工单编号', key: 'orderNo', width: 170 },
    {
      title: '工单标题',
      key: 'title',
      minWidth: 160,
      ellipsis: { tooltip: true },
      render: (row: CrmWorkOrder) =>
        h(NButton, { text: true, type: 'primary', onClick: () => onOpen(row) }, { default: () => row.title })
    },
    {
      title: '发起人员',
      key: 'creatorName',
      width: 100,
      render: (row: CrmWorkOrder) => formatCrmText(row.creatorName)
    },
    {
      title: '处理人员',
      key: 'handlerName',
      width: 100,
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
      width: 100,
      render: (row: CrmWorkOrder) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_WORK_ORDER_STATUS_LABEL, row.status) })
    },
    { title: '评论记录', key: 'commentCount', width: 100, render: () => '—' },
    {
      title: '操作',
      key: 'actions',
      width: 140,
      render: (row: CrmWorkOrder) =>
        h(
          NSpace,
          { size: 8 },
          {
            default: () => [
              h(NButton, { text: true, type: 'primary', onClick: () => onOpen(row) }, { default: () => '详情' }),
              h(NButton, { text: true, type: 'error', onClick: () => onRemove(row) }, { default: () => '删除' })
            ]
          }
        )
    }
  ];
}

/** 回款记录列 */
export function buildPaymentColumns(
  onOpen: (row: CrmPayment) => void,
  onReject: (row: CrmPayment) => void
): DataTableColumns<CrmPayment> {
  return [
    { title: '回款日期', key: 'paymentDate', width: 120, render: (row: CrmPayment) => formatCrmDate(row.paymentDate) },
    {
      title: '回款金额',
      key: 'amount',
      width: 120,
      align: 'right',
      render: (row: CrmPayment) => `¥ ${formatCrmAmount(row.amount)}`
    },
    {
      title: '付款方式',
      key: 'method',
      width: 100,
      render: (row: CrmPayment) => crmLabel(CRM_PAYMENT_METHOD_LABEL, row.method)
    },
    {
      title: '审批状态',
      key: 'status',
      width: 100,
      render: (row: CrmPayment) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_FINANCE_DOC_STATUS_LABEL, row.status) })
    },
    { title: '收款人员', key: 'ownerName', width: 100, render: (row: CrmPayment) => formatCrmText(row.ownerName) },
    {
      title: '备注',
      key: 'remark',
      minWidth: 140,
      ellipsis: { tooltip: true },
      render: (row: CrmPayment) => formatCrmText(row.remark)
    },
    {
      title: '操作',
      key: 'actions',
      width: 140,
      render: (row: CrmPayment) =>
        h(
          NSpace,
          { size: 8 },
          {
            default: () => [
              h(NButton, { text: true, type: 'primary', onClick: () => onOpen(row) }, { default: () => '详情' }),
              h(NButton, { text: true, type: 'warning', onClick: () => onReject(row) }, { default: () => '驳回' })
            ]
          }
        )
    }
  ];
}

/** 发票记录列 */
export function buildInvoiceColumns(
  onOpen: (row: CrmInvoice) => void,
  onRemove: (row: CrmInvoice) => void
): DataTableColumns<CrmInvoice> {
  return [
    { title: '开票日期', key: 'invoiceDate', width: 120, render: (row: CrmInvoice) => formatCrmDate(row.invoiceDate) },
    {
      title: '开票金额',
      key: 'amount',
      width: 120,
      align: 'right',
      render: (row: CrmInvoice) => `¥ ${formatCrmAmount(row.amount)}`
    },
    {
      title: '发票类型',
      key: 'invoiceType',
      width: 120,
      render: (row: CrmInvoice) => crmLabel(CRM_INVOICE_TYPE_LABEL, row.invoiceType)
    },
    { title: '发票经手人', key: 'ownerName', width: 110, render: (row: CrmInvoice) => formatCrmText(row.ownerName) },
    {
      title: '录入时间',
      key: 'createTime',
      width: 160,
      render: (row: CrmInvoice) => formatCrmDateTime(row.createTime)
    },
    { title: '关联订单', key: 'orderNo', width: 170, render: (row: CrmInvoice) => formatCrmText(row.orderNo) },
    {
      title: '操作',
      key: 'actions',
      width: 140,
      render: (row: CrmInvoice) =>
        h(
          NSpace,
          { size: 8 },
          {
            default: () => [
              h(NButton, { text: true, type: 'primary', onClick: () => onOpen(row) }, { default: () => '详情' }),
              h(NButton, { text: true, type: 'error', onClick: () => onRemove(row) }, { default: () => '删除' })
            ]
          }
        )
    }
  ];
}

/** 退款记录列 */
export function buildRefundColumns(
  onOpen: (row: CrmRefund) => void,
  onRemove: (row: CrmRefund) => void
): DataTableColumns<CrmRefund> {
  return [
    { title: '退款编号', key: 'refundNo', width: 170 },
    {
      title: '退款金额',
      key: 'amount',
      width: 120,
      align: 'right',
      render: (row: CrmRefund) => `¥ ${formatCrmAmount(row.amount)}`
    },
    { title: '退款方式', key: 'method', width: 100, render: () => '—' },
    { title: '退款日期', key: 'refundDate', width: 120, render: (row: CrmRefund) => formatCrmDate(row.refundDate) },
    { title: '创建时间', key: 'createTime', width: 160, render: (row: CrmRefund) => formatCrmDateTime(row.createTime) },
    { title: '关联订单', key: 'orderNo', width: 170, render: (row: CrmRefund) => formatCrmText(row.orderNo) },
    {
      title: '操作',
      key: 'actions',
      width: 140,
      render: (row: CrmRefund) =>
        h(
          NSpace,
          { size: 8 },
          {
            default: () => [
              h(NButton, { text: true, type: 'primary', onClick: () => onOpen(row) }, { default: () => '详情' }),
              h(NButton, { text: true, type: 'error', onClick: () => onRemove(row) }, { default: () => '删除' })
            ]
          }
        )
    }
  ];
}

/** 费用记录列 */
export function buildOrderExpenseColumns(handlers: OrderExpenseColumnHandlers): DataTableColumns<CrmExpense> {
  return [
    { title: '费用名称', key: 'expenseName', width: 140, render: () => '—' },
    {
      title: '费用金额',
      key: 'amount',
      width: 120,
      align: 'right',
      render: (row: CrmExpense) => `¥ ${formatCrmAmount(row.amount)}`
    },
    { title: '费用类型', key: 'expenseType', width: 110, render: (row: CrmExpense) => formatCrmText(row.expenseType) },
    { title: '发生时间', key: 'expenseDate', width: 120, render: (row: CrmExpense) => formatCrmDate(row.expenseDate) },
    {
      title: '报销状态',
      key: 'status',
      width: 100,
      render: (row: CrmExpense) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_EXPENSE_STATUS_LABEL, row.status) })
    },
    { title: '负责人员', key: 'ownerName', width: 110, render: (row: CrmExpense) => formatCrmText(row.ownerName) },
    {
      title: '操作',
      key: 'actions',
      width: 140,
      render: (row: CrmExpense) =>
        h(
          NSpace,
          { size: 8 },
          {
            default: () => [
              h(
                NButton,
                { text: true, type: 'primary', onClick: () => handlers.onOpen(row) },
                { default: () => '详情' }
              ),
              h(
                NButton,
                { text: true, type: 'error', onClick: () => handlers.onRemove(row) },
                { default: () => '删除' }
              )
            ]
          }
        )
    }
  ];
}

/** 相关附件列 */
export function buildOrderAttachmentColumns(handlers: OrderAttachmentColumnHandlers): DataTableColumns<CrmAttachment> {
  return [
    { title: '附件名称', key: 'name', minWidth: 160, ellipsis: { tooltip: true } },
    { title: '附件格式', key: 'format', width: 100, render: (row: CrmAttachment) => fileFormat(row.url) },
    { title: '文件大小', key: 'size', width: 100, render: () => '—' },
    { title: '上传时间', key: 'uploadTime', width: 160, render: () => '—' },
    { title: '上传人员', key: 'uploader', width: 110, render: () => '—' },
    { title: '备注', key: 'remark', minWidth: 120, render: () => '—' },
    {
      title: '操作',
      key: 'actions',
      width: 190,
      render: (row: CrmAttachment) =>
        h(
          NSpace,
          { size: 8 },
          {
            default: () => [
              h(
                NButton,
                { text: true, type: 'primary', onClick: () => handlers.onPreview(row) },
                { default: () => '预览' }
              ),
              h(
                NButton,
                { text: true, type: 'primary', onClick: () => handlers.onDownload(row) },
                { default: () => '下载' }
              ),
              h(
                NTooltip,
                {},
                {
                  trigger: () => h(NButton, { text: true, type: 'error', disabled: true }, { default: () => '删除' }),
                  default: () => '附件随跟进记录保存，后端没有独立附件表，暂不能单独删除'
                }
              )
            ]
          }
        )
    }
  ];
}

/** 操作日志列 */
export function buildOrderActionLogColumns(): DataTableColumns<CrmOrderActionLogRow> {
  return [
    {
      title: '操作时间',
      key: 'operateTime',
      width: 160,
      render: (row: CrmOrderActionLogRow) => formatCrmDateTime(row.operateTime)
    },
    {
      title: '操作人员',
      key: 'operatorName',
      width: 110,
      render: (row: CrmOrderActionLogRow) => formatCrmText(row.operatorName)
    },
    {
      title: '操作类型',
      key: 'operateType',
      width: 100,
      render: (row: CrmOrderActionLogRow) => formatCrmText(row.operateType)
    },
    {
      title: '字段名',
      key: 'fieldName',
      width: 130,
      render: (row: CrmOrderActionLogRow) => formatCrmText(row.fieldName)
    },
    {
      title: '旧字段值',
      key: 'oldValue',
      width: 130,
      render: (row: CrmOrderActionLogRow) => formatCrmText(row.oldValue)
    },
    {
      title: '新字段值',
      key: 'newValue',
      width: 130,
      render: (row: CrmOrderActionLogRow) => formatCrmText(row.newValue)
    },
    {
      title: '备注',
      key: 'remark',
      minWidth: 120,
      ellipsis: { tooltip: true },
      render: (row: CrmOrderActionLogRow) => formatCrmText(row.remark)
    }
  ];
}
