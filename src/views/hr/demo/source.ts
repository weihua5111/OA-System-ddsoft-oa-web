// 20261115-chenweihua：人事数据源桥接。开关开=静态种子；关=后台 /hr/* 接口。
// 依赖：demo/store(hdb)、demo/seed、demo/mode、service/api/hr。被依赖：hr 各页写操作与 hr-page。
// 约束：关闭后不静默回退假数据；资源映射实时比对（数组整体替换后仍有效）；序列号守卫防旧响应覆盖。
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import { hrEffect } from '@/service/api/hr-actions';
import { hdb, pushToast } from './store';
import * as seed from './seed';
// 20261116-chenweihua：P1 考勤种子仅追加映射条目；reloadHrData 演示分支按 Object.keys(seedMap)
// 遍历播种，新集合自动被覆盖，既有守卫/序列号逻辑不动。
import * as seedAtt from './seed-attendance';
// 20261116-chenweihua：P2 薪酬种子仅追加映射条目；reloadHrData 演示分支按 Object.keys(seedMap)
// 遍历播种，新集合自动被覆盖，既有守卫/序列号逻辑不动。
import * as seedPay from './seed-payroll';
// 20261116-chenweihua：P3 招聘绩效培训种子仅追加映射条目；reloadHrData 演示分支按 Object.keys(seedMap)
// 遍历播种，新集合自动被覆盖，既有守卫/序列号逻辑不动。
import * as seedTalent from './seed-talent';
import { backendReady, demoMode } from './mode';

const clone = (v: any) => JSON.parse(JSON.stringify(v));

// 20261117-chenweihua：B4-T2 金额归一适配层——后端全局 Number→String 序列化（雪花 id 防精度丢失），
// 顶层 BigDecimal 金额字段到前端是字符串，规则层/展示层按 Number 消费会串型（'12000.00'+1 拼接）。
// 按资源金额字段映射归一（实体 BigDecimal 列逐一对账）；JSON 块后端已桥接对象不处理；
// 掩码串「****」/空串/null 原样保留（R49 掩码不得转 NaN）；Integer 计数字段不在本层范围（简报口径）。
const AMOUNT_FIELDS: Record<string, string[]> = {
  attendanceDaily: ['workHours'],
  attendanceMonthly: ['shouldDays', 'actualDays', 'leaveHours', 'overtimeHours'],
  attRequest: ['hours', 'overtimeRate'],
  leaveBalance: ['quota', 'used', 'frozen'],
  leaveBalanceLog: ['amount'],
  leaveType: ['payRatio'],
  jobLevel: ['salaryMin', 'salaryMax'],
  onboarding: ['salary'],
  regularization: ['newSalary'],
  rewardPunishment: ['amount'],
  salaryHistory: ['salary'],
  payrollDetail: ['gross', 'socialPersonal', 'housingFundPersonal', 'tax', 'otherDeduction', 'net'],
  salaryItem: ['amount'],
  socialEnrollment: ['base'],
  socialScheme: [
    'pensionUnit',
    'pensionPersonal',
    'medicalUnit',
    'medicalPersonal',
    'unemploymentUnit',
    'unemploymentPersonal',
    'injuryUnit',
    'maternityUnit',
    'housingFundUnit',
    'housingFundPersonal',
    'baseMin',
    'baseMax'
  ],
  taxDeduction: ['monthlyAmount'],
  course: ['hours', 'credits'],
  jobPosting: ['salaryMin', 'salaryMax'],
  offer: ['salary'],
  perfIndicator: ['weightMin', 'weightMax'],
  perfTask: ['selfScore', 'managerScore'],
  trainingEnrollment: ['score', 'credits'],
  trainingPlan: ['budget']
};
// 数字串→Number；非数字串（掩码/空串）与非字符串原样返回。导出供 mine 等专用端点出参复用。
export function normalizeAmounts(resource: string, rows: any[]): any[] {
  const fields = AMOUNT_FIELDS[resource];
  if (!fields || !Array.isArray(rows)) return rows;
  return rows.map(row => {
    if (!row || typeof row !== 'object') return row;
    const out = { ...row };
    fields.forEach(f => {
      const v = out[f];
      if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) out[f] = Number(v);
    });
    return out;
  });
}

