// 20261116-chenweihua：人事 P3 招聘绩效培训演示种子（临时层，后端落地即移除；薪资/成绩仅演示值）。
// 依赖：types/api/hr/talent、demo/seed（SEED_TODAY/员工/部门/岗位/黑名单/入职/人才库）、demo/logic（blacklistHit 纯函数）。被依赖：demo/store、demo/source。
// 约束：确定性生成（无 Math.random）；SEED_TODAY 复用 P0 本地日口径不重复定义；
// 边界相对 SEED_TODAY 与 P0 种子构造（RD5 超编 / CA1 黑名单命中 BL1 / PP2 权重合计 90 校验靶 /
// PP1 待校准任务 S 级 60% 超强制比例 10% / OFR4 accepted 与 P0 待入职单双投影），任何运行日可复现。
import type {
  HrCandidate,
  HrCourse,
  HrInterview,
  HrJobPosting,
  HrOffer,
  HrPerfIndicator,
  HrPerfPlan,
  HrPerfTask,
  HrRecruitDemand,
  HrTrainingEnrollment,
  HrTrainingPlan
} from '@/types/api/hr/talent';
import { blacklistHit } from './logic';
import { SEED_TODAY, seedBlacklist, seedDepts, seedEmployees, seedOnboardings, seedPosts, seedTalents } from './seed';

