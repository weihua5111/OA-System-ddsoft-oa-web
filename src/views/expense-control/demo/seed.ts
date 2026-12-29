// 20261229-chenweihua：费控演示数据种子（确定性生成，不依赖网络/后端）。
// 口径约束：预算行的占用/已用由费用使用明细派生（adapter 读取时重算），种子只写目标发生额；
//          调整额与已审批调整单一一对应；超预算行来自柔性放行，预算外明细单独统计不扣额度。
import type {
  BlockedRequest,
  BudgetAdjust,
  BudgetLog,
  BudgetPeriod,
  BudgetRow,
  BudgetStatus,
  ControlRule,
  DeptOption,
  ExpenseBizType,
  ExpenseControlMode,
  ExpenseSubject,
  ExpenseUsage,
  ExpenseUsageItem,
  UsageSourceType
} from '@/types/api/expense-control';

export interface ExpenseDemoState {
  depts: DeptOption[];
  subjects: ExpenseSubject[];
  periods: BudgetPeriod[];
  budgets: BudgetRow[];
  budgetLogs: BudgetLog[];
  adjusts: BudgetAdjust[];
  usages: ExpenseUsage[];
  rules: ControlRule[];
  alertAcks: Record<string, { ackedBy: string; ackedAt: string }>;
  blockedRequests: BlockedRequest[];
  seq: { usage: number; adjust: number; subject: number; rule: number; budget: number };
}

const DEPTS: DeptOption[] = [
  { id: 'D100', code: 'HQ', name: '公司总部', parentId: null },
  { id: 'D110', code: 'D110', name: '总裁办', parentId: 'D100' },
  { id: 'D120', code: 'D120', name: '财务部', parentId: 'D100' },
  { id: 'D130', code: 'D130', name: '人力资源部', parentId: 'D100' },
  { id: 'D140', code: 'D140', name: '销售部', parentId: 'D100' },
  { id: 'D141', code: 'D141', name: '华东大区', parentId: 'D140' },
  { id: 'D142', code: 'D142', name: '华南大区', parentId: 'D140' },
  { id: 'D150', code: 'D150', name: '市场部', parentId: 'D100' },
  { id: 'D160', code: 'D160', name: '研发中心', parentId: 'D100' },
  { id: 'D161', code: 'D161', name: '平台研发部', parentId: 'D160' },
  { id: 'D162', code: 'D162', name: '产品研发部', parentId: 'D160' },
  { id: 'D170', code: 'D170', name: '采购部', parentId: 'D100' },
  { id: 'D180', code: 'D180', name: '行政部', parentId: 'D100' }
];

const SUBJECTS: ExpenseSubject[] = [
  {
    id: 'S100',
    code: '100',
    name: '人力成本',
    parentId: null,
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'SOFT',
    sort: 1
  },
  {
    id: 'S101',
    code: '101',
    name: '工资薪金',
    parentId: 'S100',
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'RIGID',
    sort: 1
  },
  {
    id: 'S102',
    code: '102',
    name: '社会保险与公积金',
    parentId: 'S100',
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'RIGID',
    sort: 2
  },
  {
    id: 'S103',
    code: '103',
    name: '招聘与培训',
    parentId: 'S100',
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'SOFT',
    sort: 3
  },
  {
    id: 'S200',
    code: '200',
    name: '差旅与交通',
    parentId: null,
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'RIGID',
    sort: 2
  },
  {
    id: 'S201',
    code: '201',
    name: '差旅费（交通住宿）',
    parentId: 'S200',
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'RIGID',
    sort: 1
  },
  {
    id: 'S202',
    code: '202',
    name: '市内交通与用车',
    parentId: 'S200',
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'SOFT',
    sort: 2
  },
  {
    id: 'S300',
    code: '300',
    name: '市场与推广',
    parentId: null,
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'SOFT',
    sort: 3
  },
  {
    id: 'S301',
    code: '301',
    name: '广告投放',
    parentId: 'S300',
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'SOFT',
    sort: 1
  },
  {
    id: 'S302',
    code: '302',
    name: '会议与活动',
    parentId: 'S300',
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'SOFT',
    sort: 2
  },
  {
    id: 'S303',
    code: '303',
    name: '业务招待',
    parentId: 'S300',
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'SOFT',
    sort: 3
  },
  {
    id: 'S400',
    code: '400',
    name: '研发与 IT',
    parentId: null,
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'SOFT',
    sort: 4
  },
  {
    id: 'S401',
    code: '401',
    name: '软件与云服务',
    parentId: 'S400',
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'SOFT',
    sort: 1
  },
  {
    id: 'S402',
    code: '402',
    name: '研发外包',
    parentId: 'S400',
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'RIGID',
    sort: 2
  },
  {
    id: 'S403',
    code: '403',
    name: '办公设备与耗材',
    parentId: 'S400',
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'SOFT',
    sort: 3
  },
  {
    id: 'S500',
    code: '500',
    name: '运营与行政',
    parentId: null,
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'SOFT',
    sort: 5
  },
  {
    id: 'S501',
    code: '501',
    name: '办公租金与物业',
    parentId: 'S500',
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'RIGID',
    sort: 1
  },
  {
    id: 'S502',
    code: '502',
    name: '水电与通讯',
    parentId: 'S500',
    enabled: true,
    controlBudget: true,
    defaultControlMode: 'SOFT',
    sort: 2
  },
  {
    id: 'S503',
    code: '503',
    name: '咨询服务费',
    parentId: 'S500',
    enabled: true,
    controlBudget: false,
    defaultControlMode: 'NONE',
    sort: 3
  }
];

