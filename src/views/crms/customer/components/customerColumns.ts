/**
 * 客户列表列定义（严格对齐原型《客户列表》/《高级筛选》）
 *
 * 20261026-chenweihua：这一版的列集合不是「按业务需要挑的」，
 * 而是**逐项照原型抄的** —— 原型的表头是
 * 「客户名称 / 客户状态 / 客户星级 / 首联系人 / 手机号码 / 最后跟进 / 未跟进天数 / 操作」，
 * 可选列池是
 * 「系统编号 / 所属行业 / 客户来源 / 所在地区 / 详细地址 / 人员规模 / 备注信息 / 保护到期时间 /
 *   跟进次数 / 最后跟进时间 / 下次跟进时间 / 下次跟进内容 / 归属人员 / 所属部门 / 创建人员」。
 * 早先的版本是一堆业务字段（成交次数 / 成交金额 / 负责人 / 部门…），
 * 与原型对不上，用户按原型找列找不到 —— 这一版以原型为准。
 *
 * 20261026-chenweihua：原型的表头写「最后跟进」、列设置面板写「最后跟进时间」，
 * 指的是同一列。这里列定义用「最后跟进时间」（面板文案），
 * 表格表头单独用「最后跟进」（表头文案），两处都对得上。
 *
 * 20261026-chenweihua：导出列用**实体属性名**作 key ——
 * 后端导出按 key 从实体上取值，前端这列的表头文案与页面上看到的必须一致。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_CUSTOMER_SOURCE_LABEL, CRM_CUSTOMER_STATUS_LABEL } from '@/types/api/crms';
import {
  formatCrmDate,
  formatCrmDateTime,
  formatCrmMoney,
  formatCrmNumber,
  formatCrmText
} from '@/views/crms/utils/format';
import { crmActionColumnWidth, crmSelectionColumn } from '@/views/crms/utils/column';
import type { CrmColumnDef } from '@/views/crms/utils/column';
import type { CrmCustomer } from '@/types/api/crms';

/** 客户行上可触发的业务动作 */
export interface CrmCustomerActionHandlers {
  onDetail?: (row: CrmCustomer) => void;
  onEdit?: (row: CrmCustomer) => void;
  onRemove?: (row: CrmCustomer) => void;
  onTransfer?: (row: CrmCustomer) => void;
  onToPublic?: (row: CrmCustomer) => void;
  onClaim?: (row: CrmCustomer) => void;
  onToggleKey?: (row: CrmCustomer) => void;
  /**
   * 置顶 / 取消置顶。
   *
   * 20261105-chenweihua（BP-14）：原型行内第四个按钮就是「置顶」，
   * 后端补了 is_top 标记列（迁移 V20261105_01）—— 这里接真接口。
   */
  onToggleTop?: (row: CrmCustomer) => void;
  onMerge?: (row: CrmCustomer) => void;
  onSms?: (row: CrmCustomer) => void;
  onTask?: (row: CrmCustomer) => void;
  onFollowup?: (row: CrmCustomer) => void;
}

interface ActionSpec {
  key: keyof CrmCustomerActionHandlers;
  label: string;
  type?: 'primary' | 'error' | 'warning';
  /** 文案随行状态变化时用它（如「设为重点 / 取消重点」） */
  dynamicLabel?: (row: CrmCustomer) => string;
}

/**
 * 行内动作顺序。
 *
 * 20261026-chenweihua：原型的行内是「跟进 / 编辑 / 置顶 / 删除」，
 * 「置顶」后端没有对应字段（库里只有 is_key 重点客户），这一项本轮不做。
 *
 * 20261105-chenweihua（BP-14）：后端补了 is_top 标记列，「置顶」接上真接口，
 * 位置按原型放在「编辑」与「删除」之间 —— 原型的行内顺序是 跟进 / 编辑 / 置顶 / 删除。
 */
