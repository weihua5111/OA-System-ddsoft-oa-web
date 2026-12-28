/**
 * 20261225-chenweihua：W08 审计资源域演示内存库（reactive）。
 * 覆盖：审计人员库、资源排期负荷（人员×月份热力）、冲突清单、外聘申请与考核、审计机构/章程制度、绩效考核。
 * 演示态新增 / 编辑 / 审批 / 考核 / 发布新版本 / 废止 / 打分均实时改写本内存库，resetResCoreDemo() 复位。
 * 口径对齐后端：证书 90 天内到期红色预警；外聘审批必须留意见；已发布制度不可直接编辑。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 类型定义 ----------------

export type StaffCertStatus = 'HOLDER' | 'NEAR_EXPIRY' | 'EXPIRED';
export type StaffStatus = 'ON_POST' | 'LEAVE' | 'OFF_POST';
export type HeatLevel = 'IDLE' | 'NORMAL' | 'BUSY' | 'OVERLOAD';
export type ExternalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type CharterStatus = 'CURRENT' | 'REVISING' | 'DEPRECATED';
export type PerfStage = 'SELF' | 'LEADER' | 'CALIBRATE' | 'RESULT';
export type PerfGrade = 'A' | 'B' | 'C' | 'D';

export const STAFF_STATUS_MAP: Record<StaffStatus, string> = {
  ON_POST: '在岗',
  LEAVE: '请假',
  OFF_POST: '离岗'
};

export const HEAT_LEVEL_MAP: Record<HeatLevel, string> = {
  IDLE: '空闲',
  NORMAL: '正常',
  BUSY: '紧张',
  OVERLOAD: '超载'
};

export const EXTERNAL_STATUS_MAP: Record<ExternalStatus, string> = {
  PENDING: '待审批',
  APPROVED: '已批准',
  REJECTED: '已驳回'
};

export const CHARTER_STATUS_MAP: Record<CharterStatus, string> = {
  CURRENT: '现行有效',
  REVISING: '修订中',
  DEPRECATED: '已废止'
};

export const PERF_STAGE_MAP: Record<PerfStage, string> = {
  SELF: '自评',
  LEADER: '上级评',
  CALIBRATE: '校准',
  RESULT: '结果'
};

export interface Staff {
  id: string;
  code: string;
  name: string;
  dept: string;
  tags: string[];
  title: string;
  certName: string;
  certNo: string;
  certExpiry: string;
  availableRate: number;
  hireDate: string;
  status: StaffStatus;
  currentProjects: string[];
  remark: string;
}

export interface HeatCell {
  month: string;
  load: number;
  level: HeatLevel;
}

export interface HeatRow {
  staffId: string;
  staffName: string;
  dept: string;
  cells: HeatCell[];
}

export interface ResourceConflict {
  id: string;
  staffId: string;
  staffName: string;
  dept: string;
  month: string;
  load: number;
  projects: string[];
  note: string;
}

export interface ExternalHire {
  id: string;
  code: string;
  applicant: string;
  firm: string;
  role: string;
  startDate: string;
  endDate: string;
  days: number;
  dailyFee: number;
  status: ExternalStatus;
  opinion: string;
  createdAt: string;
}

export interface ExternalEval {
  id: string;
  hireId: string;
  firm: string;
  role: string;
  evaluator: string;
  score: number;
  conclusion: string;
  evaluatedAt: string;
}

export interface OrgUnit {
  id: string;
  code: string;
  name: string;
  parentId: string;
  head: string;
  headTitle: string;
  memberCount: number;
  desc: string;
  children: OrgUnit[];
}

export interface CharterVersion {
  version: string;
  date: string;
  operator: string;
  note: string;
}

export interface CharterDoc {
  id: string;
  code: string;
  title: string;
  category: string;
  version: string;
  effectiveDate: string;
  status: CharterStatus;
  owner: string;
  summary: string;
  versions: CharterVersion[];
}

export interface PerfScheme {
  id: string;
  year: number;
  title: string;
  dimension: string[];
  weight: number[];
  cycle: string;
  desc: string;
}

export interface PerfReview {
  id: string;
  code: string;
  staffName: string;
  dept: string;
  year: number;
  stage: PerfStage;
  grade: PerfGrade | '';
  selfScore: number;
  leaderScore: number;
  resultScore: number;
  summary: string;
  updatedAt: string;
}

export interface StaffQuery {
  keyword?: string;
  tag?: string | null;
  title?: string | null;
  certStatus?: string | null;
  pageNum?: number;
  pageSize?: number;
}

export interface StaffCmd {
  name: string;
  dept: string;
  tags: string;
  title: string;
  certName: string;
  certNo: string;
  certExpiry: string;
  availableRate: number;
  remark: string;
}

export interface ExternalCmd {
  firm: string;
  role: string;
  startDate: string;
  endDate: string;
  days: number;
  dailyFee: number;
  remark: string;
}

export interface CharterCmd {
  title: string;
  category: string;
  owner: string;
  summary: string;
}

export interface OrgUnitCmd {
  id?: string;
  parentId?: string;
  name: string;
  head: string;
  headTitle: string;
  memberCount: number;
  desc: string;
}

export interface PerfScoreCmd {
  stage: PerfStage;
  score: number;
  summary: string;
}

export interface PerfReviewCmd {
  staffName: string;
  dept: string;
  year: number;
}

export interface PerfSchemeCmd {
  id?: string;
  year: number;
  title: string;
  cycle: string;
  dimension: string[];
  weight: number[];
  desc: string;
}

// ---------------- 状态 / 播种 / 复位 ----------------

export const resCoreState = reactive({
  staff: [] as Staff[],
  conflicts: [] as ResourceConflict[],
  externals: [] as ExternalHire[],
  evals: [] as ExternalEval[],
  units: [] as OrgUnit[],
  charters: [] as CharterDoc[],
  schemes: [] as PerfScheme[],
  reviews: [] as PerfReview[]
});

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 3000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

const MONTHS = [
  '2026-01',
  '2026-02',
  '2026-03',
  '2026-04',
  '2026-05',
  '2026-06',
  '2026-07',
  '2026-08',
  '2026-09',
  '2026-10',
  '2026-11',
  '2026-12'
];

function levelOf(load: number): HeatLevel {
  if (load > 90) return 'OVERLOAD';
  if (load >= 70) return 'BUSY';
  if (load >= 40) return 'NORMAL';
  return 'IDLE';
}

function seedStaff(): Staff[] {
  return [
    {
      id: 'STF-2026-01',
      code: 'STF-2026-01',
      name: '陈静怡',
      dept: '审计一部',
      tags: ['财务审计', '内控评价'],
      title: '高级审计师',
      certName: '注册内部审计师（CIA）',
      certNo: 'CIA-2019-1182',
      certExpiry: '2027-03-30',
      availableRate: 85,
      hireDate: '2018-07-16',
      status: 'ON_POST',
      currentProjects: ['本部综合审计', '资金管理专项审计'],
      remark: '集团财务审计骨干，牵头过多个专项项目现场负责人。'
    },
    {
      id: 'STF-2026-02',
      code: 'STF-2026-02',
      name: '李建国',
      dept: '审计一部',
      tags: ['经济责任审计', '工程审计'],
      title: '审计师',
      certName: '高级会计师',
      certNo: 'HJ-2017-0365',
      certExpiry: '2026-12-30',
      availableRate: 72,
      hireDate: '2015-03-02',
      status: 'ON_POST',
      currentProjects: ['经责审计（工程部）'],
      remark: '擅长工程结算与造价复核，经责审计经验丰富。'
    },
    {
      id: 'STF-2026-03',
      code: 'STF-2026-03',
      name: '王雅琴',
      dept: '审计二部',
      tags: ['采购合规', '供应链审计'],
      title: '审计师',
      certName: '注册会计师（CPA）',
      certNo: 'CPA-2020-4421',
      certExpiry: '2027-08-12',
      availableRate: 68,
      hireDate: '2020-09-01',
      status: 'ON_POST',
      currentProjects: ['采购与招标合规专项'],
      remark: '采购合规方向，熟悉招投标流程与供应商评价体系。'
    },
    {
      id: 'STF-2026-04',
      code: 'STF-2026-04',
      name: '赵鹏飞',
      dept: '审计二部',
      tags: ['IT 审计', '数据审计'],
      title: '工程师',
      certName: 'CISA 信息系统审计师',
      certNo: 'CISA-2022-0897',
      certExpiry: '2026-12-20',
      availableRate: 90,
      hireDate: '2021-04-12',
      status: 'ON_POST',
      currentProjects: ['信息化项目专项审计', '数据权限专项'],
      remark: '信息系统审计方向，负责系统穿行测试与数据抽样分析。'
    },
    {
      id: 'STF-2026-05',
      code: 'STF-2026-05',
      name: '刘思远',
      dept: '审计三部',
      tags: ['投资审计', '风险管理'],
      title: '高级审计师',
      certName: '注册风险管理师（FRM）',
      certNo: 'FRM-2018-0613',
      certExpiry: '2027-05-06',
      availableRate: 58,
      hireDate: '2017-11-20',
      status: 'ON_POST',
      currentProjects: ['重大对外投资投后审计'],
      remark: '投资与风险管理方向，参与集团风险地图校准工作。'
    },
    {
      id: 'STF-2026-06',
      code: 'STF-2026-06',
      name: '周晓梅',
      dept: '审计三部',
      tags: ['合规审计', '法务协同'],
      title: '审计师',
      certName: '法律职业资格证',
      certNo: 'LS-2019-2274',
      certExpiry: '2026-11-15',
      availableRate: 64,
      hireDate: '2019-08-05',
      status: 'LEAVE',
      currentProjects: [],
      remark: '合规与法务协同方向，目前休陪护假，年内返岗。'
    },
    {
      id: 'STF-2026-07',
      code: 'STF-2026-07',
      name: '吴国栋',
      dept: '审计一部',
      tags: ['费用审计', '人力审计'],
      title: '助理审计师',
      certName: '初级审计师',
      certNo: 'SJ-2023-0916',
      certExpiry: '2028-01-20',
      availableRate: 78,
      hireDate: '2023-07-03',
      status: 'ON_POST',
      currentProjects: ['本部综合审计'],
      remark: '现场抽凭与底稿编制主力，正在备考中级审计师。'
    },
    {
      id: 'STF-2026-08',
      code: 'STF-2026-08',
      name: '郑丽华',
      dept: '审计二部',
      tags: ['销售回款', '资产审计'],
      title: '审计师',
      certName: '注册内部审计师（CIA）',
      certNo: 'CIA-2021-1755',
      certExpiry: '2027-09-28',
      availableRate: 52,
      hireDate: '2020-03-16',
      status: 'ON_POST',
      currentProjects: ['区域收入与回款专项'],
      remark: '收入循环与存货资产方向，关注账龄与坏账计提。'
    },
    {
      id: 'STF-2026-09',
      code: 'STF-2026-09',
      name: '孙浩宇',
      dept: '审计三部',
      tags: ['工程审计', '招投标'],
      title: '助理审计师',
      certName: '一级造价工程师',
      certNo: 'ZJ-2024-0502',
      certExpiry: '2028-06-11',
      availableRate: 66,
      hireDate: '2024-02-26',
      status: 'ON_POST',
      currentProjects: ['基建技改资金专项'],
      remark: '工程造价背景，配合工程审计现场测量与结算复核。'
    },
    {
      id: 'STF-2026-10',
      code: 'STF-2026-10',
      name: '黄子涵',
      dept: '审计一部',
      tags: ['数字化审计', '模型分析'],
      title: '工程师',
      certName: '数据分析师认证',
      certNo: 'DA-2023-1188',
      certExpiry: '2026-12-08',
      availableRate: 80,
      hireDate: '2022-10-10',
      status: 'ON_POST',
      currentProjects: ['审计模型优化', '本部综合审计'],
      remark: '数字化审计方向，负责异常交易模型与可视化分析。'
    }
  ];
}

function seedHeatRows(staff: Staff[]): HeatRow[] {
  const loadSeed: Record<string, number[]> = {
    'STF-2026-01': [62, 70, 82, 88, 76, 64, 50, 55, 70, 84, 92, 78],
    'STF-2026-02': [55, 60, 72, 68, 58, 52, 48, 50, 62, 74, 88, 82],
    'STF-2026-03': [48, 52, 66, 74, 70, 60, 46, 50, 66, 78, 72, 64],
    'STF-2026-04': [58, 64, 76, 84, 92, 86, 60, 58, 72, 86, 95, 80],
    'STF-2026-05': [40, 46, 58, 64, 72, 66, 52, 48, 56, 60, 64, 58],
    'STF-2026-06': [66, 62, 58, 40, 30, 24, 24, 24, 30, 44, 56, 52],
    'STF-2026-07': [50, 56, 64, 70, 66, 54, 40, 42, 58, 68, 76, 70],
    'STF-2026-08': [44, 48, 56, 62, 58, 48, 38, 40, 52, 58, 60, 52],
    'STF-2026-09': [38, 42, 50, 58, 66, 60, 46, 44, 54, 62, 66, 60],
    'STF-2026-10': [52, 58, 70, 78, 84, 72, 50, 54, 70, 82, 90, 76]
  };
  return staff.map(s => ({
    staffId: s.id,
    staffName: s.name,
    dept: s.dept,
    cells: MONTHS.map((m, i) => {
      const load = loadSeed[s.id]?.[i] ?? 50;
      return { month: m, load, level: levelOf(load) };
    })
  }));
}

function seedConflicts(staff: Staff[]): ResourceConflict[] {
  const byId = new Map(staff.map(s => [s.id, s]));
  const raw: Array<[string, string, number, string[]]> = [
    ['STF-2026-01', '2026-11', 92, ['本部综合审计', '资金管理专项审计']],
    ['STF-2026-04', '2026-05', 92, ['信息化项目专项审计', '数据权限专项']],
    ['STF-2026-04', '2026-11', 95, ['信息化项目专项审计', '数据权限专项']],
    ['STF-2026-10', '2026-11', 90, ['审计模型优化', '本部综合审计']],
    ['STF-2026-02', '2026-11', 88, ['经责审计（工程部）', '基建技改资金专项']]
  ];
  return raw.map(([sid, month, load, projects], i) => {
    const s = byId.get(sid);
    return {
      id: `CF-2026-${String(i + 1).padStart(3, '0')}`,
      staffId: sid,
      staffName: s?.name || sid,
      dept: s?.dept || '-',
      month,
      load,
      projects,
      note: `同期并行 ${projects.length} 个项目，月度负荷超过 90%，建议拆分任务或增配人手。`
    };
  });
}

function seedExternals(): ExternalHire[] {
  return [
    {
      id: 'EXT-2026-01',
      code: 'EXT-2026-01',
      applicant: '审计一部',
      firm: '中天华信会计师事务所',
      role: '财务审计外聘专家',
      startDate: '2026-03-02',
      endDate: '2026-05-15',
      days: 42,
      dailyFee: 3800,
      status: 'APPROVED',
      opinion: '同意外聘，按专项审计方案约定交付底稿。',
      createdAt: '2026-02-10 09:20:00'
    },
    {
      id: 'EXT-2026-02',
      code: 'EXT-2026-02',
      applicant: '审计二部',
      firm: '华信工程造价咨询有限公司',
      role: '工程结算造价复核',
      startDate: '2026-04-06',
      endDate: '2026-06-30',
      days: 30,
      dailyFee: 3200,
      status: 'APPROVED',
      opinion: '同意，结算复核成果纳入审计底稿归档。',
      createdAt: '2026-03-18 14:02:00'
    },
    {
      id: 'EXT-2026-03',
      code: 'EXT-2026-03',
      applicant: '审计三部',
      firm: '众联律师事务所',
      role: '合规与法律意见支持',
      startDate: '2026-05-11',
      endDate: '2026-07-20',
      days: 18,
      dailyFee: 4500,
      status: 'PENDING',
      opinion: '',
      createdAt: '2026-04-28 10:40:00'
    },
    {
      id: 'EXT-2026-04',
      code: 'EXT-2026-04',
      applicant: '审计二部',
      firm: '数智信息咨询有限公司',
      role: 'IT 审计外聘顾问',
      startDate: '2026-06-01',
      endDate: '2026-07-10',
      days: 24,
      dailyFee: 4200,
      status: 'PENDING',
      opinion: '',
      createdAt: '2026-05-20 16:15:00'
    },
    {
      id: 'EXT-2026-05',
      code: 'EXT-2026-05',
      applicant: '审计一部',
      firm: '天成资产评估事务所',
      role: '资产评估技术支持',
      startDate: '2026-07-06',
      endDate: '2026-08-30',
      days: 16,
      dailyFee: 3600,
      status: 'REJECTED',
      opinion: '驳回：本年度资产评估事项可由内部团队完成，无需外聘。',
      createdAt: '2026-06-02 11:08:00'
    },
    {
      id: 'EXT-2026-06',
      code: 'EXT-2026-06',
      applicant: '审计三部',
      firm: '中诚风险评估咨询公司',
      role: '投资尽调技术顾问',
      startDate: '2026-08-03',
      endDate: '2026-09-25',
      days: 20,
      dailyFee: 4000,
      status: 'APPROVED',
      opinion: '同意外聘，尽调口径与审计方案保持一致。',
      createdAt: '2026-07-12 09:50:00'
    },
    {
      id: 'EXT-2026-07',
      code: 'EXT-2026-07',
      applicant: '审计二部',
      firm: '国联税务师事务所',
      role: '税务事项复核支持',
      startDate: '2026-09-07',
      endDate: '2026-10-20',
      days: 15,
      dailyFee: 3500,
      status: 'PENDING',
      opinion: '',
      createdAt: '2026-08-25 15:30:00'
    },
    {
      id: 'EXT-2026-08',
      code: 'EXT-2026-08',
      applicant: '审计一部',
      firm: '远见管理咨询有限公司',
      role: '内控体系评审专家',
      startDate: '2026-10-08',
      endDate: '2026-11-30',
      days: 22,
      dailyFee: 4100,
      status: 'APPROVED',
      opinion: '同意，评审意见纳入年度内控评价报告。',
      createdAt: '2026-09-16 10:12:00'
    }
  ];
}

function seedEvals(): ExternalEval[] {
  return [
    {
      id: 'EVA-2026-01',
      hireId: 'EXT-2026-01',
      firm: '中天华信会计师事务所',
      role: '财务审计外聘专家',
      evaluator: '陈静怡',
      score: 92,
      conclusion: '专业能力强，底稿规范，配合度高，建议后续项目继续合作。',
      evaluatedAt: '2026-05-20 17:00:00'
    },
    {
      id: 'EVA-2026-02',
      hireId: 'EXT-2026-02',
      firm: '华信工程造价咨询有限公司',
      role: '工程结算造价复核',
      evaluator: '李建国',
      score: 88,
      conclusion: '结算复核口径清晰，核减依据充分，成果可用。',
      evaluatedAt: '2026-07-05 15:20:00'
    },
    {
      id: 'EVA-2026-03',
      hireId: 'EXT-2026-06',
      firm: '中诚风险评估咨询公司',
      role: '投资尽调技术顾问',
      evaluator: '刘思远',
      score: 85,
      conclusion: '尽调材料详实，风险提示到位，个别结论可进一步补充证据。',
      evaluatedAt: '2026-09-28 11:40:00'
    },
    {
      id: 'EVA-2026-04',
      hireId: 'EXT-2026-08',
      firm: '远见管理咨询有限公司',
      role: '内控体系评审专家',
      evaluator: '王雅琴',
      score: 90,
      conclusion: '评审视角专业，提出的改进建议具有可操作性。',
      evaluatedAt: '2026-12-02 16:30:00'
    }
  ];
}

function seedUnits(): OrgUnit[] {
  const root: OrgUnit = {
    id: 'ORG-AUDIT',
    code: 'ORG-AUDIT',
    name: '集团审计部',
    parentId: '0',
    head: '高维国',
    headTitle: '审计部总经理',
    memberCount: 10,
    desc: '集团内部审计归口管理部门，向董事会审计委员会报告工作。',
    children: [
      {
        id: 'ORG-D1',
        code: 'ORG-D1',
        name: '审计一部（财务与综合审计中心）',
        parentId: 'ORG-AUDIT',
        head: '陈静怡',
        headTitle: '部门经理',
        memberCount: 4,
        desc: '财务收支、本部综合与内控评价类审计项目。',
        children: []
      },
      {
        id: 'ORG-D2',
        code: 'ORG-D2',
        name: '审计二部（合规与业务循环中心）',
        parentId: 'ORG-AUDIT',
        head: '王雅琴',
        headTitle: '部门经理',
        memberCount: 3,
        desc: '采购合规、销售回款、IT 与供应链业务循环审计。',
        children: []
      },
      {
        id: 'ORG-D3',
        code: 'ORG-D3',
        name: '审计三部（投资与风险中心）',
        parentId: 'ORG-AUDIT',
        head: '刘思远',
        headTitle: '部门经理',
        memberCount: 3,
        desc: '投资审计、经责审计、风险评估与专项调查。',
        children: [
          {
            id: 'ORG-BR1',
            code: 'ORG-BR1',
            name: '华南区域派出审计组',
            parentId: 'ORG-D3',
            head: '郑丽华',
            headTitle: '组长',
            memberCount: 1,
            desc: '常驻华南区域，负责区域经营与回款事项跟踪审计。',
            children: []
          },
          {
            id: 'ORG-BR2',
            code: 'ORG-BR2',
            name: '西部片区派出审计组',
            parentId: 'ORG-D3',
            head: '孙浩宇',
            headTitle: '组长',
            memberCount: 1,
            desc: '覆盖西部片区基建与工程类项目现场审计。',
            children: []
          }
        ]
      }
    ]
  };
  return [root];
}

function seedCharters(): CharterDoc[] {
  return [
    {
      id: 'CHAR-2026-01',
      code: 'CHAR-2026-01',
      title: '集团内部审计工作章程',
      category: '审计章程',
      version: 'V3.2',
      effectiveDate: '2025-01-10',
      status: 'CURRENT',
      owner: '审计部',
      summary: '明确内部审计的定位、职责、权限、报告路线与独立性要求，是审计工作的根本制度依据。',
      versions: [
        { version: 'V3.2', date: '2025-01-10', operator: '审计委员会', note: '按新监管要求补充独立性与报告路线条款。' },
        { version: 'V3.1', date: '2023-06-18', operator: '审计部', note: '调整审计范围与被审计单位配合义务。' },
        { version: 'V3.0', date: '2021-03-25', operator: '审计部', note: '章程整体修订发布。' }
      ]
    },
    {
      id: 'CHAR-2026-02',
      code: 'CHAR-2026-02',
      title: '审计项目立项与审批管理办法',
      category: '管理制度',
      version: 'V2.0',
      effectiveDate: '2025-03-01',
      status: 'CURRENT',
      owner: '审计一部',
      summary: '规范年度审计计划、项目立项、方案审批与立项调整流程，明确各环节审批权限。',
      versions: [
        { version: 'V2.0', date: '2025-03-01', operator: '审计部', note: '与年度计划流程衔接，细化立项审批节点。' }
      ]
    },
    {
      id: 'CHAR-2026-03',
      code: 'CHAR-2026-03',
      title: '审计工作底稿编制规范',
      category: '作业规范',
      version: 'V4.1',
      effectiveDate: '2024-11-20',
      status: 'CURRENT',
      owner: '审计二部',
      summary: '规定底稿要素、索引编号、证据留存、复核层级与归档要求，统一全集团底稿口径。',
      versions: [
        { version: 'V4.1', date: '2024-11-20', operator: '审计部', note: '补充数字化底稿与电子证据留存要求。' },
        { version: 'V4.0', date: '2022-09-08', operator: '审计部', note: '底稿规范整体修订。' }
      ]
    },
    {
      id: 'CHAR-2026-04',
      code: 'CHAR-2026-04',
      title: '审计报告出具与意见分级规则',
      category: '作业规范',
      version: 'V2.3',
      effectiveDate: '2025-06-15',
      status: 'CURRENT',
      owner: '审计三部',
      summary: '统一审计报告结构、问题定性分级、审计意见类型与征求意见、反馈采纳处理流程。',
      versions: [
        { version: 'V2.3', date: '2025-06-15', operator: '审计委员会', note: '细化问题分级与意见类型对应关系。' }
      ]
    },
    {
      id: 'CHAR-2026-05',
      code: 'CHAR-2026-05',
      title: '审计问题整改跟踪与闭环管理办法',
      category: '管理制度',
      version: 'V1.8',
      effectiveDate: '2025-04-08',
      status: 'CURRENT',
      owner: '审计一部',
      summary: '明确问题登记、整改责任、时限、复验销号与屡查屡犯升级处理机制。',
      versions: [
        { version: 'V1.8', date: '2025-04-08', operator: '审计部', note: '增加整改逾期预警与重复问题升级条款。' }
      ]
    },
    {
      id: 'CHAR-2026-06',
      code: 'CHAR-2026-06',
      title: '外聘审计机构管理与考核细则',
      category: '管理制度',
      version: 'V1.5',
      effectiveDate: '2024-08-30',
      status: 'REVISING',
      owner: '审计三部',
      summary: '规范外聘机构遴选、合同约定、过程交付与事后考核，考核结果纳入供应商后续选用参考。',
      versions: [
        { version: 'V1.5', date: '2024-08-30', operator: '审计部', note: '现行版本正在修订，补充信息安全与保密条款。' }
      ]
    },
    {
      id: 'CHAR-2026-07',
      code: 'CHAR-2026-07',
      title: '审计人员职业道德与回避规定',
      category: '合规要求',
      version: 'V2.1',
      effectiveDate: '2023-12-12',
      status: 'CURRENT',
      owner: '审计部',
      summary: '规定审计人员独立性、保密义务、利益冲突回避与廉洁从业要求。',
      versions: [
        { version: 'V2.1', date: '2023-12-12', operator: '审计委员会', note: '补充利益冲突申报与回避情形清单。' }
      ]
    },
    {
      id: 'CHAR-2026-08',
      code: 'CHAR-2026-08',
      title: '数字化审计模型与数据使用管理办法',
      category: '管理制度',
      version: 'V1.2',
      effectiveDate: '2026-01-16',
      status: 'REVISING',
      owner: '审计二部',
      summary: '规范审计数据取数、模型迭代、结果复核与数据脱敏要求，防范数据使用风险。',
      versions: [
        { version: 'V1.2', date: '2026-01-16', operator: '审计部', note: '结合数字化审计平台上线补充模型管理条款。' }
      ]
    },
    {
      id: 'CHAR-2026-09',
      code: 'CHAR-2026-09',
      title: '经济责任审计实施细则',
      category: '作业规范',
      version: 'V1.6',
      effectiveDate: '2022-05-20',
      status: 'DEPRECATED',
      owner: '审计三部',
      summary: '原经责审计实施细则，已被《领导干部经济责任审计操作指引》替代，停止执行。',
      versions: [{ version: 'V1.6', date: '2022-05-20', operator: '审计部', note: '历史版本，已废止归档。' }]
    },
    {
      id: 'CHAR-2026-10',
      code: 'CHAR-2026-10',
      title: '审计档案管理办法',
      category: '管理制度',
      version: 'V2.0',
      effectiveDate: '2024-05-28',
      status: 'CURRENT',
      owner: '审计一部',
      summary: '规定审计档案归集范围、保管期限、借阅审批与销毁流程，纸质与电子档案并行管理。',
      versions: [
        { version: 'V2.0', date: '2024-05-28', operator: '审计部', note: '补充电子档案保管期限与借阅审批要求。' }
      ]
    }
  ];
}

function seedSchemes(): PerfScheme[] {
  return [
    {
      id: 'SCH-2026-01',
      year: 2026,
      title: '2026 年度审计人员绩效考核方案',
      dimension: ['项目质量', '工时效率', '底稿规范', '问题整改贡献', '协作评价'],
      weight: [30, 20, 20, 20, 10],
      cycle: '年度',
      desc: '按项目交付质量、工时投入、底稿规范、整改跟踪与跨组协作五个维度综合评分，结果分为 A/B/C/D 四档。'
    },
    {
      id: 'SCH-2026-02',
      year: 2026,
      title: '专项项目阶段性考核办法',
      dimension: ['现场进度', '证据充分性', '报告质量', '沟通配合'],
      weight: [25, 30, 30, 15],
      cycle: '项目结项',
      desc: '针对重大专项项目结项时开展阶段性考核，作为年度考核的重要输入。'
    },
    {
      id: 'SCH-2026-03',
      year: 2025,
      title: '2025 年度审计人员绩效考核方案（已归档）',
      dimension: ['项目质量', '工时效率', '底稿规范', '业务能力'],
      weight: [35, 25, 25, 15],
      cycle: '年度',
      desc: '上一年度考核方案，已归档留存，供结果追溯与对比参考。'
    }
  ];
}

function seedReviews(): PerfReview[] {
  return [
    {
      id: 'PERF-2026-01',
      code: 'PERF-2026-01',
      staffName: '陈静怡',
      dept: '审计一部',
      year: 2026,
      stage: 'RESULT',
      grade: 'A',
      selfScore: 92,
      leaderScore: 90,
      resultScore: 91,
      summary: '牵头本部综合审计与资金专项，底稿规范、整改跟踪到位，年度考核优秀。',
      updatedAt: '2026-12-18 10:30:00'
    },
    {
      id: 'PERF-2026-02',
      code: 'PERF-2026-02',
      staffName: '李建国',
      dept: '审计一部',
      year: 2026,
      stage: 'RESULT',
      grade: 'B',
      selfScore: 84,
      leaderScore: 82,
      resultScore: 83,
      summary: '工程结算复核扎实，经责项目按计划推进，部分项目工时投入偏高。',
      updatedAt: '2026-12-18 11:05:00'
    },
    {
      id: 'PERF-2026-03',
      code: 'PERF-2026-03',
      staffName: '王雅琴',
      dept: '审计二部',
      year: 2026,
      stage: 'CALIBRATE',
      grade: '',
      selfScore: 86,
      leaderScore: 85,
      resultScore: 0,
      summary: '采购合规专项问题定性准确，待校准会确认最终等级。',
      updatedAt: '2026-12-20 09:40:00'
    },
    {
      id: 'PERF-2026-04',
      code: 'PERF-2026-04',
      staffName: '赵鹏飞',
      dept: '审计二部',
      year: 2026,
      stage: 'LEADER',
      grade: '',
      selfScore: 88,
      leaderScore: 0,
      resultScore: 0,
      summary: 'IT 审计穿行测试覆盖完整，上级评分进行中。',
      updatedAt: '2026-12-19 14:20:00'
    },
    {
      id: 'PERF-2026-05',
      code: 'PERF-2026-05',
      staffName: '刘思远',
      dept: '审计三部',
      year: 2026,
      stage: 'RESULT',
      grade: 'B',
      selfScore: 80,
      leaderScore: 78,
      resultScore: 79,
      summary: '投资尽调与风险评估工作平稳，个别项目证据链需进一步补强。',
      updatedAt: '2026-12-17 16:10:00'
    },
    {
      id: 'PERF-2026-06',
      code: 'PERF-2026-06',
      staffName: '周晓梅',
      dept: '审计三部',
      year: 2026,
      stage: 'SELF',
      grade: '',
      selfScore: 76,
      leaderScore: 0,
      resultScore: 0,
      summary: '年中休假，本年度绩效按实际在岗工时折算，自评待补全。',
      updatedAt: '2026-12-15 10:00:00'
    },
    {
      id: 'PERF-2026-07',
      code: 'PERF-2026-07',
      staffName: '吴国栋',
      dept: '审计一部',
      year: 2026,
      stage: 'LEADER',
      grade: '',
      selfScore: 78,
      leaderScore: 75,
      resultScore: 0,
      summary: '现场抽凭与底稿编制积极，业务能力提升较快，上级评分中。',
      updatedAt: '2026-12-19 15:35:00'
    },
    {
      id: 'PERF-2026-08',
      code: 'PERF-2026-08',
      staffName: '郑丽华',
      dept: '审计二部',
      year: 2026,
      stage: 'RESULT',
      grade: 'B',
      selfScore: 82,
      leaderScore: 80,
      resultScore: 81,
      summary: '区域回款专项按期完成，账龄分析口径清晰，成果被报告采纳。',
      updatedAt: '2026-12-18 17:25:00'
    },
    {
      id: 'PERF-2026-09',
      code: 'PERF-2026-09',
      staffName: '孙浩宇',
      dept: '审计三部',
      year: 2026,
      stage: 'CALIBRATE',
      grade: '',
      selfScore: 74,
      leaderScore: 73,
      resultScore: 0,
      summary: '工程现场配合到位，造价复核经验待积累，校准中。',
      updatedAt: '2026-12-20 10:50:00'
    },
    {
      id: 'PERF-2026-10',
      code: 'PERF-2026-10',
      staffName: '黄子涵',
      dept: '审计一部',
      year: 2026,
      stage: 'LEADER',
      grade: '',
      selfScore: 90,
      leaderScore: 0,
      resultScore: 0,
      summary: '数字化审计模型输出异常线索较多，模型准确率需复核，上级评分中。',
      updatedAt: '2026-12-19 16:45:00'
    }
  ];
}

export function resetResCoreDemo(): void {
  const staff = seedStaff();
  resCoreState.staff = staff;
  resCoreState.conflicts = seedConflicts(staff);
  resCoreState.externals = seedExternals();
  resCoreState.evals = seedEvals();
  resCoreState.units = seedUnits();
  resCoreState.charters = seedCharters();
  resCoreState.schemes = seedSchemes();
  resCoreState.reviews = seedReviews();
}

resetResCoreDemo();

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

function daysTo(expiry: string): number {
  return dayjs(expiry).startOf('day').diff(dayjs().startOf('day'), 'day');
}

export function certStatusOf(s: Staff): StaffCertStatus {
  const d = daysTo(s.certExpiry);
  if (d < 0) return 'EXPIRED';
  if (d <= 90) return 'NEAR_EXPIRY';
  return 'HOLDER';
}

// ---------------- 人员库 ----------------

export function staffTags(): string[] {
  const set = new Set<string>();
  resCoreState.staff.forEach(s => s.tags.forEach(t => set.add(t)));
  return [...set].sort();
}

export function staffTitles(): string[] {
  return [...new Set(resCoreState.staff.map(s => s.title))].sort();
}

export function staffStats(): { total: number; holder: number; nearExpiry: number; expired: number } {
  let holder = 0;
  let near = 0;
  let expired = 0;
  for (const s of resCoreState.staff) {
    const st = certStatusOf(s);
    if (st === 'HOLDER') holder += 1;
    else if (st === 'NEAR_EXPIRY') near += 1;
    else expired += 1;
  }
  return { total: resCoreState.staff.length, holder, nearExpiry: near, expired };
}

export function staffPage(query: StaffQuery): PageData<Staff> {
  const text = kw(query.keyword);
  const list = resCoreState.staff.filter(s => {
    if (query.tag && !s.tags.includes(query.tag)) return false;
    if (query.title && s.title !== query.title) return false;
    if (query.certStatus && certStatusOf(s) !== query.certStatus) return false;
    if (text) {
      const hit = [s.name, s.code, s.dept, s.title, s.certName, s.certNo, s.remark, ...s.tags].some(v =>
        kw(v).includes(text)
      );
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function staffGet(id: string): Staff {
  const s = resCoreState.staff.find(x => x.id === id);
  if (!s) throw new Error('AUD-RES-404 审计人员不存在');
  return JSON.parse(JSON.stringify(s)) as Staff;
}

export function staffCreate(cmd: StaffCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-RES-400 姓名不能为空');
  const id = uid('STF-2026');
  const code = `STF-2026-${String(resCoreState.staff.length + 1).padStart(2, '0')}`;
  resCoreState.staff.push({
    id,
    code,
    name,
    dept: cmd.dept || '审计一部',
    tags: cmd.tags
      ? cmd.tags
          .split(/[,，、]/)
          .map(t => t.trim())
          .filter(Boolean)
      : [],
    title: cmd.title || '助理审计师',
    certName: cmd.certName || '',
    certNo: cmd.certNo || '',
    certExpiry: cmd.certExpiry || dayjs().add(3, 'year').format('YYYY-MM-DD'),
    availableRate: Number(cmd.availableRate) || 60,
    hireDate: dayjs().format('YYYY-MM-DD'),
    status: 'ON_POST',
    currentProjects: [],
    remark: cmd.remark || ''
  });
  return id;
}

export function staffUpdate(id: string, cmd: StaffCmd): void {
  const s = resCoreState.staff.find(x => x.id === id);
  if (!s) throw new Error('AUD-RES-404 审计人员不存在');
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-RES-400 姓名不能为空');
  s.name = name;
  s.dept = cmd.dept || s.dept;
  s.tags = cmd.tags
    ? cmd.tags
        .split(/[,，、]/)
        .map(t => t.trim())
        .filter(Boolean)
    : [];
  s.title = cmd.title || s.title;
  s.certName = cmd.certName || '';
  s.certNo = cmd.certNo || '';
  if (cmd.certExpiry) s.certExpiry = cmd.certExpiry;
  s.availableRate = Number(cmd.availableRate) || s.availableRate;
  s.remark = cmd.remark || '';
}

export function staffRemove(id: string): void {
  const idx = resCoreState.staff.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-RES-404 审计人员不存在');
  resCoreState.staff.splice(idx, 1);
}

export function staffStatus(id: string, status: StaffStatus): void {
  const s = resCoreState.staff.find(x => x.id === id);
  if (!s) throw new Error('AUD-RES-404 审计人员不存在');
  if (!['ON_POST', 'LEAVE', 'OFF_POST'].includes(status)) throw new Error('AUD-RES-400 非法人员状态');
  s.status = status;
}

// ---------------- 资源排期 ----------------

export function heatRows(): HeatRow[] {
  return seedHeatRows(resCoreState.staff);
}

export function conflictList(): ResourceConflict[] {
  return [...resCoreState.conflicts].sort((a, b) => b.load - a.load);
}

export function externalList(): ExternalHire[] {
  return [...resCoreState.externals].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function externalEvalList(hireId?: string): ExternalEval[] {
  return resCoreState.evals.filter(e => !hireId || e.hireId === hireId);
}

export function externalCreate(cmd: ExternalCmd): string {
  const firm = (cmd.firm || '').trim();
  if (!firm) throw new Error('AUD-RES-400 机构名称不能为空');
  if (!cmd.startDate || !cmd.endDate) throw new Error('AUD-RES-400 起止日期不能为空');
  const id = uid('EXT-2026');
  resCoreState.externals.push({
    id,
    code: `EXT-2026-${String(resCoreState.externals.length + 1).padStart(2, '0')}`,
    applicant: '审计一部',
    firm,
    role: cmd.role || '外聘专家',
    startDate: cmd.startDate,
    endDate: cmd.endDate,
    days: Number(cmd.days) || 0,
    dailyFee: Number(cmd.dailyFee) || 0,
    status: 'PENDING',
    opinion: '',
    createdAt: now()
  });
  return id;
}

export function externalApprove(id: string, opinion: string): void {
  const e = resCoreState.externals.find(x => x.id === id);
  if (!e) throw new Error('AUD-RES-404 外聘申请不存在');
  if (e.status !== 'PENDING') throw new Error('AUD-RES-409 仅待审批申请可处理');
  if (!opinion.trim()) throw new Error('AUD-RES-400 审批意见不能为空');
  e.status = 'APPROVED';
  e.opinion = opinion.trim();
}

export function externalReject(id: string, opinion: string): void {
  const e = resCoreState.externals.find(x => x.id === id);
  if (!e) throw new Error('AUD-RES-404 外聘申请不存在');
  if (e.status !== 'PENDING') throw new Error('AUD-RES-409 仅待审批申请可处理');
  if (!opinion.trim()) throw new Error('AUD-RES-400 驳回意见不能为空');
  e.status = 'REJECTED';
  e.opinion = opinion.trim();
}

export function externalUpdate(id: string, cmd: ExternalCmd): void {
  const e = resCoreState.externals.find(x => x.id === id);
  if (!e) throw new Error('AUD-RES-404 外聘申请不存在');
  if (e.status !== 'PENDING') throw new Error('AUD-RES-409 仅待审批申请可编辑，已审批记录不可修改');
  const firm = (cmd.firm || '').trim();
  if (!firm) throw new Error('AUD-RES-400 机构名称不能为空');
  if (!cmd.startDate || !cmd.endDate) throw new Error('AUD-RES-400 起止日期不能为空');
  e.firm = firm;
  e.role = cmd.role || e.role;
  e.startDate = cmd.startDate;
  e.endDate = cmd.endDate;
  e.days = Number(cmd.days) || 0;
  e.dailyFee = Number(cmd.dailyFee) || 0;
}

export function externalRemove(id: string): void {
  const idx = resCoreState.externals.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-RES-404 外聘申请不存在');
  resCoreState.externals.splice(idx, 1);
}

export function externalEvalCreate(cmd: {
  hireId: string;
  score: number;
  conclusion: string;
  evaluator: string;
}): string {
  const hire = resCoreState.externals.find(x => x.id === cmd.hireId);
  if (!hire) throw new Error('AUD-RES-404 外聘申请不存在');
  const score = Number(cmd.score);
  if (!score || score < 0 || score > 100) throw new Error('AUD-RES-400 考核评分须在 0-100 之间');
  const id = uid('EVA-2026');
  resCoreState.evals.push({
    id,
    hireId: hire.id,
    firm: hire.firm,
    role: hire.role,
    evaluator: cmd.evaluator || '审计部',
    score,
    conclusion: (cmd.conclusion || '').trim() || '-',
    evaluatedAt: now()
  });
  return id;
}

// ---------------- 机构与制度 ----------------

export function orgUnits(): OrgUnit[] {
  return JSON.parse(JSON.stringify(resCoreState.units)) as OrgUnit[];
}

export function charterList(query: {
  keyword?: string;
  category?: string | null;
  status?: string | null;
}): CharterDoc[] {
  const text = kw(query.keyword);
  return resCoreState.charters.filter(c => {
    if (query.category && c.category !== query.category) return false;
    if (query.status && c.status !== query.status) return false;
    if (text) {
      const hit = [c.title, c.code, c.owner, c.summary, c.category].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
}

export function charterCategories(): string[] {
  return [...new Set(resCoreState.charters.map(c => c.category))].sort();
}

export function charterGet(id: string): CharterDoc {
  const c = resCoreState.charters.find(x => x.id === id);
  if (!c) throw new Error('AUD-RES-404 制度文件不存在');
  return JSON.parse(JSON.stringify(c)) as CharterDoc;
}

export function charterPublishVersion(id: string, note: string): void {
  const c = resCoreState.charters.find(x => x.id === id);
  if (!c) throw new Error('AUD-RES-404 制度文件不存在');
  if (c.status === 'DEPRECATED') throw new Error('AUD-RES-409 已废止制度不能直接发布新版本');
  const prev = Number((c.version.match(/V(\d+)/) || [])[1] || 1);
  const next = `V${prev + 1}.0`;
  c.versions.unshift({
    version: next,
    date: dayjs().format('YYYY-MM-DD'),
    operator: '审计部',
    note: note.trim() || '新版本发布'
  });
  c.version = next;
  c.effectiveDate = dayjs().format('YYYY-MM-DD');
  c.status = 'CURRENT';
}

export function charterDeprecate(id: string): void {
  const c = resCoreState.charters.find(x => x.id === id);
  if (!c) throw new Error('AUD-RES-404 制度文件不存在');
  if (c.status === 'DEPRECATED') throw new Error('AUD-RES-409 该制度已废止');
  c.status = 'DEPRECATED';
}

export function charterCreate(cmd: CharterCmd): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-RES-400 制度标题不能为空');
  const id = uid('CHAR-2026');
  resCoreState.charters.unshift({
    id,
    code: `CHAR-2026-${String(resCoreState.charters.length + 1).padStart(2, '0')}`,
    title,
    category: cmd.category || '管理制度',
    version: 'V1.0',
    effectiveDate: dayjs().format('YYYY-MM-DD'),
    status: 'REVISING',
    owner: cmd.owner || '审计部',
    summary: cmd.summary || '',
    versions: [{ version: 'V1.0', date: dayjs().format('YYYY-MM-DD'), operator: '审计部', note: '制度初稿登记' }]
  });
  return id;
}

export function charterUpdate(id: string, cmd: CharterCmd): void {
  const c = resCoreState.charters.find(x => x.id === id);
  if (!c) throw new Error('AUD-RES-404 制度文件不存在');
  if (c.status === 'DEPRECATED') throw new Error('AUD-RES-409 已废止制度不可编辑，如需沿用请重新登记');
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-RES-400 制度标题不能为空');
  c.title = title;
  c.category = cmd.category || c.category;
  c.owner = cmd.owner || c.owner;
  c.summary = cmd.summary || '';
}

export function charterRemove(id: string): void {
  const idx = resCoreState.charters.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-RES-404 制度文件不存在');
  if (resCoreState.charters[idx].status !== 'REVISING') {
    throw new Error('AUD-RES-409 仅修订中（草稿）制度可删除；现行制度请走废止流程保留留痕');
  }
  resCoreState.charters.splice(idx, 1);
}

function findUnitNode(list: OrgUnit[], id: string): OrgUnit | undefined {
  for (const u of list) {
    if (u.id === id) return u;
    const hit = findUnitNode(u.children, id);
    if (hit) return hit;
  }
  return undefined;
}

function removeUnitNode(list: OrgUnit[], id: string): boolean {
  const idx = list.findIndex(u => u.id === id);
  if (idx >= 0) {
    list.splice(idx, 1);
    return true;
  }
  return list.some(u => removeUnitNode(u.children, id));
}

export function orgUnitSave(cmd: OrgUnitCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-RES-400 机构名称不能为空');
  const memberCount = Number(cmd.memberCount);
  if (Number.isNaN(memberCount) || memberCount < 0) throw new Error('AUD-RES-400 编制人数必须为不小于 0 的整数');
  if (cmd.id) {
    const u = findUnitNode(resCoreState.units, cmd.id);
    if (!u) throw new Error('AUD-RES-404 机构不存在');
    u.name = name;
    u.head = (cmd.head || '').trim();
    u.headTitle = (cmd.headTitle || '').trim();
    u.memberCount = Math.floor(memberCount);
    u.desc = cmd.desc || '';
    return u.id;
  }
  const parentId = cmd.parentId || '';
  const unit: OrgUnit = {
    id: uid('ORG-2026'),
    code: `ORG-2026-${String(resCoreState.units.length + 1).padStart(2, '0')}`,
    name,
    parentId,
    head: (cmd.head || '').trim() || '待定',
    headTitle: (cmd.headTitle || '').trim() || '负责人',
    memberCount: Math.floor(memberCount),
    desc: cmd.desc || '',
    children: []
  };
  if (parentId) {
    const parent = findUnitNode(resCoreState.units, parentId);
    if (!parent) throw new Error('AUD-RES-404 上级机构不存在');
    parent.children.push(unit);
  } else {
    resCoreState.units.push(unit);
  }
  return unit.id;
}

export function orgUnitRemove(id: string): void {
  const u = findUnitNode(resCoreState.units, id);
  if (!u) throw new Error('AUD-RES-404 机构不存在');
  if (u.children.length) throw new Error('AUD-RES-409 该机构下存在下级机构，请先调整或删除下级机构');
  removeUnitNode(resCoreState.units, id);
}

// ---------------- 绩效考核 ----------------

export function perfSchemes(): PerfScheme[] {
  return [...resCoreState.schemes];
}

export function perfReviewPage(query: {
  keyword?: string;
  dept?: string | null;
  year?: number | null;
  grade?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<PerfReview> {
  const text = kw(query.keyword);
  const list = resCoreState.reviews.filter(r => {
    if (query.dept && r.dept !== query.dept) return false;
    if (query.year && Number(r.year) !== Number(query.year)) return false;
    if (query.grade && r.grade !== query.grade) return false;
    if (text && ![r.staffName, r.code, r.summary].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function perfDepts(): string[] {
  return [...new Set(resCoreState.reviews.map(r => r.dept))].sort();
}

export function perfGradeDist(): Array<{ grade: PerfGrade; label: string; count: number }> {
  const count: Record<PerfGrade, number> = { A: 0, B: 0, C: 0, D: 0 };
  resCoreState.reviews.forEach(r => {
    if (r.grade) count[r.grade] += 1;
  });
  return (['A', 'B', 'C', 'D'] as PerfGrade[]).map(g => ({ grade: g, label: `${g} 档`, count: count[g] }));
}

export function perfScore(id: string, cmd: PerfScoreCmd): void {
  const r = resCoreState.reviews.find(x => x.id === id);
  if (!r) throw new Error('AUD-RES-404 考核记录不存在');
  const v = Number(cmd.score);
  if (!v || v < 0 || v > 100) throw new Error('AUD-RES-400 评分须在 0-100 之间');
  if (cmd.stage === 'SELF') r.selfScore = v;
  else if (cmd.stage === 'LEADER') r.leaderScore = v;
  else r.resultScore = v;
  if (cmd.summary.trim()) r.summary = cmd.summary.trim();
  r.updatedAt = now();
  const stageOrder: PerfStage[] = ['SELF', 'LEADER', 'CALIBRATE', 'RESULT'];
  const idx = stageOrder.indexOf(cmd.stage);
  if (idx >= 0 && idx < stageOrder.length - 1) r.stage = stageOrder[idx + 1];
}

export function perfFinalize(id: string, grade: PerfGrade): void {
  const r = resCoreState.reviews.find(x => x.id === id);
  if (!r) throw new Error('AUD-RES-404 考核记录不存在');
  if (r.stage === 'RESULT') throw new Error('AUD-RES-409 该记录已定稿，不可重复定稿');
  if (!r.leaderScore) throw new Error('AUD-RES-409 上级评分未完成，不能定稿');
  if (!grade) throw new Error('AUD-RES-400 请选择最终等级');
  r.grade = grade;
  r.stage = 'RESULT';
  r.resultScore = Math.round((r.selfScore + r.leaderScore) / 2);
  r.updatedAt = now();
}

export function perfReviewCreate(cmd: PerfReviewCmd): string {
  const staffName = (cmd.staffName || '').trim();
  const dept = (cmd.dept || '').trim();
  const year = Number(cmd.year);
  if (!staffName) throw new Error('AUD-RES-400 被考核人姓名不能为空');
  if (!dept) throw new Error('AUD-RES-400 所属部门不能为空');
  if (!year || year < 2000 || year > 2100) throw new Error('AUD-RES-400 考核年度不合法');
  const id = uid('PERF-2026');
  resCoreState.reviews.unshift({
    id,
    code: `PERF-${year}-${String(resCoreState.reviews.length + 1).padStart(3, '0')}`,
    staffName,
    dept,
    year,
    stage: 'SELF',
    grade: '',
    selfScore: 0,
    leaderScore: 0,
    resultScore: 0,
    summary: '',
    updatedAt: now()
  });
  return id;
}

export function perfReviewRemove(id: string): void {
  const idx = resCoreState.reviews.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-RES-404 考核记录不存在');
  if (resCoreState.reviews[idx].stage === 'RESULT') {
    throw new Error('AUD-RES-409 已定稿记录不可删除，如需更正请走考核复核流程');
  }
  resCoreState.reviews.splice(idx, 1);
}

export function perfSchemeSave(cmd: PerfSchemeCmd): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-RES-400 方案名称不能为空');
  const dimensions = (cmd.dimension || []).map(d => String(d).trim()).filter(Boolean);
  const weights = (cmd.weight || []).map(w => Number(w));
  if (!dimensions.length) throw new Error('AUD-RES-400 至少配置一个考核维度');
  if (dimensions.length !== weights.length) throw new Error('AUD-RES-400 维度与权重数量不一致');
  if (weights.some(w => Number.isNaN(w) || w < 0 || w > 100)) throw new Error('AUD-RES-400 权重须为 0-100 的数字');
  const sum = weights.reduce((a, b) => a + b, 0);
  if (Math.abs(sum - 100) > 0.01) throw new Error(`AUD-RES-400 维度权重合计须为 100%，当前为 ${sum}%`);
  const year = Number(cmd.year);
  if (!year || year < 2000 || year > 2100) throw new Error('AUD-RES-400 方案年度不合法');
  if (cmd.id) {
    const s = resCoreState.schemes.find(x => x.id === cmd.id);
    if (!s) throw new Error('AUD-RES-404 考核方案不存在');
    s.year = year;
    s.title = title;
    s.cycle = cmd.cycle || s.cycle;
    s.dimension = dimensions;
    s.weight = weights;
    s.desc = cmd.desc || '';
    return s.id;
  }
  const id = uid('SCHEME-2026');
  resCoreState.schemes.unshift({
    id,
    year,
    title,
    cycle: cmd.cycle || '年度',
    dimension: dimensions,
    weight: weights,
    desc: cmd.desc || ''
  });
  return id;
}

export function perfSchemeRemove(id: string): void {
  const idx = resCoreState.schemes.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-RES-404 考核方案不存在');
  resCoreState.schemes.splice(idx, 1);
}