const PERIODS: BudgetPeriod[] = [
  {
    id: 'P202500',
    year: 2025,
    name: '2025年度',
    startDate: '2025-01-01',
    endDate: '2025-12-31',
    status: 'CLOSED',
    remark: '历史期间已结账'
  },
  {
    id: 'P202600',
    year: 2026,
    name: '2026年度',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    status: 'ACTIVE',
    remark: '当前生效年度'
  },
  {
    id: 'P202700',
    year: 2027,
    name: '2027年度',
    startDate: '2027-01-01',
    endDate: '2027-12-31',
    status: 'DRAFT',
    remark: '下一年度预算编制中'
  }
];

const MONTH_WEIGHTS = [7, 7, 8, 8, 8, 8, 8, 8, 8, 8, 9, 13];

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function buildMonthly(total: number, even = false): number[] {
  const months: number[] = [];
  let used = 0;
  for (let i = 0; i < 12; i += 1) {
    if (i === 11) {
      months.push(round2(total - used));
    } else {
      const weight = even ? 1 / 12 : MONTH_WEIGHTS[i] / 100;
      const part = round2(total * weight);
      months.push(part);
      used = round2(used + part);
    }
  }
  return months;
}

function splitTotal(total: number, count: number): number[] {
  if (count <= 0 || total <= 0) return [];
  if (count === 1) return [round2(total)];
  const ratios = [0.4, 0.34, 0.26];
  const parts: number[] = [];
  let used = 0;
  for (let i = 0; i < count - 1; i += 1) {
    const ratio = ratios[i % ratios.length];
    const part = round2(total * ratio);
    parts.push(part);
    used = round2(used + part);
  }
  parts.push(round2(total - used));
  return parts.filter(part => part > 0);
}

interface BudgetSeedConfig {
  periodId: string;
  deptId: string;
  subjectId: string;
  budgetAmount: number;
  adjustAmount?: number;
  status?: BudgetStatus;
  used?: number;
  committed?: number;
  released?: number;
  softOver?: boolean;
}

