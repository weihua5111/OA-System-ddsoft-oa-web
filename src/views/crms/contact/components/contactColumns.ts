/**
 * 联系人列定义（结构级 1:1 对齐 Axure 原型《联系人列表》）
 *
 * 20261026-chenweihua：原型的表头是
 * 「联系人姓名 / 关联客户 / 手机号码 / 生日 / 角色 / 部门职务 / 最后联系 / 操作」，
 * 行内是「拨打 / 短信 / 编辑 / 删除」。
 * 早先的版本是一批业务字段（性别 / 职位 / 微信 / 邮箱 / 关键联系人…），
 * 与原型对不上 —— 这一版以原型为准，性别 / 微信 / 邮箱等降到可选列池里。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { CRM_GENDER_LABEL } from '@/types/api/crms';
import { formatCrmDate, formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmColumnDef } from '@/views/crms/utils/column';
import { crmActionColumnWidth } from '@/views/crms/utils/column';
import type { CrmContact } from '@/types/api/crms';

/** 联系人行上可触发的动作 */
export interface CrmContactActionHandlers {
  onOpportunity?: (row: CrmContact) => void;
  onFollowup?: (row: CrmContact) => void;
  onCall?: (row: CrmContact) => void;
  onSms?: (row: CrmContact) => void;
  onEdit?: (row: CrmContact) => void;
  onRemove?: (row: CrmContact) => void;
}

interface ActionSpec {
  key: keyof CrmContactActionHandlers;
  label: string;
  type?: 'primary' | 'error';
}

/**
 * 行内动作顺序 = 原型的「拨打 / 短信 / 编辑 / 删除」。
 */
const ACTION_SPECS: ActionSpec[] = [
  { key: 'onCall', label: '拨打', type: 'primary' },
  { key: 'onSms', label: '短信' },
  { key: 'onEdit', label: '编辑' },
  { key: 'onRemove', label: '删除', type: 'error' },
  { key: 'onFollowup', label: '写新跟进' },
  { key: 'onOpportunity', label: '添加商机', type: 'primary' }
];

