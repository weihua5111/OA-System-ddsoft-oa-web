// 20261117-chenweihua：报表中心标准报表纯构建器（P4 Task 6，FR-POR-04）。六报表（花名册/异动月报/
// 考勤月报/薪酬汇总/招聘台账/培训台账）列定义+行投影+字段权限掩码，纯函数无副作用不 import store/mode。
// 依赖：types/api/hr/{core,attendance,payroll,talent}（均 import type）、logic maskPhone/maskSalary、
// logic-pay-report monthlyCost（薪酬汇总消费 P2 冻结聚合，不建第二份成本口径）。被依赖：analysis/report.vue。
// 口径：数据权限由页面侧先过滤再喂入（本部门子树），本层只做投影不承担数据权限过滤；手机号/身份证明文不进报表
// （手机按位掩码，身份证/银行卡/住址整列剔除）；薪资列标 salary:true，无 SALARY_VIEW 时固定串 ****（R49
// 量级不外泄，maskSalary 同源）；薪酬汇总仅 paid/archived 计入（monthlyCost 口径）。空数据各报表落空数组不塌陷。
import type { HrDept, HrEmployee, HrJobLevel, HrPost, HrTransfer } from '@/types/api/hr/core';
import type { HrAttendanceMonthly } from '@/types/api/hr/attendance';
import type { HrPayrollDetail, HrPayrollRun } from '@/types/api/hr/payroll';
import type { HrCandidate, HrCourse, HrTrainingEnrollment } from '@/types/api/hr/talent';
import { maskPhone, maskSalary } from '../../demo/logic';
import { monthlyCost } from '../../demo/logic-pay-report';

export type ReportKey = 'roster' | 'transfer' | 'attendance' | 'payroll' | 'recruit' | 'training';
export interface ReportColumn {
  key: string;
  title: string;
  // 20261117-chenweihua：salary 标记列在无 SALARY_VIEW 时掩码（区别于手机列恒掩码）；非薪资列不受影响。
  salary?: boolean;
}
export interface ReportData {
  employees: HrEmployee[];
  depts: HrDept[];
  posts: HrPost[];
  levels: HrJobLevel[];
  transfers: HrTransfer[];
  attendanceMonthly: HrAttendanceMonthly[];
  payrollRuns: HrPayrollRun[];
  payrollDetails: HrPayrollDetail[];
  candidates: HrCandidate[];
  trainingEnrollments: HrTrainingEnrollment[];
  courses: HrCourse[];
}

export const REPORTS: { key: ReportKey; label: string }[] = [
  { key: 'roster', label: '员工花名册' },
  { key: 'transfer', label: '异动月报' },
  { key: 'attendance', label: '考勤月报' },
  { key: 'payroll', label: '薪酬汇总' },
  { key: 'recruit', label: '招聘台账' },
  { key: 'training', label: '培训台账' }
];

const EMP_STATUS_TEXT: Record<HrEmployee['empStatus'], string> = {
  probation: '试用',
  regular: '正式',
  left: '离职',
  retired: '退休'
};
const DOC_STATUS_TEXT: Record<HrTransfer['status'], string> = {
  draft: '草稿',
  pending: '待审批',
  approved: '已审批',
  rejected: '已驳回',
  cancelled: '已取消',
  effected: '已生效'
};
const TRANSFER_TYPE_TEXT: Record<HrTransfer['types'][number], string> = {
  dept: '部门',
  post: '岗位',
  level: '职级',
  salary: '薪资',
  otherPost: '兼岗'
};
const ENROLL_STATUS_TEXT: Record<HrTrainingEnrollment['status'], string> = {
  enrolled: '已报名',
  attended: '已参训',
  completed: '已完成',
  cancelled: '已取消'
};

