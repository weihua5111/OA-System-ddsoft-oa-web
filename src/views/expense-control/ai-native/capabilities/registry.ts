// 20261229-chenweihua：费控域能力注册表（27 个能力 = 13 READ + 1 ANALYZE + 2 DRAFT + 11 WRITE）。
// 与《20261229-费控模块-功能需求说明书》§3.5 能力清单逐条对应；WRITE 一律 L3、requiresApproval=true。
import { EXPENSE_ROUTES } from '../semantic/links';
import type { CapabilityInputValidation, ExpenseCapability, ExpenseCapabilityInput } from './types';

const R = EXPENSE_ROUTES;

const PERIOD_INPUT: ExpenseCapabilityInput = { name: 'periodId', label: '预算期间', type: 'string' };
const DEPT_ID_INPUT: ExpenseCapabilityInput = { name: 'deptId', label: '承担部门 ID', type: 'string' };
const DEPT_NAME_INPUT: ExpenseCapabilityInput = { name: 'deptName', label: '承担部门', type: 'string' };
const SUBJECT_ID_INPUT: ExpenseCapabilityInput = { name: 'subjectId', label: '费用科目 ID', type: 'string' };
const SUBJECT_NAME_INPUT: ExpenseCapabilityInput = { name: 'subjectName', label: '费用科目', type: 'string' };

