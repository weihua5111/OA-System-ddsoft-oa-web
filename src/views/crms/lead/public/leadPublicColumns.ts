/**
 * 公共线索列定义（结构级 1:1 对齐原型《公共线索》）
 *
 * 20261028-chenweihua：原型《公共线索》的表头是
 * 「客户名称 / 联系人姓名 / 手机号码 / 前归属人 / 下次跟进 / 最后跟进 / 未跟进天数 / 操作」，
 * 行内是「跟进 / 编辑 / 置顶 / 删除」。
 *
 * <p>与《销售线索》那一页不同：公共线索这一档没有「线索状态」列，多了「前归属人」，
 * 并且「归属人员」在这里没有意义（公共线索本来就是无主的）——
 * 「前归属人」指的是线索掉进公共池之前归谁，库里没有归属变更流水表，
 * 这一列保留列位、显示「—」（进度总表 BP-10）。
 *
 * <p>「置顶」同理：线索表里没有置顶字段，给一个点了没反应的死按钮不如不给。
 * 原型的「列表⌄」列设置清单有 19 项，比表格的 8 列长，
 * 这里一次性给全 —— 面板里有、表格里不出来才是真不一致。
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

/** 公共线索行上可触发的动作 */
export interface CrmLeadPublicActionHandlers {
  /** 跟进 */
  onFollowup?: (row: CrmLead) => void;
  /** 编辑 */
  onEdit?: (row: CrmLead) => void;
  /** 删除 */
  onRemove?: (row: CrmLead) => void;
  /**
   * 置顶 / 取消置顶。
   *
   * 20261105-chenweihua（BP-14）：原型行内第四个按钮就是「置顶」，
   * 后端补了 is_top 标记列（迁移 V20261105_01）—— 这里接真接口。
   */
  onToggleTop?: (row: CrmLead) => void;
}

interface ActionSpec {
  key: keyof CrmLeadPublicActionHandlers;
  label: string;
  type?: 'primary' | 'error' | 'warning';
  /** 文案随行状态变化时用它（如「置顶 / 取消置顶」） */
  dynamicLabel?: (row: CrmLead) => string;
}

/**
 * 行内动作顺序 = 原型的「跟进 / 编辑 / 置顶 / 删除」。
 *
 * 20261105-chenweihua（BP-14）：后端补了 is_top 标记列，「置顶」接上真接口，
 * 位置按原型放在「编辑」与「删除」之间 —— 原型的行内顺序是 跟进 / 编辑 / 置顶 / 删除。
 */
const ACTION_SPECS: ActionSpec[] = [
  { key: 'onFollowup', label: '跟进', type: 'primary' },
  { key: 'onEdit', label: '编辑' },
  { key: 'onToggleTop', label: '置顶', dynamicLabel: row => (row.isTop ? '取消置顶' : '置顶') },
  { key: 'onRemove', label: '删除', type: 'error' }
];

/** 公共线索表格列 */
export function buildLeadPublicColumns(handlers: CrmLeadPublicActionHandlers): DataTableColumns<CrmLead> {
  const columns: DataTableColumns<CrmLead> = [
    {
      title: '客户名称',
      key: 'customerName',
      width: 190,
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
      width: 120,
      render: (row: CrmLead) => formatCrmText(row.contactPhone)
    },
    {
      title: '前归属人',
      key: 'previousOwnerName',
      width: 110,
      // 归属变更流水表还没有（BP-10），这一列拿不到真实的前归属人
      render: () => '—'
    },
    {
      title: '下次跟进',
      key: 'nextFollowupTime',
      width: 140,
      sorter: 'default',
      render: (row: CrmLead) => formatCrmDateTime(row.nextFollowupTime)
    },
    {
      title: '最后跟进',
      key: 'lastFollowupTime',
      width: 140,
      sorter: 'default',
      render: (row: CrmLead) => formatCrmDateTime(row.lastFollowupTime)
    },
    {
      title: '未跟进天数',
      key: 'noFollowupDays',
      width: 120,
      sorter: 'default',
      render: (row: CrmLead) => formatCrmNumber(row.noFollowupDays ?? 0)
    },
    // 下面这些是原型「列表⌄」自定义列项里的可选项，默认不勾选
    { title: '系统编号', key: 'leadNo', width: 170, render: (row: CrmLead) => formatCrmText(row.leadNo) },
    {
      title: '线索来源',
      key: 'source',
      width: 110,
      render: (row: CrmLead) => (row.source ? CRM_CUSTOMER_SOURCE_LABEL[row.source] : '—')
    },
    {
      title: '线索状态',
      key: 'status',
      width: 110,
      sorter: 'default',
      render: (row: CrmLead) => h(CrmStatusTag, { code: row.status, label: CRM_LEAD_STATUS_LABEL[row.status] })
    },
    {
      title: '跟进次数',
      key: 'followupCount',
      width: 100,
      sorter: 'default',
      render: (row: CrmLead) => formatCrmNumber(row.followupCount)
    },
    {
      title: '下次跟进内容',
      key: 'nextContent',
      width: 180,
      ellipsis: { tooltip: true },
      // 线索表没有「下次跟进内容」列（跟进内容挂在跟进记录上）
      render: () => '—'
    },
    {
      title: '备注信息',
      key: 'remark',
      width: 200,
      ellipsis: { tooltip: true },
      render: (row: CrmLead) => formatCrmText(row.remark)
    },
    { title: '所属部门', key: 'deptId', width: 120, render: (row: CrmLead) => formatCrmText(row.deptId) },
    {
      title: '创建人员',
      key: 'createBy',
      width: 120,
      // create_by 存的是用户 id，列表接口没带出人员姓名
      render: () => '—'
    },
    {
      title: '前所属部门',
      key: 'previousDeptId',
      width: 120,
      // 归属变更流水表还没有（BP-10）
      render: () => '—'
    },
    {
      title: '协作人员',
      key: 'collaboratorNames',
      width: 120,
      // 线索表没有协作人字段
      render: () => '—'
    },
    {
      title: '创建时间',
      key: 'createTime',
      width: 160,
      sorter: 'default',
      render: (row: CrmLead) => formatCrmDateTime(row.createTime)
    },
    {
      title: '更新时间',
      key: 'updateTime',
      width: 160,
      sorter: 'default',
      render: (row: CrmLead) => formatCrmDateTime(row.updateTime)
    }
  ];

  const specs = ACTION_SPECS.filter(spec => handlers[spec.key]);
  if (specs.length) {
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
  }

  return columns;
}