const BUDGET_SEEDS: BudgetSeedConfig[] = [
  // 2025 已关闭期间（历史执行数据）
  { periodId: 'P202500', deptId: 'D140', subjectId: 'S201', budgetAmount: 420000, used: 350000, committed: 0 },
  { periodId: 'P202500', deptId: 'D150', subjectId: 'S301', budgetAmount: 500000, used: 480000, committed: 0 },
  { periodId: 'P202500', deptId: 'D160', subjectId: 'S401', budgetAmount: 800000, used: 760000, committed: 0 },
  { periodId: 'P202500', deptId: 'D180', subjectId: 'S501', budgetAmount: 340000, used: 340000, committed: 0 },
  // 2026 当前生效期间
  {
    periodId: 'P202600',
    deptId: 'D140',
    subjectId: 'S201',
    budgetAmount: 480000,
    adjustAmount: 30000,
    used: 468000,
    committed: 32000
  },
  { periodId: 'P202600', deptId: 'D140', subjectId: 'S303', budgetAmount: 120000, used: 78000, committed: 6000 },
  { periodId: 'P202600', deptId: 'D140', subjectId: 'S302', budgetAmount: 200000, used: 150000, committed: 12000 },
  { periodId: 'P202600', deptId: 'D141', subjectId: 'S201', budgetAmount: 180000, used: 148000, committed: 14000 },
  { periodId: 'P202600', deptId: 'D142', subjectId: 'S201', budgetAmount: 150000, used: 118000, committed: 10000 },
  { periodId: 'P202600', deptId: 'D141', subjectId: 'S301', budgetAmount: 260000, used: 238000, committed: 15000 },
  {
    periodId: 'P202600',
    deptId: 'D150',
    subjectId: 'S301',
    budgetAmount: 600000,
    adjustAmount: 50000,
    used: 615000,
    committed: 12000
  },
  {
    periodId: 'P202600',
    deptId: 'D150',
    subjectId: 'S302',
    budgetAmount: 300000,
    adjustAmount: -50000,
    used: 188000,
    committed: 10000
  },
  {
    periodId: 'P202600',
    deptId: 'D150',
    subjectId: 'S303',
    budgetAmount: 80000,
    used: 72000,
    committed: 9000,
    softOver: true
  },
  { periodId: 'P202600', deptId: 'D160', subjectId: 'S401', budgetAmount: 900000, used: 702000, committed: 20000 },
  { periodId: 'P202600', deptId: 'D161', subjectId: 'S401', budgetAmount: 450000, used: 390000, committed: 18000 },
  { periodId: 'P202600', deptId: 'D161', subjectId: 'S402', budgetAmount: 500000, used: 260000, committed: 30000 },
  { periodId: 'P202600', deptId: 'D162', subjectId: 'S402', budgetAmount: 300000, used: 180000, committed: 12000 },
  { periodId: 'P202600', deptId: 'D162', subjectId: 'S403', budgetAmount: 120000, used: 76000, committed: 4000 },
  { periodId: 'P202600', deptId: 'D120', subjectId: 'S503', budgetAmount: 180000, used: 100000, committed: 5000 },
  { periodId: 'P202600', deptId: 'D130', subjectId: 'S103', budgetAmount: 150000, used: 92000, committed: 8000 },
  { periodId: 'P202600', deptId: 'D130', subjectId: 'S101', budgetAmount: 2000000, used: 1750000, committed: 0 },
  { periodId: 'P202600', deptId: 'D180', subjectId: 'S501', budgetAmount: 360000, used: 340000, committed: 0 },
  { periodId: 'P202600', deptId: 'D180', subjectId: 'S502', budgetAmount: 140000, used: 88000, committed: 4000 },
  { periodId: 'P202600', deptId: 'D180', subjectId: 'S403', budgetAmount: 80000, used: 45000, committed: 2000 },
  { periodId: 'P202600', deptId: 'D110', subjectId: 'S303', budgetAmount: 90000, used: 52000, committed: 5000 },
  { periodId: 'P202600', deptId: 'D170', subjectId: 'S503', budgetAmount: 60000, used: 24000, committed: 0 },
  { periodId: 'P202600', deptId: 'D170', subjectId: 'S202', budgetAmount: 60000, used: 31000, committed: 3000 },
  // 2027 编制中草稿
  { periodId: 'P202700', deptId: 'D140', subjectId: 'S201', budgetAmount: 520000, status: 'DRAFT' },
  { periodId: 'P202700', deptId: 'D140', subjectId: 'S303', budgetAmount: 130000, status: 'DRAFT' },
  { periodId: 'P202700', deptId: 'D150', subjectId: 'S301', budgetAmount: 650000, status: 'DRAFT' },
  { periodId: 'P202700', deptId: 'D160', subjectId: 'S401', budgetAmount: 950000, status: 'DRAFT' },
  { periodId: 'P202700', deptId: 'D130', subjectId: 'S103', budgetAmount: 160000, status: 'DRAFT' },
  { periodId: 'P202700', deptId: 'D180', subjectId: 'S501', budgetAmount: 380000, status: 'DRAFT' }
];