type Dataset = [any, string, string];
let datasetsCache: Dataset[] | null = null;
function getDatasets(): Dataset[] {
  if (!datasetsCache) {
    datasetsCache = [
      [hdb, 'employees', 'employee'],
      [hdb, 'depts', 'dept'],
      [hdb, 'posts', 'post'],
      [hdb, 'levels', 'jobLevel'],
      [hdb, 'headcounts', 'headcount'],
      [hdb, 'contracts', 'contract'],
      [hdb, 'onboardings', 'onboarding'],
      [hdb, 'regularizations', 'regularization'],
      [hdb, 'transfers', 'transfer'],
      [hdb, 'offboardings', 'offboarding'],
      [hdb, 'rewardPunishments', 'rewardPunishment'],
      [hdb, 'certificates', 'certificate'],
      [hdb, 'talents', 'talent'],
      [hdb, 'blacklist', 'blacklist'],
      [hdb, 'changeLogs', 'changeLog'],
      [hdb, 'reminders', 'reminder'],
      [hdb, 'educations', 'education'],
      [hdb, 'workExps', 'workExp'],
      [hdb, 'families', 'family'],
      [hdb, 'salaryHistory', 'salaryHistory'],
      [hdb, 'shifts', 'shift'],
      [hdb, 'attendanceGroups', 'attendanceGroup'],
      [hdb, 'schedules', 'schedule'],
      [hdb, 'punchRecords', 'punchRecord'],
      [hdb, 'leaveTypes', 'leaveType'],
      [hdb, 'leaveBalances', 'leaveBalance'],
      [hdb, 'leaveBalanceLogs', 'leaveBalanceLog'],
      [hdb, 'attRequests', 'attRequest'],
      [hdb, 'attendanceDaily', 'attendanceDaily'],
      [hdb, 'attendanceMonthly', 'attendanceMonthly'],
      [hdb, 'salaryItems', 'salaryItem'],
      [hdb, 'salaryStructures', 'salaryStructure'],
      [hdb, 'salaryProfiles', 'salaryProfile'],
      [hdb, 'salaryProfileVersions', 'salaryProfileVersion'],
      [hdb, 'socialSchemes', 'socialScheme'],
      [hdb, 'socialEnrollments', 'socialEnrollment'],
      [hdb, 'taxDeductions', 'taxDeduction'],
      [hdb, 'payrollRuns', 'payrollRun'],
      [hdb, 'payrollDetails', 'payrollDetail'],
      [hdb, 'recruitDemands', 'recruitDemand'],
      [hdb, 'jobPostings', 'jobPosting'],
      [hdb, 'candidates', 'candidate'],
      [hdb, 'interviews', 'interview'],
      [hdb, 'offers', 'offer'],
      [hdb, 'perfIndicators', 'perfIndicator'],
      [hdb, 'perfPlans', 'perfPlan'],
      [hdb, 'perfTasks', 'perfTask'],
      [hdb, 'courses', 'course'],
      [hdb, 'trainingPlans', 'trainingPlan'],
      [hdb, 'trainingEnrollments', 'trainingEnrollment']
    ];
  }
  return datasetsCache;
}

export function resourceOf(rows: any[]): string | undefined {
  const hit = getDatasets().find(([obj, key]) => obj[key] === rows);
  return hit ? hit[2] : undefined;
}

let reloadSeq = 0;

export async function reloadDataset(resource: string): Promise<void> {
  const hit = getDatasets().find(([, , res]) => res === resource);
  if (!hit) return;
  const [obj, key] = hit;
  // 20261115-chenweihua：R15——await 前捕获序列号：切回演示态或新一轮 reload 后，
  // 晚归回填不得覆盖种子/新数据源（与 reloadHrData 的序列号守卫同口径）。
  const seq = reloadSeq;
  try {
    const rows = await hrList(resource);
    if (seq !== reloadSeq || demoMode.value) return;
    obj[key] = normalizeAmounts(resource, rows);
  } catch {
    // 回填失败保留现有数据由调用方重试；错误提示已由全局请求层弹出
  }
}

// 20261115-chenweihua：纯判断（不弹提示）——后台态且资源无映射时才拦截，
// 供 {ok,message} 型写函数使用，提示由页面层按约定弹出（与 partner specializedWriteBlocked 同口径）。
export function hrWriteBlocked(rows: any[]): boolean {
  return !demoMode.value && resourceOf(rows) === undefined;
}

export async function backendWrite(rows: any[], op: 'create' | 'update' | 'remove', payload?: any): Promise<boolean> {
  if (demoMode.value) return false;
  const res = resourceOf(rows);
  if (!res) {
    pushToast('error', '后台资源映射缺失，本次操作已阻止');
    return true;
  }
  try {
    if (op === 'create') {
      // 20261119-chenweihua：创建剥离本地演示 id——演示行主键是 nextId('OB') 类字符串编号（如 OB90003），
      // 后端 Cmd.id 为 Long 雪花，直传触发 JSON parse error（"OB90003" 无法反序列化为 Long）。
      // 后端 create 主键一律服务端生成（cmd.id 仅修改必带），成功后 reloadDataset 按真实主键整表回填，
      // 本地编号在后台态无消费方；浅拷贝后删除，不污染调用方行对象（演示回退分支仍复用原行）。
      // 与 payroll-effects「演示态确定性键草稿 id 不发后端」、reminder 净荷创建同口径。
      const data = { ...payload };
      delete data.id;
      await hrCreate(res, data);
    } else if (op === 'update') await hrUpdate(res, payload);
    else await hrRemove(res, payload?.ids ?? []);
    await reloadDataset(res);
    pushToast('success', '已同步到后台');
  } catch {
    // 失败提示由全局请求层原样弹出后端 msg，此处不叠加通用文案
  }
  return true;
}

