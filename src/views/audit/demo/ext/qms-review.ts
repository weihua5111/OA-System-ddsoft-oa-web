/**
 * 20261225-chenweihua：W21 质量管理体系（评审与工具域）演示内存库（reactive）。
 * 覆盖：项目后评审（四维雷达）、质量 KPI（达成率与趋势）、外部质量评估（机构 / 任务与发现整改）、
 * 审计方法论组件库（程序库 / 模板 / 抽样 / 模型 / 报告模板）。演示态新增 / 发布版本 / 闭环均实时改写，
 * resetQmsReviewDemo() 复位。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 枚举与映射 ----------------

export type PostReviewConclusion = 'EXCELLENT' | 'QUALIFIED' | 'IMPROVE';
export const POST_REVIEW_CONCLUSION_MAP: Record<PostReviewConclusion, string> = {
  EXCELLENT: '优秀',
  QUALIFIED: '合格',
  IMPROVE: '待改进'
};
export const POST_REVIEW_CONCLUSION_OPTIONS = [
  { label: '优秀', value: 'EXCELLENT' },
  { label: '合格', value: 'QUALIFIED' },
  { label: '待改进', value: 'IMPROVE' }
];

export type KpiCategory = 'DELIVERY' | 'PROCESS' | 'RESPONSE' | 'COMPLIANCE';
export const KPI_CATEGORY_MAP: Record<KpiCategory, string> = {
  DELIVERY: '交付质量',
  PROCESS: '过程质量',
  RESPONSE: '响应时效',
  COMPLIANCE: '合规性'
};
export const KPI_CATEGORY_OPTIONS = [
  { label: '交付质量', value: 'DELIVERY' },
  { label: '过程质量', value: 'PROCESS' },
  { label: '响应时效', value: 'RESPONSE' },
  { label: '合规性', value: 'COMPLIANCE' }
];

export type KpiStatus = 'NORMAL' | 'WARNING' | 'OFF';
export const KPI_STATUS_MAP: Record<KpiStatus, string> = {
  NORMAL: '达标',
  WARNING: '预警',
  OFF: '未考核'
};

export type EqaStatus = 'PLANNED' | 'IN_PROGRESS' | 'DONE';
export const EQA_STATUS_MAP: Record<EqaStatus, string> = {
  PLANNED: '待评估',
  IN_PROGRESS: '进行中',
  DONE: '已完成'
};
export const EQA_STATUS_OPTIONS = [
  { label: '待评估', value: 'PLANNED' },
  { label: '进行中', value: 'IN_PROGRESS' },
  { label: '已完成', value: 'DONE' }
];

export type EqaFindingLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export const EQA_FINDING_LEVEL_MAP: Record<EqaFindingLevel, string> = {
  HIGH: '重点',
  MEDIUM: '一般',
  LOW: '提示'
};
export type EqaFindingStatus = 'OPEN' | 'IN_PROGRESS' | 'CLOSED';
export const EQA_FINDING_STATUS_MAP: Record<EqaFindingStatus, string> = {
  OPEN: '待整改',
  IN_PROGRESS: '整改中',
  CLOSED: '已闭环'
};

export type MethodCategory = 'PROCEDURE' | 'TEMPLATE' | 'SAMPLING' | 'RISK_MODEL' | 'REPORT_TPL';
export const METHOD_CATEGORY_MAP: Record<MethodCategory, string> = {
  PROCEDURE: '审计程序库',
  TEMPLATE: '底稿模板',
  SAMPLING: '抽样方法',
  RISK_MODEL: '风险评估模型',
  REPORT_TPL: '报告模板'
};
export const METHOD_CATEGORY_OPTIONS = [
  { label: '审计程序库', value: 'PROCEDURE' },
  { label: '底稿模板', value: 'TEMPLATE' },
  { label: '抽样方法', value: 'SAMPLING' },
  { label: '风险评估模型', value: 'RISK_MODEL' },
  { label: '报告模板', value: 'REPORT_TPL' }
];

export type MethodStatus = 'DRAFT' | 'PUBLISHED' | 'DEPRECATED';
export const METHOD_STATUS_MAP: Record<MethodStatus, string> = {
  DRAFT: '草稿',
  PUBLISHED: '已发布',
  DEPRECATED: '已停用'
};

// ---------------- 实体类型 ----------------

export interface PostReviewDimension {
  planning: number;
  execution: number;
  deliverable: number;
  value: number;
}

export interface QmsPostReview {
  id: string;
  projectCode: string;
  projectName: string;
  closeDate: string;
  score: number;
  conclusion: PostReviewConclusion | '';
  status: 'PENDING' | 'DONE';
  dimensions: PostReviewDimension;
  reviewer: string;
  reviewDate: string;
  conclusionText: string;
}

export interface QmsKpi {
  id: string;
  code: string;
  name: string;
  category: KpiCategory;
  target: number;
  actual: number;
  unit: string;
  achieveRate: number;
  yoy: number;
  trend: number[];
  owner: string;
  status: KpiStatus;
}

export interface EqaFinding {
  id: string;
  code: string;
  description: string;
  level: EqaFindingLevel;
  owner: string;
  status: EqaFindingStatus;
}

export interface QmsEqa {
  id: string;
  code: string;
  firm: string;
  scope: string;
  assessor: string;
  period: string;
  date: string;
  score: number;
  grade: string;
  status: EqaStatus;
  findings: EqaFinding[];
}

export interface MethodVersion {
  version: string;
  date: string;
  note: string;
}

export interface QmsMethod {
  id: string;
  code: string;
  name: string;
  category: MethodCategory;
  purpose: string;
  scenario: string;
  version: string;
  refCount: number;
  status: MethodStatus;
  owner: string;
  updatedAt: string;
  versions: MethodVersion[];
}

// ---------------- 内存状态 ----------------

export const qmsReviewState = reactive({
  postReviews: [] as QmsPostReview[],
  kpis: [] as QmsKpi[],
  eqas: [] as QmsEqa[],
  methods: [] as QmsMethod[]
});

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 6000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

function seedPostReviews(): QmsPostReview[] {
  const base: Array<
    [string, string, string, number, PostReviewConclusion | '', [number, number, number, number], string, string]
  > = [
    [
      'PRJ-2026-01',
      '本部综合审计',
      '2026-03-30',
      91,
      'EXCELLENT',
      [92, 90, 91, 91],
      '林淑芬',
      '项目立项充分、现场组织有序，成果被管理层采纳并推动多项整改。'
    ],
    [
      'PRJ-2026-02',
      '资金管理专项审计',
      '2026-05-08',
      84,
      'QUALIFIED',
      [85, 83, 84, 84],
      '周文斌',
      '审计目标明确，资金风险识别到位，建议深化资金效率分析。'
    ],
    [
      'PRJ-2026-03',
      '采购与招标合规专项',
      '2026-06-25',
      82,
      'QUALIFIED',
      [83, 81, 82, 82],
      '林淑芬',
      '合规复核覆盖主要采购环节，成果可用于完善供应商准入机制。'
    ],
    [
      'PRJ-2026-04',
      '信息化项目专项审计',
      '2026-07-30',
      79,
      'IMPROVE',
      [80, 77, 79, 80],
      '许志强',
      '系统权限与穿行测试基本到位，证据链完整性需加强。'
    ],
    [
      'PRJ-2026-05',
      '经济责任审计（工程建设部）',
      '2026-08-28',
      75,
      'IMPROVE',
      [74, 76, 75, 75],
      '周文斌',
      '责任界定部分支撑材料不足，后续项目需前置决策程序取证。'
    ],
    [
      'PRJ-2026-06',
      '重大对外投资投后审计',
      '2026-09-25',
      86,
      'QUALIFIED',
      [87, 85, 86, 86],
      '林淑芬',
      '投后风险跟踪分析较完整，建议完善预警指标体系。'
    ],
    [
      'PRJ-2026-07',
      '区域收入与回款专项审计',
      '2026-10-28',
      90,
      'EXCELLENT',
      [91, 89, 90, 90],
      '王雅琴',
      '账龄分析与函证程序规范，回款改进建议被区域公司采纳。'
    ],
    [
      'PRJ-2026-08',
      '基建技改资金专项审计',
      '2026-11-30',
      0,
      '',
      [0, 0, 0, 0],
      '刘思远',
      '项目已结项，后评审待组织开展。'
    ]
  ];
  return base.map((b, i) => ({
    id: `PRV-2026-${String(i + 1).padStart(3, '0')}`,
    projectCode: b[0],
    projectName: b[1],
    closeDate: b[2],
    score: b[3],
    conclusion: b[4],
    status: b[4] === '' ? 'PENDING' : 'DONE',
    dimensions: { planning: b[5][0], execution: b[5][1], deliverable: b[5][2], value: b[5][3] },
    reviewer: b[6],
    reviewDate: b[4] === '' ? '' : b[2],
    conclusionText: b[7]
  }));
}

function seedKpis(): QmsKpi[] {
  const base: Array<[string, KpiCategory, number, number, string, number, number, number[], string, KpiStatus]> = [
    ['审计报告按期出具率', 'DELIVERY', 98, 96.5, '%', 98.5, 2.1, [95, 96, 97, 96, 97, 96.5], '审计部', 'NORMAL'],
    ['底稿规范率', 'PROCESS', 95, 93.2, '%', 98.1, -1.4, [92, 94, 93, 95, 93, 93.2], '审计一部', 'NORMAL'],
    ['审计建议采纳率', 'DELIVERY', 90, 88.4, '%', 102.0, 3.6, [84, 86, 87, 89, 88, 88.4], '审计二部', 'NORMAL'],
    ['整改闭环及时率', 'PROCESS', 90, 81.7, '%', 90.8, -4.2, [86, 84, 83, 82, 82, 81.7], '整改督办岗', 'WARNING'],
    ['问题复核退回率', 'PROCESS', 5, 3.8, '%', 76.0, -0.9, [5.2, 4.8, 4.5, 4.1, 3.9, 3.8], '审计二部', 'NORMAL'],
    ['年度计划完成率', 'RESPONSE', 100, 95.0, '%', 95.0, 1.0, [92, 94, 96, 95, 95, 95], '审计部', 'NORMAL'],
    ['现场进场响应时长', 'RESPONSE', 5, 6.2, '个工作日', 124.0, 1.8, [5, 6, 5, 7, 6, 6.2], '审计一部', 'WARNING'],
    ['合规事项发现转化率', 'COMPLIANCE', 80, 78.6, '%', 98.3, 2.4, [75, 77, 78, 79, 79, 78.6], '合规审计组', 'NORMAL'],
    ['外部评估建议闭环率', 'COMPLIANCE', 100, 60.0, '%', 60.0, -10.0, [70, 68, 65, 62, 60, 60], '审计部', 'WARNING'],
    ['审计项目客户满意度', 'DELIVERY', 90, 92.5, '分', 102.8, 1.2, [90, 91, 92, 93, 92, 92.5], '审计部', 'NORMAL']
  ];
  return base.map((b, i) => ({
    id: `KPI-Q-${String(i + 1).padStart(2, '0')}`,
    code: `KPI-Q-${String(i + 1).padStart(2, '0')}`,
    name: b[0],
    category: b[1],
    target: b[2],
    actual: b[3],
    unit: b[4],
    achieveRate: b[5],
    yoy: b[6],
    trend: b[7],
    owner: b[8],
    status: b[9]
  }));
}

function seedEqas(): QmsEqa[] {
  const base: Array<
    [
      string,
      string,
      string,
      string,
      string,
      number,
      string,
      EqaStatus,
      Array<[string, EqaFindingLevel, string, EqaFindingStatus]>
    ]
  > = [
    [
      '中审信达会计师事务所',
      '2023—2026 年内部审计职能整体质量',
      '外部合伙人 孙明远',
      '2026-07-01 ~ 2026-08-20',
      '2026-08-25',
      88,
      'B+',
      'IN_PROGRESS',
      [
        ['历史项目访谈记录要素完整性有待提升', 'MEDIUM', '审计一部', 'IN_PROGRESS'],
        ['持续审计分析场景覆盖不足', 'HIGH', '审计部数字化组', 'OPEN']
      ]
    ],
    [
      '华信同行质量评估中心',
      '总部机关财务收支审计质量',
      '评估主管 张文涛',
      '2026-04-10 ~ 2026-05-12',
      '2026-05-18',
      91,
      'A-',
      'DONE',
      [['底稿索引与证据编号衔接可进一步规范', 'LOW', '审计一部', 'CLOSED']]
    ],
    [
      '中联国际内审评价机构',
      '工程建设板块经济责任审计',
      '评估经理 李思诚',
      '2026-09-05 ~ 2026-10-16',
      '2026-10-22',
      82,
      'B',
      'DONE',
      [
        ['决策程序取证材料支撑不足', 'MEDIUM', '审计二部', 'CLOSED'],
        ['责任界定表述口径需统一', 'LOW', '审计二部', 'CLOSED']
      ]
    ],
    [
      '中审信达会计师事务所',
      '采购与招标合规专项质量',
      '外部合伙人 孙明远',
      '2026-06-01 ~ 2026-06-28',
      '2026-07-05',
      85,
      'B+',
      'DONE',
      [['供应商准入复核留痕可加强', 'MEDIUM', '采购管理部', 'CLOSED']]
    ],
    [
      '华信同行质量评估中心',
      '信息化项目审计方法与证据',
      '评估主管 张文涛',
      '2026-11-10 ~ 2026-12-10',
      '2026-12-16',
      0,
      '',
      'PLANNED',
      []
    ],
    [
      '中联国际内审评价机构',
      '整改跟踪与结果运用机制',
      '评估经理 李思诚',
      '2025-09-01 ~ 2025-10-15',
      '2025-10-20',
      80,
      'B',
      'DONE',
      [['整改逾期升级机制不健全', 'MEDIUM', '整改督办岗', 'CLOSED']]
    ],
    [
      '中审信达会计师事务所',
      '审计人员独立性与专业胜任能力',
      '外部合伙人 周雅琴',
      '2026-05-06 ~ 2026-06-06',
      '2026-06-12',
      87,
      'B+',
      'DONE',
      [['专业能力测评覆盖维度不够完整', 'LOW', '人力资源部', 'CLOSED']]
    ],
    [
      '华信同行质量评估中心',
      '区域收入与回款专项审计',
      '评估主管 张文涛',
      '2026-08-18 ~ 2026-09-18',
      '2026-09-22',
      90,
      'A-',
      'DONE',
      []
    ],
    [
      '中联国际内审评价机构',
      '重大对外投资投后审计质量',
      '评估经理 李思诚',
      '2026-10-20 ~ 2026-11-20',
      '2026-11-26',
      0,
      '',
      'IN_PROGRESS',
      [['投后风险预警指标体系待完善', 'MEDIUM', '投资发展部', 'OPEN']]
    ],
    [
      '中审信达会计师事务所',
      '数字化审计作业与数据质量控制',
      '外部合伙人 孙明远',
      '2026-12-01 ~ 2027-01-15',
      '2027-01-20',
      0,
      '',
      'PLANNED',
      []
    ]
  ];
  return base.map((b, i) => ({
    id: `EQA-2026-${String(i + 1).padStart(3, '0')}`,
    code: `EQA-2026-${String(i + 1).padStart(3, '0')}`,
    firm: b[0],
    scope: b[1],
    assessor: b[2],
    period: b[3],
    date: b[4],
    score: b[5],
    grade: b[6],
    status: b[7],
    findings: b[8].map((f, fi) => ({
      id: `EQA-2026-${String(i + 1).padStart(3, '0')}-F${fi + 1}`,
      code: `EQAF-2026-${String(i * 3 + fi + 1).padStart(3, '0')}`,
      description: f[0],
      level: f[1],
      owner: f[2],
      status: f[3]
    }))
  }));
}

function seedMethods(): QmsMethod[] {
  const base: Array<[string, MethodCategory, string, string, string, number, MethodStatus, string]> = [
    [
      '资金管理专项审计程序库',
      'PROCEDURE',
      '覆盖银行流水核对、账户函证、资金归集与往来挂账核查等标准程序。',
      '资金管理、融资与对外借款相关审计项目',
      'V3.1',
      26,
      'PUBLISHED',
      '审计二部'
    ],
    [
      '采购合规专项审计程序库',
      'PROCEDURE',
      '供应商准入、招标比选、合同签订与履约验收环节的核查程序与控制点清单。',
      '采购与招标合规专项审计',
      'V2.4',
      18,
      'PUBLISHED',
      '合规审计组'
    ],
    [
      '通用审计工作底稿模板',
      'TEMPLATE',
      '含项目概览、风险识别、程序执行、证据索引与复核记录的标准底稿结构。',
      '各业务板块常规审计项目',
      'V4.0',
      42,
      'PUBLISHED',
      '审计一部'
    ],
    [
      '经济责任审计底稿模板',
      'TEMPLATE',
      '围绕决策、财务、内控与廉洁从业组织的责任界定底稿与取证清单。',
      '各级负责人任期 / 离任经济责任审计',
      'V2.2',
      15,
      'PUBLISHED',
      '审计二部'
    ],
    [
      '货币单元抽样方法（MUS）',
      'SAMPLING',
      '适用于金额特征总体的货币单元抽样，含样本量计算与偏差推断规则。',
      '凭证抽凭、往来余额函证等测试场景',
      'V1.6',
      12,
      'PUBLISHED',
      '审计方法岗'
    ],
    [
      '属性抽样方法指引',
      'SAMPLING',
      '针对控制运行频次与偏差率的属性抽样步骤与样本量参照表。',
      '内部控制有效性测试',
      'V1.3',
      9,
      'PUBLISHED',
      '审计方法岗'
    ],
    [
      '三级风险评估模型',
      'RISK_MODEL',
      '按事项、流程、控制三级映射固有风险与控制风险，输出风险等级与审计优先级。',
      '年度审计计划编制与项目风险识别',
      'V2.0',
      21,
      'PUBLISHED',
      '审计部'
    ],
    [
      '投资项目风险预警模型',
      'RISK_MODEL',
      '结合投后回报、现金流与合规事项构建的投资风险预警指标模型。',
      '重大对外投资投后审计',
      'V1.2',
      7,
      'PUBLISHED',
      '审计三部'
    ],
    [
      '专项审计报告标准模板',
      'REPORT_TPL',
      '含概况、发现、定性依据、改进建议与附表索引的报告结构与表述规范。',
      '各类专项审计报告出具',
      'V3.3',
      35,
      'PUBLISHED',
      '审计二部'
    ],
    [
      '后评审评估报告模板',
      'REPORT_TPL',
      '围绕立项、实施、交付与价值四个维度的项目后评审记录与结论模板。',
      '已结项目后评审',
      'V1.0',
      6,
      'DRAFT',
      '审计部'
    ]
  ];
  return base.map((b, i) => ({
    id: `METH-2026-${String(i + 1).padStart(2, '0')}`,
    code: `METH-2026-${String(i + 1).padStart(2, '0')}`,
    name: b[0],
    category: b[1],
    purpose: b[2],
    scenario: b[3],
    version: b[4],
    refCount: b[5],
    status: b[6],
    owner: b[7],
    updatedAt: [
      '2026-03-12 10:20:00',
      '2026-04-08 15:10:00',
      '2026-02-26 09:40:00',
      '2026-05-14 14:05:00',
      '2026-06-19 11:30:00',
      '2026-07-22 16:50:00',
      '2026-08-11 10:15:00',
      '2026-09-17 13:40:00',
      '2026-10-23 17:25:00',
      '2026-12-08 12:00:00'
    ][i],
    versions: [
      {
        version: b[4],
        date: [
          '2026-03-12',
          '2026-04-08',
          '2026-02-26',
          '2026-05-14',
          '2026-06-19',
          '2026-07-22',
          '2026-08-11',
          '2026-09-17',
          '2026-10-23',
          '2026-12-08'
        ][i],
        note: '现行版本发布。'
      }
    ]
  }));
}

export function resetQmsReviewDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  qmsReviewState.postReviews = clone(seedPostReviews());
  qmsReviewState.kpis = clone(seedKpis());
  qmsReviewState.eqas = clone(seedEqas());
  qmsReviewState.methods = clone(seedMethods());
}

resetQmsReviewDemo();

// ---------------- 工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

function deepClone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

// ---------------- 项目后评审 ----------------

export function postReviewList(query: {
  keyword?: string;
  year?: number | null;
  conclusion?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<QmsPostReview> {
  const text = kw(query.keyword);
  const list = qmsReviewState.postReviews.filter(r => {
    if (query.conclusion && r.conclusion !== query.conclusion) return false;
    if (query.year && !r.closeDate.startsWith(String(query.year))) return false;
    if (text && ![r.projectName, r.projectCode, r.reviewer].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function postReviewGet(id: string): QmsPostReview {
  const r = qmsReviewState.postReviews.find(x => x.id === id);
  if (!r) throw new Error('AUD-QMS-404 后评审记录不存在');
  return deepClone(r);
}

export function postReviewCreate(cmd: {
  projectCode: string;
  projectName: string;
  closeDate: string;
  reviewer: string;
}): string {
  if (!cmd.projectCode.trim()) throw new Error('AUD-QMS-400 项目编号不能为空');
  if (!cmd.projectName.trim()) throw new Error('AUD-QMS-400 项目名称不能为空');
  if (!cmd.reviewer.trim()) throw new Error('AUD-QMS-400 评审人不能为空');
  const id = uid('PRV');
  qmsReviewState.postReviews.unshift({
    id,
    projectCode: cmd.projectCode.trim(),
    projectName: cmd.projectName.trim(),
    closeDate: cmd.closeDate || dayjs().format('YYYY-MM-DD'),
    score: 0,
    conclusion: '',
    status: 'PENDING',
    dimensions: { planning: 0, execution: 0, deliverable: 0, value: 0 },
    reviewer: cmd.reviewer.trim(),
    reviewDate: '',
    conclusionText: '待开展后评审。'
  });
  return id;
}

export function postReviewComplete(cmd: {
  id: string;
  dims: PostReviewDimension;
  conclusion: PostReviewConclusion;
  conclusionText: string;
}): void {
  const r = qmsReviewState.postReviews.find(x => x.id === cmd.id);
  if (!r) throw new Error('AUD-QMS-404 后评审记录不存在');
  if (r.status === 'DONE') throw new Error('AUD-QMS-409 已完成后评审不可重复提交');
  const avg = Math.round((cmd.dims.planning + cmd.dims.execution + cmd.dims.deliverable + cmd.dims.value) / 4);
  r.dimensions = { ...cmd.dims };
  r.score = avg;
  r.conclusion = cmd.conclusion;
  r.status = 'DONE';
  r.conclusionText = cmd.conclusionText.trim() || '后评审完成，结论见维度得分。';
  r.reviewDate = dayjs().format('YYYY-MM-DD');
}

// ---------------- 质量 KPI ----------------

export function kpiList(query: {
  keyword?: string;
  category?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<QmsKpi> {
  const text = kw(query.keyword);
  const list = qmsReviewState.kpis.filter(k => {
    if (query.category && k.category !== query.category) return false;
    if (text && ![k.name, k.code, k.owner, k.unit].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function kpiGet(id: string): QmsKpi {
  const k = qmsReviewState.kpis.find(x => x.id === id);
  if (!k) throw new Error('AUD-QMS-404 质量指标不存在');
  return deepClone(k);
}

export function kpiCreate(cmd: {
  name: string;
  category: KpiCategory;
  target: number;
  actual: number;
  unit: string;
  owner: string;
}): string {
  if (!cmd.name.trim()) throw new Error('AUD-QMS-400 指标名称不能为空');
  if (!cmd.owner.trim()) throw new Error('AUD-QMS-400 责任岗位不能为空');
  const target = Number(cmd.target) || 0;
  const actual = Number(cmd.actual) || 0;
  const rate = target > 0 ? Math.round((actual / target) * 1000) / 10 : 0;
  let status: KpiStatus = 'OFF';
  if (rate >= 90) status = 'NORMAL';
  else if (rate >= 70) status = 'WARNING';
  const id = uid('KPI-Q');
  qmsReviewState.kpis.unshift({
    id,
    code: `KPI-Q-${String(qmsReviewState.kpis.length + 1).padStart(2, '0')}`,
    name: cmd.name.trim(),
    category: cmd.category,
    target,
    actual,
    unit: cmd.unit.trim() || '%',
    achieveRate: rate,
    yoy: 0,
    trend: [target > 0 ? Math.round((actual / target) * 100) : 0, 0, 0, 0, 0, Math.round(rate)],
    owner: cmd.owner.trim(),
    status
  });
  return id;
}

// ---------------- 外部质量评估 ----------------

export function eqaList(query: {
  keyword?: string;
  status?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<QmsEqa> {
  const text = kw(query.keyword);
  const list = qmsReviewState.eqas.filter(e => {
    if (query.status && e.status !== query.status) return false;
    if (text && ![e.firm, e.scope, e.assessor, e.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function eqaGet(id: string): QmsEqa {
  const e = qmsReviewState.eqas.find(x => x.id === id);
  if (!e) throw new Error('AUD-QMS-404 外部评估任务不存在');
  return deepClone(e);
}

export function eqaCreate(cmd: { firm: string; scope: string; assessor: string; period: string }): string {
  if (!cmd.firm.trim()) throw new Error('AUD-QMS-400 评估机构不能为空');
  if (!cmd.scope.trim()) throw new Error('AUD-QMS-400 评估范围不能为空');
  if (!cmd.assessor.trim()) throw new Error('AUD-QMS-400 外部评估负责人不能为空');
  const id = uid('EQA');
  qmsReviewState.eqas.unshift({
    id,
    code: `EQA-2026-${String(qmsReviewState.eqas.length + 1).padStart(3, '0')}`,
    firm: cmd.firm.trim(),
    scope: cmd.scope.trim(),
    assessor: cmd.assessor.trim(),
    period: cmd.period.trim() || dayjs().format('YYYY-MM-DD'),
    date: dayjs().format('YYYY-MM-DD'),
    score: 0,
    grade: '',
    status: 'PLANNED',
    findings: []
  });
  return id;
}

export function eqaComplete(cmd: { id: string; score: number; grade: string; summary: string }): void {
  const e = qmsReviewState.eqas.find(x => x.id === cmd.id);
  if (!e) throw new Error('AUD-QMS-404 外部评估任务不存在');
  if (e.status === 'DONE') throw new Error('AUD-QMS-409 已完成评估不可重复办理');
  e.score = Math.min(100, Math.max(0, Number(cmd.score) || 0));
  let defaultGrade = 'B';
  if (e.score >= 90) defaultGrade = 'A-';
  else if (e.score >= 80) defaultGrade = 'B+';
  e.grade = cmd.grade.trim() || defaultGrade;
  e.status = 'DONE';
  e.date = dayjs().format('YYYY-MM-DD');
  if (cmd.summary.trim() && !e.findings.length) {
    e.findings = [
      {
        id: uid('EQAF'),
        code: `EQAF-2026-${String(e.findings.length + 1).padStart(3, '0')}`,
        description: cmd.summary.trim(),
        level: 'LOW',
        owner: '审计部',
        status: 'OPEN'
      }
    ];
  }
}

// ---------------- 方法论组件 ----------------

export function methodList(query: { keyword?: string; category?: string | null }): QmsMethod[] {
  const text = kw(query.keyword);
  return qmsReviewState.methods.filter(m => {
    if (query.category && m.category !== query.category) return false;
    if (text && ![m.name, m.purpose, m.scenario, m.code].some(v => kw(v).includes(text))) return false;
    return deepClone(m);
  });
}

export function methodGet(id: string): QmsMethod {
  const m = qmsReviewState.methods.find(x => x.id === id);
  if (!m) throw new Error('AUD-QMS-404 方法论组件不存在');
  return deepClone(m);
}

export function methodCreate(cmd: {
  name: string;
  category: MethodCategory;
  purpose: string;
  scenario: string;
  owner: string;
}): string {
  if (!cmd.name.trim()) throw new Error('AUD-QMS-400 组件名称不能为空');
  if (!cmd.purpose.trim()) throw new Error('AUD-QMS-400 用途说明不能为空');
  if (!cmd.owner.trim()) throw new Error('AUD-QMS-400 责任岗位不能为空');
  const id = uid('METH');
  qmsReviewState.methods.unshift({
    id,
    code: `METH-2026-${String(qmsReviewState.methods.length + 1).padStart(2, '0')}`,
    name: cmd.name.trim(),
    category: cmd.category,
    purpose: cmd.purpose.trim(),
    scenario: cmd.scenario.trim() || '适用于相关审计项目。',
    version: 'V1.0',
    refCount: 0,
    status: 'DRAFT',
    owner: cmd.owner.trim(),
    updatedAt: now(),
    versions: [{ version: 'V1.0', date: dayjs().format('YYYY-MM-DD'), note: '新建草稿。' }]
  });
  return id;
}

export function methodPublishVersion(id: string, note: string): void {
  const m = qmsReviewState.methods.find(x => x.id === id);
  if (!m) throw new Error('AUD-QMS-404 方法论组件不存在');
  if (m.status === 'DEPRECATED') throw new Error('AUD-QMS-409 已停用组件不可发布版本');
  const nextVer = m.version.replace(/V(\d+)/, (_, n: string) => `V${Number(n) + 1}`);
  m.version = nextVer;
  m.status = 'PUBLISHED';
  m.versions.unshift({ version: nextVer, date: dayjs().format('YYYY-MM-DD'), note: note.trim() || '版本发布。' });
  m.updatedAt = now();
}

export function methodDeprecate(id: string): void {
  const m = qmsReviewState.methods.find(x => x.id === id);
  if (!m) throw new Error('AUD-QMS-404 方法论组件不存在');
  m.status = 'DEPRECATED';
  m.updatedAt = now();
}
