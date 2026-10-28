/**
 * 员工绩效列表列定义（结构级 1:1 对齐原型《员工绩效》）
 *
 * 20261027-chenweihua：原型的 Axure 注释里「排序」与「列表⌄」给的是**同一份 20 项清单**：
 * 员工姓名 / 所在部门 / 新增客户 / 成交客户 / 转化率 / 联系记录 / 签到记录 /
 * 新增商机 / 新增线索 / 新增订单 / 成交订单 / 成交金额 / 未收款金额 / 已收款金额 /
 * 退款金额 / 发票金额 / 费用金额 / 提成金额 / 销量排名 / 回款排名。
 * 表格表头用的是「姓名 / 所属部门」，面板里写的是「员工姓名 / 所在部门」——
 * **原型自己就不一致**，这里照抄：表头按截图，面板按注释。
 *
 * <p>20261027-chenweihua：20 列里只有 6 列后端算得出（姓名 / 所属部门 / 新增客户 /
 * 成交订单 / 成交金额 / 销量排名），其余 14 列没有对应的聚合接口，
 * 表格里保留列位并显示「—」，不塞估算值。
 */
import type { CrmColumnDef } from '@/views/cmrs/utils/column';
import type { CrmSortField } from '@/views/cmrs/components/CrmSortPopover.vue';

/** 可选列（= 原型「自定义列项」20 项） */
export const PERFORMANCE_COLUMN_DEFS: CrmColumnDef[] = [
  { title: '员工姓名', key: 'name' },
  { title: '所在部门', key: 'deptName' },
  { title: '新增客户', key: 'newCustomer' },
  { title: '成交客户', key: 'dealCustomer' },
  { title: '转化率', key: 'conversionRate' },
  { title: '联系记录', key: 'contactRecord' },
  { title: '签到记录', key: 'checkinRecord' },
  { title: '新增商机', key: 'newOpportunity' },
  { title: '新增线索', key: 'newLead' },
  { title: '新增订单', key: 'newOrder' },
  { title: '成交订单', key: 'dealOrder' },
  { title: '成交金额', key: 'dealAmount' },
  { title: '未收款金额', key: 'unpaidAmount' },
  { title: '已收款金额', key: 'paidAmount' },
  { title: '退款金额', key: 'refundAmount' },
  { title: '发票金额', key: 'invoiceAmount' },
  { title: '费用金额', key: 'expenseAmount' },
  { title: '提成金额', key: 'commissionAmount' },
  { title: '销量排名', key: 'salesRank' },
  { title: '回款排名', key: 'paymentRank' }
];

/**
 * 默认可见列。
 *
 * 20261027-chenweihua：取原型截图里露出来的那 11 列，加上两个真有数据的（成交金额 / 销量排名）；
 * 其余列在「列表⌄」面板里可勾选。
 */
export const PERFORMANCE_DEFAULT_COLUMN_KEYS = [
  'name',
  'deptName',
  'newCustomer',
  'dealCustomer',
  'conversionRate',
  'contactRecord',
  'newOpportunity',
  'newLead',
  'newOrder',
  'dealOrder',
  'dealAmount',
  'salesRank'
];

/** 可排序字段（= 原型「排序选项」20 项） */
export const PERFORMANCE_SORT_FIELDS: CrmSortField[] = PERFORMANCE_COLUMN_DEFS.map(def => ({
  key: def.key,
  label: def.title
}));

/** 表格横向滚动宽度 */
export const CRM_PERFORMANCE_SCROLL_X = 2600;