const ACTION_SPECS: ActionSpec[] = [
  { key: 'onFollowup', label: '跟进', type: 'primary' },
  { key: 'onEdit', label: '编辑' },
  { key: 'onToggleTop', label: '置顶', dynamicLabel: row => (row.isTop ? '取消置顶' : '置顶') },
  { key: 'onRemove', label: '删除', type: 'error' },
  { key: 'onDetail', label: '详情', type: 'primary' },
  { key: 'onTransfer', label: '转移' },
  { key: 'onToPublic', label: '移入公海', type: 'warning' },
  { key: 'onClaim', label: '领取', type: 'primary' },
  { key: 'onToggleKey', label: '设为重点', dynamicLabel: row => (row.isKey ? '取消重点' : '设为重点') },
  { key: 'onMerge', label: '合并' },
  { key: 'onSms', label: '发送短信' },
  { key: 'onTask', label: '新建任务' }
];

/** 星级渲染：原型是五颗星 */
function renderLevel(row: CrmCustomer): string {
  const level = Math.min(Math.max(row.level ?? 0, 0), 5);
  return '★'.repeat(level) + '☆'.repeat(5 - level);
}

/**
 * 客户表格列；传入的动作决定「操作」列出现哪些按钮。
 *
 * @param handlers 行内动作
 * @param createByNames 创建人 id → 姓名（用于「创建人员」列；用户列表拿不到时传空对象）
 */
