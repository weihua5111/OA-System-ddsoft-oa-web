/**
 * 20261225-chenweihua：FE-W30 内控运营（组织 / 年度计划 / 决策事项 / 授权体系 / 制度库 / 内控 KPI）演示内存库（reactive）。
 * 类型与种子数据内置；演示态新增 / 编辑 / 流转 / 发布 / 废止等操作实时改写本内存库，resetGrcCoreMainDemo() 复位。
 * 页面只经 api/grc-core-main-ext-api.ts 访问，不直接 import 本模块。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 枚举与类型 ----------------

export type OrgNodeType = 'BOARD' | 'COMMITTEE' | 'OWNER_DEPT' | 'BIZ_DEPT' | 'UNIT';
export type PlanStatus = 'PLANNING' | 'IN_PROGRESS' | 'DONE' | 'OVERDUE';
export type MilestoneStatus = 'DONE' | 'IN_PROGRESS' | 'PENDING' | 'OVERDUE';
export type DecisionLevel = 'PARTY_COMMITTEE' | 'BOARD' | 'GM_MEETING';
export type ExecStatus = 'NOT_STARTED' | 'EXECUTING' | 'DONE' | 'BLOCKED';
export type AuthorityLevel = 'BOARD' | 'GM' | 'DEPT';
export type AuthorityStatus = 'ACTIVE' | 'EXPIRED' | 'REVOKED';
export type PolicyStatus = 'EFFECTIVE' | 'REVISED' | 'REPEALED';
export type KpiCategory = 'MATURITY' | 'REMEDIATION' | 'COVERAGE' | 'ASSESSMENT' | 'SELF_EVAL';

export interface OrgPosition {
  id: string;
  nodeId: string;
  name: string;
  title: string;
  dept: string;
  dutyText: string;
  contact: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface OrgNode {
  id: string;
  parentId: string;
  code: string;
  name: string;
  type: OrgNodeType;
  summary: string;
  duties: string[];
  people: OrgPosition[];
}

export interface PlanMilestone {
  name: string;
  planDate: string;
  status: MilestoneStatus;
}

export interface GrcPlan {
  id: string;
  code: string;
  year: number;
  title: string;
  ownerDept: string;
  ownerName: string;
  startDate: string;
  endDate: string;
  progress: number;
  status: PlanStatus;
  milestones: PlanMilestone[];
  remark: string;
}

export interface DecisionAttendee {
  name: string;
  role: string;
}

export interface DecisionTrack {
  date: string;
  action: string;
  owner: string;
}

export interface DecisionItem {
  id: string;
  code: string;
  subject: string;
  level: DecisionLevel;
  topic: string;
  decisionDate: string;
  execStatus: ExecStatus;
  basis: string;
  attendees: DecisionAttendee[];
  track: DecisionTrack[];
}

export interface AuthorityOverrun {
  date: string;
  item: string;
  amount: number;
  approver: string;
  reason: string;
}

export interface Authority {
  id: string;
  code: string;
  item: string;
  level: AuthorityLevel;
  approver: string;
  amountLimit: number;
  scope: string;
  startDate: string;
  endDate: string;
  status: AuthorityStatus;
  overruns: AuthorityOverrun[];
}

export interface PolicyChapter {
  title: string;
  summary: string;
}

export interface PolicyRevision {
  date: string;
  version: string;
  note: string;
  editor: string;
}

export interface Policy {
  id: string;
  code: string;
  name: string;
  ownerDept: string;
  version: string;
  publishDate: string;
  status: PolicyStatus;
  chapters: PolicyChapter[];
  revisions: PolicyRevision[];
  linkedProcesses: string[];
}

export interface Kpi {
  id: string;
  code: string;
  name: string;
  category: KpiCategory;
  target: number;
  actual: number;
  unit: string;
  ownerName: string;
  period: string;
  trend: number[];
  remark: string;
}

export interface PlanQuery {
  year?: number;
  status?: PlanStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface DecisionQuery {
  level?: DecisionLevel;
  execStatus?: ExecStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface AuthorityQuery {
  level?: AuthorityLevel;
  status?: AuthorityStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface PolicyQuery {
  ownerDept?: string;
  status?: PolicyStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface KpiQuery {
  category?: KpiCategory;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface PlanCmd {
  year: number;
  title: string;
  ownerDept: string;
  ownerName: string;
  startDate: string;
  endDate: string;
  remark: string;
}

export interface DecisionCmd {
  subject: string;
  level: DecisionLevel;
  topic: string;
  decisionDate: string;
  basis: string;
}

export interface AuthorityCmd {
  item: string;
  level: AuthorityLevel;
  approver: string;
  amountLimit: number;
  scope: string;
  startDate: string;
  endDate: string;
}

export interface PolicyCmd {
  name: string;
  ownerDept: string;
  version: string;
  chapters: PolicyChapter[];
  linkedProcesses: string[];
}

export interface KpiCmd {
  name: string;
  category: KpiCategory;
  target: number;
  actual: number;
  unit: string;
  ownerName: string;
  period: string;
  remark: string;
}

// ---------------- 种子 ----------------

const seedOrgs = (): OrgNode[] => [
  {
    id: 'ORG-01',
    parentId: '',
    code: 'GRC-ORG-01',
    name: '董事会',
    type: 'BOARD',
    summary: '公司最高决策机构，审议批准内控体系建设重大事项、年度内控评价报告与重大风险应对方案。',
    duties: [
      '审议批准内控体系建设规划与年度计划',
      '审议批准重大风险偏好与风险容忍度',
      '听取年度内控评价报告并监督整改'
    ],
    people: [
      {
        id: 'ORG-P-01',
        nodeId: 'ORG-01',
        name: '赵承远',
        title: '董事长',
        dept: '董事会',
        dutyText: '主持董事会会议，审定内控体系建设重大决策。',
        contact: '内线 8001',
        status: 'ACTIVE'
      },
      {
        id: 'ORG-P-02',
        nodeId: 'ORG-01',
        name: '钱慧中',
        title: '独立董事（风控召集人）',
        dept: '董事会',
        dutyText: '牵头独立董事对内控与风险管理事项发表独立意见。',
        contact: '内线 8002',
        status: 'ACTIVE'
      }
    ]
  },
  {
    id: 'ORG-02',
    parentId: 'ORG-01',
    code: 'GRC-ORG-02',
    name: '审计与风险委员会',
    type: 'COMMITTEE',
    summary: '董事会下设专门委员会，统筹内控、合规与风险管理，向董事会报告内控运行与评价结论。',
    duties: ['审议内控建设方案、制度与年度评价报告', '跟踪重大风险应对与缺陷整改闭环', '协调内审、合规与外部审计工作'],
    people: [
      {
        id: 'ORG-P-03',
        nodeId: 'ORG-02',
        name: '孙博文',
        title: '委员会主任 / 总会计师',
        dept: '审计与风险委员会',
        dutyText: '主持委员会会议，复核内控评价结论与重大缺陷认定。',
        contact: '内线 8003',
        status: 'ACTIVE'
      },
      {
        id: 'ORG-P-04',
        nodeId: 'ORG-02',
        name: '李静怡',
        title: '委员会秘书',
        dept: '内控合规部',
        dutyText: '记录委员会决议，跟踪决议事项落实与台账更新。',
        contact: '内线 8004',
        status: 'ACTIVE'
      }
    ]
  },
  {
    id: 'ORG-03',
    parentId: 'ORG-02',
    code: 'GRC-ORG-03',
    name: '内控合规部（内控主责部门）',
    type: 'OWNER_DEPT',
    summary: '内控体系建设与运行主责部门，牵头制度梳理、风险评估、控制建设、自评与缺陷整改跟踪。',
    duties: [
      '组织年度内控计划编制与分解落实',
      '牵头风险评估、内控手册与制度维护',
      '组织内控自评、缺陷认定与整改跟踪',
      '维护内控 KPI 台账与运行报告'
    ],
    people: [
      {
        id: 'ORG-P-05',
        nodeId: 'ORG-03',
        name: '周明哲',
        title: '内控合规部总经理',
        dept: '内控合规部',
        dutyText: '统筹内控体系建设与运行，向委员会汇报内控运行情况。',
        contact: '内线 8101',
        status: 'ACTIVE'
      },
      {
        id: 'ORG-P-06',
        nodeId: 'ORG-03',
        name: '吴倩',
        title: '内控经理',
        dept: '内控合规部',
        dutyText: '维护流程与控制矩阵，组织内控自评与缺陷整改跟踪。',
        contact: '内线 8102',
        status: 'ACTIVE'
      },
      {
        id: 'ORG-P-07',
        nodeId: 'ORG-03',
        name: '郑海峰',
        title: '风险经理',
        dept: '内控合规部',
        dutyText: '维护风险库与风险评估记录，编制风险报告与应对措施台账。',
        contact: '内线 8103',
        status: 'ACTIVE'
      }
    ]
  },
  {
    id: 'ORG-04',
    parentId: 'ORG-03',
    code: 'GRC-ORG-04',
    name: '财务部',
    type: 'BIZ_DEPT',
    summary: '财务与资金业务内控责任部门，落实预算、核算、资金支付与税务环节控制。',
    duties: ['落实资金支付不相容岗位分离控制', '配合财务报告与核算环节内控测试', '反馈财务环节风险线索与整改进展'],
    people: [
      {
        id: 'ORG-P-08',
        nodeId: 'ORG-04',
        name: '黄丽华',
        title: '财务部总经理',
        dept: '财务部',
        dutyText: '对财务与资金环节内控有效性负部门责任。',
        contact: '内线 8201',
        status: 'ACTIVE'
      },
      {
        id: 'ORG-P-09',
        nodeId: 'ORG-04',
        name: '林国栋',
        title: '资金主管',
        dept: '财务部',
        dutyText: '执行资金支付审批与银企对账控制。',
        contact: '内线 8202',
        status: 'ACTIVE'
      }
    ]
  },
  {
    id: 'ORG-05',
    parentId: 'ORG-03',
    code: 'GRC-ORG-05',
    name: '采购中心',
    type: 'BIZ_DEPT',
    summary: '采购与招投标业务内控责任部门，落实供应商准入、评标与合同签订环节控制。',
    duties: [
      '落实采购申请、招标、评标与合同签订职责分离',
      '维护供应商准入与评估记录',
      '反馈围标串标与利益输送风险线索'
    ],
    people: [
      {
        id: 'ORG-P-10',
        nodeId: 'ORG-05',
        name: '何志远',
        title: '采购中心总经理',
        dept: '采购中心',
        dutyText: '对采购与招投标环节内控有效性负部门责任。',
        contact: '内线 8211',
        status: 'ACTIVE'
      },
      {
        id: 'ORG-P-11',
        nodeId: 'ORG-05',
        name: '许文静',
        title: '采购主管',
        dept: '采购中心',
        dutyText: '组织招标文件编制与供应商资格复核。',
        contact: '内线 8212',
        status: 'ACTIVE'
      }
    ]
  },
  {
    id: 'ORG-06',
    parentId: 'ORG-03',
    code: 'GRC-ORG-06',
    name: '人力资源部',
    type: 'BIZ_DEPT',
    summary: '用工与关键岗位内控责任部门，落实录用、轮岗、授权与培训环节控制。',
    duties: ['落实关键岗位任职资格与轮岗强制休假控制', '维护授权委托与岗位不相容清单', '组织内控合规培训与承诺签署'],
    people: [
      {
        id: 'ORG-P-12',
        nodeId: 'ORG-06',
        name: '罗晓梅',
        title: '人力资源部总经理',
        dept: '人力资源部',
        dutyText: '对用工与关键岗位内控有效性负部门责任。',
        contact: '内线 8221',
        status: 'ACTIVE'
      }
    ]
  },
  {
    id: 'ORG-07',
    parentId: 'ORG-03',
    code: 'GRC-ORG-07',
    name: '信息技术部',
    type: 'BIZ_DEPT',
    summary: '信息系统与数据安全内控责任部门，落实权限分配、变更与日志审计控制。',
    duties: ['落实系统权限申请、审批与回收控制', '维护系统变更与日志审计记录', '反馈数据安全与访问越权风险线索'],
    people: [
      {
        id: 'ORG-P-13',
        nodeId: 'ORG-07',
        name: '高建军',
        title: '信息技术部总经理',
        dept: '信息技术部',
        dutyText: '对信息系统与数据安全内控有效性负部门责任。',
        contact: '内线 8231',
        status: 'ACTIVE'
      }
    ]
  },
  {
    id: 'ORG-08',
    parentId: 'ORG-03',
    code: 'GRC-ORG-08',
    name: '法务部',
    type: 'BIZ_DEPT',
    summary: '合同与诉讼内控责任部门，落实合同审查、授权用印与法律纠纷跟踪控制。',
    duties: ['落实合同送审与授权用印分离控制', '维护合同与诉讼台账', '配合外部法律事务与合规调查'],
    people: [
      {
        id: 'ORG-P-14',
        nodeId: 'ORG-08',
        name: '宋佳琪',
        title: '法务部部长',
        dept: '法务部',
        dutyText: '对合同与授权用印环节内控有效性负部门责任。',
        contact: '内线 8241',
        status: 'ACTIVE'
      }
    ]
  },
  {
    id: 'ORG-09',
    parentId: 'ORG-03',
    code: 'GRC-ORG-09',
    name: '中能建设第一工程有限公司',
    type: 'UNIT',
    summary: '所属工程子企业，承接集团内控体系落地，组织本级风险评估、自评与缺陷整改。',
    duties: ['落实集团内控制度在本级业务的执行', '组织本级风险辨识与自评整改', '报送本级内控运行情况与缺陷台账'],
    people: [
      {
        id: 'ORG-P-15',
        nodeId: 'ORG-09',
        name: '崔国栋',
        title: '子企业总经理 / 内控第一责任人',
        dept: '中能建设第一工程有限公司',
        dutyText: '对本级内控体系健全性与有效性负首要责任。',
        contact: '内线 8301',
        status: 'ACTIVE'
      },
      {
        id: 'ORG-P-16',
        nodeId: 'ORG-09',
        name: '潘晓燕',
        title: '子企业内控专员',
        dept: '中能建设第一工程有限公司',
        dutyText: '维护本级内控台账，配合集团自评与检查。',
        contact: '内线 8302',
        status: 'ACTIVE'
      }
    ]
  },
  {
    id: 'ORG-10',
    parentId: 'ORG-03',
    code: 'GRC-ORG-10',
    name: '中能建设装备制造有限公司',
    type: 'UNIT',
    summary: '所属装备制造子企业，承接集团内控体系落地，重点落实生产、采购与存货环节控制。',
    duties: ['落实生产与存货环节内控要求', '组织本级风险辨识与自评整改', '报送本级内控运行情况与缺陷台账'],
    people: [
      {
        id: 'ORG-P-17',
        nodeId: 'ORG-10',
        name: '段永强',
        title: '子企业总经理 / 内控第一责任人',
        dept: '中能建设装备制造有限公司',
        dutyText: '对本级内控体系健全性与有效性负首要责任。',
        contact: '内线 8311',
        status: 'ACTIVE'
      },
      {
        id: 'ORG-P-18',
        nodeId: 'ORG-10',
        name: '任丽娟',
        title: '子企业内控专员',
        dept: '中能建设装备制造有限公司',
        dutyText: '维护本级内控台账，配合集团自评与检查。',
        contact: '内线 8312',
        status: 'INACTIVE'
      }
    ]
  },
  {
    id: 'ORG-11',
    parentId: 'ORG-03',
    code: 'GRC-ORG-11',
    name: '中能建设科技有限公司',
    type: 'UNIT',
    summary: '所属科技子企业，承接集团内控体系落地，重点落实研发立项、合同与知识产权环节控制。',
    duties: ['落实研发立项与合同环节内控要求', '组织本级风险辨识与自评整改', '报送本级内控运行情况与缺陷台账'],
    people: [
      {
        id: 'ORG-P-19',
        nodeId: 'ORG-11',
        name: '侯伟',
        title: '子企业总经理 / 内控第一责任人',
        dept: '中能建设科技有限公司',
        dutyText: '对本级内控体系健全性与有效性负首要责任。',
        contact: '内线 8321',
        status: 'ACTIVE'
      }
    ]
  }
];

const seedPlans = (): GrcPlan[] => [
  {
    id: 'PLAN-01',
    code: 'GP-2026-01',
    year: 2026,
    title: '内控手册修订与流程控制矩阵更新',
    ownerDept: '内控合规部',
    ownerName: '周明哲',
    startDate: '2026-01-10',
    endDate: '2026-06-30',
    progress: 82,
    status: 'IN_PROGRESS',
    milestones: [
      { name: '业务流程盘点与访谈', planDate: '2026-02-28', status: 'DONE' },
      { name: '控制矩阵初稿评审', planDate: '2026-04-30', status: 'DONE' },
      { name: '手册条文定稿发布', planDate: '2026-06-30', status: 'IN_PROGRESS' }
    ],
    remark: '覆盖采购、资金、工程项目三类核心流程。'
  },
  {
    id: 'PLAN-02',
    code: 'GP-2026-02',
    year: 2026,
    title: '年度风险评估与重大风险应对方案',
    ownerDept: '内控合规部',
    ownerName: '郑海峰',
    startDate: '2026-02-01',
    endDate: '2026-05-31',
    progress: 68,
    status: 'IN_PROGRESS',
    milestones: [
      { name: '风险辨识与打分', planDate: '2026-03-31', status: 'DONE' },
      { name: '重大风险复核与应对方案', planDate: '2026-05-31', status: 'IN_PROGRESS' }
    ],
    remark: '衔接集团风险偏好与容忍度口径。'
  },
  {
    id: 'PLAN-03',
    code: 'GP-2026-03',
    year: 2026,
    title: '关键流程穿行测试与控制有效性测试',
    ownerDept: '内控合规部',
    ownerName: '吴倩',
    startDate: '2026-04-01',
    endDate: '2026-08-31',
    progress: 45,
    status: 'IN_PROGRESS',
    milestones: [
      { name: '样本选取与底稿编制', planDate: '2026-05-31', status: 'DONE' },
      { name: '控制测试执行', planDate: '2026-08-31', status: 'IN_PROGRESS' }
    ],
    remark: '重点测试资金支付、采购招标与工程项目分包环节。'
  },
  {
    id: 'PLAN-04',
    code: 'GP-2026-04',
    year: 2026,
    title: '内控缺陷整改闭环专项跟踪',
    ownerDept: '内控合规部',
    ownerName: '吴倩',
    startDate: '2026-01-15',
    endDate: '2026-11-30',
    progress: 74,
    status: 'IN_PROGRESS',
    milestones: [
      { name: '缺陷认定与责任分解', planDate: '2026-02-28', status: 'DONE' },
      { name: '整改措施落地复核', planDate: '2026-09-30', status: 'IN_PROGRESS' },
      { name: '销项验证与回头看', planDate: '2026-11-30', status: 'PENDING' }
    ],
    remark: '一般缺陷 30 日内闭环，重要缺陷报委员会跟踪。'
  },
  {
    id: 'PLAN-05',
    code: 'GP-2026-05',
    year: 2026,
    title: '子企业内控体系覆盖与自评',
    ownerDept: '内控合规部',
    ownerName: '周明哲',
    startDate: '2026-03-01',
    endDate: '2026-10-31',
    progress: 58,
    status: 'IN_PROGRESS',
    milestones: [
      { name: '子企业制度对照核查', planDate: '2026-05-31', status: 'DONE' },
      { name: '本级自评组织', planDate: '2026-09-30', status: 'IN_PROGRESS' }
    ],
    remark: '覆盖三家所属子企业。'
  },
  {
    id: 'PLAN-06',
    code: 'GP-2026-06',
    year: 2026,
    title: '内控合规培训与文化宣贯',
    ownerDept: '人力资源部',
    ownerName: '罗晓梅',
    startDate: '2026-03-01',
    endDate: '2026-12-15',
    progress: 36,
    status: 'IN_PROGRESS',
    milestones: [
      { name: '关键岗位分层培训', planDate: '2026-06-30', status: 'DONE' },
      { name: '全员内控承诺签署', planDate: '2026-10-31', status: 'PENDING' }
    ],
    remark: '新入职员工纳入岗前内控合规课程。'
  },
  {
    id: 'PLAN-07',
    code: 'GP-2026-07',
    year: 2026,
    title: '制度立改废与版本一致性核查',
    ownerDept: '内控合规部',
    ownerName: '李静怡',
    startDate: '2026-05-01',
    endDate: '2026-09-30',
    progress: 20,
    status: 'PLANNING',
    milestones: [
      { name: '现行制度清单梳理', planDate: '2026-06-30', status: 'PENDING' },
      { name: '修订与废止清单审议', planDate: '2026-09-30', status: 'PENDING' }
    ],
    remark: '与外部法规变更影响评估衔接。'
  },
  {
    id: 'PLAN-08',
    code: 'GP-2026-08',
    year: 2026,
    title: '年度内控自我评价与评价报告编制',
    ownerDept: '内控合规部',
    ownerName: '周明哲',
    startDate: '2026-09-01',
    endDate: '2026-12-20',
    progress: 0,
    status: 'PLANNING',
    milestones: [
      { name: '自评问卷与底稿汇总', planDate: '2026-11-15', status: 'PENDING' },
      { name: '评价报告编制与印发', planDate: '2026-12-20', status: 'PENDING' }
    ],
    remark: '评价结论与缺陷统计纳入年度评价报告。'
  },
  {
    id: 'PLAN-09',
    code: 'GP-2025-09',
    year: 2025,
    title: '上年度内控体系建设收尾与缺陷销项',
    ownerDept: '内控合规部',
    ownerName: '周明哲',
    startDate: '2025-03-01',
    endDate: '2025-12-15',
    progress: 100,
    status: 'DONE',
    milestones: [
      { name: '缺陷整改销项', planDate: '2025-12-10', status: 'DONE' },
      { name: '年度评价报告印发', planDate: '2025-12-15', status: 'DONE' }
    ],
    remark: '已完成归档，作为本年度基线。'
  },
  {
    id: 'PLAN-10',
    code: 'GP-2026-10',
    year: 2026,
    title: '工程项目分包商内控专项检查',
    ownerDept: '工程管理部',
    ownerName: '崔国栋',
    startDate: '2026-05-10',
    endDate: '2026-07-31',
    progress: 0,
    status: 'OVERDUE',
    milestones: [
      { name: '分包商台账核查', planDate: '2026-06-30', status: 'OVERDUE' },
      { name: '现场问题整改复核', planDate: '2026-07-31', status: 'PENDING' }
    ],
    remark: '进度滞后，已升级至审计与风险委员会跟踪。'
  }
];

const seedDecisions = (): DecisionItem[] => [
  {
    id: 'DEC-01',
    code: 'GRC-DEC-001',
    subject: '2026 年度内控体系建设计划与预算安排',
    level: 'BOARD',
    topic: '审议年度内控计划、培训与信息化预算',
    decisionDate: '2026-01-18',
    execStatus: 'DONE',
    basis: '《公司章程》《董事会议事规则》及内控基本规范相关要求。',
    attendees: [
      { name: '赵承远', role: '董事长' },
      { name: '孙博文', role: '总会计师' },
      { name: '周明哲', role: '内控合规部总经理' },
      { name: '钱慧中', role: '独立董事' }
    ],
    track: [
      { date: '2026-01-18', action: '董事会审议通过，预算按计划列支。', owner: '李静怡' },
      { date: '2026-02-05', action: '预算分解至各责任部门并启动执行。', owner: '周明哲' }
    ]
  },
  {
    id: 'DEC-02',
    code: 'GRC-DEC-002',
    subject: '重大对外投资项目风险评估与应对原则',
    level: 'PARTY_COMMITTEE',
    topic: '重大投资事项前置研究与风险底线',
    decisionDate: '2026-03-12',
    execStatus: 'EXECUTING',
    basis: '“三重一大”决策制度及投资管理办法相关条款。',
    attendees: [
      { name: '赵承远', role: '党委书记' },
      { name: '孙博文', role: '党委委员、总会计师' },
      { name: '郑海峰', role: '风险经理' }
    ],
    track: [
      { date: '2026-03-12', action: '党委会前置研究通过，明确风险容忍底线。', owner: '李静怡' },
      { date: '2026-04-02', action: '投资风险复核与尽职调查材料归档。', owner: '郑海峰' }
    ]
  },
  {
    id: 'DEC-03',
    code: 'GRC-DEC-003',
    subject: '年度内控评价报告及重要缺陷认定意见',
    level: 'BOARD',
    topic: '审议年度评价结论与缺陷整改安排',
    decisionDate: '2026-12-18',
    execStatus: 'NOT_STARTED',
    basis: '《企业内部控制基本规范》及年度内控评价工作安排。',
    attendees: [
      { name: '赵承远', role: '董事长' },
      { name: '孙博文', role: '审计与风险委员会主任' },
      { name: '周明哲', role: '内控合规部总经理' }
    ],
    track: []
  },
  {
    id: 'DEC-04',
    code: 'GRC-DEC-004',
    subject: '超额采购框架协议与供应商准入调整',
    level: 'GM_MEETING',
    topic: '大额采购事项执行方案与准入名单',
    decisionDate: '2026-04-25',
    execStatus: 'EXECUTING',
    basis: '总经理办公会议事规则及采购管理制度。',
    attendees: [
      { name: '孙博文', role: '总经理（主持）' },
      { name: '何志远', role: '采购中心总经理' },
      { name: '宋佳琪', role: '法务部部长' }
    ],
    track: [
      { date: '2026-04-25', action: '总经理办公会审议通过准入调整方案。', owner: '李静怡' },
      { date: '2026-05-10', action: '框架协议签署与供应商名单更新。', owner: '何志远' }
    ]
  },
  {
    id: 'DEC-05',
    code: 'GRC-DEC-005',
    subject: '子企业授权经营额度与风控权限核定',
    level: 'BOARD',
    topic: '所属单位授权额度分级与审批权限',
    decisionDate: '2026-02-20',
    execStatus: 'DONE',
    basis: '授权管理制度及子企业管控权责划分方案。',
    attendees: [
      { name: '赵承远', role: '董事长' },
      { name: '孙博文', role: '总会计师' },
      { name: '罗晓梅', role: '人力资源部总经理' }
    ],
    track: [{ date: '2026-02-20', action: '董事会核定分级授权额度，纳入授权台账。', owner: '李静怡' }]
  },
  {
    id: 'DEC-06',
    code: 'GRC-DEC-006',
    subject: '重大工程分包与关联交易事项合规意见',
    level: 'GM_MEETING',
    topic: '关联交易披露与回避安排',
    decisionDate: '2026-06-15',
    execStatus: 'BLOCKED',
    basis: '关联交易管理制度及合规审查意见。',
    attendees: [
      { name: '孙博文', role: '总经理（主持）' },
      { name: '宋佳琪', role: '法务部部长' },
      { name: '何志远', role: '采购中心总经理' }
    ],
    track: [
      { date: '2026-06-15', action: '合规审查提示关联交易定价依据不足，暂缓执行。', owner: '宋佳琪' },
      { date: '2026-07-02', action: '补充定价依据与比价材料后再上会。', owner: '郑海峰' }
    ]
  },
  {
    id: 'DEC-07',
    code: 'GRC-DEC-007',
    subject: '内部控制信息化建设立项与供应商选型',
    level: 'PARTY_COMMITTEE',
    topic: '内控、风险与合规一体化平台建设',
    decisionDate: '2026-05-28',
    execStatus: 'EXECUTING',
    basis: '数字化建设规划及“三重一大”信息化立项要求。',
    attendees: [
      { name: '赵承远', role: '党委书记' },
      { name: '高建军', role: '信息技术部总经理' },
      { name: '周明哲', role: '内控合规部总经理' }
    ],
    track: [
      { date: '2026-05-28', action: '党委会研究通过立项，明确业务语义与平台范围。', owner: '李静怡' },
      { date: '2026-07-18', action: '需求确认与供应商比选材料准备。', owner: '高建军' }
    ]
  },
  {
    id: 'DEC-08',
    code: 'GRC-DEC-008',
    subject: '年度审计与内控评价中介机构选聘',
    level: 'BOARD',
    topic: '外部审计与内控咨询机构选聘方案',
    decisionDate: '2026-03-08',
    execStatus: 'DONE',
    basis: '中介机构选聘管理办法及采购招标流程。',
    attendees: [
      { name: '赵承远', role: '董事长' },
      { name: '孙博文', role: '审计与风险委员会主任' },
      { name: '何志远', role: '采购中心总经理' }
    ],
    track: [{ date: '2026-03-08', action: '董事会审议通过选聘结果，完成合同签署。', owner: '李静怡' }]
  },
  {
    id: 'DEC-09',
    code: 'GRC-DEC-009',
    subject: '重大债务重组与资金安排事项',
    level: 'PARTY_COMMITTEE',
    topic: '债务重组方案与资金风险应对',
    decisionDate: '2026-07-05',
    execStatus: 'NOT_STARTED',
    basis: '“三重一大”决策制度及资金债务管理办法。',
    attendees: [
      { name: '赵承远', role: '党委书记' },
      { name: '黄丽华', role: '财务部总经理' }
    ],
    track: []
  },
  {
    id: 'DEC-10',
    code: 'GRC-DEC-010',
    subject: '内控重大缺陷整改措施与责任追究意见',
    level: 'BOARD',
    topic: '重大缺陷认定、整改与问责建议',
    decisionDate: '2026-10-30',
    execStatus: 'EXECUTING',
    basis: '内控评价缺陷认定标准及责任追究制度。',
    attendees: [
      { name: '赵承远', role: '董事长' },
      { name: '孙博文', role: '审计与风险委员会主任' },
      { name: '罗晓梅', role: '人力资源部总经理' }
    ],
    track: [
      { date: '2026-10-30', action: '董事会审议通过整改与问责建议，明确责任人。', owner: '李静怡' },
      { date: '2026-11-20', action: '整改措施落地与复核材料归集。', owner: '吴倩' }
    ]
  }
];

const seedAuthorities = (): Authority[] => [
  {
    id: 'AUTH-01',
    code: 'GRC-AUTH-001',
    item: '日常经营性资金支付审批',
    level: 'DEPT',
    approver: '部门负责人',
    amountLimit: 50,
    scope: '部门日常费用报销与经营性支出',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    status: 'ACTIVE',
    overruns: []
  },
  {
    id: 'AUTH-02',
    code: 'GRC-AUTH-002',
    item: '单笔采购合同签订授权',
    level: 'GM',
    approver: '总经理',
    amountLimit: 2000,
    scope: '采购与服务类合同单笔签署',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    status: 'ACTIVE',
    overruns: [
      {
        date: '2026-05-16',
        item: '信息化平台建设合同',
        amount: 2350,
        approver: '高建军',
        reason: '紧急立项，未履行董事会授权程序'
      }
    ]
  },
  {
    id: 'AUTH-03',
    code: 'GRC-AUTH-003',
    item: '对外投资与担保事项审批',
    level: 'BOARD',
    approver: '董事会',
    amountLimit: 5000,
    scope: '对外股权投资、融资担保及资产处置',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    status: 'ACTIVE',
    overruns: []
  },
  {
    id: 'AUTH-04',
    code: 'GRC-AUTH-004',
    item: '子企业日常经营支出审批',
    level: 'GM',
    approver: '子企业总经理',
    amountLimit: 300,
    scope: '所属单位经营性支出与采购',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    status: 'ACTIVE',
    overruns: [
      {
        date: '2026-06-08',
        item: '生产备件批量采购',
        amount: 420,
        approver: '段永强',
        reason: '生产保供需要，超出子企业授权额度'
      }
    ]
  },
  {
    id: 'AUTH-05',
    code: 'GRC-AUTH-005',
    item: '工程项目分包合同签订授权',
    level: 'GM',
    approver: '总经理',
    amountLimit: 1500,
    scope: '工程分包与劳务协作合同签署',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    status: 'ACTIVE',
    overruns: []
  },
  {
    id: 'AUTH-06',
    code: 'GRC-AUTH-006',
    item: '关键岗位人事任免建议提名',
    level: 'BOARD',
    approver: '董事会',
    amountLimit: 0,
    scope: '中层正职及子企业负责人任免提名',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    status: 'ACTIVE',
    overruns: []
  },
  {
    id: 'AUTH-07',
    code: 'GRC-AUTH-007',
    item: '部门专项费用支出审批',
    level: 'DEPT',
    approver: '部门负责人',
    amountLimit: 20,
    scope: '差旅、会议与培训专项费用',
    startDate: '2025-01-01',
    endDate: '2025-12-31',
    status: 'EXPIRED',
    overruns: []
  },
  {
    id: 'AUTH-08',
    code: 'GRC-AUTH-008',
    item: '历史采购框架协议签订授权',
    level: 'GM',
    approver: '总经理',
    amountLimit: 800,
    scope: '上年度框架协议与年度采购计划',
    startDate: '2025-01-01',
    endDate: '2025-12-31',
    status: 'EXPIRED',
    overruns: []
  },
  {
    id: 'AUTH-09',
    code: 'GRC-AUTH-009',
    item: '暂停执行的对外担保授权',
    level: 'BOARD',
    approver: '董事会',
    amountLimit: 1000,
    scope: '对外融资担保事项（已收回）',
    startDate: '2026-01-01',
    endDate: '2026-06-30',
    status: 'REVOKED',
    overruns: []
  },
  {
    id: 'AUTH-10',
    code: 'GRC-AUTH-010',
    item: '合同用印与法定代表人授权委托',
    level: 'GM',
    approver: '法定代表人',
    amountLimit: 0,
    scope: '对外合同、证明文件用印及授权委托书',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    status: 'ACTIVE',
    overruns: []
  }
];

const seedPolicies = (): Policy[] => [
  {
    id: 'POL-01',
    code: 'GRC-POL-001',
    name: '内部控制管理办法',
    ownerDept: '内控合规部',
    version: 'V3.0',
    publishDate: '2026-01-20',
    status: 'EFFECTIVE',
    chapters: [
      { title: '总则', summary: '明确内控目标、适用范围、组织职责与基本原则。' },
      { title: '风险评估', summary: '规定风险辨识、打分、分级与应对策略选择要求。' },
      { title: '控制活动', summary: '规范授权审批、不相容分离、会计系统、财产保护等控制措施。' },
      { title: '监督与评价', summary: '明确内控自评、缺陷认定、整改跟踪与报告机制。' }
    ],
    revisions: [
      { date: '2026-01-20', version: 'V3.0', note: '结合最新内控规范修订缺陷认定与报告条款。', editor: '周明哲' },
      { date: '2024-05-10', version: 'V2.1', note: '补充信息化控制与数据安全相关要求。', editor: '吴倩' }
    ],
    linkedProcesses: ['资金支付流程', '采购招标流程', '工程项目分包流程']
  },
  {
    id: 'POL-02',
    code: 'GRC-POL-002',
    name: '授权审批管理制度',
    ownerDept: '内控合规部',
    version: 'V2.2',
    publishDate: '2026-02-15',
    status: 'EFFECTIVE',
    chapters: [
      { title: '授权层级', summary: '划分董事会、总经理办公会、部门三级授权边界。' },
      { title: '额度与期限', summary: '明确各类事项审批额度、期限与授权收回条件。' },
      { title: '越权处理', summary: '规定超授权事项的报告、追认与追责程序。' }
    ],
    revisions: [{ date: '2026-02-15', version: 'V2.2', note: '补充子企业分级授权与担保事项条款。', editor: '李静怡' }],
    linkedProcesses: ['资金支付流程', '合同签订流程']
  },
  {
    id: 'POL-03',
    code: 'GRC-POL-003',
    name: '风险评估与应对管理办法',
    ownerDept: '内控合规部',
    version: 'V1.4',
    publishDate: '2026-03-01',
    status: 'EFFECTIVE',
    chapters: [
      { title: '风险分类', summary: '按战略、财务、运营、合规、信息、舞弊等维度分类。' },
      { title: '评估流程', summary: '规定固有风险与剩余风险打分、复核与排序方法。' },
      { title: '应对措施', summary: '明确规避、降低、转移、接受四类策略与跟踪周期。' }
    ],
    revisions: [{ date: '2026-03-01', version: 'V1.4', note: '对齐集团风险偏好口径与容忍度指标。', editor: '郑海峰' }],
    linkedProcesses: ['风险辨识与评估流程']
  },
  {
    id: 'POL-04',
    code: 'GRC-POL-004',
    name: '采购与招投标管理制度',
    ownerDept: '采购中心',
    version: 'V2.5',
    publishDate: '2026-04-10',
    status: 'EFFECTIVE',
    chapters: [
      { title: '采购方式', summary: '明确招标、询比价、竞争性谈判与单一来源适用条件。' },
      { title: '评标与定标', summary: '规范评标委员会组成、回避与定标审批程序。' },
      { title: '供应商管理', summary: '规定准入、评估、退出与信用档案维护要求。' }
    ],
    revisions: [
      { date: '2026-04-10', version: 'V2.5', note: '补充电子化采购与供应商廉洁承诺条款。', editor: '何志远' }
    ],
    linkedProcesses: ['采购招标流程']
  },
  {
    id: 'POL-05',
    code: 'GRC-POL-005',
    name: '资金与支付管理办法',
    ownerDept: '财务部',
    version: 'V3.1',
    publishDate: '2026-01-05',
    status: 'EFFECTIVE',
    chapters: [
      { title: '账户与资金', summary: '规范银行账户开立、使用与资金归集管理。' },
      { title: '支付审批', summary: '明确支付申请、复核、审批与出纳付款职责分离。' },
      { title: '对账与稽核', summary: '规定银企对账、票据保管与资金稽核要求。' }
    ],
    revisions: [{ date: '2026-01-05', version: 'V3.1', note: '补充大额支付双人复核与预警阈值。', editor: '黄丽华' }],
    linkedProcesses: ['资金支付流程']
  },
  {
    id: 'POL-06',
    code: 'GRC-POL-006',
    name: '合同与用印管理制度',
    ownerDept: '法务部',
    version: 'V2.0',
    publishDate: '2025-11-20',
    status: 'REVISED',
    chapters: [
      { title: '合同审查', summary: '规范合同送审、会签与法律意见出具流程。' },
      { title: '用印管理', summary: '明确印章使用审批、登记与用印分离控制。' }
    ],
    revisions: [
      { date: '2026-06-30', version: 'V2.1', note: '修订电子合同与线上用印条款（审议中）。', editor: '宋佳琪' }
    ],
    linkedProcesses: ['合同签订流程']
  },
  {
    id: 'POL-07',
    code: 'GRC-POL-007',
    name: '关键岗位轮岗与强制休假制度',
    ownerDept: '人力资源部',
    version: 'V1.2',
    publishDate: '2025-06-18',
    status: 'EFFECTIVE',
    chapters: [
      { title: '岗位范围', summary: '明确资金、采购、合同、系统权限等关键岗位清单。' },
      { title: '轮岗安排', summary: '规定轮岗周期、强制休假与交接监交要求。' }
    ],
    revisions: [{ date: '2025-06-18', version: 'V1.2', note: '补充子企业关键岗位覆盖范围。', editor: '罗晓梅' }],
    linkedProcesses: ['人事任免与岗位交接流程']
  },
  {
    id: 'POL-08',
    code: 'GRC-POL-008',
    name: '信息系统权限与变更管理办法',
    ownerDept: '信息技术部',
    version: 'V1.6',
    publishDate: '2026-02-28',
    status: 'EFFECTIVE',
    chapters: [
      { title: '权限申请', summary: '规范账号开通、角色授权与到期回收流程。' },
      { title: '变更与日志', summary: '规定系统变更评审、上线验证与日志审计要求。' }
    ],
    revisions: [
      { date: '2026-02-28', version: 'V1.6', note: '补充权限季度复核与离职即时回收要求。', editor: '高建军' }
    ],
    linkedProcesses: ['系统权限管理流程']
  },
  {
    id: 'POL-09',
    code: 'GRC-POL-009',
    name: '内部审计与内控检查管理办法',
    ownerDept: '内控合规部',
    version: 'V1.0',
    publishDate: '2023-09-12',
    status: 'REPEALED',
    chapters: [{ title: '废止说明', summary: '原办法相关条款已并入内控管理办法与审计检查规程。' }],
    revisions: [
      { date: '2026-01-10', version: 'V1.0', note: '制度废止，条款并入现行有效制度体系。', editor: '周明哲' }
    ],
    linkedProcesses: []
  },
  {
    id: 'POL-10',
    code: 'GRC-POL-010',
    name: '工程项目分包与结算管理制度',
    ownerDept: '工程管理部',
    version: 'V2.3',
    publishDate: '2025-12-05',
    status: 'REVISED',
    chapters: [
      { title: '分包准入', summary: '规范分包商资质审查与准入名单管理。' },
      { title: '计量结算', summary: '明确工程量确认、结算审核与付款节点控制。' }
    ],
    revisions: [
      { date: '2026-07-10', version: 'V2.4', note: '修订分包比价与现场签证条款（审议中）。', editor: '崔国栋' }
    ],
    linkedProcesses: ['工程项目分包流程']
  }
];

const seedKpis = (): Kpi[] => [
  {
    id: 'KPI-01',
    code: 'GRC-KPI-001',
    name: '内控成熟度等级',
    category: 'MATURITY',
    target: 4,
    actual: 3.6,
    unit: '级',
    ownerName: '周明哲',
    period: '2026 年度',
    trend: [3.1, 3.2, 3.2, 3.3, 3.3, 3.4, 3.4, 3.5, 3.5, 3.5, 3.6, 3.6],
    remark: '按五级成熟度模型评估，目标 4 级（量化管理级）。'
  },
  {
    id: 'KPI-02',
    code: 'GRC-KPI-002',
    name: '内控缺陷整改闭环率',
    category: 'REMEDIATION',
    target: 95,
    actual: 88,
    unit: '%',
    ownerName: '吴倩',
    period: '2026 年度',
    trend: [70, 72, 74, 76, 78, 80, 81, 83, 84, 85, 87, 88],
    remark: '按季度跟踪缺陷销项，目标 95% 以上。'
  },
  {
    id: 'KPI-03',
    code: 'GRC-KPI-003',
    name: '内控制度覆盖率',
    category: 'COVERAGE',
    target: 100,
    actual: 96,
    unit: '%',
    ownerName: '李静怡',
    period: '2026 年度',
    trend: [88, 89, 90, 91, 92, 93, 93, 94, 94, 95, 96, 96],
    remark: '核心业务流程均有现行制度覆盖。'
  },
  {
    id: 'KPI-04',
    code: 'GRC-KPI-004',
    name: '风险评估完成率',
    category: 'ASSESSMENT',
    target: 100,
    actual: 92,
    unit: '%',
    ownerName: '郑海峰',
    period: '2026 年度',
    trend: [60, 65, 70, 74, 78, 81, 84, 86, 88, 90, 91, 92],
    remark: '在册风险点年度评估覆盖率。'
  },
  {
    id: 'KPI-05',
    code: 'GRC-KPI-005',
    name: '内控自评完成率',
    category: 'SELF_EVAL',
    target: 100,
    actual: 79,
    unit: '%',
    ownerName: '周明哲',
    period: '2026 年度',
    trend: [30, 38, 45, 52, 58, 63, 67, 70, 72, 75, 77, 79],
    remark: '部门与子企业自评问卷回收完成率。'
  },
  {
    id: 'KPI-06',
    code: 'GRC-KPI-006',
    name: '关键控制测试有效率',
    category: 'COVERAGE',
    target: 90,
    actual: 86,
    unit: '%',
    ownerName: '吴倩',
    period: '2026 年度',
    trend: [80, 81, 82, 83, 83, 84, 84, 85, 85, 86, 86, 86],
    remark: '穿行测试与控制测试样本中有效控制占比。'
  },
  {
    id: 'KPI-07',
    code: 'GRC-KPI-007',
    name: '内控培训完成率',
    category: 'SELF_EVAL',
    target: 98,
    actual: 72,
    unit: '%',
    ownerName: '罗晓梅',
    period: '2026 年度',
    trend: [20, 28, 35, 42, 48, 55, 60, 64, 67, 69, 71, 72],
    remark: '关键岗位及全员内控合规培训完成率。'
  },
  {
    id: 'KPI-08',
    code: 'GRC-KPI-008',
    name: '重大风险应对措施落地率',
    category: 'ASSESSMENT',
    target: 90,
    actual: 83,
    unit: '%',
    ownerName: '郑海峰',
    period: '2026 年度',
    trend: [65, 68, 70, 72, 74, 76, 78, 79, 80, 81, 82, 83],
    remark: '重大风险应对措施按期落地比例。'
  }
];

// ---------------- 状态与复位 ----------------

export const grcCoreMainState = reactive({
  orgs: [] as OrgNode[],
  plans: [] as GrcPlan[],
  decisions: [] as DecisionItem[],
  authorities: [] as Authority[],
  policies: [] as Policy[],
  kpis: [] as Kpi[]
});

export function resetGrcCoreMainDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  grcCoreMainState.orgs = clone(seedOrgs());
  grcCoreMainState.plans = clone(seedPlans());
  grcCoreMainState.decisions = clone(seedDecisions());
  grcCoreMainState.authorities = clone(seedAuthorities());
  grcCoreMainState.policies = clone(seedPolicies());
  grcCoreMainState.kpis = clone(seedKpis());
}

resetGrcCoreMainDemo();

// ---------------- 通用工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

let seq = 2000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

// ---------------- 组织 ----------------

export function orgTree(): OrgNode[] {
  return JSON.parse(JSON.stringify(grcCoreMainState.orgs)) as OrgNode[];
}

export function orgNodeDetail(id: string): OrgNode {
  const n = grcCoreMainState.orgs.find(x => x.id === id);
  if (!n) throw new Error('AUD-GRC-404 组织节点不存在');
  return JSON.parse(JSON.stringify(n)) as OrgNode;
}

export function orgNodeUpdateDuties(id: string, duties: string[]): void {
  const n = grcCoreMainState.orgs.find(x => x.id === id);
  if (!n) throw new Error('AUD-GRC-404 组织节点不存在');
  const clean = duties.map(d => d.trim()).filter(Boolean);
  if (!clean.length) throw new Error('职责清单不能为空');
  n.duties = clean;
}

export function orgPositionPage(
  nodeId: string,
  query: { keyword?: string; pageNum?: number; pageSize?: number }
): PageData<OrgPosition> {
  const node = grcCoreMainState.orgs.find(x => x.id === nodeId);
  const list = node ? node.people : [];
  const text = kw(query.keyword);
  const scope = list.filter(p => {
    if (text) {
      const hit = [p.name, p.title, p.dept, p.dutyText].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

// ---------------- 年度计划 ----------------

export function planPage(query: PlanQuery): PageData<GrcPlan> {
  const text = kw(query.keyword);
  const scope = grcCoreMainState.plans.filter(p => {
    if (query.year && p.year !== Number(query.year)) return false;
    if (query.status && p.status !== query.status) return false;
    if (text) {
      const hit = [p.code, p.title, p.ownerDept, p.ownerName, p.remark].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function planDetail(id: string): GrcPlan {
  const p = grcCoreMainState.plans.find(x => x.id === id || x.code === id);
  if (!p) throw new Error('AUD-GRC-404 年度计划不存在');
  return JSON.parse(JSON.stringify(p)) as GrcPlan;
}

export function planCreate(cmd: PlanCmd): string {
  if (!cmd.title.trim()) throw new Error('请填写计划事项名称');
  if (!cmd.ownerDept.trim()) throw new Error('请填写牵头部门');
  if (!cmd.startDate || !cmd.endDate) throw new Error('请选择计划起止日期');
  const id = uid('PLAN');
  const code = `GP-${cmd.year}-${String(grcCoreMainState.plans.length + 1).padStart(2, '0')}`;
  grcCoreMainState.plans.unshift({
    id,
    code,
    year: Number(cmd.year) || 2026,
    title: cmd.title.trim(),
    ownerDept: cmd.ownerDept.trim(),
    ownerName: cmd.ownerName.trim() || '未指定',
    startDate: cmd.startDate,
    endDate: cmd.endDate,
    progress: 0,
    status: 'PLANNING',
    milestones: [
      { name: '计划启动与任务分解', planDate: cmd.startDate, status: 'IN_PROGRESS' },
      { name: '阶段性成果复核', planDate: cmd.endDate, status: 'PENDING' }
    ],
    remark: cmd.remark.trim()
  });
  return id;
}

export function planUpdateProgress(id: string, progress: number): void {
  const p = grcCoreMainState.plans.find(x => x.id === id || x.code === id);
  if (!p) throw new Error('AUD-GRC-404 年度计划不存在');
  const v = Math.min(100, Math.max(0, Number(progress) || 0));
  p.progress = v;
  if (v >= 100) p.status = 'DONE';
  else if (p.status === 'DONE') p.status = 'IN_PROGRESS';
  else p.status = p.status === 'PLANNING' ? 'IN_PROGRESS' : p.status;
}

// ---------------- 决策事项 ----------------

export function decisionPage(query: DecisionQuery): PageData<DecisionItem> {
  const text = kw(query.keyword);
  const scope = grcCoreMainState.decisions.filter(d => {
    if (query.level && d.level !== query.level) return false;
    if (query.execStatus && d.execStatus !== query.execStatus) return false;
    if (text) {
      const hit = [d.code, d.subject, d.topic, d.basis].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function decisionDetail(id: string): DecisionItem {
  const d = grcCoreMainState.decisions.find(x => x.id === id || x.code === id);
  if (!d) throw new Error('AUD-GRC-404 决策事项不存在');
  return JSON.parse(JSON.stringify(d)) as DecisionItem;
}

export function decisionCreate(cmd: DecisionCmd): string {
  if (!cmd.subject.trim()) throw new Error('请填写决策事项名称');
  if (!cmd.decisionDate) throw new Error('请选择决策日期');
  const id = uid('DEC');
  grcCoreMainState.decisions.unshift({
    id,
    code: `GRC-DEC-${String(grcCoreMainState.decisions.length + 1).padStart(3, '0')}`,
    subject: cmd.subject.trim(),
    level: cmd.level,
    topic: cmd.topic.trim() || '未指定议题',
    decisionDate: cmd.decisionDate,
    execStatus: 'NOT_STARTED',
    basis: cmd.basis.trim() || '依据公司章程及议事规则相关要求。',
    attendees: [],
    track: [{ date: cmd.decisionDate, action: '事项登记，待上会审议。', owner: '内控合规部' }]
  });
  return id;
}

export function decisionAdvance(id: string, execStatus: ExecStatus): void {
  const d = grcCoreMainState.decisions.find(x => x.id === id || x.code === id);
  if (!d) throw new Error('AUD-GRC-404 决策事项不存在');
  d.execStatus = execStatus;
  const labelMap: Record<ExecStatus, string> = {
    NOT_STARTED: '尚未启动执行',
    EXECUTING: '执行中',
    DONE: '执行完成',
    BLOCKED: '执行受阻'
  };
  d.track.push({
    date: dayjs().format('YYYY-MM-DD'),
    action: `执行状态更新为：${labelMap[execStatus]}。`,
    owner: '内控合规部'
  });
}

// ---------------- 授权体系 ----------------

export function authorityPage(query: AuthorityQuery): PageData<Authority> {
  const text = kw(query.keyword);
  const scope = grcCoreMainState.authorities.filter(a => {
    if (query.level && a.level !== query.level) return false;
    if (query.status && a.status !== query.status) return false;
    if (text) {
      const hit = [a.code, a.item, a.approver, a.scope].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function authorityDetail(id: string): Authority {
  const a = grcCoreMainState.authorities.find(x => x.id === id || x.code === id);
  if (!a) throw new Error('AUD-GRC-404 授权事项不存在');
  return JSON.parse(JSON.stringify(a)) as Authority;
}

export function authorityOverruns(): AuthorityOverrun[] {
  return grcCoreMainState.authorities.flatMap(a => a.overruns.map(o => ({ ...o, item: a.item, code: a.code })));
}

export function authorityCreate(cmd: AuthorityCmd): string {
  if (!cmd.item.trim()) throw new Error('请填写授权事项');
  if (!cmd.approver.trim()) throw new Error('请填写审批人');
  if (!cmd.startDate || !cmd.endDate) throw new Error('请选择授权期限');
  const id = uid('AUTH');
  grcCoreMainState.authorities.unshift({
    id,
    code: `GRC-AUTH-${String(grcCoreMainState.authorities.length + 1).padStart(3, '0')}`,
    item: cmd.item.trim(),
    level: cmd.level,
    approver: cmd.approver.trim(),
    amountLimit: Math.max(0, Number(cmd.amountLimit) || 0),
    scope: cmd.scope.trim() || '未明确范围',
    startDate: cmd.startDate,
    endDate: cmd.endDate,
    status: 'ACTIVE',
    overruns: []
  });
  return id;
}

export function authorityRevoke(id: string): void {
  const a = grcCoreMainState.authorities.find(x => x.id === id || x.code === id);
  if (!a) throw new Error('AUD-GRC-404 授权事项不存在');
  if (a.status === 'REVOKED') throw new Error('该授权已被收回');
  a.status = 'REVOKED';
}

export function authorityRenew(id: string, endDate: string): void {
  const a = grcCoreMainState.authorities.find(x => x.id === id || x.code === id);
  if (!a) throw new Error('AUD-GRC-404 授权事项不存在');
  if (!endDate) throw new Error('请选择授权截止日期');
  a.endDate = endDate;
  if (a.status === 'EXPIRED') a.status = 'ACTIVE';
}

// ---------------- 制度库 ----------------

export function policyPage(query: PolicyQuery): PageData<Policy> {
  const text = kw(query.keyword);
  const scope = grcCoreMainState.policies.filter(p => {
    if (query.ownerDept && p.ownerDept !== query.ownerDept) return false;
    if (query.status && p.status !== query.status) return false;
    if (text) {
      const hit = [p.code, p.name, p.ownerDept, p.version].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function policyDetail(id: string): Policy {
  const p = grcCoreMainState.policies.find(x => x.id === id || x.code === id);
  if (!p) throw new Error('AUD-GRC-404 制度不存在');
  return JSON.parse(JSON.stringify(p)) as Policy;
}

export function policyDeptOptions(): string[] {
  return [...new Set(grcCoreMainState.policies.map(p => p.ownerDept))].sort();
}

export function policyCreate(cmd: PolicyCmd): string {
  if (!cmd.name.trim()) throw new Error('请填写制度名称');
  if (!cmd.ownerDept.trim()) throw new Error('请填写归口部门');
  const id = uid('POL');
  grcCoreMainState.policies.unshift({
    id,
    code: `GRC-POL-${String(grcCoreMainState.policies.length + 1).padStart(3, '0')}`,
    name: cmd.name.trim(),
    ownerDept: cmd.ownerDept.trim(),
    version: cmd.version.trim() || 'V1.0',
    publishDate: dayjs().format('YYYY-MM-DD'),
    status: 'EFFECTIVE',
    chapters: cmd.chapters.length ? cmd.chapters : [{ title: '总则', summary: '制度总则与适用范围。' }],
    revisions: [
      {
        date: dayjs().format('YYYY-MM-DD'),
        version: cmd.version.trim() || 'V1.0',
        note: '制度新建发布。',
        editor: '内控合规部'
      }
    ],
    linkedProcesses: cmd.linkedProcesses
  });
  return id;
}

export function policyPublish(id: string): void {
  const p = grcCoreMainState.policies.find(x => x.id === id || x.code === id);
  if (!p) throw new Error('AUD-GRC-404 制度不存在');
  p.status = 'EFFECTIVE';
  p.publishDate = dayjs().format('YYYY-MM-DD');
}

export function policyRepeal(id: string): void {
  const p = grcCoreMainState.policies.find(x => x.id === id || x.code === id);
  if (!p) throw new Error('AUD-GRC-404 制度不存在');
  if (p.status === 'REPEALED') throw new Error('该制度已废止');
  p.status = 'REPEALED';
  p.revisions.push({
    date: dayjs().format('YYYY-MM-DD'),
    version: p.version,
    note: '制度废止，相关条款并入现行制度体系。',
    editor: '内控合规部'
  });
}

// ---------------- KPI ----------------

export function kpiList(): Kpi[] {
  return JSON.parse(JSON.stringify(grcCoreMainState.kpis)) as Kpi[];
}

export function kpiPage(query: KpiQuery): PageData<Kpi> {
  const text = kw(query.keyword);
  const scope = grcCoreMainState.kpis.filter(k => {
    if (query.category && k.category !== query.category) return false;
    if (text) {
      const hit = [k.code, k.name, k.ownerName, k.remark].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function kpiDetail(id: string): Kpi {
  const k = grcCoreMainState.kpis.find(x => x.id === id || x.code === id);
  if (!k) throw new Error('AUD-GRC-404 内控 KPI 不存在');
  return JSON.parse(JSON.stringify(k)) as Kpi;
}

export function kpiCreate(cmd: KpiCmd): string {
  if (!cmd.name.trim()) throw new Error('请填写指标名称');
  const id = uid('KPI');
  grcCoreMainState.kpis.unshift({
    id,
    code: `GRC-KPI-${String(grcCoreMainState.kpis.length + 1).padStart(3, '0')}`,
    name: cmd.name.trim(),
    category: cmd.category,
    target: Number(cmd.target) || 0,
    actual: Number(cmd.actual) || 0,
    unit: cmd.unit.trim() || '项',
    ownerName: cmd.ownerName.trim() || '未指定',
    period: cmd.period.trim() || '2026 年度',
    trend: [Number(cmd.actual) || 0],
    remark: cmd.remark.trim()
  });
  return id;
}

export function kpiStats(): { total: number; onTarget: number; below: number; avgMaturity: number } {
  const list = grcCoreMainState.kpis;
  const onTarget = list.filter(k => k.actual >= k.target).length;
  return {
    total: list.length,
    onTarget,
    below: list.length - onTarget,
    avgMaturity: 0
  };
}
