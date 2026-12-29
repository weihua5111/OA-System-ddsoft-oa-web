// 20261229-chenweihua：费控域语义对象定义（纯 TS，不依赖 Vue / router / store / DOM）。
// 依据《20261229-费控模块-功能需求说明书》§3.5 与 §4：对象字段/状态/关系/敏感级唯一登记，
// 供能力层、块、Agent 与覆盖矩阵共用，不在页面里另造第二套对象口径。

export type ExpenseObjectType =
  | 'ExpenseSubject'
  | 'BudgetPeriod'
  | 'Budget'
  | 'BudgetAdjust'
  | 'ExpenseUsage'
  | 'ExpenseUsageItem'
  | 'ControlRule'
  | 'ExpenseAlert'
  | 'ReportView';

export type SensitivityLevel = 'PUBLIC' | 'INTERNAL' | 'CONFIDENTIAL' | 'SENSITIVE';

export interface ExpenseObjectDef {
  type: ExpenseObjectType;
  title: string;
  description: string;
  sensitivity: SensitivityLevel;
  fields: Array<{ name: string; label: string; type: string; note?: string }>;
  statuses: string[];
  relations: string[];
}

export interface ExpenseObjectRef {
  type: ExpenseObjectType;
  id: string;
  title: string;
  route?: string;
}

