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
 *
 * <p>20261031-chenweihua（BP-05）：新增 `GET /crm/stat/employee-performance` 后，
 * 20 列里能算的有 18 列；只剩「签到记录」（考勤数据在宿主 attendance 模块）
 * 与「提成金额」（提成按笔回款算档位）两列仍是「—」。
 */
import type { CrmColumnDef } from '@/views/crms/utils/column';
import type { CrmSortField } from '@/views/crms/components/CrmSortPopover.vue';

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

/**
 * 导出列（key = 后端 VO 的属性名）。
 *
 * <p>20261031-chenweihua（BP-05a-2 补导出）：导出接口是**按 getter 反射**从行对象里取值的
 * —— 前端传的列 key 必须等于后端 VO 的属性名，否则那一列取不到值，整份导出是空的。
 * 而表格列的 key 用的是页面行 {@code PerformanceRow} 的字段名（name / newCustomer / dealOrder …），
 * 那是页面自己的叫法，与 VO 属性名（ownerName / newCustomerCount / dealOrderCount …）不是一套。
 *
 * <p>这里单独给一份导出列，key 用 VO 属性名。
 * <b>代价</b>：导出的列不再跟随「列设置」里勾选的可见列 —— 导出给的是完整的 20 列。
 * 这是有意取舍：跟可见列联动就得维护一张「表格 key → VO 属性名」的映射表，
 * 两套名字迟早漂移，而漂移的表现是「导出某几列是空的」这种很难被发现的错。
 *
 * <p>列名与表格表头保持一致（姓名 / 所属部门 …），原型里这两处文案本来就略有差别，
 * 这里以表格表头为准 —— 导出的是表格，列名对不上更让人困惑。
 */
export const PERFORMANCE_EXPORT_COLUMNS = [
  { key: 'ownerName', title: '姓名' },
  { key: 'deptName', title: '所属部门' },
  { key: 'newCustomerCount', title: '新增客户' },
  { key: 'dealCustomerCount', title: '成交客户' },
  { key: 'conversionRate', title: '转化率' },
  { key: 'contactRecordCount', title: '联系记录' },
  { key: 'checkinRecordCount', title: '签到记录' },
  { key: 'newOpportunityCount', title: '新增商机' },
  { key: 'newLeadCount', title: '新增线索' },
  { key: 'newOrderCount', title: '新增订单' },
  { key: 'dealOrderCount', title: '成交订单' },
  { key: 'dealAmount', title: '成交金额' },
  { key: 'unpaidAmount', title: '未收款金额' },
  { key: 'paidAmount', title: '已收款金额' },
  { key: 'refundAmount', title: '退款金额' },
  { key: 'invoiceAmount', title: '发票金额' },
  { key: 'expenseAmount', title: '费用金额' },
  { key: 'commissionAmount', title: '提成金额' },
  { key: 'salesRank', title: '销量排名' },
  { key: 'paymentRank', title: '回款排名' }
];

/** 表格横向滚动宽度 */
export const CRM_PERFORMANCE_SCROLL_X = 2600;