const CAPABILITY_DEFS: ExpenseCapability[] = [
  {
    id: 'expense.subject.read',
    backendAction: 'expense.subject.list',
    title: '查询费用科目',
    description: '查询树形费用科目（编码/名称/上级/是否控预算/默认控制方式/启用状态）。',
    kind: 'READ',
    riskLevel: 0,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [
      { name: 'keyword', label: '关键词', type: 'string' },
      { name: 'includeDisabled', label: '包含已停用', type: 'boolean' }
    ],
    fallbackRoute: R.subject,
    resultKind: 'list',
    keywords: ['费用科目', '科目列表', '科目清单', '查看科目', '查询科目', 'subject']
  },
  {
    id: 'expense.period.read',
    backendAction: 'expense.period.list',
    title: '查询预算期间',
    description: '查询预算期间列表与状态（编制中 / 生效 / 已关闭）。',
    kind: 'READ',
    riskLevel: 0,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [{ name: 'year', label: '年度', type: 'integer', min: 2000, max: 2100 }],
    fallbackRoute: R.period,
    resultKind: 'list',
    keywords: ['预算期间', '期间列表', '财年', '查看期间', '查询期间', 'period']
  },
  {
    id: 'expense.budget.read',
    backendAction: 'expense.budget.list',
    title: '查询预算行',
    description: '按期间/部门/科目查询预算行，返回预算额、调整额、占用、已用、可用与执行率。',
    kind: 'READ',
    riskLevel: 0,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [
      PERIOD_INPUT,
      DEPT_ID_INPUT,
      DEPT_NAME_INPUT,
      SUBJECT_ID_INPUT,
      SUBJECT_NAME_INPUT,
      { name: 'keyword', label: '关键词', type: 'string' },
      { name: 'activeOnly', label: '仅生效预算', type: 'boolean' }
    ],
    fallbackRoute: R.budget,
    resultKind: 'kpi',
    keywords: ['预算行', '预算编制', '预算查询', '查看预算', '查询预算', '还剩多少', '剩余预算', '可用额度', 'budget']
  },
  {
    id: 'expense.budget.ledger',
    backendAction: 'expense.report.executionOverview',
    title: '预算执行一览表',
    description: 'RPT-01 预算执行一览：预算额/调整额/总额度/占用/已用/可用/执行率/超预算/预算外与合计。',
    kind: 'READ',
    riskLevel: 0,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [
      PERIOD_INPUT,
      DEPT_ID_INPUT,
      DEPT_NAME_INPUT,
      SUBJECT_ID_INPUT,
      SUBJECT_NAME_INPUT,
      { name: 'budgetScope', label: '预算属性', type: 'enum', enumValues: ['ALL', 'IN_BUDGET', 'OUT_OF_BUDGET'] }
    ],
    fallbackRoute: R.ledger,
    resultKind: 'kpi',
    keywords: ['预算执行一览', '执行一览表', '执行情况', '预算执行', '执行概览', 'ledger', 'execution overview']
  },
  {
    id: 'expense.budget.report.summary',
    backendAction: 'expense.report.budgetSummary',
    title: '预算编制汇总表',
    description: 'RPT-02 部门 × 科目 × 12 个月编制汇总与年度合计。',
    kind: 'READ',
    riskLevel: 0,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [PERIOD_INPUT, DEPT_ID_INPUT, DEPT_NAME_INPUT, SUBJECT_ID_INPUT, SUBJECT_NAME_INPUT],
    fallbackRoute: R.report,
    resultKind: 'list',
    keywords: ['预算编制汇总', '编制汇总', '汇总表', 'summary']
  },
  {
    id: 'expense.adjust.list',
    backendAction: 'expense.adjust.list',
    title: '查询预算调整单',
    description: '按期间/类型/状态查询预算调整单（追加 / 调减 / 调剂）。',
    kind: 'READ',
    riskLevel: 0,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [
      PERIOD_INPUT,
      {
        name: 'status',
        label: '状态',
        type: 'enum',
        enumValues: ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']
      },
      { name: 'type', label: '调整类型', type: 'enum', enumValues: ['ADD', 'CUT', 'TRANSFER'] },
      { name: 'keyword', label: '关键词', type: 'string' }
    ],
    fallbackRoute: R.adjust,
    resultKind: 'list',
    keywords: ['调整单列表', '调整单', '预算调整查询', '查看调整', 'adjust list']
  },
  {
    id: 'expense.adjust.ledger',
    backendAction: 'expense.report.adjustLedger',
    title: '预算调整台账',
    description: 'RPT-03 预算调整台账：调整单号、类型、转出/转入、金额、原因、申请人、状态与时间。',
    kind: 'READ',
    riskLevel: 0,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [
      PERIOD_INPUT,
      { name: 'type', label: '调整类型', type: 'enum', enumValues: ['ADD', 'CUT', 'TRANSFER'] },
      {
        name: 'status',
        label: '状态',
        type: 'enum',
        enumValues: ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']
      }
    ],
    fallbackRoute: R.report,
    resultKind: 'list',
    keywords: ['调整台账', '调整流水', 'adjust ledger']
  },
  {
    id: 'expense.usage.list',
    backendAction: 'expense.usage.list',
    title: '费用使用台账',
    description: 'RPT-04 费用使用明细：来源、流程实例、类型、申请人、部门、科目、金额、预算属性与状态。',
    kind: 'READ',
    riskLevel: 0,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [
      PERIOD_INPUT,
      DEPT_ID_INPUT,
      DEPT_NAME_INPUT,
      SUBJECT_ID_INPUT,
      SUBJECT_NAME_INPUT,
      { name: 'budgetScope', label: '预算属性', type: 'enum', enumValues: ['IN_BUDGET', 'OUT_OF_BUDGET'] },
      { name: 'status', label: '状态', type: 'enum', enumValues: ['OCCUPIED', 'CONSUMED', 'RELEASED'] },
      { name: 'sourceType', label: '来源', type: 'enum', enumValues: ['WORKFLOW', 'MODULE'] },
      { name: 'keyword', label: '关键词', type: 'string' }
    ],
    fallbackRoute: R.usage,
    resultKind: 'list',
    keywords: ['费用使用台账', '使用台账', '费用使用', '使用明细', '报销记录', 'usage list']
  },
  {
    id: 'expense.usage.detail',
    backendAction: 'expense.usage.detail',
    title: '查看费用使用单详情',
    description: '按使用单 ID 或单号查看明细行、占用/核销/释放流水与流程实例。',
    kind: 'READ',
    riskLevel: 0,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [{ name: 'id', label: '使用单 ID 或单号', type: 'string', required: true }],
    fallbackRoute: R.usage,
    resultKind: 'detail',
    keywords: ['使用单详情', '使用详情', '费用详情', 'usage detail']
  },
  {
    id: 'expense.usage.overList',
    backendAction: 'expense.report.overAndOutBudget',
    title: '超预算与预算外费用清单',
    description: 'RPT-05 超预算（预算内超支）与预算外费用清单，含原因、控制模式与处理方式。',
    kind: 'READ',
    riskLevel: 0,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [
      PERIOD_INPUT,
      DEPT_ID_INPUT,
      DEPT_NAME_INPUT,
      SUBJECT_ID_INPUT,
      SUBJECT_NAME_INPUT,
      { name: 'budgetScope', label: '清单类型', type: 'enum', enumValues: ['IN_BUDGET', 'OUT_OF_BUDGET'] }
    ],
    fallbackRoute: R.report,
    resultKind: 'list',
    keywords: ['超预算清单', '预算外清单', '超预算', '预算外', 'over budget', 'out of budget']
  },
  {
    id: 'expense.rule.read',
    backendAction: 'expense.rule.list',
    title: '查询控制规则',
    description: '查询控制规则（范围 / 控制模式 / 预警与超限阈值 / 预算外要求）。',
    kind: 'READ',
    riskLevel: 0,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [],
    fallbackRoute: R.rule,
    resultKind: 'list',
    keywords: ['控制规则', '规则列表', '查看规则', '查询规则', 'rule']
  },
  {
    id: 'expense.alert.list',
    backendAction: 'expense.alert.list',
    title: '查询预算预警',
    description: 'RPT-06 预警清单：预算行、当前执行率、阈值、级别、时间与处理状态。',
    kind: 'READ',
    riskLevel: 0,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [
      PERIOD_INPUT,
      DEPT_ID_INPUT,
      DEPT_NAME_INPUT,
      { name: 'level', label: '预警级别', type: 'enum', enumValues: ['WARN', 'OVER'] },
      { name: 'status', label: '处理状态', type: 'enum', enumValues: ['PENDING', 'ACKED'] }
    ],
    fallbackRoute: R.report,
    resultKind: 'list',
    keywords: ['预警清单', '预算预警', '预警', 'alerts']
  },
  {
    id: 'expense.usage.precheck',
    backendAction: 'expense.usage.precheck',
    title: '预算试算（不落账）',
    description: '按部门/科目/金额试算费用预占结果（通过 / 柔性放行 / 刚性拦截 / 预算外），不写台账。',
    kind: 'READ',
    riskLevel: 0,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [
      PERIOD_INPUT,
      DEPT_ID_INPUT,
      DEPT_NAME_INPUT,
      SUBJECT_ID_INPUT,
      SUBJECT_NAME_INPUT,
      { name: 'amount', label: '本次费用金额', type: 'number', required: true, min: 0.01 },
      { name: 'budgetScope', label: '预算属性', type: 'enum', enumValues: ['IN_BUDGET', 'OUT_OF_BUDGET'] }
    ],
    fallbackRoute: R.usage,
    resultKind: 'precheck',
    keywords: ['预算试算', '试算', '预检', '预占试算', 'precheck']
  },
  {
    id: 'expense.report.analyze',
    backendAction: 'expense.report.analyze',
    title: '预算执行分析',
    description: '费用执行分析、异常归因：超预算部门/科目 Top、预警、预算外占比与调整建议证据。',
    kind: 'ANALYZE',
    riskLevel: 0,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [
      PERIOD_INPUT,
      DEPT_ID_INPUT,
      DEPT_NAME_INPUT,
      SUBJECT_ID_INPUT,
      SUBJECT_NAME_INPUT,
      { name: 'focus', label: '分析重点', type: 'enum', enumValues: ['OVERVIEW', 'OVER', 'OUT'] }
    ],
    fallbackRoute: R.report,
    resultKind: 'analyze',
    keywords: ['本页分析', '执行分析', '预算分析', '分析', '归因', 'analyze']
  },
  {
    id: 'expense.report.draft',
    backendAction: 'expense.report.draft',
    title: '预算执行报告草稿',
    description: '生成结构化预算执行报告草稿（执行概览 / 超预算与预警 / 预算外费用 / 调整建议），可导出。',
    kind: 'DRAFT',
    riskLevel: 1,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [PERIOD_INPUT, DEPT_ID_INPUT, DEPT_NAME_INPUT, SUBJECT_ID_INPUT, SUBJECT_NAME_INPUT],
    fallbackRoute: R.report,
    resultKind: 'draft',
    keywords: ['本页草稿', '报告草稿', '执行报告', '生成报告', '草稿', 'report draft']
  },
  {
    id: 'expense.adjust.draft',
    backendAction: 'expense.adjust.draft',
    title: '调整单草稿生成',
    description: '把自然语言意图（追加/调减/调剂 部门 科目 金额 原因）转为建议调整单草稿与参数预览。',
    kind: 'DRAFT',
    riskLevel: 1,
    requiresApproval: false,
    requiresConfirmation: false,
    inputs: [
      { name: 'type', label: '调整类型', type: 'enum', enumValues: ['ADD', 'CUT', 'TRANSFER'], required: true },
      PERIOD_INPUT,
      DEPT_ID_INPUT,
      DEPT_NAME_INPUT,
      SUBJECT_ID_INPUT,
      SUBJECT_NAME_INPUT,
      { name: 'fromDeptId', label: '调出部门', type: 'string' },
      { name: 'fromDeptName', label: '调出部门名称', type: 'string' },
      { name: 'fromSubjectId', label: '调出科目', type: 'string' },
      { name: 'fromSubjectName', label: '调出科目名称', type: 'string' },
      { name: 'amount', label: '调整金额', type: 'number', required: true, min: 0.01 },
      { name: 'reason', label: '调整原因', type: 'string' },
      { name: 'sourceBizNo', label: '来源单据号', type: 'string' }
    ],
    fallbackRoute: R.adjust,
    resultKind: 'draft',
    keywords: ['调整草稿', '调整单草稿', '生成调整单', 'adjust draft']
  },
  {
    id: 'expense.subject.save',
    backendAction: 'expense.subject.save',
    title: '保存费用科目',
    description: '新增 / 编辑 / 停用费用科目（写操作，需人工确认与审批）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresApproval: true,
    requiresConfirmation: true,
    inputs: [
      { name: 'id', label: '科目 ID（留空为新增）', type: 'string' },
      { name: 'code', label: '科目编码', type: 'string', required: true },
      { name: 'name', label: '科目名称', type: 'string', required: true },
      { name: 'parentId', label: '上级科目（留空为一级）', type: 'string', allowEmpty: true },
      { name: 'enabled', label: '启用', type: 'boolean' },
      { name: 'controlBudget', label: '是否控预算', type: 'boolean' },
      { name: 'defaultControlMode', label: '默认控制方式', type: 'enum', enumValues: ['NONE', 'SOFT', 'RIGID'] },
      { name: 'sort', label: '排序', type: 'integer', min: 0, max: 9999 },
      { name: 'remark', label: '备注', type: 'string' }
    ],
    fallbackRoute: R.subject,
    resultKind: 'write',
    keywords: ['新增科目', '保存科目', '编辑科目', '停用科目', '科目保存']
  },
  {
    id: 'expense.period.save',
    backendAction: 'expense.period.save',
    title: '保存预算期间',
    description: '新增 / 编辑预算期间（写操作，需人工确认与审批）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresApproval: true,
    requiresConfirmation: true,
    inputs: [
      { name: 'id', label: '期间 ID（留空为新增）', type: 'string' },
      { name: 'year', label: '年度', type: 'integer', required: true, min: 2000, max: 2100 },
      { name: 'name', label: '期间名称', type: 'string', required: true },
      { name: 'startDate', label: '开始日期', type: 'string', required: true },
      { name: 'endDate', label: '结束日期', type: 'string', required: true },
      { name: 'remark', label: '备注', type: 'string' }
    ],
    fallbackRoute: R.period,
    resultKind: 'write',
    keywords: ['新增期间', '保存期间', '编辑期间', '期间保存']
  },
  {
    id: 'expense.period.close',
    backendAction: 'expense.period.close',
    title: '关闭预算期间',
    description: '关闭预算期间（关闭后禁止新变动；写操作，需人工确认与审批）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresApproval: true,
    requiresConfirmation: true,
    inputs: [{ name: 'id', label: '期间 ID', type: 'string', required: true }],
    fallbackRoute: R.period,
    resultKind: 'write',
    keywords: ['关闭期间', '期间关闭', 'close period']
  },
  {
    id: 'expense.budget.save',
    backendAction: 'expense.budget.save',
    title: '保存预算行',
    description: '保存部门 × 科目 × 期间预算行及 12 个月分解（写操作，需人工确认与审批）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresApproval: true,
    requiresConfirmation: true,
    inputs: [
      { name: 'id', label: '预算行 ID（留空为新增）', type: 'string' },
      { name: 'periodId', label: '预算期间', type: 'string', required: true },
      { name: 'deptId', label: '承担部门', type: 'string', required: true },
      { name: 'subjectId', label: '费用科目', type: 'string', required: true },
      { name: 'budgetAmount', label: '预算额', type: 'number', required: true, min: 0 },
      { name: 'monthly', label: '月度分解（12 个月）', type: 'numberArray', itemCount: 12 },
      { name: 'remark', label: '备注', type: 'string' }
    ],
    fallbackRoute: R.budget,
    resultKind: 'write',
    keywords: ['保存预算', '预算保存', '编制预算', 'budget save']
  },
  {
    id: 'expense.budget.submit',
    backendAction: 'expense.budget.submit',
    title: '提交预算生效',
    description: '把草稿预算行提交为生效（写操作，需人工确认与审批）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresApproval: true,
    requiresConfirmation: true,
    inputs: [{ name: 'ids', label: '预算行 ID 列表', type: 'stringArray', required: true }],
    fallbackRoute: R.budget,
    resultKind: 'write',
    keywords: ['提交预算', '预算提交', 'budget submit']
  },
  {
    id: 'expense.budget.approve',
    backendAction: 'expense.budget.approve',
    title: '审批预算行',
    description: '审批通过或驳回已提交的预算行（写操作，需人工确认与审批）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresApproval: true,
    requiresConfirmation: true,
    inputs: [
      { name: 'ids', label: '预算行 ID 列表', type: 'stringArray', required: true },
      { name: 'action', label: '审批动作', type: 'enum', enumValues: ['APPROVE', 'REJECT'], required: true }
    ],
    fallbackRoute: R.budget,
    resultKind: 'write',
    keywords: ['审批预算', '预算审批', 'budget approve']
  },
  {
    id: 'expense.adjust.save',
    backendAction: 'expense.adjust.save',
    title: '发起预算调整单',
    description: '保存追加 / 调减 / 调剂调整单（写操作，需人工确认与审批；生效后解除来源单据拦截）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresApproval: true,
    requiresConfirmation: true,
    inputs: [
      { name: 'id', label: '调整单 ID（留空为新增）', type: 'string' },
      { name: 'type', label: '调整类型', type: 'enum', enumValues: ['ADD', 'CUT', 'TRANSFER'], required: true },
      { name: 'periodId', label: '预算期间', type: 'string' },
      { name: 'deptId', label: '目标部门', type: 'string' },
      { name: 'deptName', label: '目标部门名称', type: 'string' },
      { name: 'subjectId', label: '目标科目', type: 'string' },
      { name: 'subjectName', label: '目标科目名称', type: 'string' },
      { name: 'fromDeptId', label: '调出部门（调剂）', type: 'string' },
      { name: 'fromDeptName', label: '调出部门名称（调剂）', type: 'string' },
      { name: 'fromSubjectId', label: '调出科目（调剂）', type: 'string' },
      { name: 'fromSubjectName', label: '调出科目名称（调剂）', type: 'string' },
      { name: 'amount', label: '调整金额', type: 'number', required: true, min: 0.01 },
      { name: 'reason', label: '调整原因', type: 'string', required: true },
      { name: 'sourceBizNo', label: '来源单据号', type: 'string' },
      { name: 'sourceId', label: '来源单据 ID', type: 'string' },
      { name: 'remark', label: '备注', type: 'string' }
    ],
    fallbackRoute: R.adjust,
    resultKind: 'write',
    keywords: [
      '发起调整',
      '保存调整',
      '追加预算',
      '调减预算',
      '调剂预算',
      '预算追加',
      '预算调减',
      '预算调剂',
      'adjust save'
    ]
  },
  {
    id: 'expense.adjust.submit',
    backendAction: 'expense.adjust.submit',
    title: '提交预算调整单',
    description: '把草稿调整单提交为审批中（写操作，需人工确认与审批）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresApproval: true,
    requiresConfirmation: true,
    inputs: [{ name: 'id', label: '调整单 ID', type: 'string', required: true }],
    fallbackRoute: R.adjust,
    resultKind: 'write',
    keywords: ['提交调整', '调整提交', 'adjust submit']
  },
  {
    id: 'expense.adjust.approve',
    backendAction: 'expense.adjust.approve',
    title: '审批预算调整单',
    description: '审批通过或驳回预算调整单（写操作，需人工确认与审批）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresApproval: true,
    requiresConfirmation: true,
    inputs: [
      { name: 'id', label: '调整单 ID', type: 'string', required: true },
      { name: 'decision', label: '审批结论', type: 'enum', enumValues: ['APPROVE', 'REJECT'], required: true },
      { name: 'remark', label: '审批意见', type: 'string' }
    ],
    fallbackRoute: R.adjust,
    resultKind: 'write',
    keywords: ['审批调整', '通过调整', '驳回调整', 'adjust approve']
  },
  {
    id: 'expense.rule.save',
    backendAction: 'expense.rule.save',
    title: '保存控制规则',
    description: '新增 / 编辑控制规则（范围、控制模式、阈值、预算外要求；写操作，需人工确认与审批）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresApproval: true,
    requiresConfirmation: true,
    inputs: [
      { name: 'id', label: '规则 ID（留空为新增）', type: 'string' },
      { name: 'scopeType', label: '范围类型', type: 'enum', enumValues: ['GLOBAL', 'DEPT', 'SUBJECT'], required: true },
      { name: 'deptId', label: '部门', type: 'string' },
      { name: 'subjectId', label: '科目', type: 'string' },
      { name: 'mode', label: '控制模式', type: 'enum', enumValues: ['NONE', 'SOFT', 'RIGID'], required: true },
      { name: 'warnThreshold', label: '预警阈值', type: 'number', required: true, min: 0.01, max: 100 },
      { name: 'overThreshold', label: '超限阈值', type: 'number', required: true, min: 0.01, max: 200 },
      { name: 'allowOutOfBudget', label: '允许预算外', type: 'boolean', required: true },
      {
        name: 'outOfBudgetRequirement',
        label: '预算外要求',
        type: 'enum',
        enumValues: ['NONE', 'REASON', 'APPROVAL'],
        required: true
      },
      { name: 'enabled', label: '启用', type: 'boolean', required: true }
    ],
    fallbackRoute: R.rule,
    resultKind: 'write',
    keywords: ['保存规则', '新增规则', '编辑规则', '规则保存']
  },
  {
    id: 'expense.alert.ack',
    backendAction: 'expense.alert.ack',
    title: '确认处理预警',
    description: '确认处理预算预警（写操作，需人工确认与审批）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresApproval: true,
    requiresConfirmation: true,
    inputs: [{ name: 'id', label: '预警 ID', type: 'string', required: true }],
    fallbackRoute: R.report,
    resultKind: 'write',
    keywords: ['确认预警', '预警确认', '处理预警', 'alert ack']
  }
];

