/**
 * 20261225-chenweihua：W16 保证协同核心演示内存库（reactive）。
 * 覆盖：保证地图（三道防线覆盖矩阵）、年度保证计划、依赖与利用评估、外部审计协同、保证缺口分析。
 * 演示态新增 / 审批发布 / 评估结论 / 补充计划等操作实时改写本内存库，resetAssuranceCoreDemo() 复位。
 * 口径：覆盖矩阵按风险领域 × 三道防线展开；可信度五维打分；缺口按风险等级与建议责任部门归集。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';

// ---------------- 类型定义 ----------------

export type MapLine = 'FIRST' | 'SECOND' | 'THIRD';
export type MapStatus = 'COVERED' | 'PARTIAL' | 'MISSING';

export interface MapCell {
  status: MapStatus;
  dept: string;
  frequency: string;
  lastCheck: string;
  note: string;
}

export interface MapDomain {
  id: string;
  name: string;
  ownerOrg: string;
  cells: Record<MapLine, MapCell>;
}

export type PlanStatus = 'DRAFT' | 'APPROVED' | 'PUBLISHED' | 'DONE' | 'VOID';

export interface AssurancePlan {
  id: string;
  code: string;
  title: string;
  leadDept: string;
  year: number;
  org: string;
  startDate: string;
  endDate: string;
  status: PlanStatus;
  scope: string;
  items: number;
  budget: number;
  owner: string;
  updatedAt: string;
}

export type RelianceConclusion = 'RELIABLE' | 'PARTIAL' | 'UNRELIABLE';

export interface RelianceScores {
  independence: number;
  competence: number;
  objectivity: number;
  relevance: number;
  timeliness: number;
}

export interface RelianceAdopt {
  id: string;
  scenario: string;
  adoptedBy: string;
  adoptedAt: string;
  remark: string;
}

export interface RelianceItem {
  id: string;
  code: string;
  sourceParty: string;
  sourceType: 'EXTERNAL_AUDIT' | 'RELATED_DEPT' | 'REGULATOR' | 'THIRD_PARTY';
  matter: string;
  scores: RelianceScores;
  credibilityScore: number;
  conclusion: RelianceConclusion;
  conclusionText: string;
  adopted: RelianceAdopt[];
  evaluator: string;
  evaluatedAt: string;
}

export type ExternalStatus = 'ENGAGED' | 'REPORTED' | 'ARCHIVED';

export interface MaterialDemand {
  id: string;
  name: string;
  status: 'SUBMITTED' | 'PENDING' | 'OVERDUE';
  deadline: string;
}

export interface ExternalMeeting {
  id: string;
  date: string;
  topic: string;
  attendees: string;
  note: string;
}

export interface ExternalQuestion {
  id: string;
  topic: string;
  progress: number;
  deadline: string;
  status: 'ONGOING' | 'REPLIED' | 'CLOSED';
}

export interface ExternalFirm {
  id: string;
  code: string;
  name: string;
  period: string;
  contact: string;
  contactPhone: string;
  status: ExternalStatus;
  scope: string;
  reportDate: string;
  demands: MaterialDemand[];
  meetings: ExternalMeeting[];
  questions: ExternalQuestion[];
}

export type GapLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type GapStatus = 'OPEN' | 'PLANNED' | 'CLOSED';

export interface GapItem {
  id: string;
  code: string;
  domain: string;
  existingCoverage: string;
  gapDesc: string;
  riskLevel: GapLevel;
  suggestDept: string;
  status: GapStatus;
  source: string;
  relatedIssue: string;
  owner: string;
  updatedAt: string;
}

// ---------------- 种子数据 ----------------

const mapDomainsSeed: MapDomain[] = [
  {
    id: 'map-01',
    name: '采购与招标',
    ownerOrg: '供应链中心',
    cells: {
      FIRST: {
        status: 'COVERED',
        dept: '采购管理部',
        frequency: '月度复核',
        lastCheck: '2026-12-10',
        note: '招标流程与供应商准入由业务条线按月复核'
      },
      SECOND: {
        status: 'PARTIAL',
        dept: '风控合规部',
        frequency: '季度抽查',
        lastCheck: '2026-11-22',
        note: '单一来源采购合规抽查尚未覆盖全部标段'
      },
      THIRD: {
        status: 'COVERED',
        dept: '审计部',
        frequency: '年度专项',
        lastCheck: '2026-10-18',
        note: '2026 年度采购与招标专项审计已完成'
      }
    }
  },
  {
    id: 'map-02',
    name: '销售与收款',
    ownerOrg: '营销中心',
    cells: {
      FIRST: {
        status: 'COVERED',
        dept: '营销中心',
        frequency: '月度对账',
        lastCheck: '2026-12-15',
        note: '客户信用与回款台账按月核对'
      },
      SECOND: {
        status: 'COVERED',
        dept: '风控合规部',
        frequency: '季度评估',
        lastCheck: '2026-12-02',
        note: '应收账款账龄与坏账风险按季度评估'
      },
      THIRD: {
        status: 'PARTIAL',
        dept: '审计部',
        frequency: '年度抽查',
        lastCheck: '2026-09-30',
        note: '区域经销商费用抽查覆盖面不足'
      }
    }
  },
  {
    id: 'map-03',
    name: '资金与银行账户',
    ownerOrg: '财务管理中心',
    cells: {
      FIRST: {
        status: 'COVERED',
        dept: '财务管理中心',
        frequency: '每日监控',
        lastCheck: '2026-12-24',
        note: '账户余额与大额支付每日监控'
      },
      SECOND: {
        status: 'PARTIAL',
        dept: '风控合规部',
        frequency: '季度检查',
        lastCheck: '2026-11-15',
        note: '票据与担保业务合规检查尚未完全覆盖'
      },
      THIRD: {
        status: 'COVERED',
        dept: '审计部',
        frequency: '年度专项',
        lastCheck: '2026-11-08',
        note: '资金管理专项审计覆盖本部及重点子企业'
      }
    }
  },
  {
    id: 'map-04',
    name: '对外投资',
    ownerOrg: '投资发展部',
    cells: {
      FIRST: {
        status: 'PARTIAL',
        dept: '投资发展部',
        frequency: '季度跟踪',
        lastCheck: '2026-12-05',
        note: '部分被投企业季度经营数据回流不及时'
      },
      SECOND: {
        status: 'COVERED',
        dept: '风控合规部',
        frequency: '季度评估',
        lastCheck: '2026-11-28',
        note: '投资风险与投后退出按季度复评'
      },
      THIRD: { status: 'MISSING', dept: '审计部', frequency: '—', lastCheck: '—', note: '近三年未安排对外投资专项审计' }
    }
  },
  {
    id: 'map-05',
    name: '信息系统与数据',
    ownerOrg: '信息技术部',
    cells: {
      FIRST: {
        status: 'COVERED',
        dept: '信息技术部',
        frequency: '月度复核',
        lastCheck: '2026-12-18',
        note: '账号权限与系统变更按月复核'
      },
      SECOND: {
        status: 'PARTIAL',
        dept: '风控合规部',
        frequency: '半年度',
        lastCheck: '2026-10-30',
        note: '数据分级与出境合规复核尚未完成全量覆盖'
      },
      THIRD: {
        status: 'PARTIAL',
        dept: '审计部',
        frequency: '年度抽查',
        lastCheck: '2026-09-25',
        note: 'IT 一般控制抽查仅覆盖核心业务系统'
      }
    }
  },
  {
    id: 'map-06',
    name: '工程与在建项目',
    ownerOrg: '工程管理部',
    cells: {
      FIRST: {
        status: 'PARTIAL',
        dept: '工程管理部',
        frequency: '节点检查',
        lastCheck: '2026-12-08',
        note: '进度与质量节点检查按项目推进'
      },
      SECOND: {
        status: 'MISSING',
        dept: '风控合规部',
        frequency: '—',
        lastCheck: '—',
        note: '工程分包与签证合规尚未建立常态化检查'
      },
      THIRD: {
        status: 'COVERED',
        dept: '审计部',
        frequency: '年度专项',
        lastCheck: '2026-11-20',
        note: '在建项目结算与变更审计已开展'
      }
    }
  },
  {
    id: 'map-07',
    name: '人力资源与薪酬',
    ownerOrg: '人力资源部',
    cells: {
      FIRST: {
        status: 'COVERED',
        dept: '人力资源部',
        frequency: '季度复核',
        lastCheck: '2026-11-30',
        note: '编制、任免与薪酬台账按季度复核'
      },
      SECOND: {
        status: 'PARTIAL',
        dept: '风控合规部',
        frequency: '半年度',
        lastCheck: '2026-10-15',
        note: '用工与竞业限制合规复核覆盖不全'
      },
      THIRD: { status: 'MISSING', dept: '审计部', frequency: '—', lastCheck: '—', note: '薪酬与考核专项审计尚未排期' }
    }
  },
  {
    id: 'map-08',
    name: '合规与法务',
    ownerOrg: '风控合规部',
    cells: {
      FIRST: {
        status: 'COVERED',
        dept: '风控合规部',
        frequency: '月度审查',
        lastCheck: '2026-12-22',
        note: '合同与重大决策合规审查按月办理'
      },
      SECOND: {
        status: 'COVERED',
        dept: '风控合规部',
        frequency: '季度评估',
        lastCheck: '2026-12-10',
        note: '合规义务与监管要求按季度评估'
      },
      THIRD: {
        status: 'PARTIAL',
        dept: '审计部',
        frequency: '年度抽查',
        lastCheck: '2026-09-18',
        note: '合规事项延伸审计覆盖有限'
      }
    }
  }
];

const planSeed: AssurancePlan[] = [
  {
    id: 'pl-01',
    code: 'AP-2026-01',
    title: '采购与招标管理专项审计',
    leadDept: '审计部',
    year: 2026,
    org: '集团本部',
    startDate: '2026-03-01',
    endDate: '2026-05-31',
    status: 'DONE',
    scope: '本部及二级单位采购招标流程、供应商准入与合同履约',
    items: 14,
    budget: 86.0,
    owner: '梁淑芬',
    updatedAt: '2026-05-31 16:00'
  },
  {
    id: 'pl-02',
    code: 'AP-2026-02',
    title: '资金管理与银行账户专项检查',
    leadDept: '审计部',
    year: 2026,
    org: '财务管理中心',
    startDate: '2026-04-01',
    endDate: '2026-06-30',
    status: 'DONE',
    scope: '账户开立、大额支付、票据与担保业务',
    items: 11,
    budget: 64.5,
    owner: '黄国强',
    updatedAt: '2026-06-28 11:20'
  },
  {
    id: 'pl-03',
    code: 'AP-2026-03',
    title: '应收账款与渠道费用专项审计',
    leadDept: '审计二组',
    year: 2026,
    org: '营销中心',
    startDate: '2026-06-01',
    endDate: '2026-08-31',
    status: 'PUBLISHED',
    scope: '账龄管理、坏账认定、渠道返利与市场推广费分摊',
    items: 12,
    budget: 72.0,
    owner: '孙丽华',
    updatedAt: '2026-08-20 09:40'
  },
  {
    id: 'pl-04',
    code: 'AP-2026-04',
    title: '对外投资与投后管理专项审计',
    leadDept: '审计一组',
    year: 2026,
    org: '投资发展部',
    startDate: '2026-07-01',
    endDate: '2026-09-30',
    status: 'APPROVED',
    scope: '股权投资决策、信息回流、投后评估与退出安排',
    items: 9,
    budget: 95.8,
    owner: '周子昂',
    updatedAt: '2026-09-12 14:30'
  },
  {
    id: 'pl-05',
    code: 'AP-2026-05',
    title: '信息系统一般控制专项检查',
    leadDept: '信息技术部',
    year: 2026,
    org: '信息技术部',
    startDate: '2026-08-01',
    endDate: '2026-10-31',
    status: 'APPROVED',
    scope: '账号权限、变更管理、日志与数据备份控制',
    items: 10,
    budget: 58.2,
    owner: '冯远鹏',
    updatedAt: '2026-10-08 10:15'
  },
  {
    id: 'pl-06',
    code: 'AP-2026-06',
    title: '在建项目结算与变更审计',
    leadDept: '审计部',
    year: 2026,
    org: '工程管理部',
    startDate: '2026-09-01',
    endDate: '2026-12-15',
    status: 'PUBLISHED',
    scope: '工程进度款、签证变更、分包与结算依据',
    items: 13,
    budget: 120.0,
    owner: '赵德柱',
    updatedAt: '2026-12-10 15:45'
  },
  {
    id: 'pl-07',
    code: 'AP-2026-07',
    title: '用工与薪酬合规联合督查',
    leadDept: '人力资源部',
    year: 2026,
    org: '人力资源部',
    startDate: '2026-10-01',
    endDate: '2026-12-31',
    status: 'DRAFT',
    scope: '编制用工、竞业限制、薪酬发放与考核兑现',
    items: 8,
    budget: 42.6,
    owner: '林秀兰',
    updatedAt: '2026-12-18 17:05'
  },
  {
    id: 'pl-08',
    code: 'AP-2026-08',
    title: '子企业内部控制评价复核',
    leadDept: '内控评价组',
    year: 2026,
    org: '华南区域事业部',
    startDate: '2026-05-01',
    endDate: '2026-11-30',
    status: 'PUBLISHED',
    scope: '关键控制设计与运行有效性、缺陷整改跟踪',
    items: 18,
    budget: 150.0,
    owner: '陈志远',
    updatedAt: '2026-11-26 13:50'
  },
  {
    id: 'pl-09',
    code: 'AP-2026-09',
    title: '内控评价整改回头看检查',
    leadDept: '审计三组',
    year: 2026,
    org: '集团本部',
    startDate: '2026-11-01',
    endDate: '2027-01-31',
    status: 'DRAFT',
    scope: '既往内控缺陷整改证据复核与销号验证',
    items: 7,
    budget: 36.0,
    owner: '梁淑芬',
    updatedAt: '2026-12-20 09:25'
  },
  {
    id: 'pl-10',
    code: 'AP-2027-01',
    title: '2027 年度监督检查计划预审',
    leadDept: '审计部',
    year: 2027,
    org: '集团本部',
    startDate: '2027-01-05',
    endDate: '2027-02-28',
    status: 'DRAFT',
    scope: '三道防线协同事项盘点与下年度监督资源安排',
    items: 6,
    budget: 28.4,
    owner: '陈志远',
    updatedAt: '2026-12-24 10:00'
  }
];

const relianceSeed: RelianceItem[] = [
  {
    id: 'rl-01',
    code: 'REL-2026-01',
    sourceParty: '外部会计师事务所（立信）',
    sourceType: 'EXTERNAL_AUDIT',
    matter: '2025 年度财务报表审计工作底稿及关键事项说明',
    scores: { independence: 92, competence: 88, objectivity: 90, relevance: 85, timeliness: 86 },
    credibilityScore: 88,
    conclusion: 'RELIABLE',
    conclusionText: '独立性与专业胜任能力充分，相关结论可作为风险评估与控制测试的参考依据。',
    adopted: [
      {
        id: 'ad-01',
        scenario: '资金管理控制测试样本选取',
        adoptedBy: '审计二组',
        adoptedAt: '2026-10-12 10:30',
        remark: '参考其函证结果确定往来款重点样本'
      }
    ],
    evaluator: '审计一组',
    evaluatedAt: '2026-10-08 14:20'
  },
  {
    id: 'rl-02',
    code: 'REL-2026-02',
    sourceParty: '财务管理中心',
    sourceType: 'RELATED_DEPT',
    matter: '银行对账差异调节表与未达账项明细',
    scores: { independence: 70, competence: 82, objectivity: 68, relevance: 80, timeliness: 74 },
    credibilityScore: 75,
    conclusion: 'PARTIAL',
    conclusionText: '编制岗位未与复核分离，客观性受限，仅可作为线索参考，关键科目需独立核查。',
    adopted: [
      {
        id: 'ad-02',
        scenario: '资金风险线索归集',
        adoptedBy: '审计二组',
        adoptedAt: '2026-11-02 09:10',
        remark: '未达账项作为重点核查线索'
      }
    ],
    evaluator: '审计二组',
    evaluatedAt: '2026-10-28 16:40'
  },
  {
    id: 'rl-03',
    code: 'REL-2026-03',
    sourceParty: '风控合规部',
    sourceType: 'RELATED_DEPT',
    matter: '2026 年度合规义务清单与监管检查整改台账',
    scores: { independence: 76, competence: 85, objectivity: 78, relevance: 88, timeliness: 82 },
    credibilityScore: 82,
    conclusion: 'RELIABLE',
    conclusionText: '合规义务归集完整，与本次审计覆盖领域高度相关，可作为合规控制评价输入。',
    adopted: [],
    evaluator: '合规检查组',
    evaluatedAt: '2026-11-15 11:00'
  },
  {
    id: 'rl-04',
    code: 'REL-2026-04',
    sourceParty: '上级巡视组',
    sourceType: 'REGULATOR',
    matter: '巡视反馈意见及移交问题线索底稿',
    scores: { independence: 95, competence: 90, objectivity: 93, relevance: 86, timeliness: 80 },
    credibilityScore: 89,
    conclusion: 'RELIABLE',
    conclusionText: '巡视线索独立性强、事实基本清楚，相关事项纳入问题一本账统一跟踪。',
    adopted: [
      {
        id: 'ad-03',
        scenario: '问题台账线索移送对接',
        adoptedBy: '审计三组',
        adoptedAt: '2026-11-20 15:00',
        remark: '移交 3 条线索纳入整改跟踪'
      }
    ],
    evaluator: '审计部',
    evaluatedAt: '2026-11-18 10:30'
  },
  {
    id: 'rl-05',
    code: 'REL-2026-05',
    sourceParty: '信息技术部',
    sourceType: 'RELATED_DEPT',
    matter: '系统账号权限复核报告与离职账号清理清单',
    scores: { independence: 72, competence: 80, objectivity: 70, relevance: 84, timeliness: 86 },
    credibilityScore: 78,
    conclusion: 'PARTIAL',
    conclusionText: '复核由系统使用部门自办，独立性不足；账号清理结果可参考，权限有效性需抽样验证。',
    adopted: [],
    evaluator: '审计三组',
    evaluatedAt: '2026-12-02 09:50'
  },
  {
    id: 'rl-06',
    code: 'REL-2026-06',
    sourceParty: '第三方征信咨询机构',
    sourceType: 'THIRD_PARTY',
    matter: '主要客户信用与涉诉情况专项调查报告',
    scores: { independence: 80, competence: 72, objectivity: 76, relevance: 70, timeliness: 64 },
    credibilityScore: 72,
    conclusion: 'PARTIAL',
    conclusionText: '数据时点偏旧且部分来源不可核验，仅作为客户信用风险辅助参考，需与账面账龄交叉核对。',
    adopted: [],
    evaluator: '审计二组',
    evaluatedAt: '2026-12-08 14:10'
  },
  {
    id: 'rl-07',
    code: 'REL-2026-07',
    sourceParty: '外部会计师事务所（天健）',
    sourceType: 'EXTERNAL_AUDIT',
    matter: '内部控制审计识别的控制缺陷清单',
    scores: { independence: 90, competence: 86, objectivity: 88, relevance: 82, timeliness: 78 },
    credibilityScore: 85,
    conclusion: 'RELIABLE',
    conclusionText: '缺陷分类与测试程序可追溯，可作为内控评价缺陷认定的对照依据。',
    adopted: [
      {
        id: 'ad-04',
        scenario: '内控缺陷认定对照',
        adoptedBy: '内控评价组',
        adoptedAt: '2026-11-30 10:20',
        remark: '与本企业缺陷台账逐项比对'
      }
    ],
    evaluator: '内控评价组',
    evaluatedAt: '2026-11-25 16:00'
  },
  {
    id: 'rl-08',
    code: 'REL-2026-08',
    sourceParty: '投资发展部',
    sourceType: 'RELATED_DEPT',
    matter: '被投企业季度经营数据回流汇总表',
    scores: { independence: 68, competence: 74, objectivity: 66, relevance: 72, timeliness: 58 },
    credibilityScore: 66,
    conclusion: 'UNRELIABLE',
    conclusionText: '数据存在缺项且未经核验，不能作为投后风险判断依据，需取得被投企业原始报表。',
    adopted: [],
    evaluator: '审计一组',
    evaluatedAt: '2026-12-12 11:40'
  },
  {
    id: 'rl-09',
    code: 'REL-2026-09',
    sourceParty: '集团纪检监察组',
    sourceType: 'REGULATOR',
    matter: '信访举报核查情况与廉洁风险提示',
    scores: { independence: 93, competence: 84, objectivity: 91, relevance: 76, timeliness: 82 },
    credibilityScore: 85,
    conclusion: 'PARTIAL',
    conclusionText: '涉及个人隐私与未结核查事项，仅可在授权范围内参考廉洁风险线索，不对外披露。',
    adopted: [],
    evaluator: '审计部',
    evaluatedAt: '2026-12-16 15:30'
  },
  {
    id: 'rl-10',
    code: 'REL-2026-10',
    sourceParty: '供应链中心',
    sourceType: 'RELATED_DEPT',
    matter: '供应商年度绩效评价与准入复评记录',
    scores: { independence: 74, competence: 78, objectivity: 72, relevance: 80, timeliness: 76 },
    credibilityScore: 76,
    conclusion: 'PARTIAL',
    conclusionText: '评价维度偏重价格与交期，质量与合规维度覆盖不足，可作为采购控制测试的辅助材料。',
    adopted: [],
    evaluator: '审计一组',
    evaluatedAt: '2026-12-20 09:05'
  }
];

const externalSeed: ExternalFirm[] = [
  {
    id: 'ex-01',
    code: 'EXT-2026-01',
    name: '立信会计师事务所（特殊普通合伙）',
    period: '2025 年度',
    contact: '沈国栋',
    contactPhone: '021-6882-1204',
    status: 'REPORTED',
    scope: '集团本部及合并范围财务报表审计',
    reportDate: '2026-04-22',
    demands: [
      { id: 'dm-01', name: '2025 年度总账与明细账电子数据', status: 'SUBMITTED', deadline: '2026-02-15' },
      { id: 'dm-02', name: '银行账户清单与函证配合说明', status: 'SUBMITTED', deadline: '2026-02-20' },
      { id: 'dm-03', name: '重大合同与担保事项清单', status: 'PENDING', deadline: '2026-03-05' }
    ],
    meetings: [
      {
        id: 'mt-01',
        date: '2026-01-18 14:00',
        topic: '审计计划与重点风险领域沟通',
        attendees: '审计部、财务管理中心、立信项目组',
        note: '确定收入确认与存货监盘为重点领域'
      },
      {
        id: 'mt-02',
        date: '2026-03-12 10:30',
        topic: '审计中发现事项初步沟通',
        attendees: '审计部、财务管理中心、立信项目组',
        note: '就往来款函证差异交换意见'
      }
    ],
    questions: [
      { id: 'q-01', topic: '年末未达账项完整性说明', progress: 100, deadline: '2026-03-28', status: 'CLOSED' },
      { id: 'q-02', topic: '关联交易定价依据补充材料', progress: 80, deadline: '2026-04-10', status: 'REPLIED' }
    ]
  },
  {
    id: 'ex-02',
    code: 'EXT-2026-02',
    name: '天健会计师事务所（特殊普通合伙）',
    period: '2026 中期',
    contact: '许文婷',
    contactPhone: '0571-8857-1132',
    status: 'ENGAGED',
    scope: '内部控制审计与专项鉴证',
    reportDate: '—',
    demands: [
      { id: 'dm-04', name: '关键控制清单与控制测试底稿', status: 'SUBMITTED', deadline: '2026-09-30' },
      { id: 'dm-05', name: '缺陷整改台账与验收材料', status: 'PENDING', deadline: '2026-10-18' }
    ],
    meetings: [
      {
        id: 'mt-03',
        date: '2026-09-20 15:00',
        topic: '内控审计范围与抽样方案沟通',
        attendees: '内控评价组、审计部、天健项目组',
        note: '确定采购、资金、投资三个循环'
      }
    ],
    questions: [
      { id: 'q-03', topic: 'IT 一般控制缺陷佐证材料', progress: 45, deadline: '2026-10-25', status: 'ONGOING' }
    ]
  },
  {
    id: 'ex-03',
    code: 'EXT-2026-03',
    name: '华证会计师事务所（普通合伙）',
    period: '2025 年度',
    contact: '罗建军',
    contactPhone: '010-6621-8875',
    status: 'ARCHIVED',
    scope: '下属子企业专项财务审计',
    reportDate: '2025-12-16',
    demands: [
      { id: 'dm-06', name: '子企业近三年财务报表', status: 'SUBMITTED', deadline: '2025-10-20' },
      { id: 'dm-07', name: '子企业往来款明细', status: 'SUBMITTED', deadline: '2025-11-02' }
    ],
    meetings: [
      {
        id: 'mt-04',
        date: '2025-10-08 09:30',
        topic: '进场会谈与资料清单确认',
        attendees: '审计部、子企业财务、华证项目组',
        note: '明确审计范围与配合人员'
      }
    ],
    questions: [
      { id: 'q-04', topic: '子企业费用列支依据核查', progress: 100, deadline: '2025-12-05', status: 'CLOSED' }
    ]
  },
  {
    id: 'ex-04',
    code: 'EXT-2026-04',
    name: '普华永道中天会计师事务所',
    period: '2026 年度',
    contact: '郑凯文',
    contactPhone: '021-2323-8888',
    status: 'ENGAGED',
    scope: '合并报表审计与关联交易鉴证',
    reportDate: '—',
    demands: [
      { id: 'dm-08', name: '集团合并抵销分录底稿', status: 'PENDING', deadline: '2026-11-10' },
      { id: 'dm-09', name: '关联方清单与交易明细', status: 'SUBMITTED', deadline: '2026-11-05' },
      { id: 'dm-10', name: '子企业经营层述职报告', status: 'OVERDUE', deadline: '2026-10-28' }
    ],
    meetings: [
      {
        id: 'mt-05',
        date: '2026-10-12 14:30',
        topic: '2026 年度审计启动会',
        attendees: '审计部、财务管理中心、普华永道项目组',
        note: '讨论会计政策与重大估计事项'
      },
      {
        id: 'mt-06',
        date: '2026-12-05 10:00',
        topic: '年末盘点与函证安排',
        attendees: '财务管理中心、普华永道项目组',
        note: '确定存货与往来款函证样本'
      }
    ],
    questions: [
      { id: 'q-05', topic: '子企业述职报告补充提交', progress: 20, deadline: '2026-12-25', status: 'ONGOING' }
    ]
  },
  {
    id: 'ex-05',
    code: 'EXT-2026-05',
    name: '中汇会计师事务所（特殊普通合伙）',
    period: '2026 中期',
    contact: '高翔',
    contactPhone: '0571-8763-1290',
    status: 'REPORTED',
    scope: '工程结算专项鉴证',
    reportDate: '2026-09-30',
    demands: [
      { id: 'dm-11', name: '在建项目结算书与变更签证', status: 'SUBMITTED', deadline: '2026-07-15' },
      { id: 'dm-12', name: '分包合同与验收记录', status: 'SUBMITTED', deadline: '2026-07-22' }
    ],
    meetings: [
      {
        id: 'mt-07',
        date: '2026-07-06 11:00',
        topic: '结算鉴证资料对接',
        attendees: '工程管理部、审计部、中汇项目组',
        note: '确认四个在建项目鉴证范围'
      }
    ],
    questions: [{ id: 'q-06', topic: '签证变更依据补充', progress: 100, deadline: '2026-09-18', status: 'CLOSED' }]
  },
  {
    id: 'ex-06',
    code: 'EXT-2026-06',
    name: '中兴华会计师事务所（特殊普通合伙）',
    period: '2025 年度',
    contact: '唐丽华',
    contactPhone: '010-5809-2216',
    status: 'ARCHIVED',
    scope: '薪酬发放专项核查',
    reportDate: '2025-11-28',
    demands: [{ id: 'dm-13', name: '薪酬发放台账与考核兑现记录', status: 'SUBMITTED', deadline: '2025-09-30' }],
    meetings: [
      {
        id: 'mt-08',
        date: '2025-09-16 10:00',
        topic: '薪酬核查范围确认',
        attendees: '人力资源部、中兴华项目组',
        note: '明确高管与关键岗位核查口径'
      }
    ],
    questions: []
  },
  {
    id: 'ex-07',
    code: 'EXT-2026-07',
    name: '利安达会计师事务所（特殊普通合伙）',
    period: '2026 年度',
    contact: '何俊杰',
    contactPhone: '010-8520-1188',
    status: 'ENGAGED',
    scope: '境外子企业财务审计',
    reportDate: '—',
    demands: [
      { id: 'dm-14', name: '境外子企业会计政策说明', status: 'PENDING', deadline: '2026-12-15' },
      { id: 'dm-15', name: '外汇与税务合规资料', status: 'PENDING', deadline: '2026-12-20' }
    ],
    meetings: [
      {
        id: 'mt-09',
        date: '2026-11-22 15:30',
        topic: '境外审计时差与沟通机制',
        attendees: '审计部、境外子企业财务、利安达项目组',
        note: '确定季度沟通例会节奏'
      }
    ],
    questions: [{ id: 'q-07', topic: '外币折算口径确认', progress: 35, deadline: '2026-12-28', status: 'ONGOING' }]
  },
  {
    id: 'ex-08',
    code: 'EXT-2026-08',
    name: '大信会计师事务所（特殊普通合伙）',
    period: '2026 中期',
    contact: '曹阳',
    contactPhone: '010-8227-3388',
    status: 'REPORTED',
    scope: '营销中心费用专项审计',
    reportDate: '2026-08-20',
    demands: [
      { id: 'dm-16', name: '渠道返利与推广费合同台账', status: 'SUBMITTED', deadline: '2026-06-10' },
      { id: 'dm-17', name: '费用报销凭证与验收材料', status: 'SUBMITTED', deadline: '2026-06-18' }
    ],
    meetings: [
      {
        id: 'mt-10',
        date: '2026-05-25 14:00',
        topic: '费用审计抽样与资料对接',
        attendees: '营销中心、审计部、大信项目组',
        note: '确定重点区域与费用类型'
      }
    ],
    questions: [
      { id: 'q-08', topic: '部分推广费验收依据补充', progress: 100, deadline: '2026-08-05', status: 'CLOSED' }
    ]
  },
  {
    id: 'ex-09',
    code: 'EXT-2026-09',
    name: '公证天业会计师事务所（特殊普通合伙）',
    period: '2025 年度',
    contact: '顾晓峰',
    contactPhone: '0510-8117-6600',
    status: 'ARCHIVED',
    scope: '子企业负责人经济责任审计',
    reportDate: '2026-03-10',
    demands: [{ id: 'dm-18', name: '任期内重大决策与财务指标', status: 'SUBMITTED', deadline: '2026-01-20' }],
    meetings: [
      {
        id: 'mt-11',
        date: '2026-01-06 09:30',
        topic: '经责审计进点会谈',
        attendees: '审计部、子企业、公证天业项目组',
        note: '明确任期区间与评价口径'
      }
    ],
    questions: []
  },
  {
    id: 'ex-10',
    code: 'EXT-2026-10',
    name: '信永中和会计师事务所',
    period: '2026 年度',
    contact: '罗子琪',
    contactPhone: '010-6554-2288',
    status: 'ENGAGED',
    scope: '投资并购专项财务尽调',
    reportDate: '—',
    demands: [
      { id: 'dm-19', name: '标的企业历史财务报表', status: 'SUBMITTED', deadline: '2026-12-01' },
      { id: 'dm-20', name: '标的企业纳税与诉讼资料', status: 'OVERDUE', deadline: '2026-11-30' }
    ],
    meetings: [
      {
        id: 'mt-12',
        date: '2026-11-18 13:30',
        topic: '尽调范围与资料清单沟通',
        attendees: '投资发展部、审计部、信永中和项目组',
        note: '确认重点核查事项'
      }
    ],
    questions: [{ id: 'q-09', topic: '标的企业税务欠缴核实', progress: 55, deadline: '2026-12-30', status: 'REPLIED' }]
  }
];

const gapSeed: GapItem[] = [
  {
    id: 'gp-01',
    code: 'GAP-2026-01',
    domain: '对外投资',
    existingCoverage: '风控合规部按季度复评投资风险；业务条线季度跟踪经营数据',
    gapDesc: '近三年未开展对外投资专项审计，投后评估与退出安排缺少独立监督覆盖，部分被投企业数据回流不及时。',
    riskLevel: 'HIGH',
    suggestDept: '审计部',
    status: 'PLANNED',
    source: '保证地图评审',
    relatedIssue: 'ISS-2026-03',
    owner: '周子昂',
    updatedAt: '2026-12-10 09:30'
  },
  {
    id: 'gp-02',
    code: 'GAP-2026-02',
    domain: '工程与在建项目',
    existingCoverage: '业务条线节点检查；审计部开展结算与变更审计',
    gapDesc: '工程分包、签证与现场签证合规缺少风控合规条线常态化检查，分包商资质与签证依据复核不足。',
    riskLevel: 'HIGH',
    suggestDept: '风控合规部',
    status: 'OPEN',
    source: '保证地图评审',
    relatedIssue: '—',
    owner: '赵德柱',
    updatedAt: '2026-12-12 14:20'
  },
  {
    id: 'gp-03',
    code: 'GAP-2026-03',
    domain: '人力资源与薪酬',
    existingCoverage: '人力资源部按季度复核编制、任免与薪酬台账',
    gapDesc: '薪酬发放与考核兑现未纳入独立审计计划，用工合规、竞业限制与高管薪酬缺少专项监督覆盖。',
    riskLevel: 'MEDIUM',
    suggestDept: '审计部',
    status: 'OPEN',
    source: '内控评价复核',
    relatedIssue: '—',
    owner: '林秀兰',
    updatedAt: '2026-12-15 10:10'
  },
  {
    id: 'gp-04',
    code: 'GAP-2026-04',
    domain: '销售与收款',
    existingCoverage: '业务条线月度对账；风控合规季度评估账龄与坏账',
    gapDesc: '区域经销商渠道费用与返利抽查覆盖面不足，部分市场推广费缺少合同与验收依据，销售循环监督存在缺口。',
    riskLevel: 'MEDIUM',
    suggestDept: '审计二组',
    status: 'PLANNED',
    source: '问题一本账分析',
    relatedIssue: 'ISS-2026-06',
    owner: '孙丽华',
    updatedAt: '2026-12-08 16:40'
  },
  {
    id: 'gp-05',
    code: 'GAP-2026-05',
    domain: '信息系统与数据',
    existingCoverage: '信息技术部月度复核账号权限与变更；审计部年度抽查核心系统',
    gapDesc:
      '数据分级、数据出境与隐私合规尚未全量复核，IT 一般控制抽查仅覆盖核心业务系统，边缘系统与数据接口存在盲区。',
    riskLevel: 'MEDIUM',
    suggestDept: '信息技术部',
    status: 'OPEN',
    source: '保证地图评审',
    relatedIssue: 'ISS-2026-05',
    owner: '冯远鹏',
    updatedAt: '2026-12-18 11:00'
  },
  {
    id: 'gp-06',
    code: 'GAP-2026-06',
    domain: '采购与招标',
    existingCoverage: '采购管理部月度复核；审计部年度专项审计',
    gapDesc: '单一来源采购合规抽查尚未覆盖全部标段，紧急采购与框架协议履约的合规监督存在部分缺口。',
    riskLevel: 'LOW',
    suggestDept: '风控合规部',
    status: 'CLOSED',
    source: '保证地图评审',
    relatedIssue: 'ISS-2026-08',
    owner: '赵德柱',
    updatedAt: '2026-11-30 15:20'
  },
  {
    id: 'gp-07',
    code: 'GAP-2026-07',
    domain: '资金与银行账户',
    existingCoverage: '业务条线每日监控；审计部年度专项审计',
    gapDesc: '票据与担保业务合规检查覆盖不全，对外担保台账与票据承兑记录缺少独立复核环节。',
    riskLevel: 'MEDIUM',
    suggestDept: '风控合规部',
    status: 'OPEN',
    source: '外部审计协同',
    relatedIssue: 'ISS-2026-02',
    owner: '黄国强',
    updatedAt: '2026-12-16 09:50'
  },
  {
    id: 'gp-08',
    code: 'GAP-2026-08',
    domain: '合规与法务',
    existingCoverage: '风控合规部月度合同与决策审查；季度合规义务评估',
    gapDesc: '合规事项向审计条线延伸覆盖有限，部分监管要求落地情况缺少独立复核，合规整改闭环证据归档不全。',
    riskLevel: 'LOW',
    suggestDept: '风控合规部',
    status: 'PLANNED',
    source: '内控评价复核',
    relatedIssue: '—',
    owner: '陈志远',
    updatedAt: '2026-12-05 13:30'
  },
  {
    id: 'gp-09',
    code: 'GAP-2026-09',
    domain: '采购与招标',
    existingCoverage: '供应商准入与年度绩效评价',
    gapDesc: '供应商质量与合规维度评价记录不完整，个别长期合作供应商准入复评未按期开展，准入环节监督存在缺口。',
    riskLevel: 'LOW',
    suggestDept: '供应链中心',
    status: 'CLOSED',
    source: '保证地图评审',
    relatedIssue: '—',
    owner: '赵德柱',
    updatedAt: '2026-11-22 10:45'
  },
  {
    id: 'gp-10',
    code: 'GAP-2026-10',
    domain: '销售与收款',
    existingCoverage: '客户信用与回款台账月度核对',
    gapDesc: '超长账龄应收款的追偿记录与坏账认定审批链条不完整，部分核销依据仅为业务员说明，需补充监督复核。',
    riskLevel: 'HIGH',
    suggestDept: '审计二组',
    status: 'PLANNED',
    source: '问题一本账分析',
    relatedIssue: 'ISS-2026-07',
    owner: '孙丽华',
    updatedAt: '2026-12-19 17:10'
  }
];

// ---------------- 内存状态 ----------------

export const assuranceCoreState = reactive({
  mapDomains: [] as MapDomain[],
  plans: [] as AssurancePlan[],
  reliance: [] as RelianceItem[],
  external: [] as ExternalFirm[],
  gaps: [] as GapItem[]
});

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

export function resetAssuranceCoreDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  assuranceCoreState.mapDomains = clone(mapDomainsSeed);
  assuranceCoreState.plans = clone(planSeed);
  assuranceCoreState.reliance = clone(relianceSeed);
  assuranceCoreState.external = clone(externalSeed);
  assuranceCoreState.gaps = clone(gapSeed);
}

resetAssuranceCoreDemo();

// ---------------- 工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function findPlan(id: string): AssurancePlan {
  const p = assuranceCoreState.plans.find(x => x.id === id);
  if (!p) throw new Error('AUD-ASR-404 保证计划不存在');
  return p;
}

function findReliance(id: string): RelianceItem {
  const r = assuranceCoreState.reliance.find(x => x.id === id);
  if (!r) throw new Error('AUD-ASR-404 依赖评估记录不存在');
  return r;
}

function findExternal(id: string): ExternalFirm {
  const f = assuranceCoreState.external.find(x => x.id === id);
  if (!f) throw new Error('AUD-ASR-404 外部审计机构不存在');
  return f;
}

function findGap(id: string): GapItem {
  const g = assuranceCoreState.gaps.find(x => x.id === id);
  if (!g) throw new Error('AUD-ASR-404 缺口记录不存在');
  return g;
}

// ---------------- 保证地图 ----------------

export interface MapQuery {
  year?: number | null;
  org?: string | null;
}

export function mapList(): MapDomain[] {
  return assuranceCoreState.mapDomains.map(d => ({ ...d, cells: { ...d.cells } }));
}

export function mapStats(): { coverageRate: number; partialCount: number; missingCount: number; totalCells: number } {
  let covered = 0;
  let partial = 0;
  let missing = 0;
  assuranceCoreState.mapDomains.forEach(d => {
    (Object.keys(d.cells) as MapLine[]).forEach(line => {
      const s = d.cells[line].status;
      if (s === 'COVERED') covered += 1;
      else if (s === 'PARTIAL') partial += 1;
      else missing += 1;
    });
  });
  const total = covered + partial + missing;
  return {
    coverageRate: total ? Math.round((covered / total) * 100) : 0,
    partialCount: partial,
    missingCount: missing,
    totalCells: total
  };
}

// ---------------- 年度保证计划 ----------------

export interface PlanQuery {
  year?: number | null;
  leadDept?: string | null;
  status?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export function planList(query?: PlanQuery): AssurancePlan[] {
  const text = kw(query?.keyword);
  return assuranceCoreState.plans.filter(p => {
    if (query?.year && p.year !== query.year) return false;
    if (query?.leadDept && p.leadDept !== query.leadDept) return false;
    if (query?.status && p.status !== query.status) return false;
    if (
      text &&
      !(
        p.title.toLowerCase().includes(text) ||
        p.code.toLowerCase().includes(text) ||
        p.org.toLowerCase().includes(text)
      )
    ) {
      return false;
    }
    return true;
  });
}

export function planGet(id: string): AssurancePlan {
  return findPlan(id);
}

export interface PlanCmd {
  title: string;
  leadDept: string;
  year: number;
  org: string;
  startDate: string;
  endDate: string;
  scope: string;
  budget: number;
}

export function planCreate(cmd: PlanCmd): string {
  if (!cmd.title.trim()) throw new Error('请填写检查项目名称');
  if (!cmd.startDate || !cmd.endDate) throw new Error('请选择计划起止时间');
  const seq = assuranceCoreState.plans.length + 1;
  const id = `pl-${String(seq).padStart(2, '0')}`;
  assuranceCoreState.plans.unshift({
    id,
    code: `AP-${cmd.year}-${String(seq).padStart(2, '0')}`,
    title: cmd.title.trim(),
    leadDept: cmd.leadDept,
    year: cmd.year,
    org: cmd.org,
    startDate: cmd.startDate,
    endDate: cmd.endDate,
    status: 'DRAFT',
    scope: cmd.scope,
    items: 0,
    budget: cmd.budget || 0,
    owner: '待分配',
    updatedAt: now()
  });
  return id;
}

export function planStatus(id: string, status: PlanStatus): void {
  const p = findPlan(id);
  if (p.status === 'DONE' && status !== 'DONE') throw new Error('已完成计划不可回退状态');
  p.status = status;
  p.updatedAt = now();
}

// ---------------- 依赖与利用 ----------------

export interface RelianceQuery {
  sourceType?: string | null;
  conclusion?: string | null;
  keyword?: string;
}

export function relianceList(query?: RelianceQuery): RelianceItem[] {
  const text = kw(query?.keyword);
  return assuranceCoreState.reliance.filter(r => {
    if (query?.sourceType && r.sourceType !== query.sourceType) return false;
    if (query?.conclusion && r.conclusion !== query.conclusion) return false;
    if (
      text &&
      !(
        r.matter.toLowerCase().includes(text) ||
        r.sourceParty.toLowerCase().includes(text) ||
        r.code.toLowerCase().includes(text)
      )
    ) {
      return false;
    }
    return true;
  });
}

export function relianceGet(id: string): RelianceItem {
  return findReliance(id);
}

export function relianceEvaluate(id: string, conclusion: RelianceConclusion, conclusionText: string): void {
  const r = findReliance(id);
  if (!conclusion) throw new Error('请选择评估结论');
  r.conclusion = conclusion;
  r.conclusionText = conclusionText;
  r.evaluatedAt = now();
}

export interface AdoptCmd {
  scenario: string;
  adoptedBy: string;
  remark: string;
}

export function relianceAdopt(id: string, cmd: AdoptCmd): void {
  const r = findReliance(id);
  if (!cmd.scenario.trim()) throw new Error('请填写利用场景');
  r.adopted.unshift({
    id: `ad-${Date.now()}`,
    scenario: cmd.scenario.trim(),
    adoptedBy: cmd.adoptedBy.trim() || '审计部',
    adoptedAt: now(),
    remark: cmd.remark.trim()
  });
}

// ---------------- 外部审计协同 ----------------

export interface ExternalQuery {
  status?: string | null;
  keyword?: string;
}

export function externalList(query?: ExternalQuery): ExternalFirm[] {
  const text = kw(query?.keyword);
  return assuranceCoreState.external.filter(f => {
    if (query?.status && f.status !== query.status) return false;
    if (
      text &&
      !(
        f.name.toLowerCase().includes(text) ||
        f.code.toLowerCase().includes(text) ||
        f.contact.toLowerCase().includes(text)
      )
    ) {
      return false;
    }
    return true;
  });
}

export function externalGet(id: string): ExternalFirm {
  return findExternal(id);
}

export function externalDemandSubmit(id: string, demandId: string): void {
  const f = findExternal(id);
  const d = f.demands.find(x => x.id === demandId);
  if (!d) throw new Error('资料需求不存在');
  d.status = 'SUBMITTED';
}

export interface MeetingCmd {
  topic: string;
  attendees: string;
  note: string;
}

export function externalMeetingAdd(id: string, cmd: MeetingCmd): void {
  const f = findExternal(id);
  if (!cmd.topic.trim()) throw new Error('请填写会议主题');
  f.meetings.unshift({
    id: `mt-${Date.now()}`,
    date: now(),
    topic: cmd.topic.trim(),
    attendees: cmd.attendees.trim(),
    note: cmd.note.trim()
  });
}

// ---------------- 缺口分析 ----------------

export interface GapQuery {
  riskLevel?: string | null;
  domain?: string | null;
  status?: string | null;
  keyword?: string;
}

export function gapList(query?: GapQuery): GapItem[] {
  const text = kw(query?.keyword);
  return assuranceCoreState.gaps.filter(g => {
    if (query?.riskLevel && g.riskLevel !== query.riskLevel) return false;
    if (query?.domain && g.domain !== query.domain) return false;
    if (query?.status && g.status !== query.status) return false;
    if (
      text &&
      !(
        g.gapDesc.toLowerCase().includes(text) ||
        g.code.toLowerCase().includes(text) ||
        g.owner.toLowerCase().includes(text)
      )
    ) {
      return false;
    }
    return true;
  });
}

export function gapGet(id: string): GapItem {
  return findGap(id);
}

export function gapPlan(id: string): void {
  const g = findGap(id);
  if (g.status === 'CLOSED') throw new Error('已补全缺口不可再生成补充计划');
  g.status = 'PLANNED';
  g.updatedAt = now();
}

export function gapClose(id: string): void {
  const g = findGap(id);
  g.status = 'CLOSED';
  g.updatedAt = now();
}

// ============================================================================
// 20261227-C10 深度补齐：台账 / 单元格 / 子表的新增、编辑、删除与状态维护。
// 全部操作仅改写前端演示内存库（reactive），刷新页面后由 resetAssuranceCoreDemo 复位；
// 不修改既有种子 ID，新增记录使用 c10- 前缀，避免与跨模块引用冲突。
// ============================================================================

function c10Id(prefix: string): string {
  return `${prefix}-c10-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
}

// ---- 保证地图：领域与覆盖单元格维护 ----

export interface MapDomainCmd {
  name: string;
  ownerOrg: string;
}

export function mapDomainCreate(cmd: MapDomainCmd): string {
  if (!cmd.name.trim()) throw new Error('请填写风险领域名称');
  const id = c10Id('md');
  const cell = (): MapCell => ({
    status: 'MISSING',
    dept: cmd.ownerOrg || '待明确',
    frequency: '未设置',
    lastCheck: '—',
    note: ''
  });
  assuranceCoreState.mapDomains.push({
    id,
    name: cmd.name.trim(),
    ownerOrg: cmd.ownerOrg.trim() || '待明确',
    cells: { FIRST: cell(), SECOND: cell(), THIRD: cell() }
  });
  return id;
}

export function mapDomainRemove(id: string): void {
  const idx = assuranceCoreState.mapDomains.findIndex(d => d.id === id);
  if (idx < 0) throw new Error('风险领域不存在或已删除');
  assuranceCoreState.mapDomains.splice(idx, 1);
}

export interface MapCellCmd {
  status: MapStatus;
  dept: string;
  frequency: string;
  lastCheck: string;
  note: string;
}

export function mapCellUpdate(domainId: string, line: MapLine, cmd: MapCellCmd): void {
  const d = assuranceCoreState.mapDomains.find(x => x.id === domainId);
  if (!d) throw new Error('风险领域不存在');
  if (!cmd.dept.trim()) throw new Error('请填写承担部门');
  if (!cmd.frequency.trim()) throw new Error('请填写检查频次');
  d.cells[line] = {
    status: cmd.status,
    dept: cmd.dept.trim(),
    frequency: cmd.frequency.trim(),
    lastCheck: cmd.lastCheck || '—',
    note: cmd.note.trim()
  };
}

// ---- 年度保证计划：编辑 / 删除 / 作废 ----

export type PlanUpdateCmd = PlanCmd;

export function planUpdate(id: string, cmd: PlanUpdateCmd): void {
  const p = findPlan(id);
  if (p.status === 'DONE') throw new Error('已完成计划为只读台账，不可编辑');
  if (!cmd.title.trim()) throw new Error('请填写检查项目名称');
  if (!cmd.startDate || !cmd.endDate) throw new Error('请选择计划起止时间');
  if (cmd.endDate < cmd.startDate) throw new Error('结束日期不能早于开始日期');
  Object.assign(p, {
    title: cmd.title.trim(),
    leadDept: cmd.leadDept.trim() || p.leadDept,
    year: cmd.year,
    org: cmd.org.trim() || p.org,
    startDate: cmd.startDate,
    endDate: cmd.endDate,
    scope: cmd.scope,
    budget: Number(cmd.budget) || 0,
    updatedAt: now()
  });
}

export function planRemove(id: string): void {
  const p = findPlan(id);
  if (p.status !== 'DRAFT') throw new Error('仅草稿状态计划可删除，已审批计划请走作废流程');
  const idx = assuranceCoreState.plans.findIndex(x => x.id === id);
  assuranceCoreState.plans.splice(idx, 1);
}

export function planVoid(id: string): void {
  const p = findPlan(id);
  if (p.status === 'DONE') throw new Error('已完成计划不可作废');
  if (p.status === 'DRAFT') {
    const idx = assuranceCoreState.plans.findIndex(x => x.id === id);
    assuranceCoreState.plans.splice(idx, 1);
    return;
  }
  p.status = 'VOID';
  p.updatedAt = now();
}

// ---- 依赖与利用：删除评估 / 解除利用记录 ----

export interface RelianceCreateCmd {
  sourceParty: string;
  sourceType: RelianceItem['sourceType'];
  matter: string;
  evaluator: string;
}

export function relianceCreate(cmd: RelianceCreateCmd): string {
  if (!cmd.sourceParty.trim()) throw new Error('请填写来源方');
  if (!cmd.matter.trim()) throw new Error('请填写评估事项');
  const id = c10Id('rl');
  assuranceCoreState.reliance.unshift({
    id,
    code: `REL-C10-${String(assuranceCoreState.reliance.length + 1).padStart(2, '0')}`,
    sourceParty: cmd.sourceParty.trim(),
    sourceType: cmd.sourceType,
    matter: cmd.matter.trim(),
    scores: { independence: 75, competence: 75, objectivity: 75, relevance: 75, timeliness: 75 },
    credibilityScore: 75,
    conclusion: 'PARTIAL',
    conclusionText: '新建评估记录，待完成五维打分与结论认定。',
    adopted: [],
    evaluator: cmd.evaluator.trim() || '审计部',
    evaluatedAt: now()
  });
  return id;
}

export function relianceRemove(id: string): void {
  const idx = assuranceCoreState.reliance.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('依赖评估记录不存在');
  assuranceCoreState.reliance.splice(idx, 1);
}

export function relianceAdoptRemove(id: string, adoptId: string): void {
  const r = findReliance(id);
  const idx = r.adopted.findIndex(a => a.id === adoptId);
  if (idx < 0) throw new Error('利用记录不存在');
  r.adopted.splice(idx, 1);
}

// ---- 外部审计协同：机构维护 / 资料需求 / 会议 / 问询 ----

export interface ExternalFirmCmd {
  name: string;
  code: string;
  period: string;
  contact: string;
  contactPhone: string;
  scope: string;
  status: ExternalStatus;
  reportDate: string;
}

export function externalCreate(cmd: ExternalFirmCmd): string {
  if (!cmd.name.trim()) throw new Error('请填写外部审计机构名称');
  const id = c10Id('ef');
  assuranceCoreState.external.unshift({
    id,
    code: cmd.code.trim() || `EXT-${Date.now().toString(36).toUpperCase()}`,
    name: cmd.name.trim(),
    period: cmd.period.trim() || '2026 年度',
    contact: cmd.contact.trim() || '待补充',
    contactPhone: cmd.contactPhone.trim(),
    status: cmd.status || 'ENGAGED',
    scope: cmd.scope.trim(),
    reportDate: cmd.reportDate || '—',
    demands: [],
    meetings: [],
    questions: []
  });
  return id;
}

export function externalUpdate(id: string, cmd: ExternalFirmCmd): void {
  const f = findExternal(id);
  if (!cmd.name.trim()) throw new Error('请填写外部审计机构名称');
  Object.assign(f, {
    code: cmd.code.trim() || f.code,
    name: cmd.name.trim(),
    period: cmd.period.trim() || f.period,
    contact: cmd.contact.trim() || f.contact,
    contactPhone: cmd.contactPhone.trim(),
    status: cmd.status,
    scope: cmd.scope.trim(),
    reportDate: cmd.reportDate || f.reportDate
  });
}

export function externalRemove(id: string): void {
  const idx = assuranceCoreState.external.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('外部审计机构不存在');
  assuranceCoreState.external.splice(idx, 1);
}

export function externalDemandAdd(id: string, name: string, deadline: string): string {
  const f = findExternal(id);
  if (!name.trim()) throw new Error('请填写资料需求名称');
  const did = c10Id('dm');
  f.demands.push({ id: did, name: name.trim(), status: 'PENDING', deadline: deadline || '待定' });
  return did;
}

export function externalDemandRemove(id: string, demandId: string): void {
  const f = findExternal(id);
  const idx = f.demands.findIndex(d => d.id === demandId);
  if (idx < 0) throw new Error('资料需求不存在');
  f.demands.splice(idx, 1);
}

export function externalMeetingRemove(id: string, meetingId: string): void {
  const f = findExternal(id);
  const idx = f.meetings.findIndex(m => m.id === meetingId);
  if (idx < 0) throw new Error('会议记录不存在');
  f.meetings.splice(idx, 1);
}

export interface QuestionCmd {
  topic: string;
  deadline: string;
}

export function externalQuestionAdd(id: string, cmd: QuestionCmd): string {
  const f = findExternal(id);
  if (!cmd.topic.trim()) throw new Error('请填写问询主题');
  const qid = c10Id('qq');
  f.questions.unshift({
    id: qid,
    topic: cmd.topic.trim(),
    progress: 0,
    deadline: cmd.deadline || '待定',
    status: 'ONGOING'
  });
  return qid;
}

export function externalQuestionReply(id: string, questionId: string): void {
  const f = findExternal(id);
  const q = f.questions.find(x => x.id === questionId);
  if (!q) throw new Error('问询记录不存在');
  q.progress = 100;
  q.status = 'REPLIED';
}

export function externalQuestionClose(id: string, questionId: string): void {
  const f = findExternal(id);
  const q = f.questions.find(x => x.id === questionId);
  if (!q) throw new Error('问询记录不存在');
  q.status = 'CLOSED';
}

export function externalQuestionRemove(id: string, questionId: string): void {
  const f = findExternal(id);
  const idx = f.questions.findIndex(q => q.id === questionId);
  if (idx < 0) throw new Error('问询记录不存在');
  f.questions.splice(idx, 1);
}

// ---- 保证缺口：新增 / 编辑 / 删除 ----

export interface GapCmd {
  domain: string;
  existingCoverage: string;
  gapDesc: string;
  riskLevel: GapLevel;
  suggestDept: string;
  owner: string;
  source: string;
  relatedIssue: string;
}

export function gapCreate(cmd: GapCmd): string {
  if (!cmd.domain.trim()) throw new Error('请填写缺口所属领域');
  if (!cmd.gapDesc.trim()) throw new Error('请填写缺口描述');
  const id = c10Id('gp');
  assuranceCoreState.gaps.unshift({
    id,
    code: `GAP-C10-${String(assuranceCoreState.gaps.length + 1).padStart(2, '0')}`,
    domain: cmd.domain.trim(),
    existingCoverage: cmd.existingCoverage.trim(),
    gapDesc: cmd.gapDesc.trim(),
    riskLevel: cmd.riskLevel,
    suggestDept: cmd.suggestDept.trim() || '审计部',
    source: cmd.source.trim() || '保证地图评估',
    relatedIssue: cmd.relatedIssue.trim() || '—',
    owner: cmd.owner.trim() || '待分配',
    status: 'OPEN',
    updatedAt: now()
  });
  return id;
}

export function gapUpdate(id: string, cmd: GapCmd): void {
  const g = findGap(id);
  if (g.status === 'CLOSED') throw new Error('已关闭缺口为只读台账，不可编辑');
  if (!cmd.domain.trim()) throw new Error('请填写缺口所属领域');
  if (!cmd.gapDesc.trim()) throw new Error('请填写缺口描述');
  Object.assign(g, {
    domain: cmd.domain.trim(),
    existingCoverage: cmd.existingCoverage.trim(),
    gapDesc: cmd.gapDesc.trim(),
    riskLevel: cmd.riskLevel,
    suggestDept: cmd.suggestDept.trim() || g.suggestDept,
    owner: cmd.owner.trim() || g.owner,
    source: cmd.source.trim() || g.source,
    relatedIssue: cmd.relatedIssue.trim() || '—',
    updatedAt: now()
  });
}

export function gapRemove(id: string): void {
  const idx = assuranceCoreState.gaps.findIndex(g => g.id === id);
  if (idx < 0) throw new Error('缺口记录不存在');
  assuranceCoreState.gaps.splice(idx, 1);
}
