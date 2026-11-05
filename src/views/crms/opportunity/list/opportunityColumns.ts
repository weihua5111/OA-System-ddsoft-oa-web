/**
 * 商机列表列定义（结构级 1:1 对齐 Axure 原型《全部商机》）
 *
 * 20261027-chenweihua：原型的表头是
 * 「商机标题 / 关联客户 / 商机阶段 / 报价记录 / 报价总金额 / 最后跟进 / 未跟进天数 / 操作」，
 * 行内是「跟进 / 编辑 / 置顶 / 删除」。
 * 早先的版本是一批技术字段（商机编号 / 金额 / 赢率 / 状态 / 预计成交日期 / 负责人），
 * 与原型对不上 —— 这一版以原型为准，技术字段降到可选列池里。
 *
 * <p>「置顶」后端没有对应字段，所以行内只做 跟进 / 编辑 / 删除，
 * 不给一个点了没反应的死按钮。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_OPPORTUNITY_STAGE_LABEL, CRM_OPPORTUNITY_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmAmount, formatCrmDate, formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmColumnDef } from '@/views/crms/utils/column';
import { crmActionColumnWidth } from '@/views/crms/utils/column';
import type { CrmOpportunity } from '@/types/api/crms';

/** 商机行上可触发的动作 */
export interface CrmOpportunityActionHandlers {
  onDetail?: (row: CrmOpportunity) => void;
  onEdit?: (row: CrmOpportunity) => void;
  onRemove?: (row: CrmOpportunity) => void;
  /**
   * 置顶 / 取消置顶。
   *
   * 20261105-chenweihua（BP-14）：原型行内第四个按钮就是「置顶」，
   * 后端补了 is_top 标记列（迁移 V20261105_01）—— 这里接真接口。
   */
  onToggleTop?: (row: CrmOpportunity) => void;
  onTransfer?: (row: CrmOpportunity) => void;
  onTeam?: (row: CrmOpportunity) => void;
  onProduct?: (row: CrmOpportunity) => void;
  onExpense?: (row: CrmOpportunity) => void;
  onFollowup?: (row: CrmOpportunity) => void;
  onTask?: (row: CrmOpportunity) => void;
  onToOrder?: (row: CrmOpportunity) => void;
  onCall?: (row: CrmOpportunity) => void;
}

interface ActionSpec {
  key: keyof CrmOpportunityActionHandlers;
  label: string;
  type?: 'primary' | 'error';
  /** 文案随行状态变化时用它（如「置顶 / 取消置顶」） */
  dynamicLabel?: (row: CrmOpportunity) => string;
}

/**
 * 行内动作顺序 = 原型的「跟进 / 编辑 / 置顶 / 删除」。
 *
 * 20261027-chenweihua：转移商机 / 添加协作 / 转为订单等动作在原型的**工具栏**上，
 * 不在行内；行内只留原型明确列出的三个。
 *
 * 20261105-chenweihua（BP-14）：后端补了 is_top 标记列，「置顶」接上真接口，
 * 位置按原型放在「编辑」与「删除」之间 —— 原型的行内顺序是 跟进 / 编辑 / 置顶 / 删除。
 */
const ACTION_SPECS: ActionSpec[] = [
  { key: 'onFollowup', label: '跟进', type: 'primary' },
  { key: 'onEdit', label: '编辑' },
  { key: 'onToggleTop', label: '置顶', dynamicLabel: row => (row.isTop ? '取消置顶' : '置顶') },
  { key: 'onRemove', label: '删除', type: 'error' },
  { key: 'onDetail', label: '详情' },
  { key: 'onTransfer', label: '转移商机' },
  { key: 'onTeam', label: '添加协作' },
  { key: 'onProduct', label: '添加产品报价' },
  { key: 'onExpense', label: '添加费用' },
  { key: 'onTask', label: '新建任务' },
  { key: 'onToOrder', label: '转为订单' },
  { key: 'onCall', label: '拨打手机' }
];