const OUT_OF_BUDGET_SEEDS: Array<{
  deptId: string;
  subjectId: string;
  amount: number;
  title: string;
  reason: string;
  occurDate: string;
}> = [
  {
    deptId: 'D162',
    subjectId: 'S301',
    amount: 86000,
    title: '新品发布会推广投放',
    reason: '新品发布会临时推广，年度未列预算，预算外审批',
    occurDate: '2026-04-18'
  },
  {
    deptId: 'D142',
    subjectId: 'S303',
    amount: 52000,
    title: '重点客户考察接待',
    reason: '重点客户考察临时接待，预算外审批通过',
    occurDate: '2026-05-22'
  },
  {
    deptId: 'D160',
    subjectId: 'S103',
    amount: 36000,
    title: '研发管理专项培训',
    reason: '专项能力培训未纳入年度计划',
    occurDate: '2026-06-12'
  },
  {
    deptId: 'D110',
    subjectId: 'S301',
    amount: 24000,
    title: '行业峰会品牌露出',
    reason: '临时参展赞助，按预算外流程审批',
    occurDate: '2026-07-09'
  },
  {
    deptId: 'D180',
    subjectId: 'S403',
    amount: 18500,
    title: '会议室设备补充',
    reason: '会议设备临时更换，预算外购置',
    occurDate: '2026-08-15'
  },
  {
    deptId: 'D141',
    subjectId: 'S302',
    amount: 46000,
    title: '年末客户答谢活动',
    reason: '年末客户答谢活动预算外申请',
    occurDate: '2026-11-06'
  },
  {
    deptId: 'D170',
    subjectId: 'S503',
    amount: 21000,
    title: '供应商评估咨询',
    reason: '供应链专项评估咨询，年度未列预算',
    occurDate: '2026-09-20'
  },
  {
    deptId: 'D150',
    subjectId: 'S301',
    amount: 68000,
    title: '旺季临时加投',
    reason: '旺季临时加投，预算外审批通过',
    occurDate: '2026-10-28'
  }
];

const APPLICANTS = ['林晓', '陈曦', '周敏', '赵宁', '孙悦', '吴昊', '郑洁', '冯凯', '蒋楠', '沈璐'];
const BIZ_TYPES: ExpenseBizType[] = ['REIMBURSE', 'EXPENSE_APPLY', 'PAYMENT', 'OTHER'];
const SHORT_BIZ: Record<ExpenseBizType, string> = {
  REIMBURSE: '费用报销',
  EXPENSE_APPLY: '费用申请',
  PAYMENT: '费用付款',
  OTHER: '其他费用'
};

function shortSubjectName(name: string): string {
  return name.replace(/（.*?）/g, '').replace(/\(.*?\)/g, '');
}

interface UsageFlags {
  overBudget?: boolean;
  overAmount?: number;
  controlMode?: ExpenseControlMode;
  reason?: string;
  budgetScope?: 'IN_BUDGET' | 'OUT_OF_BUDGET';
  title?: string;
  bizType?: ExpenseBizType;
}

interface MakeUsageInput {
  year: number;
  periodId: string;
  deptId: string;
  subjectId: string;
  amount: number;
  occurDate: string;
  status: ExpenseUsage['status'];
  flags?: UsageFlags;
}