const registry = new Map<string, ExpenseCapability>();

export function registerExpenseCapability(capability: ExpenseCapability): void {
  if (!capability?.id?.trim()) throw new Error('能力注册失败：缺少 id');
  if (!capability.id.startsWith('expense.'))
    throw new Error(`能力注册失败：ID 必须以 expense. 开头（${capability.id}）`);
  if (capability.kind === 'WRITE' && !capability.requiresApproval) {
    throw new Error(`能力注册失败：WRITE 能力 ${capability.id} 必须 requiresApproval=true`);
  }
  registry.set(capability.id, capability);
}

for (const def of CAPABILITY_DEFS) registerExpenseCapability(def);

export function listExpenseCapabilities(): ExpenseCapability[] {
  return Array.from(registry.values());
}

export function getExpenseCapability(id: string): ExpenseCapability | undefined {
  return registry.get(id);
}

function isEmptyValue(raw: unknown): boolean {
  return raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');
}

interface CoercedInput {
  error?: string;
  present: boolean;
  value?: unknown;
}

function coerceNumber(input: ExpenseCapabilityInput, raw: unknown): CoercedInput {
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num)) return { present: false, error: `「${input.label}」必须为数字` };
  if (input.type === 'integer' && !Number.isInteger(num))
    return { present: false, error: `「${input.label}」必须为整数` };
  if (input.min !== undefined && num < input.min)
    return { present: false, error: `「${input.label}」不能小于 ${input.min}` };
  if (input.max !== undefined && num > input.max)
    return { present: false, error: `「${input.label}」不能大于 ${input.max}` };
  return { present: true, value: num };
}