export function buildContactColumns(handlers: CrmContactActionHandlers): DataTableColumns<CrmContact> {
  const columns: DataTableColumns<CrmContact> = [
    {
      title: '联系人姓名',
      key: 'contactName',
      width: 130,
      fixed: 'left',
      sorter: 'default'
    },
    {
      title: '关联客户',
      key: 'customerName',
      width: 180,
      ellipsis: { tooltip: true }
    },
    {
      title: '手机号码',
      key: 'phone',
      width: 140,
      render: (row: CrmContact) => formatCrmText(row.phone)
    },
    {
      title: '生日',
      key: 'birthday',
      width: 120,
      render: (row: CrmContact) => formatCrmDate(row.birthday)
    },
    {
      title: '角色',
      key: 'role',
      width: 110,
      render: (row: CrmContact) => formatCrmText(row.role)
    },
    {
      title: '部门职务',
      key: 'position',
      width: 140,
      render: (row: CrmContact) => formatCrmText(row.position)
    },
    {
      title: '最后联系',
      key: 'lastContactTime',
      width: 160,
      sorter: 'default',
      render: (row: CrmContact) => formatCrmDateTime(row.lastContactTime)
    },
    { title: '联系人编号', key: 'contactNo', width: 160, render: (row: CrmContact) => formatCrmText(row.contactNo) },
    {
      title: '性别',
      key: 'gender',
      width: 80,
      render: (row: CrmContact) => (row.gender ? CRM_GENDER_LABEL[row.gender] : '—')
    },
    { title: '微信', key: 'wechat', width: 140, render: (row: CrmContact) => formatCrmText(row.wechat) },
    { title: '邮箱', key: 'email', width: 200, render: (row: CrmContact) => formatCrmText(row.email) },
    { title: '关键联系人', key: 'isKey', width: 100, render: (row: CrmContact) => (row.isKey ? '是' : '否') },
    { title: '归属人员', key: 'ownerName', width: 110, render: (row: CrmContact) => formatCrmText(row.ownerName) },
    {
      title: '创建时间',
      key: 'createTime',
      width: 170,
      render: (row: CrmContact) => formatCrmDateTime(row.createTime)
    },
    {
      title: '备注信息',
      key: 'remark',
      width: 200,
      ellipsis: { tooltip: true },
      render: (row: CrmContact) => formatCrmText(row.remark)
    }
  ];

  const specs = ACTION_SPECS.filter(spec => handlers[spec.key]);
  if (!specs.length) return columns;

  columns.push({
    title: '操作',
    key: 'actions',
    width: crmActionColumnWidth(specs.map(spec => spec.label)),
    fixed: 'right',
    render: (row: CrmContact) =>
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

/**
 * 联系人可选列（列设置面板用；操作列固定显示，不参与配置）。
 *
 * 20261026-chenweihua：顺序 = 原型的「默认列 → 可选列池」。
 */
export const CONTACT_COLUMN_DEFS: CrmColumnDef[] = [
  { title: '联系人姓名', key: 'contactName' },
  { title: '关联客户', key: 'customerName' },
  { title: '手机号码', key: 'phone' },
  { title: '生日', key: 'birthday' },
  { title: '角色', key: 'role' },
  { title: '部门职务', key: 'position' },
  { title: '最后联系', key: 'lastContactTime' },
  { title: '联系人编号', key: 'contactNo' },
  { title: '性别', key: 'gender' },
  { title: '微信', key: 'wechat' },
  { title: '邮箱', key: 'email' },
  { title: '关键联系人', key: 'isKey' },
  { title: '归属人员', key: 'ownerName' },
  { title: '创建时间', key: 'createTime' },
  { title: '备注信息', key: 'remark' }
];

/** 默认可见列：原型的默认 8 列（去掉固定显示的「操作」列） */
export const CONTACT_DEFAULT_COLUMN_KEYS: string[] = [
  'contactName',
  'customerName',
  'phone',
  'birthday',
  'role',
  'position',
  'lastContactTime'
];

/**
 * 可排序字段（原型「排序」面板里的清单）。
 *
 * 20261030-chenweihua（BP-02）：字段与后端排序白名单一一对应 —— 白名单外的字段服务端会忽略，
 * 摆在面板上就是「点了排序没反应」的假能力。
 */
export const CONTACT_SORT_FIELDS = [
  { key: 'contactName', label: '联系人姓名' },
  { key: 'customerName', label: '关联客户' },
  { key: 'lastContactTime', label: '最后联系' },
  { key: 'birthday', label: '生日' }
];

/**
 * 联系人角色选项（原型筛选栏的「角色」下拉）。
 *
 * 20261026-chenweihua：角色是自由文本还是枚举？
 * 原型的下拉给的是固定几项，但库里存的是 varchar —— 存成枚举值能保证筛选能对上，
 * 所以这里定一组固定角色，前后端用同一套 code。
 */
export const CRM_CONTACT_ROLE_OPTIONS = [
  { label: '决策人', value: 'decision' },
  { label: '影响者', value: 'influencer' },
  { label: '使用者', value: 'user' },
  { label: '信息提供者', value: 'informer' }
];

/** 角色 code → 文案 */
export const CRM_CONTACT_ROLE_LABEL: Record<string, string> = {
  decision: '决策人',
  influencer: '影响者',
  user: '使用者',
  informer: '信息提供者'
};

/**
 * 原型示例行（空态里展示，明确标注不是真实数据）。
 *
 * 20261030-chenweihua：原型《联系人列表》那一行的「部门职务」取值是「销售部经理」，
 * 而库里的 position 是自由文本、没有枚举，列表页取不到固定的候选值；
 * 空态里把原型这一项标成「原型示例」展示出来，说明这一列将来会填什么 ——
 * 明确标注示例，不冒充已保存的数据。
 */
export const CONTACT_PROTOTYPE_SAMPLE: string[] = ['部门职务：销售部经理'];
