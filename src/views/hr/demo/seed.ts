// 20261115-chenweihua：人事 P0 演示种子（临时层，后端落地即移除）。
// 依赖：types/api/hr/core。被依赖：demo/store、demo/source。
// 约束：确定性生成（无 Math.random），规模按需求 §3.3；边界员工相对 SEED_TODAY 构造，
// 保证合同+30 天预警、今日生日等用例在任何运行日都可复现。
import type {
  HrBlacklist,
  HrCertificate,
  HrChangeLog,
  HrContract,
  HrDept,
  HrEducation,
  HrEmployee,
  HrFamily,
  HrHeadcount,
  HrJobLevel,
  HrOffboarding,
  HrOnboarding,
  HrPost,
  HrRegularization,
  HrRewardPunishment,
  HrSalaryHistory,
  HrTalent,
  HrTransfer,
  HrWorkExp
} from '@/types/api/hr/core';

// 20261116-chenweihua：R46——SEED_TODAY 取本地日历日，与页面 localTimestamp 本地时钟同口径。
// 原 toISOString 取 UTC 日：UTC+8 每日 00:00–08:00 本地日=UTC 日+1，种子边界 C2（+31 天）
// 会落入页面 30 天预警窗口，「30 天内到期 1 份」断言必失败。改用本地 getter 拼接 YYYY-MM-DD
// 消除跨日漂移；shift()/yearsAgo()/workStart9y11m() 仍对该字符串做 UTC 运算，输入日确定则输出仍确定。
const seedNow = new Date();
export const SEED_TODAY = `${seedNow.getFullYear()}-${String(seedNow.getMonth() + 1).padStart(2, '0')}-${String(seedNow.getDate()).padStart(2, '0')}`;
function shift(days: number): string {
  const d = new Date(SEED_TODAY);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
function yearsAgo(n: number, monthDay = '03-01'): string {
  return `${Number(SEED_TODAY.slice(0, 4)) - n}-${monthDay}`;
}
// 20261115-chenweihua：i=1 年假阶梯边界要求累计工作 9 年 11 个月＝119 整月（10 年阶梯前 1 个月）。
// 固定天数偏移（原 shift(-3620)）在任意运行日都只有 118 整月，故按日历回退 9 年 11 个月；
// 目标月无对应日（如 31 日回退到 30 天的月）时取目标月最后一天（setDate(0)）。
// 先置 1 日再移位是为了避免 2/29 减 9 年落在非闰年时 setFullYear 中间态溢出污染月份。
// 全链路 UTC 口径（SEED_TODAY 解析与 toISOString 输出均为 UTC），避免负偏移时区下本地 getter/setter 跨日导致整月司龄退回 118。
function workStart9y11m(): string {
  const d = new Date(SEED_TODAY);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCFullYear(d.getUTCFullYear() - 9);
  d.setUTCMonth(d.getUTCMonth() - 11);
  d.setUTCDate(day);
  if (d.getUTCDate() !== day) d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

const DEPT_NAMES = [
  '总经办',
  '人力资源部',
  '财务部',
  '研发中心',
  '测试部',
  '产品部',
  '市场部',
  '销售部',
  '华东销售部',
  '华南销售部',
  '运营部',
  '行政部'
];
// 20261115-chenweihua：判定链以 if/else 或查表展开而非嵌套三元——eslint no-nested-ternary 门禁，取值与计划三元链一一对应。
function deptParentId(i: number): string {
  if (i === 0) return '0';
  if (i <= 7) return 'D1';
  if (i <= 9) return 'D8';
  return 'D4';
}
export const seedDepts: HrDept[] = DEPT_NAMES.map((name, i) => ({
  id: `D${i + 1}`,
  // 三层：D1 根；D2-D8 挂 D1；D9/D10 挂 D8（销售大区）；D11/D12 挂 D4
  parentId: deptParentId(i),
  name,
  // 20261119-chenweihua：空串占位，seedEmployees 生成后回填本部门首位成员真实姓名（见下）。
  leader: '',
  orderNum: i + 1,
  status: '0'
}));

const LEVELS: [string, HrJobLevel['sequence']][] = [
  ['P1', '专业'],
  ['P2', '专业'],
  ['P3', '专业'],
  ['P4', '专业'],
  ['P5', '专业'],
  ['M1', '管理'],
  ['M2', '管理'],
  ['M3', '管理'],
  ['T1', '技术'],
  ['T2', '技术'],
  ['T3', '技术'],
  ['O1', '操作']
];
export const seedLevels: HrJobLevel[] = LEVELS.map(([code, seq], i) => ({
  id: `L${i + 1}`,
  code,
  name: `${seq}${code}`,
  sequence: seq,
  salaryMin: 4000 + i * 2000,
  salaryMax: 8000 + i * 3000
}));

const POST_NAMES = [
  '总经理',
  '人事总监',
  'HR专员',
  '薪酬专员',
  '财务经理',
  '会计',
  '研发经理',
  '前端工程师',
  '后端工程师',
  '测试工程师',
  '产品经理',
  '市场经理',
  '市场专员',
  '销售总监',
  '大客户经理',
  '销售专员',
  '运营经理',
  '运营专员',
  '行政主管',
  '前台',
  '架构师',
  'DBA',
  '运维工程师',
  'UI设计师',
  '数据分析师',
  '采购专员',
  '法务专员',
  '客服专员',
  '培训专员',
  '招聘专员'
];
function postRequiredCerts(i: number): string[] {
  if (i === 5) return ['会计从业资格证'];
  if (i === 21) return ['数据库系统工程师'];
  return [];
}
export const seedPosts: HrPost[] = POST_NAMES.map((name, i) => ({
  id: `P${i + 1}`,
  code: `POST${String(i + 1).padStart(3, '0')}`,
  name,
  sort: i + 1,
  levelId: `L${(i % 12) + 1}`,
  requiredCertTypes: postRequiredCerts(i)
}));

const SURNAMES = ['张', '李', '王', '刘', '陈', '杨', '赵', '黄', '周', '吴'];
const GIVEN = [
  '伟',
  '芳',
  '娜',
  '敏',
  '静',
  '磊',
  '军',
  '洋',
  '勇',
  '艳',
  '杰',
  '涛',
  '明',
  '超',
  '秀英',
  '霞',
  '平',
  '刚',
  '桂英',
  '文'
];
function pad(n: number, w: number): string {
  return String(n).padStart(w, '0');
}

export const seedEmployees: HrEmployee[] = Array.from({ length: 200 }, (_, i) => {
  let status: HrEmployee['empStatus'] = 'retired';
  if (i < 150) status = 'regular';
  else if (i < 175) status = 'probation';
  else if (i < 195) status = 'left';
  const entry = status === 'probation' ? shift(-60 + (i % 30)) : yearsAgo(1 + (i % 12), `${pad((i % 12) + 1, 2)}-01`);
  return {
    id: `U${i + 1}`,
    employeeNo: `${entry.slice(0, 4)}${pad(i + 1, 4)}`,
    name: SURNAMES[i % 10] + GIVEN[i % 20],
    sex: (['1', '0', '2'] as const)[i % 3],
    deptId: `D${(i % 12) + 1}`,
    postId: `P${(i % 30) + 1}`,
    otherPostIds: i % 25 === 0 ? [`P${((i + 3) % 30) + 1}`] : [],
    levelId: `L${(i % 12) + 1}`,
    empStatus: status,
    entryDate: entry,
    formalDate: status === 'probation' ? '' : shift(-30),
    probationMonths: 3,
    phone: `138${pad(10000000 + i, 8)}`,
    email: `user${i + 1}@example.com`,
    idCard: `110101${1980 + (i % 20)}0101${pad(i, 3)}X`,
    bankCard: `6222020200${pad(i, 8)}`,
    education: ['本科', '硕士', '大专', '博士'][i % 4],
    address: `北京市朝阳区示例路${i + 1}号`,
    // i=0 构造今日生日边界；其余散布全年
    birthday: i === 0 ? `1990-${SEED_TODAY.slice(5)}` : `199${i % 10}-${pad((i % 12) + 1, 2)}-${pad((i % 28) + 1, 2)}`,
    // i=1 构造累计工作 9 年 11 个月（119 整月，年假阶梯 10 年边界前 1 个月，P1 用）
    workStartDate: i === 1 ? workStart9y11m() : yearsAgo(2 + (i % 20)),
    avatar: '',
    accountActive: status !== 'left' && status !== 'retired',
    leaveDate: status === 'left' ? shift(-10 - (i % 60)) : '',
    leaveReason: status === 'left' ? '个人发展' : ''
  };
});

// 20261119-chenweihua：部门负责人回填真实姓名——原「负责人N」占位与组织树「负责人」前缀叠字
// （读作「负责人 负责人1」，用户反馈）。deptId=D(i%12+1)，故 D(i+1) 的首位成员即 seedEmployees[i]（i<12 均在编）。
seedDepts.forEach((d, i) => {
  d.leader = seedEmployees[i].name;
});

export const seedHeadcounts: HrHeadcount[] = seedDepts.slice(1).flatMap((d, di) =>
  [0, 1].map(k => ({
    id: `HC${di * 2 + k + 1}`,
    deptId: d.id,
    postId: `P${((di * 2 + k) % 30) + 1}`,
    year: Number(SEED_TODAY.slice(0, 4)),
    count: 3 + ((di + k) % 5),
    reason: '年度编制'
  }))
);

export const seedContracts: HrContract[] = seedEmployees.slice(0, 195).map((e, i) => {
  // i=0：+30 天到期（预警边界命中）；i=1：+31 天（不命中）；i=2：已到期
  let end: string;
  if (i === 0) end = shift(30);
  else if (i === 1) end = shift(31);
  else if (i === 2) end = shift(-5);
  else end = shift(200 + i * 3);
  let status: HrContract['contractStatus'] = 'active';
  if (i === 2) status = 'expired';
  else if (i <= 1) status = 'expiring';
  return {
    id: `C${i + 1}`,
    status: 'effected',
    processInstanceId: '',
    approvedBy: 'HR',
    approvedTime: shift(-400),
    approvalComment: '',
    createBy: 'HR',
    createTime: shift(-400),
    userId: e.id,
    type: '劳动合同',
    signDate: shift(-400),
    startDate: e.entryDate,
    endDate: end,
    signTimes: (i % 2) + 1,
    parentId: '',
    contractStatus: i === 0 ? 'active' : status,
    attachments: []
  };
});

function docBase(id: string, status: HrOnboarding['status'] = 'draft') {
  return {
    id,
    status,
    processInstanceId: '',
    approvedBy: '',
    approvedTime: '',
    approvalComment: '',
    createBy: 'HR',
    createTime: shift(-7)
  };
}

export const seedOnboardings: HrOnboarding[] = Array.from({ length: 5 }, (_, i) => ({
  ...docBase(`OB${i + 1}`, i === 0 ? 'approved' : 'draft'),
  candidateId: '',
  name: `待入职${i + 1}`,
  phone: `139${pad(20000000 + i, 8)}`,
  deptId: `D${(i % 12) + 1}`,
  postId: `P${(i % 30) + 1}`,
  levelId: `L${(i % 12) + 1}`,
  plannedEntryDate: shift(7 + i),
  employeeNo: '',
  probationMonths: 3,
  salary: 8000 + i * 1000,
  checklist: [
    { item: 'IT 账号开通', done: false, owner: 'IT' },
    { item: '工位安排', done: false, owner: '行政' },
    { item: '门禁办理', done: false, owner: '行政' },
    { item: '导师指定', done: false, owner: '部门负责人' }
  ],
  attachments: []
}));

export const seedRegularizations: HrRegularization[] = seedEmployees
  .filter(e => e.empStatus === 'probation')
  .slice(0, 8)
  .map((e, i) => ({
    ...docBase(`RG${i + 1}`),
    userId: e.id,
    regularDate: shift(10 + i),
    newLevelId: e.levelId,
    newSalary: 0,
    summary: '',
    evaluation: ''
  }));

export const seedTransfers: HrTransfer[] = Array.from({ length: 3 }, (_, i) => {
  const e = seedEmployees[i + 10];
  return {
    ...docBase(`TR${i + 1}`),
    userId: e.id,
    types: ['dept', 'level'],
    before: { deptId: e.deptId, postId: e.postId, levelId: e.levelId, salary: 10000 },
    after: { deptId: `D${((i + 5) % 12) + 1}`, postId: e.postId, levelId: `L${(i % 12) + 1}`, salary: 12000 },
    effectDate: shift(14 + i),
    reason: '业务调整'
  };
});

export const seedOffboardings: HrOffboarding[] = Array.from({ length: 2 }, (_, i) => ({
  ...docBase(`OF${i + 1}`),
  userId: seedEmployees[150 + i].id,
  type: '主动辞职',
  lastWorkDate: shift(20 + i),
  reason: '个人发展',
  handover: [
    { item: '工作交接', owner: '直属上级', done: false },
    { item: '资产归还', owner: '行政', done: false },
    { item: '账号权限回收', owner: 'IT', done: false },
    { item: '财务借款结清', owner: '财务', done: false }
  ],
  settlementDays: 0,
  attachments: []
}));

export const seedRewardPunishments: HrRewardPunishment[] = Array.from({ length: 6 }, (_, i) => ({
  ...docBase(`RP${i + 1}`, 'effected'),
  userId: seedEmployees[i * 7].id,
  kind: i % 2 === 0 ? 'reward' : 'punishment',
  category: i % 2 === 0 ? '季度之星' : '警告',
  amount: i % 2 === 0 ? 2000 : 0,
  level: i % 2 === 0 ? '' : '二级',
  reason: i % 2 === 0 ? '业绩突出' : '违反考勤制度',
  effectDate: shift(-20 - i),
  attachments: []
}));

export const seedCertificates: HrCertificate[] = Array.from({ length: 12 }, (_, i) => ({
  id: `CT${i + 1}`,
  userId: seedEmployees[i * 3].id,
  type: (['会计从业资格证', '数据库系统工程师', 'PMP'] as const)[i % 3],
  certNo: `CERT${pad(i + 1, 6)}`,
  issuer: '示例发证机关',
  issueDate: yearsAgo(2),
  // i=0：+30 天到期预警边界
  expireDate: i === 0 ? shift(30) : shift(300 + i * 20),
  attachments: []
}));

export const seedTalents: HrTalent[] = Array.from({ length: 8 }, (_, i) => ({
  id: `TL${i + 1}`,
  name: i < 4 ? seedEmployees[i].name : `外部候选${i - 3}`,
  source: i < 4 ? 'internal' : 'candidate',
  userId: i < 4 ? seedEmployees[i].id : '',
  tags: ['高潜', '关键岗位'].slice(0, (i % 2) + 1),
  performance: i < 4 ? 'A' : '',
  potential: i < 4 ? '高' : '',
  follows: [{ time: shift(-3), text: '季度盘点跟进', by: 'HR' }]
}));

export const seedBlacklist: HrBlacklist[] = [
  {
    id: 'BL1',
    name: '失信示例',
    phone: '13700000000',
    reason: '严重违纪（演示数据）',
    createBy: 'HR',
    createTime: shift(-90),
    attachments: []
  }
];

export const seedChangeLogs: HrChangeLog[] = [
  ...seedEmployees.slice(0, 20).map((e, i) => ({
    id: `CL${i + 1}`,
    entity: 'employee',
    entityId: e.id,
    entityName: e.name,
    field: 'address',
    before: `旧地址${i}`,
    after: e.address,
    sourceDoc: '',
    operator: 'HR',
    time: shift(-i - 1)
  })),
  // 20261115-chenweihua：T9 携带裁决——预批合同补 status 留痕，抽屉审批时间线（R28 由留痕回放）
  // 才有内容；仅追加不改其他种子值。before='pending' 与 docTransition 送审→通过链一致，
  // time 取合同自身 approvedTime，entityName 沿用 applyDocAction 的 doc.id 口径。
  ...seedContracts.map((c, i) => ({
    id: `CL${i + 21}`,
    entity: 'doc',
    entityId: c.id,
    entityName: c.id,
    field: 'status',
    before: 'pending',
    after: 'approved',
    sourceDoc: '',
    operator: 'HR',
    time: c.approvedTime
  }))
];

export const seedEducations: HrEducation[] = seedEmployees.slice(0, 60).map((e, i) => ({
  id: `ED${i + 1}`,
  userId: e.id,
  school: `示例大学${(i % 8) + 1}`,
  major: '计算机科学',
  degree: e.education,
  startDate: yearsAgo(8),
  endDate: yearsAgo(4)
}));
export const seedWorkExps: HrWorkExp[] = seedEmployees.slice(0, 60).map((e, i) => ({
  id: `WE${i + 1}`,
  userId: e.id,
  company: `前雇主${(i % 6) + 1}`,
  position: '工程师',
  startDate: yearsAgo(4),
  endDate: yearsAgo(1),
  description: '负责示例业务'
}));
export const seedFamilies: HrFamily[] = seedEmployees.slice(0, 60).map((e, i) => ({
  id: `FM${i + 1}`,
  userId: e.id,
  name: `家属${i + 1}`,
  relation: i % 2 === 0 ? '配偶' : '父亲',
  phone: `136${pad(30000000 + i, 8)}`,
  workUnit: '示例单位'
}));
export const seedSalaryHistory: HrSalaryHistory[] = seedEmployees.slice(0, 150).flatMap((e, i) => [
  { id: `SH${i * 2 + 1}`, userId: e.id, effectDate: e.entryDate, salary: 8000 + (i % 10) * 500, sourceDoc: '入职定薪' },
  { id: `SH${i * 2 + 2}`, userId: e.id, effectDate: shift(-100), salary: 9000 + (i % 10) * 500, sourceDoc: '年度调薪' }
]);