export function buildCustomerColumns(
  handlers: CrmCustomerActionHandlers,
  createByNames?: Record<string, string>
): DataTableColumns<CrmCustomer> {
  const columns: DataTableColumns<CrmCustomer> = [
    // 20261027-chenweihua：勾选列放在最前面 —— 原型工具栏有「全选 / 反选」，
    // 且转移客户 / 移入公海 / 合并客户 / 批量编辑都靠勾选行驱动；
    // 没有勾选列这些按钮永远选不中行，等于死按钮。
    crmSelectionColumn<CrmCustomer>(),
    {
      title: '客户名称',
      key: 'customerName',
      width: 200,
      ellipsis: { tooltip: true },
      fixed: 'left',
      sorter: 'default'
    },
    {
      title: '客户状态',
      key: 'status',
      width: 110,
      sorter: 'default',
      render: (row: CrmCustomer) => h(CrmStatusTag, { code: row.status, label: CRM_CUSTOMER_STATUS_LABEL[row.status] })
    },
    {
      title: '客户星级',
      key: 'level',
      width: 110,
      sorter: 'default',
      render: (row: CrmCustomer) => renderLevel(row)
    },
    {
      title: '首联系人',
      key: 'firstContactName',
      width: 110,
      render: (row: CrmCustomer) => formatCrmText(row.firstContactName)
    },
    {
      title: '手机号码',
      key: 'firstContactPhone',
      width: 130,
      render: (row: CrmCustomer) => formatCrmText(row.firstContactPhone)
    },
    {
      title: '最后跟进',
      key: 'lastFollowupTime',
      width: 160,
      sorter: 'default',
      render: (row: CrmCustomer) => formatCrmDateTime(row.lastFollowupTime)
    },
    {
      title: '未跟进天数',
      key: 'noFollowupDays',
      width: 110,
      sorter: 'default',
      render: (row: CrmCustomer) => formatCrmNumber(row.noFollowupDays ?? 0)
    },
    { title: '系统编号', key: 'customerNo', width: 170, render: (row: CrmCustomer) => formatCrmText(row.customerNo) },
    { title: '所属行业', key: 'industry', width: 120, render: (row: CrmCustomer) => formatCrmText(row.industry) },
    {
      title: '客户来源',
      key: 'source',
      width: 110,
      render: (row: CrmCustomer) => (row.source ? CRM_CUSTOMER_SOURCE_LABEL[row.source] : '—')
    },
    { title: '所在地区', key: 'region', width: 180, render: (row: CrmCustomer) => formatCrmText(row.region) },
    {
      title: '详细地址',
      key: 'address',
      width: 200,
      ellipsis: { tooltip: true },
      render: (row: CrmCustomer) => formatCrmText(row.address)
    },
    { title: '人员规模', key: 'scale', width: 110, render: (row: CrmCustomer) => formatCrmText(row.scale) },
    {
      title: '备注信息',
      key: 'remark',
      width: 200,
      ellipsis: { tooltip: true },
      render: (row: CrmCustomer) => formatCrmText(row.remark)
    },
    {
      title: '保护到期时间',
      key: 'protectExpireDate',
      width: 130,
      render: (row: CrmCustomer) => formatCrmDate(row.protectExpireDate)
    },
    {
      title: '跟进次数',
      key: 'followupCount',
      width: 100,
      sorter: 'default',
      render: (row: CrmCustomer) => formatCrmNumber(row.followupCount)
    },
    {
      title: '下次跟进时间',
      key: 'nextFollowupTime',
      width: 160,
      sorter: 'default',
      render: (row: CrmCustomer) => formatCrmDateTime(row.nextFollowupTime)
    },
    {
      title: '归属人员',
      key: 'ownerName',
      width: 110,
      render: (row: CrmCustomer) => formatCrmText(row.ownerName)
    },
    { title: '所属部门', key: 'deptName', width: 130, render: (row: CrmCustomer) => formatCrmText(row.deptName) },
    {
      title: '创建人员',
      key: 'createBy',
      width: 110,
      render: (row: CrmCustomer) => {
        const id = row.createBy;
        if (!id) return '—';
        return createByNames?.[id] ?? id;
      }
    },
    // 20261029-chenweihua：原型列池里有、但客户表没落的聚合列 ——
    // 成交 / 费用 / 开票 / 回款 / 退款 / 联系次数都要按单据汇总才有值，
    // 列位保留并显示「—」，不拿别的字段顶替（那会让用户误读成真实统计）。
    { title: '最后成交时间', key: 'lastDealTime', width: 130, render: () => '—' },
    { title: '费用总次数', key: 'expenseCount', width: 110, render: () => '—' },
    { title: '开票总次数', key: 'invoiceCount', width: 110, render: () => '—' },
    { title: '回款总金额', key: 'paymentAmount', width: 130, render: () => '—' },
    { title: '回款计划延期次数', key: 'paymentDelayedCount', width: 140, render: () => '—' },
    { title: '退款总次数', key: 'refundCount', width: 110, render: () => '—' },
    { title: '联系次数', key: 'contactCount', width: 100, render: () => '—' },
    { title: '未联系天数', key: 'noContactDays', width: 110, render: () => '—' },
    { title: '获得时间', key: 'acquireTime', width: 130, render: () => '—' },
    // 20261029-chenweihua：原型《自定义显示列项》的列池比表格宽 ——
    // 下面几列能直接取到客户表里的聚合值，缺的那几列后端没有汇总口径，列位保留显示「—」。
    {
      title: '转交时间',
      key: 'transferTime',
      width: 140,
      render: () => '—'
    },
    {
      title: '成交总次数',
      key: 'dealCount',
      width: 110,
      render: (row: CrmCustomer) => formatCrmNumber(row.dealCount)
    },
    {
      title: '成交总金额',
      key: 'totalAmount',
      width: 130,
      render: (row: CrmCustomer) => formatCrmMoney(row.totalAmount)
    },
    {
      title: '成交产品数量',
      key: 'dealProductCount',
      width: 120,
      render: () => '—'
    },
    {
      title: '费用总金额',
      key: 'expenseAmount',
      width: 130,
      render: () => '—'
    },
    {
      title: '开票总金额',
      key: 'invoiceAmount',
      width: 130,
      render: () => '—'
    },
    {
      title: '回款总次数',
      key: 'paymentCount',
      width: 110,
      render: () => '—'
    },
    {
      title: '退款总额',
      key: 'refundAmount',
      width: 130,
      render: () => '—'
    },
    {
      title: '最后联系时间',
      key: 'lastContactTime',
      width: 150,
      render: () => '—'
    },
    {
      title: '下次跟进内容',
      key: 'nextFollowupContent',
      width: 180,
      ellipsis: { tooltip: true },
      render: () => '—'
    },
    {
      title: '协作人员',
      key: 'team',
      width: 140,
      ellipsis: { tooltip: true },
      render: (row: CrmCustomer) => formatCrmText((row.team ?? []).map(item => item.name).join('、'))
    },
    {
      // 原型的列池把手机号这一列写成「(首联系人手机号)」，
      // 表格表头却是「手机号码」—— 两处原型自己的叫法都保留，所以列池里单列一条。
      title: '(首联系人手机号)',
      key: 'firstContactPhoneAlias',
      width: 140,
      render: (row: CrmCustomer) => formatCrmText(row.firstContactPhone)
    }
  ];

  const specs = ACTION_SPECS.filter(spec => handlers[spec.key]);
  if (!specs.length) return columns;

  columns.push({
    title: '操作',
    key: 'actions',
    width: crmActionColumnWidth(specs.map(spec => spec.label)),
    fixed: 'right',
    render: (row: CrmCustomer) =>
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
 * 列设置面板的标题与说明（原型《自定义显示列项》）。
 *
 * 20261029-chenweihua：这两个长文案放在常量里而不是模板属性里 ——
 * 模板属性里写长中文会触发 vue/no-parsing-error。
 */
export const CUSTOMER_COLUMN_SETTING_TITLE = '自定义显示列项';

export const CUSTOMER_COLUMN_SETTING_NOTE = '列项显示不得少于5项，最多支持自定义10个列项，灰色选中列不支持隐藏和排序';

/**
 * 客户列表的可配置列（列设置面板用；操作列固定显示，不参与配置）。
 *
 * 20261026-chenweihua：顺序 = 原型的「默认列 → 可选列池」，
 * 列设置面板里拖动顺序时用户看到的就是这个顺序。
 */
export const CUSTOMER_COLUMN_DEFS: CrmColumnDef[] = [
  { title: '客户名称', key: 'customerName' },
  { title: '客户状态', key: 'status' },
  { title: '客户星级', key: 'level' },
  { title: '首联系人', key: 'firstContactName' },
  { title: '手机号码', key: 'firstContactPhone' },
  { title: '最后跟进时间', key: 'lastFollowupTime' },
  { title: '未跟进天数', key: 'noFollowupDays' },
  { title: '系统编号', key: 'customerNo' },
  { title: '所属行业', key: 'industry' },
  { title: '客户来源', key: 'source' },
  { title: '所在地区', key: 'region' },
  { title: '详细地址', key: 'address' },
  { title: '人员规模', key: 'scale' },
  { title: '备注信息', key: 'remark' },
  { title: '保护到期时间', key: 'protectExpireDate' },
  { title: '跟进次数', key: 'followupCount' },
  { title: '下次跟进时间', key: 'nextFollowupTime' },
  { title: '归属人员', key: 'ownerName' },
  { title: '所属部门', key: 'deptName' },
  { title: '创建人员', key: 'createBy' },
  // 20261029-chenweihua：以下几列原型有、客户表里没有 ——
  // 成交 / 费用 / 开票 / 回款 / 退款都是按单据汇总出来的聚合列，
  // 列位保留、值显示「—」，等后端补齐（财务侧汇总见后端包 BP-11）。
  { title: '最后成交时间', key: 'lastDealTime' },
  { title: '费用总次数', key: 'expenseCount' },
  { title: '开票总次数', key: 'invoiceCount' },
  { title: '回款总金额', key: 'paymentAmount' },
  { title: '回款计划延期次数', key: 'paymentDelayedCount' },
  { title: '退款总次数', key: 'refundCount' },
  { title: '联系次数', key: 'contactCount' },
  { title: '未联系天数', key: 'noContactDays' },
  { title: '获得时间', key: 'acquireTime' },
  { title: '转交时间', key: 'transferTime' },
  { title: '成交总次数', key: 'dealCount' },
  { title: '成交总金额', key: 'totalAmount' },
  { title: '成交产品数量', key: 'dealProductCount' },
  { title: '费用总金额', key: 'expenseAmount' },
  { title: '开票总金额', key: 'invoiceAmount' },
  { title: '回款总次数', key: 'paymentCount' },
  { title: '退款总额', key: 'refundAmount' },
  { title: '最后联系时间', key: 'lastContactTime' },
  { title: '下次跟进内容', key: 'nextFollowupContent' },
  { title: '协作人员', key: 'team' },
  { title: '(首联系人手机号)', key: 'firstContactPhoneAlias' }
];

/**
 * 默认可见列：原型的默认 8 列（去掉固定显示的「操作」列）。
 */
export const CUSTOMER_DEFAULT_COLUMN_KEYS: string[] = [
  'customerName',
  'status',
  'level',
  'firstContactName',
  'firstContactPhone',
  'lastFollowupTime',
  'noFollowupDays'
];

/**
 * 可排序字段（原型「排序」面板里的清单）。
 *
 * 20261026-chenweihua：原型列的是成交/费用/开票/回款等**聚合指标**
 * （成交总次数、成交总金额、开票总金额、回款总次数…），
 * 这些字段后端没在列表接口里返回，也没有排序参数。
 * 这一版给出的是**当前页真能排的字段**（客户名称 / 状态 / 星级 / 最后跟进 / 未跟进天数 / 跟进次数），
 * 避免给出「点了排序没反应」的假能力；聚合指标排序列为已知差距。
 */
export const CUSTOMER_SORT_FIELDS = [
  { key: 'customerName', label: '客户名称' },
  { key: 'status', label: '客户状态' },
  { key: 'level', label: '客户星级' },
  { key: 'lastFollowupTime', label: '最后跟进时间' },
  { key: 'followupCount', label: '跟进次数' },
  { key: 'protectExpireDate', label: '保护到期时间' }
];

/**
 * 公海 / 垃圾客户的列。
 *
 * 20261027-chenweihua：这两页的表头与客户列表差一列 —— 原型是「前归属人」，
 * 客户列表那一列是「未跟进天数」。
 * 前归属人 = 客户进公海之前的归属人；库里没有归属变更流水表（后端包 BP-10），
 * 这里先取当前 owner 兜底，没有就显示「—」，不编一个名字出来。
 */
export function buildPublicCustomerColumns(
  handlers: CrmCustomerActionHandlers,
  createByNames?: Record<string, string>
): DataTableColumns<CrmCustomer> {
  const columns = buildCustomerColumns(handlers, createByNames);
  // 20261027-chenweihua：DataTableColumns 是联合类型，key 不在每个成员上，
  // 这里先收窄成「可选 key」再比较。
  const index = columns.findIndex(column => (column as { key?: string }).key === 'noFollowupDays');
  if (index < 0) return columns;
  const next = [...columns];
  next[index] = {
    title: '前归属人',
    key: 'previousOwnerName',
    width: 110,
    render: (row: CrmCustomer) => formatCrmText(row.ownerName)
  };
  return next;
}

/**
 * 公海 / 垃圾客户的可配置列（列设置面板用）。
 *
 * 20261027-chenweihua：与客户列表的列池一致，只把「未跟进天数」换成「前归属人」。
 */
export const CRM_PUBLIC_CUSTOMER_COLUMN_DEFS: CrmColumnDef[] = CUSTOMER_COLUMN_DEFS.map(def =>
  def.key === 'noFollowupDays' ? { title: '前归属人', key: 'previousOwnerName' } : def
);

/** 公海 / 垃圾客户的默认可见列 */
export const CRM_PUBLIC_CUSTOMER_DEFAULT_COLUMN_KEYS: string[] = CUSTOMER_DEFAULT_COLUMN_KEYS.map(key =>
  key === 'noFollowupDays' ? 'previousOwnerName' : key
);
