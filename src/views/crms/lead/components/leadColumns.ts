/**
 * 销售线索列定义（结构级 1:1 对齐 Axure 原型《销售线索》）
 *
 * 20261026-chenweihua：原型的表头是
 * 「客户名称 / 联系人姓名 / 手机号码 / 归属人员 / 线索状态 / 最后跟进 / 未跟进天数 / 操作」，
 * 行内是「跟进 / 编辑 / 置顶 / 删除」。
 * 早先的版本是一堆业务字段（线索编号 / 线索名称 / 来源 / 星级 / 跟进次数 / 创建时间…），
 * 与原型对不上 —— 这一版以原型为准，线索编号等字段降到可选列池里。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_CUSTOMER_SOURCE_LABEL, CRM_LEAD_STATUS_LABEL } from '@/types/api/crms';
import { formatCrmDateTime, formatCrmNumber, formatCrmText } from '@/views/crms/utils/format';
import type { CrmColumnDef } from '@/views/crms/utils/column';
import { crmActionColumnWidth } from '@/views/crms/utils/column';
import type { CrmLead } from '@/types/api/crms';

/** 线索行上可触发的动作 */
export interface CrmLeadActionHandlers {
  onConvert?: (row: CrmLead) => void;
  onFollowup?: (row: CrmLead) => void;
  onTask?: (row: CrmLead) => void;
  onCall?: (row: CrmLead) => void;
  onSms?: (row: CrmLead) => void;
  onEdit?: (row: CrmLead) => void;
  onRemove?: (row: CrmLead) => void;
  /**
   * 置顶 / 取消置顶。
   *
   * 20261105-chenweihua（BP-14）：原型行内第四个按钮就是「置顶」，
   * 后端补了 is_top 标记列（迁移 V20261105_01）—— 这里接真接口。
   */
  onToggleTop?: (row: CrmLead) => void;
  onClaim?: (row: CrmLead) => void;
  onTransfer?: (row: CrmLead) => void;
}

interface ActionSpec {
  key: keyof CrmLeadActionHandlers;
  label: string;
  type?: 'primary' | 'error' | 'warning';
  /** 文案随行状态变化时用它（如「置顶 / 取消置顶」） */
  dynamicLabel?: (row: CrmLead) => string;
}

/**
 * 行内动作顺序 = 原型的「跟进 / 编辑 / 置顶 / 删除」。
 *
 * 20261026-chenweihua：「置顶」后端没有对应字段（库里只有线索状态与星级），
 * 所以这一行是 跟进 / 编辑 / 删除 —— 不给一个点了没反应的死按钮。
 * 「转为客户 / 新建任务 / 拨打 / 短信」是原型工具栏上的动作，挪到工具栏与更多操作里。
 *
 * 20261105-chenweihua（BP-14）：后端补了 is_top 标记列，「置顶」接上真接口，
 * 位置按原型放在「编辑」与「删除」之间 —— 原型的行内顺序是 跟进 / 编辑 / 置顶 / 删除。
 */
const ACTION_SPECS: ActionSpec[] = [
  { key: 'onFollowup', label: '跟进', type: 'primary' },
  { key: 'onEdit', label: '编辑' },
  { key: 'onToggleTop', label: '置顶', dynamicLabel: row => (row.isTop ? '取消置顶' : '置顶') },
  { key: 'onRemove', label: '删除', type: 'error' },
  { key: 'onConvert', label: '转为客户', type: 'primary' },
  { key: 'onTask', label: '新建任务' },
  { key: 'onCall', label: '拨打手机' },
  { key: 'onSms', label: '发送短信' },
  { key: 'onClaim', label: '领取线索', type: 'primary' },
  { key: 'onTransfer', label: '转移线索' }
];