/**
 * 公共线索的可配置列（列设置面板用；操作列固定显示，不参与配置）。
 *
 * 20261028-chenweihua：顺序 = 原型「列表⌄」自定义列项的原文顺序。
 * 注意原型自己两处用了不同叫法：表格头写「下次跟进 / 最后跟进」，
 * 列设置清单写「下次跟进时间 / 最后跟进时间」—— 两边都按原文保留。
 */
export const LEAD_PUBLIC_COLUMN_DEFS: CrmColumnDef[] = [
  { title: '客户名称', key: 'customerName' },
  { title: '系统编号', key: 'leadNo' },
  { title: '线索来源', key: 'source' },
  { title: '线索状态', key: 'status' },
  { title: '联系人姓名', key: 'contactName' },
  { title: '手机号码', key: 'contactPhone' },
  { title: '前归属人', key: 'previousOwnerName' },
  { title: '跟进次数', key: 'followupCount' },
  { title: '未跟进天数', key: 'noFollowupDays' },
  { title: '最后跟进时间', key: 'lastFollowupTime' },
  { title: '下次跟进时间', key: 'nextFollowupTime' },
  { title: '下次跟进内容', key: 'nextContent' },
  { title: '备注信息', key: 'remark' },
  { title: '所属部门', key: 'deptId' },
  { title: '创建人员', key: 'createBy' },
  { title: '前所属部门', key: 'previousDeptId' },
  { title: '协作人员', key: 'collaboratorNames' },
  { title: '创建时间', key: 'createTime' },
  { title: '更新时间', key: 'updateTime' }
];

/** 默认可见列：原型表格头的 7 个业务列（去掉固定显示的「操作」列） */
export const LEAD_PUBLIC_DEFAULT_COLUMN_KEYS: string[] = [
  'customerName',
  'contactName',
  'contactPhone',
  'previousOwnerName',
  'nextFollowupTime',
  'lastFollowupTime',
  'noFollowupDays'
];

/** 后端没有数据的列（导出时写「—」，与页面一致） */
const NO_DATA_KEYS = ['previousOwnerName', 'nextContent', 'createBy', 'previousDeptId', 'collaboratorNames'];

/**
 * 导出单元格取值：枚举翻文案、日期格式化、后端没有的列给「—」。
 *
 * 20261028-chenweihua：「选中数据」导出走的是前端拼 CSV，
 * 这里的取值口径必须与表格列一致，否则屏幕上是「跟进中」、导出文件里是 following。
 *
 * @param row 行数据
 * @param key 列 key
 */
export function leadPublicExportCell(row: CrmLead, key: string): string {
  if (key === 'status') return row.status ? CRM_LEAD_STATUS_LABEL[row.status] : '—';
  if (key === 'source') return row.source ? CRM_CUSTOMER_SOURCE_LABEL[row.source] : '—';
  if (key === 'nextFollowupTime') return formatCrmDateTime(row.nextFollowupTime);
  if (key === 'lastFollowupTime') return formatCrmDateTime(row.lastFollowupTime);
  if (key === 'createTime') return formatCrmDateTime(row.createTime);
  if (key === 'updateTime') return formatCrmDateTime(row.updateTime);
  if (key === 'noFollowupDays') return String(row.noFollowupDays ?? 0);
  if (key === 'followupCount') return String(row.followupCount);
  // 这几列后端没有数据，导出与页面保持一致都写「—」
  if (NO_DATA_KEYS.includes(key)) return '—';
  const raw = (row as unknown as Record<string, unknown>)[key];
  if (raw === null || raw === undefined || raw === '') return '';
  return String(raw);
}

/**
 * 可排序字段（原型「排序」面板里的清单里真有数据的那几项）。
 *
 * 20261030-chenweihua（BP-02）：字段与后端排序白名单一一对应 —— 白名单外的字段服务端会忽略，
 * 摆在面板上就是「点了排序没反应」的假能力。
 */
export const LEAD_PUBLIC_SORT_FIELDS = [
  { key: 'customerName', label: '客户名称' },
  { key: 'leadNo', label: '系统编号' },
  { key: 'source', label: '线索来源' },
  { key: 'status', label: '线索状态' },
  { key: 'contactName', label: '联系人姓名' },
  { key: 'contactPhone', label: '手机号码' },
  { key: 'followupCount', label: '跟进次数' },
  { key: 'lastFollowupTime', label: '最后跟进时间' },
  { key: 'nextFollowupTime', label: '下次跟进时间' },
  { key: 'remark', label: '备注信息' },
  { key: 'deptId', label: '所属部门' },
  { key: 'createTime', label: '创建时间' },
  { key: 'updateTime', label: '更新时间' }
];