// 20261116-chenweihua：seed.ts 的 shift() 未导出且 P0 文件不得修改，按 seed-payroll 先例自建：
// SEED_TODAY 解析与 toISOString 输出均为 UTC，输入日确定则输出确定，不受运行时时区跨日影响。
function dayShift(days: number): string {
  const d = new Date(SEED_TODAY);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
function pad(n: number, w: number): string {
  return String(n).padStart(w, '0');
}
function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
const SEED_YEAR = Number(SEED_TODAY.slice(0, 4));
const PERIOD = `${SEED_YEAR}-Q${Math.floor((Number(SEED_TODAY.slice(5, 7)) - 1) / 3) + 1}`;
// 在职=试用+正式（离职/退休不参与绩效/培训抽样）；P0 种子前 175 人即 U1-U175。
const active = seedEmployees.filter(e => e.empStatus === 'regular' || e.empStatus === 'probation');
const CHANNELS = ['内推', '猎头', '招聘网站', '校园招聘'];

// 20261116-chenweihua：RD5 取 D4/P5（P0 编制 count=5）且需求 10 人——在职占用无论几何都必超编，
// overReason 必填边界不依赖运行日；其余需求选取编制余量内的 dept/post 组合，overReason 留空。
export const seedRecruitDemands: HrRecruitDemand[] = [
  {
    id: 'RD1',
    deptId: 'D5',
    postId: 'P7',
    headcount: 2,
    deadline: dayShift(45),
    reason: '业务扩张补充人手',
    overReason: '',
    status: 'recruiting',
    processInstanceId: '',
    createBy: 'HR',
    createTime: dayShift(-20)
  },
  {
    id: 'RD2',
    deptId: 'D4',
    postId: 'P6',
    headcount: 1,
    deadline: dayShift(30),
    reason: '离职补员',
    overReason: '',
    status: 'pending',
    processInstanceId: '',
    createBy: 'HR',
    createTime: dayShift(-18)
  },
  {
    id: 'RD3',
    deptId: 'D8',
    postId: 'P13',
    headcount: 3,
    deadline: dayShift(60),
    reason: '销售旺季扩编',
    overReason: '',
    status: 'draft',
    processInstanceId: '',
    createBy: 'HR',
    createTime: dayShift(-15)
  },
  {
    id: 'RD4',
    deptId: 'D2',
    postId: 'P1',
    headcount: 1,
    deadline: dayShift(-10),
    reason: '年度补员（已关闭）',
    overReason: '',
    status: 'closed',
    processInstanceId: '',
    createBy: 'HR',
    createTime: dayShift(-60)
  },
  {
    id: 'RD5',
    deptId: 'D4',
    postId: 'P5',
    headcount: 10,
    deadline: dayShift(40),
    reason: '新项目集中用人',
    overReason: '超编特批：新项目战略投入，经总经理办公会批准（演示）',
    status: 'pending',
    processInstanceId: '',
    createBy: 'HR',
    createTime: dayShift(-12)
  }
];

const POSTING_STATUS: HrJobPosting['status'][] = ['open', 'open', 'paused', 'closed', 'open'];
export const seedJobPostings: HrJobPosting[] = seedRecruitDemands.map((d, i) => {
  const post = seedPosts.find(p => p.id === d.postId)!;
  return {
    id: `JP${i + 1}`,
    demandId: d.id,
    title: post.name,
    jd: `负责${post.name}岗位职责范围内的日常工作（演示 JD）。`,
    requirements: '本科及以上学历，3 年以上相关经验（演示要求）。',
    salaryMin: 8000 + i * 1000,
    salaryMax: 12000 + i * 1000,
    location: '北京',
    channel: CHANNELS[i % 4],
    status: POSTING_STATUS[i]
  };
});

// 20261116-chenweihua：CA1 手机命中 P0 黑名单 BL1（blacklistHit 直接消费 P0 logic 纯函数，口径唯一）；
// CA2-CA4 沉淀 P0 人才库 TL5-TL7 并投影其姓名（外部候选1..3），避免同 talentId 双姓名；
// CA5 复用 P0 待入职单 OB1 的姓名/手机——P0 种子 candidateId 恒空且不得修改（只管增量），
// Offer 接受→入职投影在演示期以手机/姓名双投影表达（与 P2 PAYROLL_ENTRY_OVERRIDES 先例同口径），
// Task 6 acceptOffer 幂等接通后以 candidateId 真源为准。
export const seedCandidates: HrCandidate[] = Array.from({ length: 50 }, (_, i) => {
  let name = `候选${i + 1}`;
  let phone = `135${pad(40000000 + i, 8)}`;
  if (i === 0) {
    name = seedBlacklist[0].name;
    phone = seedBlacklist[0].phone;
  } else if (i >= 1 && i <= 3) {
    name = seedTalents[i + 3].name;
  } else if (i === 4) {
    name = seedOnboardings[0].name;
    phone = seedOnboardings[0].phone;
  }
  let tags: string[] = [];
  if (i % 3 === 0) tags = ['高潜'];
  else if (i % 3 === 1) tags = ['经验丰富'];
  return {
    id: `CA${i + 1}`,
    name,
    phone,
    email: `candidate${i + 1}@example.com`,
    channel: CHANNELS[i % 4],
    tags,
    resumeUrl: i % 2 === 0 ? `/demo/resume-ca${i + 1}.pdf` : '',
    blacklistHit: blacklistHit(phone, seedBlacklist) !== undefined,
    // CA2-CA4 沉淀到 P0 人才库外部候选 TL5-TL7（source=candidate，姓名一致投影），其余未沉淀；
    // CA5 受 OB1 姓名约束（待入职1 ≠ 外部候选4），演示期 talentId 留空——投影限制：
    // 双投影优先保入职链路姓名一致，Task 6 candidateId 真源接通后再沉淀人才库。
    talentId: i >= 1 && i <= 3 ? `TL${i + 4}` : '',
    createTime: dayShift(-30 + (i % 20))
  };
});

// 20261116-chenweihua：Offer 状态表前置供终面状态推导（OFR(i+1)→CA(i+2)）。OFR4 accepted（CA5）
// 即上方入职双投影；expired 单 expireDate 已过 SEED_TODAY（Task 6 过期门靶），其余有效期在未来。
const OFFER_STATUS: HrOffer['status'][] = [
  'draft',
  'pending',
  'sent',
  'accepted',
  'rejected',
  'expired',
  'sent',
  'rejected'
];

// 20261116-chenweihua：10 名候选人（CA2-CA11）× 轮次 1-3 = 30 场；终面状态由 Offer 状态推导
// （OFFER_STATUS[c] 即 CA(c+2) 的 Offer，c>=8 无 Offer）：sent/accepted/expired→passed（Offer 已发出
// 终面必已通过、不得 failed 或仍在排期）、rejected→failed（CA6/CA9 与其被拒 Offer 自洽）、
// draft/pending→done、无 Offer→scheduled 未来排期（无评分），四种状态齐全且轮次连续。
export const seedInterviews: HrInterview[] = (() => {
  const rows: HrInterview[] = [];
  for (let c = 0; c < 10; c += 1) {
    for (let r = 1; r <= 3; r += 1) {
      let status: HrInterview['status'] = 'passed';
      if (r === 3) {
        const offerStatus: HrOffer['status'] | undefined = OFFER_STATUS[c];
        if (offerStatus === undefined) status = 'scheduled';
        else if (offerStatus === 'rejected') status = 'failed';
        else if (offerStatus === 'draft' || offerStatus === 'pending') status = 'done';
      }
      const scheduled = status === 'scheduled';
      rows.push({
        id: `IV${rows.length + 1}`,
        candidateId: `CA${c + 2}`,
        postingId: `JP${(c % 5) + 1}`,
        round: r,
        interviewerId: `U${((c + r) % 10) + 1}`,
        time: `${scheduled ? dayShift(2 + c) : dayShift(-12 + c)} ${r === 1 ? '10' : '14'}:00:00`,
        location: r === 1 ? '线上面试' : '总部会议室',
        status,
        scores: scheduled
          ? []
          : [
              { dimension: '专业能力', score: 60 + ((c * 7 + r * 13) % 40) },
              { dimension: '沟通协作', score: 65 + ((c * 5 + r * 11) % 35) }
            ],
        comment: scheduled ? '' : '面试评价（演示）'
      });
    }
  }
  return rows;
})();

// 20261116-chenweihua：薪资取职位区间下限 +1000 保证落在区间内；状态表见上方 OFFER_STATUS。
export const seedOffers: HrOffer[] = OFFER_STATUS.map((status, i) => {
  const posting = seedJobPostings[i % 5];
  const demand = seedRecruitDemands.find(d => d.id === posting.demandId)!;
  const post = seedPosts.find(p => p.id === demand.postId)!;
  return {
    id: `OFR${i + 1}`,
    candidateId: `CA${i + 2}`,
    postingId: posting.id,
    postId: post.id,
    levelId: post.levelId,
    salary: posting.salaryMin + 1000,
    entryDate: dayShift(14 + i * 3),
    expireDate: status === 'expired' ? dayShift(-3) : dayShift(10 + i),
    status,
    processInstanceId: ''
  };
});

const INDICATOR_NAMES = [
  '业绩目标',
  '项目交付',
  '代码质量',
  '客户满意度',
  '团队协作',
  '创新能力',
  'OKR 关键结果',
  '成本控制',
  '人才培养',
  '流程规范',
  '安全合规',
  '服务态度'
];
const DATA_SOURCES: HrPerfIndicator['dataSource'][] = ['manual', 'system', 'okr'];
const SEQUENCES = ['管理', '专业', '技术', '操作'];
export const seedPerfIndicators: HrPerfIndicator[] = INDICATOR_NAMES.map((name, i) => ({
  id: `PI${i + 1}`,
  name,
  definition: `${name}的取数与评分口径说明（演示）。`,
  dataSource: DATA_SOURCES[i % 3],
  weightMin: 5 + (i % 2) * 5,
  weightMax: 60,
  sequence: SEQUENCES[i % 4]
}));

// 20261116-chenweihua：强制分布 S10/A20/B40/C20/D10 为需求定值（合计 100）；
// PP2 草稿权重合计 90 ≠ 100，是 Task 7 validateWeights 拒绝用例的校验靶，不得"顺手改齐"。
const GRADE_RATIOS = [
  { grade: 'S', ratio: 10 },
  { grade: 'A', ratio: 20 },
  { grade: 'B', ratio: 40 },
  { grade: 'C', ratio: 20 },
  { grade: 'D', ratio: 10 }
];
export const seedPerfPlans: HrPerfPlan[] = [
  {
    id: 'PP1',
    name: '季度 KPI 考核（演示）',
    cycle: 'quarter',
    scopeDeptIds: seedDepts.map(d => d.id),
    items: [
      { indicatorId: 'PI1', weight: 40 },
      { indicatorId: 'PI2', weight: 30 },
      { indicatorId: 'PI3', weight: 20 },
      { indicatorId: 'PI4', weight: 10 }
    ],
    gradeRatios: GRADE_RATIOS,
    status: 'active',
    processInstanceId: ''
  },
  {
    id: 'PP2',
    name: '月度考核草稿（权重校验靶）',
    cycle: 'month',
    scopeDeptIds: ['D4', 'D5'],
    items: [
      { indicatorId: 'PI1', weight: 40 },
      { indicatorId: 'PI2', weight: 30 },
      { indicatorId: 'PI3', weight: 20 }
    ],
    gradeRatios: GRADE_RATIOS,
    status: 'draft',
    processInstanceId: ''
  }
];

// 分数→等级口径（Task 2 logic-talent.gradeOf 已冻结，阈值完全一致）：S≥90/A≥80/B≥70/C≥60/D<60。
// gradeOf 以阈值 90/80/70/60 按序配对 gradeRatios 等级序列（S/A/B/C/D），末档兜底；
// 种子保留本地实现不 import 规则层（保持种子零逻辑依赖），对齐由 logic-talent.spec 交叉验证。
function gradeOfScore(score: number): string {
  if (score >= 90) return 'S';
  if (score >= 80) return 'A';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C';
  return 'D';
}
const TASK_STATUS: HrPerfTask['status'][] = ['pending', 'selfDone', 'calibrated', 'confirmed'];
const SCORE_OFFSETS = [0, -5, 5, 0];
// 20261116-chenweihua：前 10 人 managerDone 为校准靶——S 级 6 人占 60%，远超强制比例 10%
// （Task 8 distributionCheck 超限提示用例）；其余 30 人四种状态轮转，得分与等级口径自洽。
export const seedPerfTasks: HrPerfTask[] = Array.from({ length: 40 }, (_, i) => {
  const user = active[i];
  const plan = seedPerfPlans[0];
  let base = 55 + ((i * 7) % 45);
  if (i < 6) base = 92 + (i % 5);
  else if (i < 8) base = 82 + (i % 5);
  else if (i < 10) base = 72 + (i % 5);
  const items = plan.items.map((x, k) => {
    // 校准组各项同分保证加权和=整数分，等级断言无舍入歧义
    const score = i < 10 ? base : Math.min(100, Math.max(0, base + SCORE_OFFSETS[k]));
    return { indicatorId: x.indicatorId, target: 100, actual: score, score, weight: x.weight };
  });
  const weighted = round1(items.reduce((s, x) => s + (x.score * x.weight) / 100, 0));
  const status: HrPerfTask['status'] = i < 10 ? 'managerDone' : TASK_STATUS[(i - 10) % 4];
  const selfDone = status !== 'pending';
  const managerDone = status !== 'pending' && status !== 'selfDone';
  return {
    id: `PT${i + 1}`,
    planId: plan.id,
    userId: user.id,
    period: PERIOD,
    items,
    selfScore: selfDone ? Math.min(100, weighted + (i % 3)) : 0,
    managerScore: managerDone ? weighted : 0,
    grade: managerDone ? gradeOfScore(weighted) : '',
    status,
    okrRef: i % 3 === 0 ? `OKR-${user.id}-${PERIOD}` : ''
  };
});

const COURSE_NAMES = [
  '新员工入职培训',
  '信息安全意识',
  '项目管理实战',
  'Vue3 前端进阶',
  '绩效面谈技巧',
  '财务合规基础',
  '销售谈判技巧',
  '数据库运维',
  '领导力基础',
  '办公技能提升'
];
export const seedCourses: HrCourse[] = COURSE_NAMES.map((name, i) => ({
  id: `CO${i + 1}`,
  name,
  category: ['通用', '专业', '管理'][i % 3],
  lecturer: `讲师${i + 1}`,
  hours: 2 + (i % 4) * 2,
  credits: 1 + (i % 3),
  description: `${name}课程大纲与目标说明（演示）。`,
  attachments: i % 2 === 0 ? [{ name: `课件${i + 1}.pdf`, url: `/demo/course-co${i + 1}.pdf` }] : []
}));

export const seedTrainingPlans: HrTrainingPlan[] = [
  {
    id: 'TP1',
    name: `${SEED_YEAR} 年度培训计划（演示）`,
    year: SEED_YEAR,
    courseIds: ['CO1', 'CO2', 'CO3', 'CO4', 'CO5', 'CO6'],
    budget: 100000,
    scopeDeptIds: seedDepts.map(d => d.id),
    status: 'active',
    processInstanceId: ''
  },
  {
    id: 'TP2',
    name: `${SEED_YEAR} 专项培训计划草稿`,
    year: SEED_YEAR,
    courseIds: ['CO7', 'CO8', 'CO9', 'CO10'],
    budget: 50000,
    scopeDeptIds: ['D4', 'D5', 'D8'],
    status: 'draft',
    processInstanceId: ''
  }
];

// 20261116-chenweihua：20 人 × 3 门 = 60 条，同人课程 (i+2k)%6 互不重复（报名去重/名额用例基线）；
// completed 学分=课程学分且证书非空（Task 10 档案沉淀与 creditsSum 统计消费），非完成态学分 0。
const ENROLL_STATUS: HrTrainingEnrollment['status'][] = ['enrolled', 'attended', 'completed', 'cancelled'];
export const seedTrainingEnrollments: HrTrainingEnrollment[] = (() => {
  const rows: HrTrainingEnrollment[] = [];
  const plan = seedTrainingPlans[0];
  for (let i = 0; i < 20; i += 1) {
    for (let k = 0; k < 3; k += 1) {
      const j = i * 3 + k;
      const course = seedCourses.find(c => c.id === plan.courseIds[(i + k * 2) % 6])!;
      const status = ENROLL_STATUS[j % 4];
      const completed = status === 'completed';
      rows.push({
        id: `TE${j + 1}`,
        planId: plan.id,
        courseId: course.id,
        userId: active[i].id,
        status,
        score: completed ? 60 + ((i * 7 + k * 13) % 40) : 0,
        credits: completed ? course.credits : 0,
        certificate: completed ? [{ name: '结业证书.pdf', url: `/demo/cert-te${j + 1}.pdf` }] : []
      });
    }
  }
  return rows;
})();