function coerceBoolean(input: ExpenseCapabilityInput, raw: unknown): CoercedInput {
  if (typeof raw === 'boolean') return { present: true, value: raw };
  const text = String(raw).trim().toLowerCase();
  if (['true', '1', 'yes', 'y', '是', 'on'].includes(text)) return { present: true, value: true };
  if (['false', '0', 'no', 'n', '否', 'off'].includes(text)) return { present: true, value: false };
  return { present: false, error: `「${input.label}」必须为布尔值` };
}

function coerceArray(input: ExpenseCapabilityInput, raw: unknown): CoercedInput {
  if (!Array.isArray(raw)) return { present: false, error: `「${input.label}」必须为数组` };
  if (input.type === 'stringArray') {
    const list = raw.map(item => String(item ?? '').trim()).filter(item => item !== '');
    if (input.required && !list.length) return { present: false, error: `「${input.label}」至少需要一项` };
    return { present: true, value: list };
  }
  const numbers = raw.map(item => Number(item));
  if (numbers.some(item => !Number.isFinite(item)))
    return { present: false, error: `「${input.label}」必须为数字数组` };
  if (input.itemCount !== undefined && numbers.length !== input.itemCount) {
    return { present: false, error: `「${input.label}」必须包含 ${input.itemCount} 项` };
  }
  return { present: true, value: numbers };
}