export function buildLeadColumns(handlers: CrmLeadActionHandlers): DataTableColumns<CrmLead> {
  const columns: DataTableColumns<CrmLead> = [
    {
      title: '客户名称',
      key: 'customerName',
      width: 180,
      ellipsis: { tooltip: true },
      fixed: 'left',
      sorter: 'default'
    },
    {
      title: '联系人姓名',
      key: 'contactName',
      width: 120,
      render: (row: CrmLead) => formatCrmText(row.contactName)
    },
    {
      title: '手机号码',
      key: 'contactPhone',
      width: 140,
      render: (row: CrmLead) => formatCrmText(row.contactPhone)
    },
    {
      title: '归属人员',
      key: 'ownerName',
      width: 110,
      render: (row: CrmLead) => formatCrmText(row.ownerName)
    },
    {
      title: '线索状态',
      key: 'status',
      width: 110,
      sorter: 'default',
      render: (row: CrmLead) => h(CrmStatusTag, { code: row.status, label: CRM_LEAD_STATUS_LABEL[row.status] })
    },
    {
      title: '最后跟进',
      key: 'lastFollowupTime',
      width: 160,
      sorter: 'default',
      render: (row: CrmLead) => formatCrmDateTime(row.lastFollowupTime)
    },
    {
      title: '未跟进天数',
      key: 'noFollowupDays',
      width: 110,
      sorter: 'default',
      render: (row: CrmLead) => formatCrmNumber(row.noFollowupDays ?? 0)
    },
    { title: '线索编号', key: 'leadNo', width: 170, render: (row: CrmLead) => formatCrmText(row.leadNo) },
    { title: '线索名称', key: 'leadName', width: 180, ellipsis: { tooltip: true } },
    {
      title: '线索来源',
      key: 'source',
      width: 110,
      render: (row: CrmLead) => (row.source ? CRM_CUSTOMER_SOURCE_LABEL[row.source] : '—')
    },
    { title: '线索星级', key: 'level', width: 100, render: (row: CrmLead) => `${row.level} 星` },
    { title: '所属行业', key: 'industry', width: 120, render: (row: CrmLead) => formatCrmText(row.industry) },
    { title: '所在城市', key: 'city', width: 110, render: (row: CrmLead) => formatCrmText(row.city) },
    {
      title: '跟进次数',
      key: 'followupCount',
      width: 100,
      sorter: 'default',
      render: (row: CrmLead) => formatCrmNumber(row.followupCount)
    },
    {
      title: '下次跟进时间',
      key: 'nextFollowupTime',
      width: 160,
      sorter: 'default',
      render: (row: CrmLead) => formatCrmDateTime(row.nextFollowupTime)
    },
    { title: '所属部门', key: 'deptId', width: 120, render: (row: CrmLead) => formatCrmText(row.deptId) },
    {
      title: '创建时间',
      key: 'createTime',
      width: 160,
      render: (row: CrmLead) => formatCrmDateTime(row.createTime)
    },
    {
      title: '备注信息',
      key: 'remark',
      width: 200,
      ellipsis: { tooltip: true },
      render: (row: CrmLead) => formatCrmText(row.remark)
    }
  ];

  const specs = ACTION_SPECS.filter(spec => handlers[spec.key]);
  if (!specs.length) return columns;

  columns.push({
    title: '操作',
    key: 'actions',
    width: crmActionColumnWidth(specs.map(spec => spec.label)),
    fixed: 'right',
    render: (row: CrmLead) =>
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
 * 线索的可配置列（列设置面板用；操作列固定显示，不参与配置）。
 *
 * 20261026-chenweihua：顺序 = 原型的「默认列 → 可选列池」。
 */
export const LEAD_COLUMN_DEFS: CrmColumnDef[] = [
  { title: '客户名称', key: 'customerName' },
  { title: '联系人姓名', key: 'contactName' },
  { title: '手机号码', key: 'contactPhone' },
  { title: '归属人员', key: 'ownerName' },
  { title: '线索状态', key: 'status' },
  { title: '最后跟进时间', key: 'lastFollowupTime' },
  { title: '未跟进天数', key: 'noFollowupDays' },
  { title: '线索编号', key: 'leadNo' },
  { title: '线索名称', key: 'leadName' },
  { title: '线索来源', key: 'source' },
  { title: '线索星级', key: 'level' },
  { title: '所属行业', key: 'industry' },
  { title: '所在城市', key: 'city' },
  { title: '跟进次数', key: 'followupCount' },
  { title: '下次跟进时间', key: 'nextFollowupTime' },
  { title: '所属部门', key: 'deptId' },
  { title: '创建时间', key: 'createTime' },
  { title: '备注信息', key: 'remark' }
];

/** 默认可见列：原型的默认 8 列（去掉固定显示的「操作」列） */
export const LEAD_DEFAULT_COLUMN_KEYS: string[] = [
  'customerName',
  'contactName',
  'contactPhone',
  'ownerName',
  'status',
  'lastFollowupTime',
  'noFollowupDays'
];

/**
 * 可排序字段（原型「排序」面板里的清单）。
 *
 * 20261030-chenweihua（BP-02）：字段与后端排序白名单一一对应 —— 白名单外的字段服务端会忽略，
 * 摆在面板上就是「点了排序没反应」的假能力。
 */
export const LEAD_SORT_FIELDS = [
  { key: 'customerName', label: '客户名称' },
  { key: 'contactName', label: '联系人姓名' },
  { key: 'status', label: '线索状态' },
  { key: 'lastFollowupTime', label: '最后跟进时间' },
  { key: 'followupCount', label: '跟进次数' }
];