// 列定义冻结（导出列与预览列同源，自定义列勾选在此集合内投影）。salary 标记仅薪酬/异动的金额列。
export const REPORT_COLUMNS: Record<ReportKey, ReportColumn[]> = {
  roster: [
    { key: 'employeeNo', title: '工号' },
    { key: 'name', title: '姓名' },
    { key: 'deptName', title: '部门' },
    { key: 'postName', title: '岗位' },
    { key: 'levelName', title: '职级' },
    { key: 'statusText', title: '状态' },
    { key: 'entryDate', title: '入职日期' },
    { key: 'education', title: '学历' },
    { key: 'phone', title: '手机号' }
  ],
  transfer: [
    { key: 'employeeNo', title: '工号' },
    { key: 'userName', title: '姓名' },
    { key: 'typesText', title: '异动类型' },
    { key: 'beforeDept', title: '原部门' },
    { key: 'afterDept', title: '新部门' },
    { key: 'beforePost', title: '原岗位' },
    { key: 'afterPost', title: '新岗位' },
    { key: 'effectDate', title: '生效日期' },
    { key: 'statusText', title: '状态' },
    { key: 'salaryBefore', title: '原薪资', salary: true },
    { key: 'salaryAfter', title: '新薪资', salary: true }
  ],
  attendance: [
    { key: 'employeeNo', title: '工号' },
    { key: 'userName', title: '姓名' },
    { key: 'deptName', title: '部门' },
    { key: 'month', title: '月份' },
    { key: 'shouldDays', title: '应出勤' },
    { key: 'actualDays', title: '实出勤' },
    { key: 'lateCount', title: '迟到' },
    { key: 'earlyCount', title: '早退' },
    { key: 'absentCount', title: '旷工' },
    { key: 'leaveHours', title: '请假(h)' },
    { key: 'overtimeHours', title: '加班(h)' },
    { key: 'lockedText', title: '锁定' }
  ],
  payroll: [
    { key: 'deptName', title: '部门' },
    { key: 'headcount', title: '人数' },
    { key: 'gross', title: '应发', salary: true },
    { key: 'socialPersonal', title: '社保个人', salary: true },
    { key: 'housingFundPersonal', title: '公积金个人', salary: true },
    { key: 'tax', title: '个税', salary: true },
    { key: 'net', title: '实发', salary: true }
  ],
  recruit: [
    { key: 'name', title: '姓名' },
    { key: 'phone', title: '手机号' },
    { key: 'email', title: '邮箱' },
    { key: 'channel', title: '渠道' },
    { key: 'tagsText', title: '标签' },
    { key: 'blacklistText', title: '黑名单' },
    { key: 'createTime', title: '创建时间' }
  ],
  training: [
    { key: 'employeeNo', title: '工号' },
    { key: 'userName', title: '姓名' },
    { key: 'deptName', title: '部门' },
    { key: 'courseName', title: '课程' },
    { key: 'statusText', title: '状态' },
    { key: 'score', title: '成绩' },
    { key: 'credits', title: '学分' }
  ]
};

interface ReportLookups {
  empMap: Map<string, HrEmployee>;
  deptName: (id: string) => string;
  postName: (id: string) => string;
  levelName: (id: string) => string;
}

// 花名册：全量档案口径（含离职/退休，区别于驾驶舱在职口径）；手机恒掩码，身份证/银行卡/住址整列不进报表。
function buildRosterRows(data: ReportData, lk: ReportLookups): Record<string, any>[] {
  return data.employees.map(e => ({
    id: e.id,
    employeeNo: e.employeeNo,
    name: e.name,
    deptName: lk.deptName(e.deptId),
    postName: lk.postName(e.postId),
    levelName: lk.levelName(e.levelId),
    statusText: EMP_STATUS_TEXT[e.empStatus],
    entryDate: e.entryDate,
    education: e.education,
    phone: maskPhone(e.phone)
  }));
}
// 异动月报：按 effectDate 落月（生效日期是异动事实口径）；薪资列标 salary 由掩码层统一处理。
function buildTransferRows(month: string, data: ReportData, lk: ReportLookups): Record<string, any>[] {
  return data.transfers
    .filter(t => t.effectDate.slice(0, 7) === month)
    .map(t => {
      const e = lk.empMap.get(t.userId);
      return {
        id: t.id,
        employeeNo: e?.employeeNo ?? '',
        userName: e?.name ?? t.userId,
        typesText: t.types.map(x => TRANSFER_TYPE_TEXT[x]).join('/'),
        beforeDept: lk.deptName(t.before.deptId),
        afterDept: lk.deptName(t.after.deptId),
        beforePost: lk.postName(t.before.postId),
        afterPost: lk.postName(t.after.postId),
        effectDate: t.effectDate,
        statusText: DOC_STATUS_TEXT[t.status],
        salaryBefore: t.before.salary,
        salaryAfter: t.after.salary
      };
    });
}
function buildAttendanceRows(month: string, data: ReportData, lk: ReportLookups): Record<string, any>[] {
  return data.attendanceMonthly
    .filter(m => m.month === month)
    .map(m => {
      const e = lk.empMap.get(m.userId);
      return {
        id: m.id,
        employeeNo: e?.employeeNo ?? '',
        userName: e?.name ?? m.userId,
        deptName: lk.deptName(e?.deptId ?? ''),
        month: m.month,
        shouldDays: m.shouldDays,
        actualDays: m.actualDays,
        lateCount: m.lateCount,
        earlyCount: m.earlyCount,
        absentCount: m.absentCount,
        leaveHours: m.leaveHours,
        overtimeHours: m.overtimeHours,
        lockedText: m.locked ? '已锁定' : '未锁定'
      };
    });
}
// 薪酬汇总：消费 monthlyCost 部门桶（仅 paid/archived 计入，P2 冻结口径不重建）；金额列标 salary。
function buildPayrollRows(month: string, data: ReportData): Record<string, any>[] {
  const cost = monthlyCost({
    month,
    runs: data.payrollRuns,
    details: data.payrollDetails,
    employees: data.employees,
    depts: data.depts,
    levels: data.levels
  });
  return cost.byDept.map(b => ({
    id: b.key,
    deptName: b.name,
    headcount: b.headcount,
    gross: b.gross,
    socialPersonal: b.socialPersonal,
    housingFundPersonal: b.housingFundPersonal,
    tax: b.tax,
    net: b.net
  }));
}
function buildRecruitRows(data: ReportData): Record<string, any>[] {
  return data.candidates.map(c => ({
    id: c.id,
    name: c.name,
    phone: maskPhone(c.phone),
    email: c.email,
    channel: c.channel,
    tagsText: c.tags.join('/'),
    blacklistText: c.blacklistHit ? '是' : '否',
    createTime: c.createTime
  }));
}
function buildTrainingRows(data: ReportData, lk: ReportLookups): Record<string, any>[] {
  const courseMap = new Map(data.courses.map(c => [c.id, c]));
  return data.trainingEnrollments.map(t => {
    const e = lk.empMap.get(t.userId);
    return {
      id: t.id,
      employeeNo: e?.employeeNo ?? '',
      userName: e?.name ?? t.userId,
      deptName: lk.deptName(e?.deptId ?? ''),
      courseName: courseMap.get(t.courseId)?.name ?? t.courseId,
      statusText: ENROLL_STATUS_TEXT[t.status],
      score: t.score,
      credits: t.credits
    };
  });
}