export function buildOpportunityColumns(handlers: CrmOpportunityActionHandlers): DataTableColumns<CrmOpportunity> {
  const columns: DataTableColumns<CrmOpportunity> = [
    {
      title: '商机标题',
      key: 'oppName',
      width: 160,
      fixed: 'left',
      render: (row: CrmOpportunity) =>
        handlers.onDetail
          ? h(
              NButton,
              { text: true, type: 'primary', onClick: () => handlers.onDetail?.(row) },
              { default: () => row.oppName }
            )
          : row.oppName
    },
    {
      title: '关联客户',
      key: 'customerName',
      width: 160,
      ellipsis: { tooltip: true },
      render: (row: CrmOpportunity) => formatCrmText(row.customerName)
    },
    {
      title: '商机阶段',
      key: 'stage',
      width: 110,
      render: (row: CrmOpportunity) =>
        h(CrmStatusTag, { code: row.stage, label: crmLabel(CRM_OPPORTUNITY_STAGE_LABEL, row.stage) })
    },
    {
      title: '报价记录',
      key: 'products',
      width: 100,
      render: (row: CrmOpportunity) => `${row.products?.length ?? 0}条`
    },
    {
      title: '报价总金额',
      key: 'amount',
      width: 130,
      align: 'right',
      render: (row: CrmOpportunity) => `¥ ${formatCrmAmount(row.amount)}`
    },
    {
      title: '最后跟进',
      key: 'lastFollowupTime',
      width: 150,
      render: (row: CrmOpportunity) => formatCrmDateTime(row.lastFollowupTime)
    },
    {
      title: '未跟进天数',
      key: 'noFollowupDays',
      width: 110,
      align: 'right',
      render: (row: CrmOpportunity) =>
        row.noFollowupDays === null || row.noFollowupDays === undefined ? '—' : row.noFollowupDays
    },
    // ---- 以下是可选列池（原型的列设置面板里能勾出来的技术字段）----
    { title: '商机编号', key: 'oppNo', width: 170, render: (row: CrmOpportunity) => formatCrmText(row.oppNo) },
    {
      title: '赢率',
      key: 'probability',
      width: 80,
      align: 'right',
      render: (row: CrmOpportunity) => `${row.probability ?? 0}%`
    },
    {
      title: '状态',
      key: 'status',
      width: 90,
      render: (row: CrmOpportunity) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_OPPORTUNITY_STATUS_LABEL, row.status) })
    },
    {
      title: '预计成交日期',
      key: 'expectedCloseDate',
      width: 120,
      render: (row: CrmOpportunity) => formatCrmDate(row.expectedCloseDate)
    },
    {
      title: '商机来源',
      key: 'source',
      width: 110,
      render: (row: CrmOpportunity) => formatCrmText(row.source)
    },
    { title: '归属人员', key: 'ownerName', width: 110, render: (row: CrmOpportunity) => formatCrmText(row.ownerName) },
    {
      title: '创建时间',
      key: 'createTime',
      width: 160,
      render: (row: CrmOpportunity) => formatCrmDateTime(row.createTime)
    },
    {
      title: '备注信息',
      key: 'remark',
      width: 200,
      ellipsis: { tooltip: true },
      render: (row: CrmOpportunity) => formatCrmText(row.remark)
    }
  ];

  const specs = ACTION_SPECS.filter(spec => handlers[spec.key]);
  if (!specs.length) return columns;

  columns.push({
    title: '操作',
    key: 'actions',
    width: crmActionColumnWidth(specs.map(spec => spec.label)),
    fixed: 'right',
    render: (row: CrmOpportunity) =>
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
                { default: () => (spec.dynamicLabel ? spec.dynamicLabel(row) : spec.label) }
              )
            )
        }
      )
  });

  return columns;
}

/**
 * 商机可选列（列设置面板用；操作列固定显示，不参与配置）。
 *
 * 20261027-chenweihua：顺序 = 原型的「默认列 → 可选列池」。
 */
export const OPPORTUNITY_COLUMN_DEFS: CrmColumnDef[] = [
  { title: '商机标题', key: 'oppName' },
  { title: '关联客户', key: 'customerName' },
  { title: '商机阶段', key: 'stage' },
  { title: '报价记录', key: 'products' },
  { title: '报价总金额', key: 'amount' },
  { title: '最后跟进', key: 'lastFollowupTime' },
  { title: '未跟进天数', key: 'noFollowupDays' },
  { title: '商机编号', key: 'oppNo' },
  { title: '赢率', key: 'probability' },
  { title: '状态', key: 'status' },
  { title: '预计成交日期', key: 'expectedCloseDate' },
  { title: '商机来源', key: 'source' },
  { title: '归属人员', key: 'ownerName' },
  { title: '创建时间', key: 'createTime' },
  { title: '备注信息', key: 'remark' }
];

/** 默认可见列：原型的默认 8 列（去掉固定显示的「操作」列） */
export const OPPORTUNITY_DEFAULT_COLUMN_KEYS: string[] = [
  'oppName',
  'customerName',
  'stage',
  'products',
  'amount',
  'lastFollowupTime',
  'noFollowupDays'
];

/**
 * 可排序字段（原型「排序」面板里的清单）。
 *
 * 20261030-chenweihua（BP-02）：字段与后端排序白名单一一对应 —— 白名单外的字段服务端会忽略。
 */
export const OPPORTUNITY_SORT_FIELDS = [
  { key: 'oppName', label: '商机标题' },
  { key: 'customerName', label: '关联客户' },
  { key: 'amount', label: '报价总金额' },
  { key: 'lastFollowupTime', label: '最后跟进' },
  { key: 'expectedCloseDate', label: '预计成交日期' }
];