export function createSeedState(): ExpenseDemoState {
  const deptMap = new Map(DEPTS.map(d => [d.id, d]));
  const subjectMap = new Map(SUBJECTS.map(s => [s.id, s]));
  const periodMap = new Map(PERIODS.map(p => [p.id, p]));

  const budgets: BudgetRow[] = [];
  const usages: ExpenseUsage[] = [];
  const budgetLogs: BudgetLog[] = [];
  let usageSeq = 0;

  const usageOrigin = (
    year: number,
    seq: number,
    flags: UsageFlags
  ): { bizType: ExpenseBizType; sourceType: UsageSourceType; flowInstanceId?: string; bizNo: string } => {
    const bizType = flags.bizType ?? BIZ_TYPES[seq % BIZ_TYPES.length];
    const isModule = bizType === 'PAYMENT' && seq % 2 === 0;
    const padded = String(seq).padStart(4, '0');
    return {
      bizType,
      sourceType: isModule ? 'MODULE' : 'WORKFLOW',
      flowInstanceId: isModule ? undefined : `WF-INST-${year}-${padded}`,
      bizNo: isModule ? `PO-${year}-${padded}` : `BIZ-${year}-${padded}`
    };
  };

  const makeUsage = (input: MakeUsageInput): ExpenseUsage => {
    usageSeq += 1;
    const seq = usageSeq;
    const { year, periodId, deptId, subjectId, amount, occurDate, status } = input;
    const flags = input.flags ?? {};
    const dept = deptMap.get(deptId);
    const subject = subjectMap.get(subjectId);
    const padded = String(seq).padStart(4, '0');
    const usageId = `U${year}-${padded}`;
    const code = `FY${year}-${padded}`;
    const deptName = dept?.name ?? deptId;
    const subjectName = subject?.name ?? subjectId;
    const budgetScope = flags.budgetScope ?? 'IN_BUDGET';
    const overBudget = Boolean(flags.overBudget);
    const overAmount = round2(flags.overAmount ?? 0);
    const controlMode = flags.controlMode ?? 'SOFT';
    const origin = usageOrigin(year, seq, flags);
    const item: ExpenseUsageItem = {
      id: `${usageId}-1`,
      usageId,
      lineNo: 1,
      subjectId,
      subjectName,
      deptId,
      deptName,
      amount: round2(amount),
      budgetScope,
      status,
      overBudget,
      overAmount,
      controlMode,
      reason: flags.reason
    };
    return {
      id: usageId,
      code,
      periodId,
      bizType: origin.bizType,
      sourceType: origin.sourceType,
      flowInstanceId: origin.flowInstanceId,
      bizNo: origin.bizNo,
      title: flags.title ?? `${deptName}${shortSubjectName(subjectName)}${SHORT_BIZ[origin.bizType]}`,
      applicant: APPLICANTS[(seq + deptId.length) % APPLICANTS.length],
      deptId,
      deptName,
      subjectId,
      subjectName,
      amount: round2(amount),
      budgetScope,
      status,
      overBudget,
      overAmount,
      controlMode,
      reason: flags.reason,
      occurDate,
      createdAt: `${occurDate} 09:30`,
      items: [item]
    };
  };

  BUDGET_SEEDS.forEach((seed, budgetIndex) => {
    const period = periodMap.get(seed.periodId);
    const dept = deptMap.get(seed.deptId);
    const subject = subjectMap.get(seed.subjectId);
    if (!period || !dept || !subject) return;
    const adjustAmount = seed.adjustAmount ?? 0;
    const total = round2(seed.budgetAmount + adjustAmount);
    const used = round2(seed.used ?? 0);
    const committed = round2(seed.committed ?? 0);
    const status = seed.status ?? 'ACTIVE';
    const monthly = buildMonthly(seed.budgetAmount, status === 'DRAFT');
    const budgetId = `B-${period.year}-${seed.deptId}-${seed.subjectId}`;
    budgets.push({
      id: budgetId,
      periodId: period.id,
      periodName: period.name,
      deptId: dept.id,
      deptName: dept.name,
      subjectId: subject.id,
      subjectName: subject.name,
      subjectCode: subject.code,
      budgetAmount: round2(seed.budgetAmount),
      adjustAmount: round2(adjustAmount),
      monthly,
      committedAmount: committed,
      usedAmount: used,
      totalAmount: total,
      availableAmount: round2(total - used - committed),
      executionRate: total > 0 ? round2(((used + committed) / total) * 100) : null,
      overAmount: Math.max(0, round2(used + committed - total)),
      status,
      version: 1,
      updatedAt: `${period.year}-01-05 10:00:00`
    });
    budgetLogs.push({
      id: `LOG-${budgetId}-1`,
      budgetId,
      type: 'COMPILE',
      amount: round2(seed.budgetAmount),
      beforeAvailable: 0,
      afterAvailable: round2(seed.budgetAmount),
      refNo: `编制-${period.year}`,
      remark: '年度预算初始编制',
      operator: '财务部 周敏',
      createdAt: `${period.year}-01-05 10:00:00`
    });

    if (status !== 'ACTIVE') return;
    const year = period.year;
    const overAmount = Math.max(0, round2(used + committed - total));
    const consumedParts = used > 0 ? splitTotal(used, overAmount > 0 ? 4 : 3) : [];
    const baseMonth = (budgetIndex * 3 + seed.deptId.length + seed.subjectId.length) % 9;
    consumedParts.forEach((part, partIndex) => {
      const month = Math.min(12, 1 + ((baseMonth + partIndex * 3 + budgetIndex) % 12));
      const day = 4 + ((budgetIndex * 5 + partIndex * 7) % 20);
      const occurDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isLast = partIndex === consumedParts.length - 1;
      const overFlag = Boolean(seed.softOver && isLast && overAmount > 0);
      usages.push(
        makeUsage({
          year,
          periodId: period.id,
          deptId: seed.deptId,
          subjectId: seed.subjectId,
          amount: part,
          occurDate,
          status: 'CONSUMED',
          flags: {
            overBudget: overFlag,
            overAmount: overFlag ? overAmount : 0,
            controlMode: overFlag ? 'SOFT' : subject.defaultControlMode,
            reason: overFlag ? '重点客户临时接待，经分管领导同意超预算列支' : undefined
          }
        })
      );
    });
    if (committed > 0) {
      const day = 12 + (budgetIndex % 14);
      const occurDate = `${year}-12-${String(day).padStart(2, '0')}`;
      usages.push(
        makeUsage({
          year,
          periodId: period.id,
          deptId: seed.deptId,
          subjectId: seed.subjectId,
          amount: committed,
          occurDate,
          status: 'OCCUPIED',
          flags: { controlMode: subject.defaultControlMode }
        })
      );
    }
    if (seed.released && seed.released > 0) {
      usages.push(
        makeUsage({
          year,
          periodId: period.id,
          deptId: seed.deptId,
          subjectId: seed.subjectId,
          amount: seed.released,
          occurDate: `${year}-10-18`,
          status: 'RELEASED',
          flags: { controlMode: subject.defaultControlMode }
        })
      );
    }
  });

  // 预算外费用（不占用预算额度；按发生额单独统计）
  const OUT_BIZ_TYPES: ExpenseBizType[] = ['REIMBURSE', 'EXPENSE_APPLY', 'PAYMENT'];
  OUT_OF_BUDGET_SEEDS.forEach((seed, index) => {
    usages.push(
      makeUsage({
        year: 2026,
        periodId: 'P202600',
        deptId: seed.deptId,
        subjectId: seed.subjectId,
        amount: seed.amount,
        occurDate: seed.occurDate,
        status: 'CONSUMED',
        flags: {
          budgetScope: 'OUT_OF_BUDGET',
          title: seed.title,
          reason: seed.reason,
          controlMode: 'SOFT',
          bizType: OUT_BIZ_TYPES[index % OUT_BIZ_TYPES.length]
        }
      })
    );
  });

  // 2026 已审批调整单对应的流水
  const adjustLogs: Array<{ budgetId: string; amount: number; refNo: string; remark: string; at: string }> = [
    {
      budgetId: 'B-2026-D140-S201',
      amount: 30000,
      refNo: 'ADJ-2026-0001',
      remark: '追加销售部差旅费预算',
      at: '2026-03-14 15:20:00'
    },
    {
      budgetId: 'B-2026-D150-S301',
      amount: 50000,
      refNo: 'ADJ-2026-0002',
      remark: '从会议与活动调剂至广告投放',
      at: '2026-09-04 11:05:00'
    },
    {
      budgetId: 'B-2026-D150-S302',
      amount: -50000,
      refNo: 'ADJ-2026-0002',
      remark: '调剂转出至广告投放',
      at: '2026-09-04 11:05:00'
    }
  ];
  adjustLogs.forEach((log, index) => {
    const budget = budgets.find(b => b.id === log.budgetId);
    budgetLogs.push({
      id: `LOG-${log.budgetId}-ADJ-${index}`,
      budgetId: log.budgetId,
      type: 'ADJUST',
      amount: log.amount,
      beforeAvailable: budget
        ? round2(budget.totalAmount - log.amount - budget.committedAmount - budget.usedAmount)
        : 0,
      afterAvailable: budget ? budget.availableAmount : 0,
      refNo: log.refNo,
      remark: log.remark,
      operator: '财务部 周敏',
      createdAt: log.at
    });
  });

  const adjusts: BudgetAdjust[] = [
    {
      id: 'ADJ-2026-0001',
      code: 'ADJ-2026-0001',
      type: 'ADD',
      periodId: 'P202600',
      periodName: '2026年度',
      deptId: 'D140',
      deptName: '销售部',
      subjectId: 'S201',
      subjectName: '差旅费（交通住宿）',
      amount: 30000,
      reason: '华东区重点客户集中拜访，追加差旅预算',
      sourceBizNo: 'FY2026-0088',
      applicant: '林晓',
      applyDate: '2026-03-12',
      status: 'APPROVED',
      approver: '周敏（财务负责人）',
      approvedAt: '2026-03-14 15:20',
      remark: '客户拜访计划已附预算测算表',
      createdAt: '2026-03-12 10:20'
    },
    {
      id: 'ADJ-2026-0002',
      code: 'ADJ-2026-0002',
      type: 'TRANSFER',
      periodId: 'P202600',
      periodName: '2026年度',
      deptId: 'D150',
      deptName: '市场部',
      subjectId: 'S301',
      subjectName: '广告投放',
      fromDeptId: 'D150',
      fromDeptName: '市场部',
      fromSubjectId: 'S302',
      fromSubjectName: '会议与活动',
      amount: 50000,
      reason: '四季度品牌投放加码，从会议活动预算调剂',
      applicant: '陈曦',
      applyDate: '2026-09-02',
      status: 'APPROVED',
      approver: '周敏（财务负责人）',
      approvedAt: '2026-09-04 11:05',
      remark: '已核减两场内部会议',
      createdAt: '2026-09-02 09:40'
    },
    {
      id: 'ADJ-2026-0003',
      code: 'ADJ-2026-0003',
      type: 'ADD',
      periodId: 'P202600',
      periodName: '2026年度',
      deptId: 'D142',
      deptName: '华南大区',
      subjectId: 'S201',
      subjectName: '差旅费（交通住宿）',
      amount: 20000,
      reason: '年末回款冲刺，华南区差旅次数增加',
      sourceBizNo: 'FY2026-0115',
      applicant: '陈曦',
      applyDate: '2026-12-18',
      status: 'PENDING',
      remark: '',
      createdAt: '2026-12-18 14:10'
    },
    {
      id: 'ADJ-2026-0004',
      code: 'ADJ-2026-0004',
      type: 'CUT',
      periodId: 'P202600',
      periodName: '2026年度',
      deptId: 'D180',
      deptName: '行政部',
      subjectId: 'S502',
      subjectName: '水电与通讯',
      amount: 10000,
      reason: '节能改造后水电支出下降，拟调减预算',
      applicant: '孙悦',
      applyDate: '2026-11-20',
      status: 'REJECTED',
      approver: '周敏（财务负责人）',
      approvedAt: '2026-11-22 16:30',
      remark: '四季度仍有改造支出，暂不调减',
      createdAt: '2026-11-20 11:00'
    },
    {
      id: 'ADJ-2026-0005',
      code: 'ADJ-2026-0005',
      type: 'ADD',
      periodId: 'P202600',
      periodName: '2026年度',
      deptId: 'D160',
      deptName: '研发中心',
      subjectId: 'S401',
      subjectName: '软件与云服务',
      amount: 15000,
      reason: '测试环境云资源扩容（草稿待完善）',
      applicant: '赵宁',
      applyDate: '2026-12-26',
      status: 'DRAFT',
      remark: '',
      createdAt: '2026-12-26 17:20'
    }
  ];

  const rules: ControlRule[] = [
    {
      id: 'RULE-GLOBAL',
      scopeType: 'GLOBAL',
      mode: 'SOFT',
      warnThreshold: 80,
      overThreshold: 100,
      allowOutOfBudget: true,
      outOfBudgetRequirement: 'REASON',
      enabled: true,
      updatedAt: '2026-01-01 09:00',
      updatedBy: '财务部 周敏'
    },
    {
      id: 'RULE-SUBJECT-S201',
      scopeType: 'SUBJECT',
      subjectId: 'S201',
      mode: 'RIGID',
      warnThreshold: 80,
      overThreshold: 100,
      allowOutOfBudget: false,
      outOfBudgetRequirement: 'APPROVAL',
      enabled: true,
      updatedAt: '2026-01-06 10:30',
      updatedBy: '财务部 周敏'
    },
    {
      id: 'RULE-SUBJECT-S101',
      scopeType: 'SUBJECT',
      subjectId: 'S101',
      mode: 'RIGID',
      warnThreshold: 85,
      overThreshold: 100,
      allowOutOfBudget: false,
      outOfBudgetRequirement: 'APPROVAL',
      enabled: true,
      updatedAt: '2026-01-06 10:35',
      updatedBy: '财务部 周敏'
    },
    {
      id: 'RULE-SUBJECT-S301',
      scopeType: 'SUBJECT',
      subjectId: 'S301',
      mode: 'SOFT',
      warnThreshold: 80,
      overThreshold: 100,
      allowOutOfBudget: true,
      outOfBudgetRequirement: 'REASON',
      enabled: true,
      updatedAt: '2026-01-06 10:40',
      updatedBy: '财务部 周敏'
    },
    {
      id: 'RULE-SUBJECT-S303',
      scopeType: 'SUBJECT',
      subjectId: 'S303',
      mode: 'SOFT',
      warnThreshold: 80,
      overThreshold: 100,
      allowOutOfBudget: true,
      outOfBudgetRequirement: 'APPROVAL',
      enabled: true,
      updatedAt: '2026-02-10 14:00',
      updatedBy: '财务部 周敏'
    },
    {
      id: 'RULE-SUBJECT-S401',
      scopeType: 'SUBJECT',
      subjectId: 'S401',
      mode: 'SOFT',
      warnThreshold: 80,
      overThreshold: 100,
      allowOutOfBudget: true,
      outOfBudgetRequirement: 'REASON',
      enabled: true,
      updatedAt: '2026-01-06 10:45',
      updatedBy: '财务部 周敏'
    },
    {
      id: 'RULE-SUBJECT-S402',
      scopeType: 'SUBJECT',
      subjectId: 'S402',
      mode: 'RIGID',
      warnThreshold: 80,
      overThreshold: 100,
      allowOutOfBudget: false,
      outOfBudgetRequirement: 'APPROVAL',
      enabled: true,
      updatedAt: '2026-03-01 09:20',
      updatedBy: '财务部 周敏'
    },
    {
      id: 'RULE-SUBJECT-S501',
      scopeType: 'SUBJECT',
      subjectId: 'S501',
      mode: 'RIGID',
      warnThreshold: 80,
      overThreshold: 100,
      allowOutOfBudget: false,
      outOfBudgetRequirement: 'APPROVAL',
      enabled: true,
      updatedAt: '2026-01-06 10:50',
      updatedBy: '财务部 周敏'
    },
    {
      id: 'RULE-SUBJECT-S503',
      scopeType: 'SUBJECT',
      subjectId: 'S503',
      mode: 'NONE',
      warnThreshold: 80,
      overThreshold: 100,
      allowOutOfBudget: true,
      outOfBudgetRequirement: 'NONE',
      enabled: true,
      updatedAt: '2026-01-06 10:55',
      updatedBy: '财务部 周敏'
    },
    {
      id: 'RULE-DEPT-D160',
      scopeType: 'DEPT',
      deptId: 'D160',
      mode: 'SOFT',
      warnThreshold: 75,
      overThreshold: 95,
      allowOutOfBudget: true,
      outOfBudgetRequirement: 'REASON',
      enabled: true,
      updatedAt: '2026-04-01 09:00',
      updatedBy: '财务部 周敏'
    },
    {
      id: 'RULE-DEPT-SUBJECT-D140-S302',
      scopeType: 'DEPT',
      deptId: 'D140',
      subjectId: 'S302',
      mode: 'SOFT',
      warnThreshold: 80,
      overThreshold: 100,
      allowOutOfBudget: true,
      outOfBudgetRequirement: 'REASON',
      enabled: true,
      updatedAt: '2026-05-08 16:10',
      updatedBy: '财务部 周敏'
    }
  ];

  const blockedRequests: BlockedRequest[] = [
    {
      id: 'BLK-2026-001',
      bizNo: 'FY2026-0112',
      title: '华东大区客户拜访差旅报销',
      deptId: 'D141',
      deptName: '华东大区',
      subjectId: 'S201',
      subjectName: '差旅费（交通住宿）',
      periodId: 'P202600',
      amount: 36000,
      available: 18000,
      gap: 18000,
      occurDate: '2026-12-22',
      controlMode: 'RIGID',
      status: 'BLOCKED'
    },
    {
      id: 'BLK-2026-002',
      bizNo: 'FY2026-0118',
      title: '平台研发部外包服务付款',
      deptId: 'D161',
      deptName: '平台研发部',
      subjectId: 'S402',
      subjectName: '研发外包',
      periodId: 'P202600',
      amount: 240000,
      available: 210000,
      gap: 30000,
      occurDate: '2026-12-23',
      controlMode: 'RIGID',
      status: 'BLOCKED'
    },
    {
      id: 'BLK-2026-003',
      bizNo: 'FY2026-0121',
      title: '行政部四季度物业费付款',
      deptId: 'D180',
      deptName: '行政部',
      subjectId: 'S501',
      subjectName: '办公租金与物业',
      periodId: 'P202600',
      amount: 40000,
      available: 20000,
      gap: 20000,
      occurDate: '2026-12-24',
      controlMode: 'RIGID',
      status: 'BLOCKED'
    }
  ];

  return {
    depts: DEPTS.map(d => ({ ...d })),
    subjects: SUBJECTS.map(s => ({ ...s })),
    periods: PERIODS.map(p => ({ ...p })),
    budgets,
    budgetLogs,
    adjusts,
    usages,
    rules,
    alertAcks: {
      'B-2026-D130-S101': { ackedBy: '财务部 周敏', ackedAt: '2026-12-20 10:15' }
    },
    blockedRequests,
    seq: { usage: usageSeq, adjust: 5, subject: 100, rule: 20, budget: 100 }
  };
}