// 月轴：仅月报类报表有可选月（异动按生效月/考勤按月报月/薪酬按 paid/archived 核算月），倒序最新在前；
// 花名册/招聘/培训是全量台账无月轴。空数据落空数组（页面默认月落空串，预览空态不塌陷）。
export function reportMonths(key: ReportKey, data: ReportData): string[] {
  let months: string[] = [];
  if (key === 'transfer') months = data.transfers.map(t => t.effectDate.slice(0, 7));
  else if (key === 'attendance') months = data.attendanceMonthly.map(m => m.month);
  else if (key === 'payroll') {
    months = data.payrollRuns.filter(r => r.status === 'paid' || r.status === 'archived').map(r => r.month);
  }
  return [...new Set(months)].sort((a, b) => b.localeCompare(a));
}

export function buildReport(args: { key: ReportKey; month: string; data: ReportData }): {
  columns: ReportColumn[];
  rows: Record<string, any>[];
} {
  const { key, month, data } = args;
  const lk: ReportLookups = {
    empMap: new Map(data.employees.map(e => [e.id, e])),
    deptName: id => data.depts.find(d => d.id === id)?.name ?? '',
    postName: id => data.posts.find(p => p.id === id)?.name ?? '',
    levelName: id => data.levels.find(l => l.id === id)?.name ?? ''
  };
  let rows: Record<string, any>[] = [];
  if (key === 'roster') rows = buildRosterRows(data, lk);
  else if (key === 'transfer') rows = buildTransferRows(month, data, lk);
  else if (key === 'attendance') rows = buildAttendanceRows(month, data, lk);
  else if (key === 'payroll') rows = buildPayrollRows(month, data);
  else if (key === 'recruit') rows = buildRecruitRows(data);
  else if (key === 'training') rows = buildTrainingRows(data, lk);
  return { columns: REPORT_COLUMNS[key], rows };
}

// 字段权限掩码：无 SALARY_VIEW 时把 salary 标记列固定串 ****（maskSalary 同源，量级不外泄）；
// 有码原样透传（同一引用，预览/导出/留痕三处共用此投影保证口径一致）。非薪资列与手机恒掩码不受此层影响。
export function maskReportRows(args: {
  columns: ReportColumn[];
  rows: Record<string, any>[];
  canSalary: boolean;
}): Record<string, any>[] {
  if (args.canSalary) return args.rows;
  const salaryKeys = args.columns.filter(c => c.salary).map(c => c.key);
  if (!salaryKeys.length) return args.rows;
  return args.rows.map(r => {
    const masked = { ...r };
    salaryKeys.forEach(k => {
      masked[k] = maskSalary(r[k]);
    });
    return masked;
  });
}
