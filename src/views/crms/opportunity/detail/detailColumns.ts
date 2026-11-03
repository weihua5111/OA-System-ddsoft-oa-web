/**
 * 商机详情各页签的表格列
 *
 * 20261029-chenweihua：列定义与页面分离，页面只留布局；
 * 列名与列序逐项照 Axure《商机详情》的页签表格来（截图是地面真相）：
 * - 联系人：联系人姓名 / 手机号码 / 角色 / 部门职务 / 生日 / 操作
 * - 关联订单：订单标题 / 订单总金额 / 开始日期 / 结束日期 / 订单状态 / 创建时间 / 备注
 * - 产品报价：产品名称 / 产品编号 / 标准单价 / 实际售价 / 数量 / 折扣 / 总价 / 产品规格 / 礼品 / 备注 / 操作
 * - 费用记录：费用名称 / 费用金额 / 费用类型 / 发生时间 / 报销状态 / 负责人员 / 操作
 * - 相关附件：附件名称 / 附件格式 / 文件大小 / 上传时间 / 上传人员 / 备注 / 操作
 * - 操作日志：操作时间 / 操作人员 / 操作类型 / 字段名 / 旧字段值 / 新字段值 / 备注
 *
 * 20261029-chenweihua：后端没有的列保留列位并显示「—」，不删列 ——
 * 删掉一列，页面上看不出「这里本来该有东西」，补起来时没人记得要补。
 */
import { h } from 'vue';
import { NButton, NSpace, NTooltip } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_EXPENSE_STATUS_LABEL, CRM_ORDER_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmAmount, formatCrmDate, formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmAttachment, CrmContact, CrmExpense, CrmOrder, CrmProductItem } from '@/types/api/crms';

/** 联系人行内动作 */
export interface ContactColumnHandlers {
  onCall: (row: CrmContact) => void;
  onSms: (row: CrmContact) => void;
  onOpen: (row: CrmContact) => void;
  onRemove: (row: CrmContact) => void;
}

/** 费用行内动作 */
export interface ExpenseColumnHandlers {
  onOpen: (row: CrmExpense) => void;
  onRemove: (row: CrmExpense) => void;
}

/** 附件行内动作 */
export interface AttachmentColumnHandlers {
  onPreview: (row: CrmAttachment) => void;
  onDownload: (row: CrmAttachment) => void;
}

/**
 * 操作日志行。
 *
 * 20261029-chenweihua：后端本轮没有操作日志接口，
 * 这里只把原型的列位定义出来，页面拿到的是空列表 —— 列位留着，接上接口即用。
 */
export interface CrmActionLogRow {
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

/** 联系人列 */
export function buildContactColumns(handlers: ContactColumnHandlers): DataTableColumns<CrmContact> {
  return [
    { title: '联系人姓名', key: 'contactName', width: 120 },
    { title: '手机号码', key: 'phone', width: 130, render: (row: CrmContact) => formatCrmText(row.phone) },
    { title: '角色', key: 'role', width: 100, render: (row: CrmContact) => formatCrmText(row.role) },
    { title: '部门职务', key: 'position', width: 140, render: (row: CrmContact) => formatCrmText(row.position) },
    { title: '生日', key: 'birthday', width: 120, render: (row: CrmContact) => formatCrmDate(row.birthday) },
    {
      title: '操作',
      key: 'actions',
      width: 220,
      render: (row: CrmContact) =>
        h(
          NSpace,
          { size: 8 },
          {
            default: () => [
              h(
                NButton,
                { text: true, type: 'primary', onClick: () => handlers.onCall(row) },
                { default: () => '拨打' }
              ),
              h(
                NButton,
                { text: true, type: 'primary', onClick: () => handlers.onSms(row) },
                { default: () => '短信' }
              ),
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

/** 关联订单列 */
export function buildOrderColumns(onOpen: (row: CrmOrder) => void): DataTableColumns<CrmOrder> {
  return [
    {
      title: '订单标题',
      key: 'orderName',
      minWidth: 160,
      ellipsis: { tooltip: true },
      render: (row: CrmOrder) =>
        h(NButton, { text: true, type: 'primary', onClick: () => onOpen(row) }, { default: () => row.orderName })
    },
    {
      title: '订单总金额',
      key: 'amount',
      width: 120,
      align: 'right',
      render: (row: CrmOrder) => `¥ ${formatCrmAmount(row.amount)}`
    },
    { title: '开始日期', key: 'startDate', width: 120, render: () => '—' },
    { title: '结束日期', key: 'endDate', width: 120, render: () => '—' },
    {
      title: '订单状态',
      key: 'orderStatus',
      width: 100,
      render: (row: CrmOrder) =>
        h(CrmStatusTag, { code: row.orderStatus, label: crmLabel(CRM_ORDER_STATUS_LABEL, row.orderStatus) })
    },
    { title: '创建时间', key: 'createTime', width: 160, render: (row: CrmOrder) => formatCrmDateTime(row.createTime) },
    {
      title: '备注',
      key: 'remark',
      minWidth: 140,
      ellipsis: { tooltip: true },
      render: (row: CrmOrder) => formatCrmText(row.remark)
    }
  ];
}

/** 产品报价列 */
export function buildQuoteColumns(onRemove: (row: CrmProductItem) => void): DataTableColumns<CrmProductItem> {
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
    {
      title: '操作',
      key: 'actions',
      width: 90,
      render: (row: CrmProductItem) =>
        h(NButton, { text: true, type: 'error', onClick: () => onRemove(row) }, { default: () => '删除' })
    }
  ];
}

/** 费用记录列 */
export function buildExpenseColumns(handlers: ExpenseColumnHandlers): DataTableColumns<CrmExpense> {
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
export function buildAttachmentColumns(handlers: AttachmentColumnHandlers): DataTableColumns<CrmAttachment> {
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
export function buildActionLogColumns(): DataTableColumns<CrmActionLogRow> {
  return [
    {
      title: '操作时间',
      key: 'operateTime',
      width: 160,
      render: (row: CrmActionLogRow) => formatCrmDateTime(row.operateTime)
    },
    {
      title: '操作人员',
      key: 'operatorName',
      width: 110,
      render: (row: CrmActionLogRow) => formatCrmText(row.operatorName)
    },
    {
      title: '操作类型',
      key: 'operateType',
      width: 100,
      render: (row: CrmActionLogRow) => formatCrmText(row.operateType)
    },
    { title: '字段名', key: 'fieldName', width: 130, render: (row: CrmActionLogRow) => formatCrmText(row.fieldName) },
    { title: '旧字段值', key: 'oldValue', width: 130, render: (row: CrmActionLogRow) => formatCrmText(row.oldValue) },
    { title: '新字段值', key: 'newValue', width: 130, render: (row: CrmActionLogRow) => formatCrmText(row.newValue) },
    {
      title: '备注',
      key: 'remark',
      minWidth: 120,
      ellipsis: { tooltip: true },
      render: (row: CrmActionLogRow) => formatCrmText(row.remark)
    }
  ];
}