function coerceInput(input: ExpenseCapabilityInput, raw: unknown): CoercedInput {
  if (isEmptyValue(raw)) {
    if (input.required) {
      if (input.allowEmpty) return { present: true, value: '' };
      return { present: false, error: `请填写「${input.label}」` };
    }
    return { present: false };
  }
  if (input.type === 'number' || input.type === 'integer') return coerceNumber(input, raw);
  if (input.type === 'boolean') return coerceBoolean(input, raw);
  if (input.type === 'stringArray' || input.type === 'numberArray') return coerceArray(input, raw);
  const text = String(raw).trim();
  if (input.type === 'enum') {
    const allowed = input.enumValues ?? [];
    if (allowed.length && !allowed.includes(text)) {
      return { present: false, error: `「${input.label}」只能是 ${allowed.join(' / ')}` };
    }
  }
  return { present: true, value: text };
}

/** 只保留能力声明的输入字段并做类型/范围校验，写能力参数与展示预览共用同一结果。 */
export function validateCapabilityInput(
  capability: ExpenseCapability,
  rawInput: Record<string, unknown> = {}
): CapabilityInputValidation {
  const errors: string[] = [];
  const args: Record<string, unknown> = {};
  const source = rawInput && typeof rawInput === 'object' ? rawInput : {};
  for (const input of capability.inputs) {
    const coerced = coerceInput(input, source[input.name]);
    if (coerced.error) errors.push(coerced.error);
    else if (coerced.present) args[input.name] = coerced.value;
  }
  return { ok: errors.length === 0, errors, args };
}