// 20261117-chenweihua：B4-T2——核心四单据生效改接 POST /hr/{resource}/{id}/effect（后端单事务联动：
// 建档/转正/异动/离职+年假结算+留痕），成功后回填本体与从属集合（前端不双写派生数据）。
// 契约与 backendWrite 同：演示态返回 false（调用方走演示态内存原子生效）；后台态已路由即 true，
// 失败由全局请求层原样冒后端 msg，不静默回退演示态本地写。
export async function backendEffect(resource: string, id: string, extras: string[] = []): Promise<boolean> {
  if (demoMode.value) return false;
  try {
    await hrEffect(resource, id);
    await Promise.all([resource, ...extras].map(r => reloadDataset(r)));
    pushToast('success', '已生效并同步后台');
  } catch {
    // 失败提示由全局请求层原样弹出后端 msg；零本地写
  }
  return true;
}

const seedMap: Record<string, any> = {
  employees: seed.seedEmployees,
  depts: seed.seedDepts,
  posts: seed.seedPosts,
  levels: seed.seedLevels,
  headcounts: seed.seedHeadcounts,
  contracts: seed.seedContracts,
  onboardings: seed.seedOnboardings,
  regularizations: seed.seedRegularizations,
  transfers: seed.seedTransfers,
  offboardings: seed.seedOffboardings,
  rewardPunishments: seed.seedRewardPunishments,
  certificates: seed.seedCertificates,
  talents: seed.seedTalents,
  blacklist: seed.seedBlacklist,
  changeLogs: seed.seedChangeLogs,
  educations: seed.seedEducations,
  workExps: seed.seedWorkExps,
  families: seed.seedFamilies,
  salaryHistory: seed.seedSalaryHistory,
  shifts: seedAtt.seedShifts,
  attendanceGroups: seedAtt.seedAttendanceGroups,
  schedules: seedAtt.seedSchedules,
  punchRecords: seedAtt.seedPunchRecords,
  leaveTypes: seedAtt.seedLeaveTypes,
  leaveBalances: seedAtt.seedLeaveBalances,
  leaveBalanceLogs: seedAtt.seedLeaveBalanceLogs,
  attRequests: seedAtt.seedAttRequests,
  attendanceDaily: seedAtt.seedAttendanceDaily,
  attendanceMonthly: seedAtt.seedAttendanceMonthly,
  salaryItems: seedPay.seedSalaryItems,
  salaryStructures: seedPay.seedSalaryStructures,
  salaryProfiles: seedPay.seedSalaryProfiles,
  salaryProfileVersions: seedPay.seedSalaryProfileVersions,
  socialSchemes: seedPay.seedSocialSchemes,
  socialEnrollments: seedPay.seedSocialEnrollments,
  taxDeductions: seedPay.seedTaxDeductions,
  payrollRuns: seedPay.seedPayrollRuns,
  payrollDetails: seedPay.seedPayrollDetails,
  recruitDemands: seedTalent.seedRecruitDemands,
  jobPostings: seedTalent.seedJobPostings,
  candidates: seedTalent.seedCandidates,
  interviews: seedTalent.seedInterviews,
  offers: seedTalent.seedOffers,
  perfIndicators: seedTalent.seedPerfIndicators,
  perfPlans: seedTalent.seedPerfPlans,
  perfTasks: seedTalent.seedPerfTasks,
  courses: seedTalent.seedCourses,
  trainingPlans: seedTalent.seedTrainingPlans,
  trainingEnrollments: seedTalent.seedTrainingEnrollments
};

let loadedMode: boolean | null = null;
export async function reloadHrData(): Promise<void> {
  const seq = reloadSeq + 1;
  reloadSeq = seq;
  loadedMode = demoMode.value;
  if (demoMode.value) {
    Object.keys(seedMap).forEach(k => {
      (hdb as any)[k] = clone(seedMap[k]);
    });
    hdb.reminders = [];
    backendReady.value = false;
    return;
  }
  // 20261115-chenweihua：R12 整轮饱和告警去重标记——任一数据集触顶 500 只弹一次，不逐数据集叠加。
  let capHit = false;
  const results = await Promise.all(
    getDatasets().map(async ([obj, key, res]) => {
      try {
        const rows = await hrList(res);
        // 序列号守卫必须在赋值前：旧请求晚归不得覆盖新数据源（TC-DEMO-05）
        if (seq !== reloadSeq) return false;
        if (rows.length === 500) capHit = true;
        obj[key] = normalizeAmounts(res, rows);
        return true;
      } catch {
        if (seq === reloadSeq) obj[key] = [];
        return false;
      }
    })
  );
  if (seq !== reloadSeq) return;
  if (capHit) pushToast('warning', '后台数据可能超过 500 条上限，完整分页将在后端阶段实现');
  backendReady.value = results.every(Boolean);
}
export async function ensureHrData(): Promise<void> {
  if (loadedMode === demoMode.value) return;
  await reloadHrData();
}