export const EXPENSE_OBJECT_TYPES: Record<ExpenseObjectType, ExpenseObjectDef> = {
  ExpenseSubject: {
    type: 'ExpenseSubject',
    title: '费用科目',
    description: '树形费用科目：编码、名称、上级、是否控预算、默认控制方式、启用状态。',
    sensitivity: 'INTERNAL',
    fields: [
      { name: 'id', label: '科目 ID', type: 'string' },
      { name: 'code', label: '科目编码', type: 'string' },
      { name: 'name', label: '科目名称', type: 'string' },
      { name: 'parentId', label: '上级科目', type: 'string | null' },
      { name: 'controlBudget', label: '是否控预算', type: 'boolean' },
      { name: 'defaultControlMode', label: '默认控制方式', type: 'NONE | SOFT | RIGID' },
      { name: 'enabled', label: '启用状态', type: 'boolean' },
      { name: 'sort', label: '排序', type: 'number' }
    ],
    statuses: ['enabled', 'disabled'],
    relations: ['self(parentId)', 'Budget', 'ControlRule']
  },
  BudgetPeriod: {
    type: 'BudgetPeriod',
    title: '预算期间',
    description: '财年期间定义与状态流转：编制中 → 生效 → 已关闭。',
    sensitivity: 'INTERNAL',
    fields: [
      { name: 'id', label: '期间 ID', type: 'string' },
      { name: 'year', label: '年度', type: 'number' },
      { name: 'name', label: '期间名称', type: 'string' },
      { name: 'startDate', label: '开始日期', type: 'string' },
      { name: 'endDate', label: '结束日期', type: 'string' },
      { name: 'status', label: '状态', type: 'DRAFT | ACTIVE | CLOSED' }
    ],
    statuses: ['DRAFT', 'ACTIVE', 'CLOSED'],
    relations: ['Budget', 'BudgetAdjust', 'ExpenseUsage', 'ExpenseAlert']
  },
  Budget: {
    type: 'Budget',
    title: '费用预算',
    description: '部门 × 科目 × 期间预算行：预算额、调整额、占用、已用、可用与执行率。',
    sensitivity: 'CONFIDENTIAL',
    fields: [
      { name: 'id', label: '预算行 ID', type: 'string' },
      { name: 'periodId', label: '期间', type: 'string' },
      { name: 'deptId', label: '承担部门', type: 'string' },
      { name: 'subjectId', label: '费用科目', type: 'string' },
      { name: 'budgetAmount', label: '预算额', type: 'number' },
      { name: 'adjustAmount', label: '调整额', type: 'number' },
      { name: 'committedAmount', label: '占用金额', type: 'number' },
      { name: 'usedAmount', label: '已用金额', type: 'number' },
      { name: 'availableAmount', label: '可用额度', type: 'number' },
      { name: 'executionRate', label: '执行率', type: 'number | null' },
      { name: 'overAmount', label: '超预算金额', type: 'number' },
      { name: 'monthly', label: '月度分解', type: 'number[12]' },
      { name: 'status', label: '状态', type: 'DRAFT | SUBMITTED | ACTIVE' },
      { name: 'version', label: '乐观锁版本', type: 'number' }
    ],
    statuses: ['DRAFT', 'SUBMITTED', 'ACTIVE'],
    relations: ['BudgetPeriod', 'ExpenseSubject', 'BudgetAdjust', 'ExpenseUsage', 'ExpenseAlert']
  },
  BudgetAdjust: {
    type: 'BudgetAdjust',
    title: '预算调整单',
    description: '追加 / 调减 / 调剂调整单；生效后写额度流水并重算可用，可解除来源单据拦截。',
    sensitivity: 'CONFIDENTIAL',
    fields: [
      { name: 'id', label: '调整单 ID', type: 'string' },
      { name: 'code', label: '调整单号', type: 'string' },
      { name: 'type', label: '调整类型', type: 'ADD | CUT | TRANSFER' },
      { name: 'periodId', label: '期间', type: 'string' },
      { name: 'deptId', label: '目标部门', type: 'string' },
      { name: 'subjectId', label: '目标科目', type: 'string' },
      { name: 'fromDeptId', label: '调出部门', type: 'string | null' },
      { name: 'fromSubjectId', label: '调出科目', type: 'string | null' },
      { name: 'amount', label: '调整金额', type: 'number' },
      { name: 'reason', label: '调整原因', type: 'string' },
      { name: 'sourceBizNo', label: '来源单据', type: 'string' },
      { name: 'status', label: '状态', type: 'DRAFT | PENDING | APPROVED | REJECTED | CANCELLED' }
    ],
    statuses: ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'],
    relations: ['Budget', 'ExpenseUsage']
  },
  ExpenseUsage: {
    type: 'ExpenseUsage',
    title: '费用使用单',
    description: '费用申请 / 报销 / 付款 / 其他的统一台账记录，来源流程实例或业务模块。',
    sensitivity: 'CONFIDENTIAL',
    fields: [
      { name: 'id', label: '使用单 ID', type: 'string' },
      { name: 'code', label: '使用单号', type: 'string' },
      { name: 'bizType', label: '使用类型', type: 'EXPENSE_APPLY | REIMBURSE | PAYMENT | OTHER' },
      { name: 'sourceType', label: '来源类型', type: 'WORKFLOW | MODULE' },
      { name: 'flowInstanceId', label: '流程实例', type: 'string' },
      { name: 'bizNo', label: '业务单号', type: 'string' },
      { name: 'applicant', label: '申请人', type: 'string' },
      { name: 'deptId', label: '承担部门', type: 'string' },
      { name: 'subjectId', label: '费用科目', type: 'string' },
      { name: 'amount', label: '金额', type: 'number' },
      { name: 'budgetScope', label: '预算属性', type: 'IN_BUDGET | OUT_OF_BUDGET' },
      { name: 'status', label: '状态', type: 'OCCUPIED | CONSUMED | RELEASED' },
      { name: 'overBudget', label: '是否超预算', type: 'boolean' },
      { name: 'overAmount', label: '超预算金额', type: 'number' },
      { name: 'occurDate', label: '发生日期', type: 'string' }
    ],
    statuses: ['OCCUPIED', 'CONSUMED', 'RELEASED'],
    relations: ['ExpenseUsageItem', 'ExpenseSubject', 'Budget', 'BudgetAdjust']
  },
  ExpenseUsageItem: {
    type: 'ExpenseUsageItem',
    title: '费用使用明细行',
    description: '使用单明细行：一行一个科目/部门/金额/预算属性，幂等键 bizType + bizId + lineNo。',
    sensitivity: 'CONFIDENTIAL',
    fields: [
      { name: 'id', label: '明细行 ID', type: 'string' },
      { name: 'usageId', label: '使用单', type: 'string' },
      { name: 'lineNo', label: '行号', type: 'number' },
      { name: 'subjectId', label: '费用科目', type: 'string' },
      { name: 'deptId', label: '承担部门', type: 'string' },
      { name: 'amount', label: '金额', type: 'number' },
      { name: 'budgetScope', label: '预算属性', type: 'IN_BUDGET | OUT_OF_BUDGET' },
      { name: 'overBudget', label: '是否超预算', type: 'boolean' },
      { name: 'overAmount', label: '超预算金额', type: 'number' },
      { name: 'reason', label: '原因说明', type: 'string' },
      { name: 'status', label: '状态', type: 'OCCUPIED | CONSUMED | RELEASED' }
    ],
    statuses: ['OCCUPIED', 'CONSUMED', 'RELEASED'],
    relations: ['ExpenseUsage', 'ExpenseSubject']
  },
  ControlRule: {
    type: 'ControlRule',
    title: '控制规则',
    description: '按范围（全局 / 部门 / 科目）配置控制模式、预警阈值与预算外要求。',
    sensitivity: 'INTERNAL',
    fields: [
      { name: 'id', label: '规则 ID', type: 'string' },
      { name: 'scopeType', label: '范围类型', type: 'GLOBAL | DEPT | SUBJECT' },
      { name: 'deptId', label: '部门', type: 'string | null' },
      { name: 'subjectId', label: '科目', type: 'string | null' },
      { name: 'mode', label: '控制模式', type: 'NONE | SOFT | RIGID' },
      { name: 'warnThreshold', label: '预警阈值', type: 'number' },
      { name: 'overThreshold', label: '超限阈值', type: 'number' },
      { name: 'allowOutOfBudget', label: '是否允许预算外', type: 'boolean' },
      { name: 'outOfBudgetRequirement', label: '预算外要求', type: 'NONE | REASON | APPROVAL' },
      { name: 'enabled', label: '是否启用', type: 'boolean' }
    ],
    statuses: ['enabled', 'disabled'],
    relations: ['ExpenseSubject']
  },
  ExpenseAlert: {
    type: 'ExpenseAlert',
    title: '预算预警',
    description: '执行率命中阈值（默认 80% / 100%）或发生超预算时生成的预警记录。',
    sensitivity: 'INTERNAL',
    fields: [
      { name: 'id', label: '预警 ID', type: 'string' },
      { name: 'budgetId', label: '预算行', type: 'string' },
      { name: 'deptId', label: '部门', type: 'string' },
      { name: 'subjectId', label: '科目', type: 'string' },
      { name: 'executionRate', label: '当前执行率', type: 'number' },
      { name: 'threshold', label: '命中阈值', type: 'number' },
      { name: 'level', label: '级别', type: 'WARN | OVER' },
      { name: 'status', label: '处理状态', type: 'PENDING | ACKED' }
    ],
    statuses: ['PENDING', 'ACKED'],
    relations: ['Budget']
  },
  ReportView: {
    type: 'ReportView',
    title: '费控报表视图',
    description: '预算执行一览、编制汇总、调整台账、使用明细、超预算/预算外清单、预警清单、科目与规则一览。',
    sensitivity: 'INTERNAL',
    fields: [
      { name: 'id', label: '报表 ID', type: 'string' },
      { name: 'title', label: '报表名称', type: 'string' },
      { name: 'route', label: '传统页面', type: 'string' },
      { name: 'metrics', label: '引用指标', type: 'string[]' },
      { name: 'filters', label: '筛选维度', type: 'string[]' }
    ],
    statuses: [],
    relations: ['Budget', 'BudgetAdjust', 'ExpenseUsage', 'ExpenseAlert']
  }
};

export const EXPENSE_OBJECT_TYPE_LIST: ExpenseObjectType[] = Object.keys(EXPENSE_OBJECT_TYPES) as ExpenseObjectType[];

export function objectTitleOf(type: ExpenseObjectType): string {
  return EXPENSE_OBJECT_TYPES[type].title;
}
