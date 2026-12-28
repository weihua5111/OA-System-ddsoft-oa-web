/**
 * 20261225-chenweihua：W13 专项审计（经济责任 / 工程 / 合同采购 / 费用资金）演示内存库。
 * 模块级单例 reactive，演示态新增 / 出报告 / 预审意见 / 重新对账等操作实时改写，resetSpecialCoreDemo() 复位。
 * 返回形状与契约一致：分页 { rows, total, pageNum, pageSize }；口径对齐央企专项审计台账。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 经济责任审计 ----------------

export type EconStatus = 'DRAFT' | 'ONGOING' | 'REPORTED' | 'CLOSED';

export interface EconScore {
  dimension: string;
  score: number;
  fullMark: number;
  note: string;
}

export interface EconReport {
  id: string;
  code: string;
  title: string;
  leaderName: string;
  orgName: string;
  issuedAt: string;
  conclusion: string;
  findings: number;
}

export interface EconFinding {
  id: string;
  title: string;
  severity: Severity;
  status: 'OPEN' | 'RECTIFYING' | 'CLOSED';
  owner: string;
  dueDate: string;
}

export interface EconResp {
  id: string;
  code: string;
  leaderName: string;
  orgName: string;
  position: string;
  tenureStart: string;
  tenureEnd: string;
  auditYear: number;
  status: EconStatus;
  scores: EconScore[];
  reportId: string | null;
  findings: number;
  owner: string;
  updatedAt: string;
  findingList?: EconFinding[];
}

export const ECON_STATUS_MAP: Record<EconStatus, string> = {
  DRAFT: '待启动',
  ONGOING: '审计中',
  REPORTED: '已出报告',
  CLOSED: '已归档'
};

export const ECON_STATUS_OPTIONS = (Object.keys(ECON_STATUS_MAP) as EconStatus[]).map(k => ({
  label: ECON_STATUS_MAP[k],
  value: k
}));

// ---------------- 工程审计 ----------------

export type EngStatus = 'ONGOING' | 'SETTLED' | 'FINALED' | 'SUSPENDED';

export interface EngNode {
  name: string;
  status: 'DONE' | 'DOING' | 'PENDING';
  date: string;
}

export interface EngReviewer {
  org: string;
  contractWan: number;
  progress: number;
  scope: string;
}

export interface EngProject {
  id: string;
  code: string;
  name: string;
  location: string;
  investWan: number;
  progress: number;
  status: EngStatus;
  budgetWan: number;
  actualWan: number;
  overPct: number;
  nodes: EngNode[];
  reviewers: EngReviewer[];
  owner: string;
  startedAt: string;
}

export const ENG_STATUS_MAP: Record<EngStatus, string> = {
  ONGOING: '在建',
  SETTLED: '结算完成',
  FINALED: '决算完成',
  SUSPENDED: '暂停'
};

export const ENG_STATUS_OPTIONS = (Object.keys(ENG_STATUS_MAP) as EngStatus[]).map(k => ({
  label: ENG_STATUS_MAP[k],
  value: k
}));

// ---------------- 合同采购审计 ----------------

export type ContractType = 'PURCHASE' | 'ENGINEERING' | 'SERVICE' | 'LEASE' | 'LOAN';
export type RiskLevel = 'HIGH' | 'MID' | 'LOW';
export type ContractStatus = 'PRECHECK' | 'PASSED' | 'CONDITIONAL' | 'REJECTED';

export interface ContractAudit {
  id: string;
  code: string;
  name: string;
  type: ContractType;
  riskLevel: RiskLevel;
  signDate: string;
  performStartDate: string;
  backSignDays: number;
  amountWan: number;
  counterparty: string;
  status: ContractStatus;
  reviewer: string;
  summary: string;
  opinion: string;
}

export const CONTRACT_TYPE_MAP: Record<ContractType, string> = {
  PURCHASE: '物资采购',
  ENGINEERING: '工程合同',
  SERVICE: '服务外包',
  LEASE: '资产租赁',
  LOAN: '资金借款'
};

export const CONTRACT_TYPE_OPTIONS = (Object.keys(CONTRACT_TYPE_MAP) as ContractType[]).map(k => ({
  label: CONTRACT_TYPE_MAP[k],
  value: k
}));

export const RISK_LEVEL_MAP: Record<RiskLevel, string> = {
  HIGH: '高风险',
  MID: '中风险',
  LOW: '低风险'
};

export const RISK_LEVEL_OPTIONS = (Object.keys(RISK_LEVEL_MAP) as RiskLevel[]).map(k => ({
  label: RISK_LEVEL_MAP[k],
  value: k
}));

export const CONTRACT_STATUS_MAP: Record<ContractStatus, string> = {
  PRECHECK: '预审中',
  PASSED: '预审通过',
  CONDITIONAL: '附条件通过',
  REJECTED: '不通过'
};

export const CONTRACT_STATUS_OPTIONS = (Object.keys(CONTRACT_STATUS_MAP) as ContractStatus[]).map(k => ({
  label: CONTRACT_STATUS_MAP[k],
  value: k
}));

// ---------------- 费用资金审计 ----------------

export type Severity = 'HIGH' | 'MID' | 'LOW';

export interface ExpenseHit {
  date: string;
  voucherNo: string;
  amountWan: number;
  summary: string;
  dept: string;
}

export interface ExpenseRule {
  id: string;
  code: string;
  name: string;
  hitCount: number;
  amountWan: number;
  severity: Severity;
  ruleText: string;
  hits: ExpenseHit[];
  owner: string;
  updatedAt: string;
}

export interface BankAccount {
  id: string;
  bank: string;
  accountTail: string;
  status: 'ACTIVE' | 'FROZEN' | 'CLOSED';
  ownerDept: string;
  currency: string;
  openedAt: string;
}

export interface ReconcileBatch {
  id: string;
  code: string;
  period: string;
  diffCount: number;
  diffAmountWan: number;
  status: 'DONE' | 'DIFF' | 'RUNNING';
  owner: string;
  checkedAt: string;
  note: string;
}

export const SEVERITY_MAP: Record<Severity, string> = {
  HIGH: '高',
  MID: '中',
  LOW: '低'
};

export const SEVERITY_OPTIONS = (Object.keys(SEVERITY_MAP) as Severity[]).map(k => ({
  label: SEVERITY_MAP[k],
  value: k
}));

export const BANK_STATUS_MAP: Record<BankAccount['status'], string> = {
  ACTIVE: '正常',
  FROZEN: '冻结',
  CLOSED: '销户'
};

export const RECON_STATUS_MAP: Record<ReconcileBatch['status'], string> = {
  DONE: '已对账',
  DIFF: '存在差异',
  RUNNING: '对账中'
};

// ---------------- 种子数据 ----------------

const seedEconResp: EconResp[] = [
  {
    id: 'ERP-2026-01',
    code: 'ERP-2026-01',
    leaderName: '陈国栋',
    orgName: '集团本部经营管理部',
    position: '总经理',
    tenureStart: '2022-03-01',
    tenureEnd: '2026-02-28',
    auditYear: 2026,
    status: 'REPORTED',
    scores: [
      { dimension: '三重一大决策规范', score: 86, fullMark: 100, note: '重大决策会议纪要完整，议题审议流程合规' },
      { dimension: '经营业绩完成', score: 91, fullMark: 100, note: '任期营业收入年均增长 12.6%，利润指标超额完成' },
      { dimension: '廉洁从业情况', score: 94, fullMark: 100, note: '未发现违规兼职、关联交易及利益输送事项' }
    ],
    reportId: 'RPT-2026-01',
    findings: 2,
    owner: '内控审计部-罗静',
    updatedAt: '2026-12-18 10:20'
  },
  {
    id: 'ERP-2026-02',
    code: 'ERP-2026-02',
    leaderName: '林淑华',
    orgName: '华东区域事业部',
    position: '党委书记、总经理',
    tenureStart: '2021-07-01',
    tenureEnd: '2026-06-30',
    auditYear: 2026,
    status: 'ONGOING',
    scores: [
      { dimension: '三重一大决策规范', score: 78, fullMark: 100, note: '部分对外投资事项会前论证材料不充分' },
      { dimension: '经营业绩完成', score: 82, fullMark: 100, note: '区域营收平稳，应收账款周转偏慢' },
      { dimension: '廉洁从业情况', score: 88, fullMark: 100, note: '廉洁从业申报齐全，待访谈核实' }
    ],
    reportId: null,
    findings: 0,
    owner: '内控审计部-何勇',
    updatedAt: '2026-12-20 15:42'
  },
  {
    id: 'ERP-2026-03',
    code: 'ERP-2026-03',
    leaderName: '赵洪斌',
    orgName: '装备制造子公司',
    position: '执行董事、总经理',
    tenureStart: '2020-01-01',
    tenureEnd: '2025-12-31',
    auditYear: 2026,
    status: 'REPORTED',
    scores: [
      { dimension: '三重一大决策规范', score: 72, fullMark: 100, note: '两项重大资产处置未经党委会前置研究' },
      { dimension: '经营业绩完成', score: 69, fullMark: 100, note: '任期内毛利率下滑，存货积压明显' },
      { dimension: '廉洁从业情况', score: 80, fullMark: 100, note: '供应商遴选环节存在关注事项' }
    ],
    reportId: 'RPT-2026-02',
    findings: 5,
    owner: '内控审计部-罗静',
    updatedAt: '2026-12-15 09:10'
  },
  {
    id: 'ERP-2026-04',
    code: 'ERP-2026-04',
    leaderName: '吴雅琴',
    orgName: '新能源板块公司',
    position: '副总经理',
    tenureStart: '2023-04-01',
    tenureEnd: '2026-03-31',
    auditYear: 2026,
    status: 'ONGOING',
    scores: [
      { dimension: '三重一大决策规范', score: 84, fullMark: 100, note: '项目立项与招投标决策程序基本合规' },
      { dimension: '经营业绩完成', score: 87, fullMark: 100, note: '板块新签合同额同比增长 18%' },
      { dimension: '廉洁从业情况', score: 90, fullMark: 100, note: '个人有关事项报告完整' }
    ],
    reportId: null,
    findings: 0,
    owner: '内控审计部-周琳',
    updatedAt: '2026-12-19 11:26'
  },
  {
    id: 'ERP-2026-05',
    code: 'ERP-2026-05',
    leaderName: '郑凯文',
    orgName: '供应链中心',
    position: '总经理',
    tenureStart: '2022-09-01',
    tenureEnd: '2026-08-31',
    auditYear: 2026,
    status: 'DRAFT',
    scores: [
      { dimension: '三重一大决策规范', score: 80, fullMark: 100, note: '待进场后复核决策留痕' },
      { dimension: '经营业绩完成', score: 79, fullMark: 100, note: '待任期数据归集' },
      { dimension: '廉洁从业情况', score: 85, fullMark: 100, note: '待访谈与申报材料核对' }
    ],
    reportId: null,
    findings: 0,
    owner: '内控审计部-何勇',
    updatedAt: '2026-12-12 17:05'
  },
  {
    id: 'ERP-2026-06',
    code: 'ERP-2026-06',
    leaderName: '吴丽华',
    orgName: '金融服务子公司',
    position: '董事长',
    tenureStart: '2019-05-01',
    tenureEnd: '2025-04-30',
    auditYear: 2025,
    status: 'CLOSED',
    scores: [
      { dimension: '三重一大决策规范', score: 90, fullMark: 100, note: '授信与投资决策集体审议留痕完整' },
      { dimension: '经营业绩完成', score: 85, fullMark: 100, note: '任期不良率控制在目标线以内' },
      { dimension: '廉洁从业情况', score: 92, fullMark: 100, note: '未发现违规经营与利益输送' }
    ],
    reportId: 'RPT-2026-03',
    findings: 1,
    owner: '内控审计部-周琳',
    updatedAt: '2026-11-28 14:40'
  },
  {
    id: 'ERP-2026-07',
    code: 'ERP-2026-07',
    leaderName: '吴国强',
    orgName: '西部区域办事处',
    position: '总经理',
    tenureStart: '2023-02-01',
    tenureEnd: '2027-01-31',
    auditYear: 2026,
    status: 'DRAFT',
    scores: [
      { dimension: '三重一大决策规范', score: 76, fullMark: 100, note: '待进场复核' },
      { dimension: '经营业绩完成', score: 74, fullMark: 100, note: '待经营数据归集' },
      { dimension: '廉洁从业情况', score: 82, fullMark: 100, note: '待材料核对' }
    ],
    reportId: null,
    findings: 0,
    owner: '内控审计部-罗静',
    updatedAt: '2026-12-10 10:18'
  },
  {
    id: 'ERP-2026-08',
    code: 'ERP-2026-08',
    leaderName: '许文静',
    orgName: '工程建设子公司',
    position: '总会计师',
    tenureStart: '2021-11-01',
    tenureEnd: '2026-10-31',
    auditYear: 2026,
    status: 'ONGOING',
    scores: [
      { dimension: '三重一大决策规范', score: 88, fullMark: 100, note: '资金安排与预算调整审议程序合规' },
      { dimension: '经营业绩完成', score: 81, fullMark: 100, note: '项目回款周期偏长，资金占用较高' },
      { dimension: '廉洁从业情况', score: 89, fullMark: 100, note: '费用报销与薪酬发放待抽查' }
    ],
    reportId: null,
    findings: 0,
    owner: '内控审计部-何勇',
    updatedAt: '2026-12-21 09:55'
  },
  {
    id: 'ERP-2026-09',
    code: 'ERP-2026-09',
    leaderName: '高志明',
    orgName: '科研院所',
    position: '院长',
    tenureStart: '2022-06-01',
    tenureEnd: '2026-05-31',
    auditYear: 2026,
    status: 'REPORTED',
    scores: [
      { dimension: '三重一大决策规范', score: 83, fullMark: 100, note: '重大科研立项与采购决策程序基本合规' },
      { dimension: '经营业绩完成', score: 86, fullMark: 100, note: '专利成果转化收入稳步增长' },
      { dimension: '廉洁从业情况', score: 87, fullMark: 100, note: '横向课题经费使用存在个别不规范事项' }
    ],
    reportId: 'RPT-2026-04',
    findings: 3,
    owner: '内控审计部-周琳',
    updatedAt: '2026-12-17 16:32'
  },
  {
    id: 'ERP-2026-10',
    code: 'ERP-2026-10',
    leaderName: '罗建军',
    orgName: '海外业务部',
    position: '总经理',
    tenureStart: '2023-08-01',
    tenureEnd: '2026-07-31',
    auditYear: 2026,
    status: 'DRAFT',
    scores: [
      { dimension: '三重一大决策规范', score: 79, fullMark: 100, note: '待进场复核海外项目决策留痕' },
      { dimension: '经营业绩完成', score: 77, fullMark: 100, note: '待经营数据归集' },
      { dimension: '廉洁从业情况', score: 84, fullMark: 100, note: '待访谈与申报核对' }
    ],
    reportId: null,
    findings: 0,
    owner: '内控审计部-罗静',
    updatedAt: '2026-12-09 13:48'
  }
];

const seedEconReports: EconReport[] = [
  {
    id: 'RPT-2026-01',
    code: 'RPT-2026-01',
    title: '陈国栋同志任期经济责任审计报告',
    leaderName: '陈国栋',
    orgName: '集团本部经营管理部',
    issuedAt: '2026-12-18 10:20',
    conclusion: '任期内经营业绩良好，决策程序基本合规，发现制度执行类问题 2 项',
    findings: 2
  },
  {
    id: 'RPT-2026-02',
    code: 'RPT-2026-02',
    title: '赵洪斌同志任期经济责任审计报告',
    leaderName: '赵洪斌',
    orgName: '装备制造子公司',
    issuedAt: '2026-12-15 09:10',
    conclusion: '决策程序与经营业绩存在关注事项，发现问题 5 项，已提出整改建议',
    findings: 5
  },
  {
    id: 'RPT-2026-03',
    code: 'RPT-2026-03',
    title: '吴丽华同志任期经济责任审计报告',
    leaderName: '吴丽华',
    orgName: '金融服务子公司',
    issuedAt: '2026-11-28 14:40',
    conclusion: '任期内控与廉洁从业情况较好，发现一般问题 1 项',
    findings: 1
  },
  {
    id: 'RPT-2026-04',
    code: 'RPT-2026-04',
    title: '高志明同志任期经济责任审计报告',
    leaderName: '高志明',
    orgName: '科研院所',
    issuedAt: '2026-12-17 16:32',
    conclusion: '科研经费使用存在个别不规范事项，发现问题 3 项',
    findings: 3
  }
];

function nodeStatus(i: number, upTo: number): EngNode['status'] {
  if (i < upTo) return 'DONE';
  if (i === upTo) return 'DOING';
  return 'PENDING';
}

function engNodes(upTo: number, doneDate: string): EngNode[] {
  const names = ['立项', '可研', '初设', '招标', '合同', '施工', '变更', '结算', '决算'];
  return names.map((name, i) => ({
    name,
    status: nodeStatus(i, upTo),
    date: i <= upTo ? doneDate : ''
  }));
}

const seedEngProjects: EngProject[] = [
  {
    id: 'ENG-2026-01',
    code: 'ENG-2026-01',
    name: '集团总部研发中心扩建工程',
    location: '广州市黄埔区',
    investWan: 12800,
    progress: 72,
    status: 'ONGOING',
    budgetWan: 12000,
    actualWan: 13560,
    overPct: 13.0,
    nodes: engNodes(5, '2026-11-20'),
    reviewers: [
      { org: '华南工程咨询监理有限公司', contractWan: 186, progress: 80, scope: '施工阶段全过程造价咨询' },
      { org: '正大工程造价咨询事务所', contractWan: 64, progress: 40, scope: '结算审核复核' }
    ],
    owner: '工程管理部-赵强',
    startedAt: '2025-09-12'
  },
  {
    id: 'ENG-2026-02',
    code: 'ENG-2026-02',
    name: '华东智能制造基地一期厂房',
    location: '苏州市工业园区',
    investWan: 26400,
    progress: 46,
    status: 'ONGOING',
    budgetWan: 25000,
    actualWan: 24600,
    overPct: -1.6,
    nodes: engNodes(4, '2026-10-08'),
    reviewers: [{ org: '苏城工程项目管理有限公司', contractWan: 320, progress: 55, scope: '工程全过程审计' }],
    owner: '工程管理部-陈静',
    startedAt: '2026-02-18'
  },
  {
    id: 'ENG-2026-03',
    code: 'ENG-2026-03',
    name: '物流园区仓储配送中心项目',
    location: '佛山市顺德区',
    investWan: 8600,
    progress: 100,
    status: 'FINALED',
    budgetWan: 8200,
    actualWan: 8150,
    overPct: -0.6,
    nodes: engNodes(8, '2026-11-30'),
    reviewers: [{ org: '德勤工程造价咨询有限公司', contractWan: 98, progress: 100, scope: '竣工决算审核' }],
    owner: '工程管理部-赵强',
    startedAt: '2024-11-05'
  },
  {
    id: 'ENG-2026-04',
    code: 'ENG-2026-04',
    name: '能源装备生产线改造项目',
    location: '成都市龙泉驿区',
    investWan: 5200,
    progress: 88,
    status: 'SETTLED',
    budgetWan: 5000,
    actualWan: 5640,
    overPct: 12.8,
    nodes: engNodes(7, '2026-12-05'),
    reviewers: [{ org: '蜀信工程咨询有限公司', contractWan: 72, progress: 90, scope: '变更与结算审核' }],
    owner: '工程管理部-周琳',
    startedAt: '2025-06-20'
  },
  {
    id: 'ENG-2026-05',
    code: 'ENG-2026-05',
    name: '办公楼外立面及机电更新改造',
    location: '广州市天河区',
    investWan: 1680,
    progress: 35,
    status: 'ONGOING',
    budgetWan: 1500,
    actualWan: 1420,
    overPct: -5.3,
    nodes: engNodes(3, '2026-09-16'),
    reviewers: [],
    owner: '工程管理部-陈静',
    startedAt: '2026-08-01'
  },
  {
    id: 'ENG-2026-06',
    code: 'ENG-2026-06',
    name: '西南新材料产业园二期',
    location: '重庆市江津区',
    investWan: 31200,
    progress: 18,
    status: 'SUSPENDED',
    budgetWan: 30000,
    actualWan: 9800,
    overPct: 0,
    nodes: engNodes(2, '2026-05-22'),
    reviewers: [{ org: '渝信工程项目管理咨询有限公司', contractWan: 156, progress: 25, scope: '前期立项与招标审计' }],
    owner: '工程管理部-赵强',
    startedAt: '2026-03-10'
  },
  {
    id: 'ENG-2026-07',
    code: 'ENG-2026-07',
    name: '质检中心实验室扩建工程',
    location: '珠海市香洲区',
    investWan: 2900,
    progress: 100,
    status: 'FINALED',
    budgetWan: 2800,
    actualWan: 2760,
    overPct: -1.4,
    nodes: engNodes(8, '2026-10-28'),
    reviewers: [{ org: '正衡造价咨询有限公司', contractWan: 42, progress: 100, scope: '竣工决算审核' }],
    owner: '工程管理部-周琳',
    startedAt: '2025-03-15'
  },
  {
    id: 'ENG-2026-08',
    code: 'ENG-2026-08',
    name: '沿海港口配套仓储堆场工程',
    location: '宁波市北仑区',
    investWan: 9400,
    progress: 61,
    status: 'ONGOING',
    budgetWan: 9000,
    actualWan: 9680,
    overPct: 7.6,
    nodes: engNodes(5, '2026-11-02'),
    reviewers: [{ org: '宁波港城工程咨询有限公司', contractWan: 118, progress: 65, scope: '施工阶段造价跟踪' }],
    owner: '工程管理部-陈静',
    startedAt: '2025-12-08'
  },
  {
    id: 'ENG-2026-09',
    code: 'ENG-2026-09',
    name: '数据中心机电配套工程',
    location: '贵安新区',
    investWan: 18600,
    progress: 52,
    status: 'ONGOING',
    budgetWan: 18000,
    actualWan: 17900,
    overPct: -0.6,
    nodes: engNodes(4, '2026-10-20'),
    reviewers: [{ org: '信安数据中心工程咨询有限公司', contractWan: 210, progress: 50, scope: '机电工程全过程审计' }],
    owner: '工程管理部-赵强',
    startedAt: '2026-01-22'
  },
  {
    id: 'ENG-2026-10',
    code: 'ENG-2026-10',
    name: '厂区污水处理站提标改造',
    location: '武汉市汉阳区',
    investWan: 1180,
    progress: 100,
    status: 'SETTLED',
    budgetWan: 1100,
    actualWan: 1165,
    overPct: 5.9,
    nodes: engNodes(7, '2026-12-10'),
    reviewers: [{ org: '江城环保工程咨询事务所', contractWan: 28, progress: 100, scope: '结算审核' }],
    owner: '工程管理部-周琳',
    startedAt: '2025-10-30'
  }
];

const seedContracts: ContractAudit[] = [
  {
    id: 'HT-2026-01',
    code: 'HT-2026-01',
    name: '自动化产线设备及备件采购合同',
    type: 'PURCHASE',
    riskLevel: 'HIGH',
    signDate: '2026-03-18',
    performStartDate: '2026-03-05',
    backSignDays: 13,
    amountWan: 4280,
    counterparty: '华东智能装备制造有限公司',
    status: 'CONDITIONAL',
    reviewer: '采购部-陈静',
    summary: '含设备主体、安装调试及三年维保，约定分期付款与验收条款',
    opinion: '补充备品备件清单与质保金比例条款后可履约'
  },
  {
    id: 'HT-2026-02',
    code: 'HT-2026-02',
    name: '总部研发中心扩建施工合同',
    type: 'ENGINEERING',
    riskLevel: 'HIGH',
    signDate: '2026-01-20',
    performStartDate: '2026-01-20',
    backSignDays: 0,
    amountWan: 9600,
    counterparty: '中南建工集团有限公司',
    status: 'PASSED',
    reviewer: '工程管理部-赵强',
    summary: '土建、机电安装及配套室外工程，含节点工期与质量奖罚条款',
    opinion: '合同条款与招投标文件一致，风险分配合理'
  },
  {
    id: 'HT-2026-03',
    code: 'HT-2026-03',
    name: '信息系统运维服务外包合同',
    type: 'SERVICE',
    riskLevel: 'MID',
    signDate: '2026-06-01',
    performStartDate: '2026-05-20',
    backSignDays: 12,
    amountWan: 680,
    counterparty: '数智信息科技服务有限公司',
    status: 'PRECHECK',
    reviewer: '信息技术部-许斌',
    summary: '桌面支持、系统巡检与备份恢复，按工单响应时效考核',
    opinion: ''
  },
  {
    id: 'HT-2026-04',
    code: 'HT-2026-04',
    name: '总部办公场所租赁续租合同',
    type: 'LEASE',
    riskLevel: 'LOW',
    signDate: '2026-04-10',
    performStartDate: '2026-04-01',
    backSignDays: 9,
    amountWan: 540,
    counterparty: '天河置业发展有限公司',
    status: 'PASSED',
    reviewer: '综合管理部-林芳',
    summary: '续租 24 个月，租金按年递增，含物业费分摊约定',
    opinion: '租金水平与周边市场行情基本一致'
  },
  {
    id: 'HT-2026-05',
    code: 'HT-2026-05',
    name: '原材料框架采购协议（年度）',
    type: 'PURCHASE',
    riskLevel: 'MID',
    signDate: '2026-01-05',
    performStartDate: '2026-01-05',
    backSignDays: 0,
    amountWan: 12000,
    counterparty: '华南金属材料供应有限公司',
    status: 'PASSED',
    reviewer: '采购部-陈静',
    summary: '年度量价挂钩框架协议，分批下单，价格随行就市并设调价上限',
    opinion: '框架协议要素齐全，下单环节留痕要求明确'
  },
  {
    id: 'HT-2026-06',
    code: 'HT-2026-06',
    name: '银行流动资金借款合同',
    type: 'LOAN',
    riskLevel: 'HIGH',
    signDate: '2026-08-12',
    performStartDate: '2026-08-12',
    backSignDays: 0,
    amountWan: 8000,
    counterparty: '中国工商银行广州分行',
    status: 'PRECHECK',
    reviewer: '财务部-王敏',
    summary: '一年期流贷，用于补充经营性流动资金，利率按 LPR 加点执行',
    opinion: ''
  },
  {
    id: 'HT-2026-07',
    code: 'HT-2026-07',
    name: '物流运输服务外包合同',
    type: 'SERVICE',
    riskLevel: 'MID',
    signDate: '2026-07-01',
    performStartDate: '2026-06-25',
    backSignDays: 6,
    amountWan: 920,
    counterparty: '顺达物流配送有限公司',
    status: 'CONDITIONAL',
    reviewer: '供应链中心-赵强',
    summary: '成品干线运输与区域配送，按准点率与货损率考核结算',
    opinion: '补充货损赔付上限与保险责任条款'
  },
  {
    id: 'HT-2026-08',
    code: 'HT-2026-08',
    name: '实验室检测设备采购合同',
    type: 'PURCHASE',
    riskLevel: 'LOW',
    signDate: '2026-09-16',
    performStartDate: '2026-09-16',
    backSignDays: 0,
    amountWan: 360,
    counterparty: '精科实验仪器有限公司',
    status: 'PASSED',
    reviewer: '质量检测部-吴刚',
    summary: '检测仪器两台及配套耗材，含到货验收与操作培训',
    opinion: '采购流程合规，技术参数与需求一致'
  },
  {
    id: 'HT-2026-09',
    code: 'HT-2026-09',
    name: '园区配套绿化工程施工合同',
    type: 'ENGINEERING',
    riskLevel: 'MID',
    signDate: '2026-05-08',
    performStartDate: '2026-04-26',
    backSignDays: 12,
    amountWan: 210,
    counterparty: '绿景园林工程有限公司',
    status: 'REJECTED',
    reviewer: '工程管理部-周琳',
    summary: '苗木栽植、景观小品及一年养护期，报价明细存在缺项',
    opinion: '报价明细与工程量清单不匹配，重新组织比选后再报审'
  },
  {
    id: 'HT-2026-10',
    code: 'HT-2026-10',
    name: '广告宣传与品牌策划服务合同',
    type: 'SERVICE',
    riskLevel: 'LOW',
    signDate: '2026-10-20',
    performStartDate: '2026-10-15',
    backSignDays: 5,
    amountWan: 180,
    counterparty: '视界品牌策划有限公司',
    status: 'PRECHECK',
    reviewer: '市场部-林芳',
    summary: '品牌视觉更新、展会物料与线上宣传内容策划',
    opinion: ''
  }
];

const seedExpenseRules: ExpenseRule[] = [
  {
    id: 'FEE-RULE-001',
    code: 'FEE-RULE-001',
    name: '差旅补贴超标准发放',
    hitCount: 36,
    amountWan: 12.8,
    severity: 'HIGH',
    ruleText: '对照差旅制度，住宿与交通补贴超过职级标准的报销单据逐笔标记',
    hits: [
      { date: '2026-03-12', voucherNo: 'JZ-2026-0312-08', amountWan: 0.42, summary: '出差住宿费超标', dept: '市场部' },
      {
        date: '2026-05-19',
        voucherNo: 'JZ-2026-0519-15',
        amountWan: 0.36,
        summary: '高铁一等座补贴',
        dept: '供应链中心'
      },
      { date: '2026-08-07', voucherNo: 'JZ-2026-0807-22', amountWan: 0.55, summary: '住宿超标两晚', dept: '工程管理部' }
    ],
    owner: '财务部-王敏',
    updatedAt: '2026-12-19 10:30'
  },
  {
    id: 'FEE-RULE-002',
    code: 'FEE-RULE-002',
    name: '大额现金支付与备用金长期挂账',
    hitCount: 14,
    amountWan: 28.6,
    severity: 'HIGH',
    ruleText: '单笔超过现金结算限额的支付，以及备用金借款超过 90 天未核销事项',
    hits: [
      {
        date: '2026-02-28',
        voucherNo: 'BYJ-2026-0228-03',
        amountWan: 3.2,
        summary: '备用金跨季度未核销',
        dept: '华东事业部'
      },
      {
        date: '2026-06-15',
        voucherNo: 'BYJ-2026-0615-11',
        amountWan: 2.8,
        summary: '零星采购现金支付超标',
        dept: '综合管理部'
      },
      {
        date: '2026-09-22',
        voucherNo: 'BYJ-2026-0922-07',
        amountWan: 4.1,
        summary: '备用金挂账超 120 天',
        dept: '海外业务部'
      }
    ],
    owner: '财务部-李慧',
    updatedAt: '2026-12-18 14:12'
  },
  {
    id: 'FEE-RULE-003',
    code: 'FEE-RULE-003',
    name: '业务招待费明细要素不全',
    hitCount: 58,
    amountWan: 46.3,
    severity: 'MID',
    ruleText: '招待费报销缺陪同人员、事由或接待对象信息，发票与清单无法对应的单据',
    hits: [
      { date: '2026-04-10', voucherNo: 'ZD-2026-0410-19', amountWan: 0.86, summary: '缺陪同人员名单', dept: '市场部' },
      {
        date: '2026-07-25',
        voucherNo: 'ZD-2026-0725-06',
        amountWan: 1.24,
        summary: '发票与菜单清单不符',
        dept: '供应链中心'
      },
      {
        date: '2026-10-11',
        voucherNo: 'ZD-2026-1011-14',
        amountWan: 0.68,
        summary: '接待对象未注明',
        dept: '工程管理部'
      }
    ],
    owner: '财务部-王敏',
    updatedAt: '2026-12-17 16:40'
  },
  {
    id: 'FEE-RULE-004',
    code: 'FEE-RULE-004',
    name: '会议费与培训费混列',
    hitCount: 21,
    amountWan: 18.9,
    severity: 'MID',
    ruleText: '会议费中列支培训师资、场地租赁等费用，或培训费中混入招待事项的单据',
    hits: [
      {
        date: '2026-05-30',
        voucherNo: 'HY-2026-0530-09',
        amountWan: 1.55,
        summary: '会议费列支培训场地',
        dept: '人力资源部'
      },
      {
        date: '2026-09-08',
        voucherNo: 'HY-2026-0908-12',
        amountWan: 0.92,
        summary: '培训费混入招待餐饮',
        dept: '质量检测部'
      }
    ],
    owner: '财务部-李慧',
    updatedAt: '2026-12-16 11:05'
  },
  {
    id: 'FEE-RULE-005',
    code: 'FEE-RULE-005',
    name: '发票连号与拆单报销',
    hitCount: 9,
    amountWan: 7.4,
    severity: 'HIGH',
    ruleText: '同一供应商发票号码连号、或同一事项拆分为多笔规避审批权限的报销',
    hits: [
      { date: '2026-07-18', voucherNo: 'FP-2026-0718-05', amountWan: 1.1, summary: '连号发票三张', dept: '综合管理部' },
      {
        date: '2026-11-03',
        voucherNo: 'FP-2026-1103-10',
        amountWan: 1.48,
        summary: '同一事项拆单报销',
        dept: '西北办事处'
      }
    ],
    owner: '财务部-王敏',
    updatedAt: '2026-12-15 09:48'
  },
  {
    id: 'FEE-RULE-006',
    code: 'FEE-RULE-006',
    name: '研发费用归集口径不一致',
    hitCount: 27,
    amountWan: 63.2,
    severity: 'MID',
    ruleText: '研发人员工时、材料领用与立项课题不匹配，费用归集科目口径前后不一致',
    hits: [
      {
        date: '2026-04-22',
        voucherNo: 'YF-2026-0422-14',
        amountWan: 3.6,
        summary: '工时与课题不匹配',
        dept: '科研院所'
      },
      {
        date: '2026-08-19',
        voucherNo: 'YF-2026-0819-08',
        amountWan: 2.9,
        summary: '材料领用归集科目错误',
        dept: '新能源板块公司'
      }
    ],
    owner: '财务部-李慧',
    updatedAt: '2026-12-14 15:26'
  },
  {
    id: 'FEE-RULE-007',
    code: 'FEE-RULE-007',
    name: '运输装卸费与运价偏离',
    hitCount: 18,
    amountWan: 15.7,
    severity: 'LOW',
    ruleText: '运杂费单价偏离同期市场运价区间，或装卸费重复计取的单据',
    hits: [
      {
        date: '2026-06-28',
        voucherNo: 'YS-2026-0628-11',
        amountWan: 0.74,
        summary: '装卸费重复计取',
        dept: '物流园区'
      },
      {
        date: '2026-10-25',
        voucherNo: 'YS-2026-1025-04',
        amountWan: 0.62,
        summary: '运价高于市场区间',
        dept: '华东事业部'
      }
    ],
    owner: '财务部-王敏',
    updatedAt: '2026-12-13 13:50'
  },
  {
    id: 'FEE-RULE-008',
    code: 'FEE-RULE-008',
    name: '资产购置与费用化边界不清',
    hitCount: 12,
    amountWan: 9.8,
    severity: 'LOW',
    ruleText: '达到固定资产标准的设备器具一次性计入费用，或低值易耗品重复资本化的事项',
    hits: [
      {
        date: '2026-05-14',
        voucherNo: 'ZC-2026-0514-07',
        amountWan: 1.35,
        summary: '设备器具一次性费用化',
        dept: '信息技术部'
      },
      {
        date: '2026-09-30',
        voucherNo: 'ZC-2026-0930-02',
        amountWan: 0.88,
        summary: '低值易耗品资本化',
        dept: '质量检测部'
      }
    ],
    owner: '财务部-李慧',
    updatedAt: '2026-12-12 10:18'
  }
];

const seedBankAccounts: BankAccount[] = [
  {
    id: 'BANK-001',
    bank: '中国工商银行广州天河支行',
    accountTail: '6821',
    status: 'ACTIVE',
    ownerDept: '集团本部',
    currency: '人民币',
    openedAt: '2018-04-12'
  },
  {
    id: 'BANK-002',
    bank: '中国建设银行广州黄埔支行',
    accountTail: '3390',
    status: 'ACTIVE',
    ownerDept: '装备制造子公司',
    currency: '人民币',
    openedAt: '2019-07-25'
  },
  {
    id: 'BANK-003',
    bank: '招商银行深圳前海支行',
    accountTail: '7745',
    status: 'ACTIVE',
    ownerDept: '金融服务子公司',
    currency: '人民币',
    openedAt: '2020-03-18'
  },
  {
    id: 'BANK-004',
    bank: '中国银行新加坡分行',
    accountTail: '0912',
    status: 'ACTIVE',
    ownerDept: '海外业务部',
    currency: '美元',
    openedAt: '2021-09-30'
  },
  {
    id: 'BANK-005',
    bank: '交通银行广州珠江新城支行',
    accountTail: '5567',
    status: 'FROZEN',
    ownerDept: '西南新材料产业园',
    currency: '人民币',
    openedAt: '2022-05-11'
  },
  {
    id: 'BANK-006',
    bank: '浦发银行苏州工业园区支行',
    accountTail: '2218',
    status: 'ACTIVE',
    ownerDept: '华东智能制造基地',
    currency: '人民币',
    openedAt: '2023-02-08'
  },
  {
    id: 'BANK-007',
    bank: '广发银行佛山顺德支行',
    accountTail: '8834',
    status: 'CLOSED',
    ownerDept: '物流园区（已撤销）',
    currency: '人民币',
    openedAt: '2017-11-20'
  },
  {
    id: 'BANK-008',
    bank: '中国银行广州天河支行',
    accountTail: '4476',
    status: 'ACTIVE',
    ownerDept: '新能源板块公司',
    currency: '人民币',
    openedAt: '2023-08-15'
  }
];

const seedReconcileBatches: ReconcileBatch[] = [
  {
    id: 'REC-2026-01',
    code: 'REC-2026-01',
    period: '2026-11',
    diffCount: 6,
    diffAmountWan: 18.4,
    status: 'DIFF',
    owner: '财务部-王敏',
    checkedAt: '2026-12-05 10:20',
    note: '在途资金与未达账项待逐笔核对'
  },
  {
    id: 'REC-2026-02',
    code: 'REC-2026-02',
    period: '2026-10',
    diffCount: 0,
    diffAmountWan: 0,
    status: 'DONE',
    owner: '财务部-李慧',
    checkedAt: '2026-11-06 14:32',
    note: '银行对账单与账面余额核对一致'
  },
  {
    id: 'REC-2026-03',
    code: 'REC-2026-03',
    period: '2026-12',
    diffCount: 3,
    diffAmountWan: 4.2,
    status: 'RUNNING',
    owner: '财务部-王敏',
    checkedAt: '2026-12-25 09:10',
    note: '本期对账正在进行，差异待归集'
  },
  {
    id: 'REC-2026-04',
    code: 'REC-2026-04',
    period: '2026-09',
    diffCount: 2,
    diffAmountWan: 7.8,
    status: 'DIFF',
    owner: '财务部-李慧',
    checkedAt: '2026-10-08 11:45',
    note: '一笔跨行手续费记账时点差异'
  },
  {
    id: 'REC-2026-05',
    code: 'REC-2026-05',
    period: '2026-08',
    diffCount: 0,
    diffAmountWan: 0,
    status: 'DONE',
    owner: '财务部-王敏',
    checkedAt: '2026-09-05 16:08',
    note: '对账一致，无未达账项'
  },
  {
    id: 'REC-2026-06',
    code: 'REC-2026-06',
    period: '2026-07',
    diffCount: 4,
    diffAmountWan: 11.6,
    status: 'DIFF',
    owner: '财务部-李慧',
    checkedAt: '2026-08-07 09:52',
    note: '海外账户汇率折算与在途款待核'
  }
];

// ---------------- 内存状态 ----------------

export const specialCoreState = reactive({
  econResp: [] as EconResp[],
  econReports: [] as EconReport[],
  engProjects: [] as EngProject[],
  contracts: [] as ContractAudit[],
  expenseRules: [] as ExpenseRule[],
  bankAccounts: [] as BankAccount[],
  reconcileBatches: [] as ReconcileBatch[]
});

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export function resetSpecialCoreDemo(): void {
  specialCoreState.econResp = clone(seedEconResp);
  specialCoreState.econReports = clone(seedEconReports);
  specialCoreState.engProjects = clone(seedEngProjects);
  specialCoreState.contracts = clone(seedContracts);
  specialCoreState.expenseRules = clone(seedExpenseRules);
  specialCoreState.bankAccounts = clone(seedBankAccounts);
  specialCoreState.reconcileBatches = clone(seedReconcileBatches);
}

resetSpecialCoreDemo();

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

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

let seq = 100;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

// ---------------- 经济责任 ----------------

export function econRespPage(params: {
  status?: EconStatus | null;
  auditYear?: number | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<EconResp> {
  const text = kw(params.keyword);
  const list = specialCoreState.econResp.filter(i => {
    if (params.status && i.status !== params.status) return false;
    if (params.auditYear && i.auditYear !== Number(params.auditYear)) return false;
    if (text && ![i.leaderName, i.orgName, i.position, i.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function econRespDetail(id: string): EconResp {
  const item = specialCoreState.econResp.find(i => i.id === id);
  if (!item) throw new Error('AUD-ERP-404 任期台账不存在');
  return clone(item);
}

export function econReportList(keyword?: string): EconReport[] {
  const text = kw(keyword);
  const list = specialCoreState.econReports.filter(r =>
    text ? [r.title, r.leaderName, r.orgName, r.code].some(v => kw(v).includes(text)) : true
  );
  return clone(list);
}

export function econRespCreate(cmd: {
  leaderName: string;
  orgName: string;
  position: string;
  tenureStart: string;
  tenureEnd: string;
  auditYear: number;
}): string {
  if (!cmd.leaderName.trim()) throw new Error('AUD-ERP-400 领导人员姓名不能为空');
  if (!cmd.orgName.trim()) throw new Error('AUD-ERP-400 被审计单位不能为空');
  if (!cmd.tenureStart || !cmd.tenureEnd) throw new Error('AUD-ERP-400 任期起止日期不能为空');
  if (specialCoreState.econResp.some(i => i.leaderName === cmd.leaderName.trim() && i.orgName === cmd.orgName.trim())) {
    throw new Error('AUD-ERP-409 该人员在该单位已有任期台账');
  }
  const id = nextId('ERP');
  const item: EconResp = {
    id,
    code: id,
    leaderName: cmd.leaderName.trim(),
    orgName: cmd.orgName.trim(),
    position: cmd.position.trim(),
    tenureStart: cmd.tenureStart,
    tenureEnd: cmd.tenureEnd,
    auditYear: Number(cmd.auditYear) || 2026,
    status: 'DRAFT',
    scores: [
      { dimension: '三重一大决策规范', score: 0, fullMark: 100, note: '待进场复核' },
      { dimension: '经营业绩完成', score: 0, fullMark: 100, note: '待经营数据归集' },
      { dimension: '廉洁从业情况', score: 0, fullMark: 100, note: '待材料核对' }
    ],
    reportId: null,
    findings: 0,
    owner: '内控审计部-罗静',
    updatedAt: now()
  };
  specialCoreState.econResp.unshift(item);
  return id;
}

export function econRespGenerateReport(id: string): string {
  const item = specialCoreState.econResp.find(i => i.id === id);
  if (!item) throw new Error('AUD-ERP-404 任期台账不存在');
  if (item.status === 'CLOSED') throw new Error('AUD-ERP-422 已归档项目不能重复生成报告');
  const reportId = nextId('RPT');
  const report: EconReport = {
    id: reportId,
    code: reportId,
    title: `${item.leaderName}同志任期经济责任审计报告`,
    leaderName: item.leaderName,
    orgName: item.orgName,
    issuedAt: now(),
    conclusion: `任期内发现问题 ${item.findings} 项，综合评价见报告正文`,
    findings: item.findings
  };
  specialCoreState.econReports.unshift(report);
  item.reportId = reportId;
  item.status = 'REPORTED';
  item.updatedAt = now();
  return reportId;
}

// ---------------- 工程审计 ----------------

export function engProjectPage(params: {
  status?: EngStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<EngProject> {
  const text = kw(params.keyword);
  const list = specialCoreState.engProjects.filter(i => {
    if (params.status && i.status !== params.status) return false;
    if (text && ![i.name, i.code, i.location, i.owner].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function engProjectDetail(id: string): EngProject {
  const item = specialCoreState.engProjects.find(i => i.id === id);
  if (!item) throw new Error('AUD-ENG-404 工程项目不存在');
  return clone(item);
}

// ---------------- 合同采购 ----------------

export function contractPage(params: {
  type?: ContractType | null;
  riskLevel?: RiskLevel | null;
  status?: ContractStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<ContractAudit> {
  const text = kw(params.keyword);
  const list = specialCoreState.contracts.filter(i => {
    if (params.type && i.type !== params.type) return false;
    if (params.riskLevel && i.riskLevel !== params.riskLevel) return false;
    if (params.status && i.status !== params.status) return false;
    if (text && ![i.name, i.code, i.counterparty, i.reviewer].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function contractDetail(id: string): ContractAudit {
  const item = specialCoreState.contracts.find(i => i.id === id);
  if (!item) throw new Error('AUD-HT-404 合同台账不存在');
  return clone(item);
}

export function contractOpinion(id: string, status: ContractStatus, opinion: string): void {
  const item = specialCoreState.contracts.find(i => i.id === id);
  if (!item) throw new Error('AUD-HT-404 合同台账不存在');
  if (status !== 'PASSED' && status !== 'CONDITIONAL' && status !== 'REJECTED' && status !== 'PRECHECK') {
    throw new Error('AUD-HT-400 预审结论取值非法');
  }
  item.status = status;
  item.opinion = opinion.trim();
}

// ---------------- 费用资金 ----------------

export function expenseRulePage(params: {
  severity?: Severity | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<ExpenseRule> {
  const text = kw(params.keyword);
  const list = specialCoreState.expenseRules.filter(i => {
    if (params.severity && i.severity !== params.severity) return false;
    if (text && ![i.name, i.code, i.ruleText].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function expenseRuleDetail(id: string): ExpenseRule {
  const item = specialCoreState.expenseRules.find(i => i.id === id);
  if (!item) throw new Error('AUD-FEE-404 费用规则不存在');
  return clone(item);
}

export function bankAccountList(): BankAccount[] {
  return clone(specialCoreState.bankAccounts);
}

export function reconcileBatchPage(params: {
  status?: ReconcileBatch['status'] | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<ReconcileBatch> {
  const text = kw(params.keyword);
  const list = specialCoreState.reconcileBatches.filter(i => {
    if (params.status && i.status !== params.status) return false;
    if (text && ![i.code, i.period, i.owner].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function reconcileRetry(id: string): ReconcileBatch {
  const item = specialCoreState.reconcileBatches.find(i => i.id === id);
  if (!item) throw new Error('AUD-REC-404 对账批次不存在');
  if (item.status === 'RUNNING') throw new Error('AUD-REC-422 对账进行中，无需重复发起');
  item.status = 'RUNNING';
  item.checkedAt = now();
  item.note = '重新对账任务已发起，差异将在归集后更新';
  return clone(item);
}

// ================= 20261227-C10 深度补齐：台账 / 子表 / 状态流转维护（演示内存态，刷新复位） =================

function touch(item: { updatedAt?: string }): void {
  item.updatedAt = now();
}

// ---------- 经济责任 ----------

export interface EconUpdateCmd {
  leaderName?: string;
  orgName?: string;
  position?: string;
  tenureStart?: string;
  tenureEnd?: string;
  auditYear?: number;
  owner?: string;
}

function validateEconCmd(cmd: EconUpdateCmd): void {
  if (cmd.leaderName !== undefined && !cmd.leaderName.trim()) throw new Error('AUD-ERP-400 领导人员姓名不能为空');
  if (cmd.orgName !== undefined && !cmd.orgName.trim()) throw new Error('AUD-ERP-400 被审计单位不能为空');
  if (cmd.tenureStart && cmd.tenureEnd && cmd.tenureEnd < cmd.tenureStart) {
    throw new Error('AUD-ERP-400 任期结束日期不能早于开始日期');
  }
}

function textOr(v: string | undefined, oldValue: string): string {
  if (v === undefined) return oldValue;
  return v.trim() || oldValue;
}

export function econRespUpdate(id: string, cmd: EconUpdateCmd): void {
  const item = specialCoreState.econResp.find(i => i.id === id);
  if (!item) throw new Error('AUD-ERP-404 任期台账不存在');
  if (item.status === 'CLOSED') throw new Error('AUD-ERP-422 已归档台账为只读，不能编辑');
  validateEconCmd(cmd);
  Object.assign(item, {
    leaderName: textOr(cmd.leaderName, item.leaderName),
    orgName: textOr(cmd.orgName, item.orgName),
    position: textOr(cmd.position, item.position),
    tenureStart: cmd.tenureStart ?? item.tenureStart,
    tenureEnd: cmd.tenureEnd ?? item.tenureEnd,
    auditYear: cmd.auditYear ?? item.auditYear,
    owner: textOr(cmd.owner, item.owner)
  });
  touch(item);
}

export function econRespRemove(id: string): void {
  const idx = specialCoreState.econResp.findIndex(i => i.id === id);
  if (idx < 0) throw new Error('AUD-ERP-404 任期台账不存在');
  if (specialCoreState.econResp[idx].status === 'CLOSED') throw new Error('AUD-ERP-422 已归档台账不能删除');
  specialCoreState.econResp.splice(idx, 1);
}

const ECON_NEXT: Record<EconStatus, EconStatus[]> = {
  DRAFT: ['ONGOING'],
  ONGOING: ['REPORTED', 'CLOSED'],
  REPORTED: ['CLOSED'],
  CLOSED: []
};

export function econRespStatus(id: string, status: EconStatus): void {
  const item = specialCoreState.econResp.find(i => i.id === id);
  if (!item) throw new Error('AUD-ERP-404 任期台账不存在');
  if (!ECON_NEXT[item.status].includes(status)) {
    throw new Error(`AUD-ERP-422 非法状态流转：${ECON_STATUS_MAP[item.status]} → ${ECON_STATUS_MAP[status]}`);
  }
  item.status = status;
  touch(item);
}

export interface EconScoreCmd {
  dimension: string;
  score: number;
  note: string;
}

export function econScoreSave(id: string, cmd: EconScoreCmd): void {
  const item = specialCoreState.econResp.find(i => i.id === id);
  if (!item) throw new Error('AUD-ERP-404 任期台账不存在');
  if (item.status === 'CLOSED') throw new Error('AUD-ERP-422 已归档台账不能修改评分');
  const target = item.scores.find(s => s.dimension === cmd.dimension);
  if (!target) throw new Error('AUD-ERP-404 评分维度不存在');
  if (!Number.isFinite(cmd.score) || cmd.score < 0 || cmd.score > target.fullMark) {
    throw new Error(`AUD-ERP-400 评分须在 0-${target.fullMark} 之间`);
  }
  target.score = Math.round(cmd.score);
  target.note = cmd.note.trim();
  touch(item);
}

export function econFindingAdd(id: string, cmd: Omit<EconFinding, 'id'>): string {
  const item = specialCoreState.econResp.find(i => i.id === id);
  if (!item) throw new Error('AUD-ERP-404 任期台账不存在');
  if (item.status === 'CLOSED') throw new Error('AUD-ERP-422 已归档台账不能新增发现');
  if (!cmd.title.trim()) throw new Error('AUD-ERP-400 问题标题不能为空');
  const finding: EconFinding = { ...cmd, title: cmd.title.trim(), id: nextId('ERF') };
  if (!item.findingList) item.findingList = [];
  item.findingList.unshift(finding);
  item.findings = item.findingList.length;
  touch(item);
  return finding.id;
}

export function econFindingUpdate(id: string, findingId: string, patch: Partial<Omit<EconFinding, 'id'>>): void {
  const item = specialCoreState.econResp.find(i => i.id === id);
  const finding = item?.findingList?.find(f => f.id === findingId);
  if (!item || !finding) throw new Error('AUD-ERP-404 审计发现不存在');
  if (item.status === 'CLOSED') throw new Error('AUD-ERP-422 已归档台账不能修改发现');
  Object.assign(finding, patch);
  item.findings = item.findingList?.length ?? item.findings;
  touch(item);
}

export function econFindingRemove(id: string, findingId: string): void {
  const item = specialCoreState.econResp.find(i => i.id === id);
  if (!item?.findingList) throw new Error('AUD-ERP-404 审计发现不存在');
  const idx = item.findingList.findIndex(f => f.id === findingId);
  if (idx < 0) throw new Error('AUD-ERP-404 审计发现不存在');
  item.findingList.splice(idx, 1);
  item.findings = item.findingList.length;
  touch(item);
}

// ---------- 工程审计 ----------

export interface EngCmd {
  code?: string;
  name: string;
  location?: string;
  investWan?: number;
  budgetWan?: number;
  owner?: string;
  startedAt?: string;
}

export function engProjectCreate(cmd: EngCmd): string {
  if (!cmd.name.trim()) throw new Error('AUD-ENG-400 项目名称不能为空');
  const id = nextId('ENG');
  const item: EngProject = {
    id,
    code: cmd.code?.trim() || id,
    name: cmd.name.trim(),
    location: cmd.location?.trim() || '待补充',
    investWan: Number(cmd.investWan) || 0,
    progress: 0,
    status: 'ONGOING',
    budgetWan: Number(cmd.budgetWan) || Number(cmd.investWan) || 0,
    actualWan: 0,
    overPct: 0,
    nodes: [{ name: '立项审批', status: 'DONE', date: cmd.startedAt || now().slice(0, 10) }],
    reviewers: [],
    owner: cmd.owner?.trim() || '工程审计组',
    startedAt: cmd.startedAt || now().slice(0, 10)
  };
  specialCoreState.engProjects.unshift(item);
  return id;
}

export function engProjectUpdate(id: string, cmd: Partial<EngCmd>): void {
  const item = specialCoreState.engProjects.find(i => i.id === id);
  if (!item) throw new Error('AUD-ENG-404 工程项目不存在');
  if (item.status === 'FINALED') throw new Error('AUD-ENG-422 已决算项目为只读');
  if (cmd.name !== undefined && !cmd.name.trim()) throw new Error('AUD-ENG-400 项目名称不能为空');
  Object.assign(item, {
    code: cmd.code?.trim() || item.code,
    name: cmd.name?.trim() ?? item.name,
    location: cmd.location?.trim() ?? item.location,
    investWan: cmd.investWan ?? item.investWan,
    budgetWan: cmd.budgetWan ?? item.budgetWan,
    owner: cmd.owner?.trim() || item.owner,
    startedAt: cmd.startedAt || item.startedAt
  });
  if (item.budgetWan > 0) item.overPct = Math.round(((item.actualWan - item.budgetWan) / item.budgetWan) * 1000) / 10;
}

export function engProjectRemove(id: string): void {
  const idx = specialCoreState.engProjects.findIndex(i => i.id === id);
  if (idx < 0) throw new Error('AUD-ENG-404 工程项目不存在');
  if (specialCoreState.engProjects[idx].status === 'FINALED') throw new Error('AUD-ENG-422 已决算项目不能删除');
  specialCoreState.engProjects.splice(idx, 1);
}

const ENG_NEXT: Record<EngStatus, EngStatus[]> = {
  ONGOING: ['SETTLED', 'SUSPENDED'],
  SETTLED: ['FINALED', 'ONGOING'],
  FINALED: [],
  SUSPENDED: ['ONGOING']
};

export function engProjectStatus(id: string, status: EngStatus): void {
  const item = specialCoreState.engProjects.find(i => i.id === id);
  if (!item) throw new Error('AUD-ENG-404 工程项目不存在');
  if (!ENG_NEXT[item.status].includes(status)) {
    throw new Error(`AUD-ENG-422 非法状态流转：${ENG_STATUS_MAP[item.status]} → ${ENG_STATUS_MAP[status]}`);
  }
  item.status = status;
}

export function engNodeAdd(id: string, node: EngNode): void {
  const item = specialCoreState.engProjects.find(i => i.id === id);
  if (!item) throw new Error('AUD-ENG-404 工程项目不存在');
  if (!node.name.trim()) throw new Error('AUD-ENG-400 节点名称不能为空');
  item.nodes.push({ ...node, name: node.name.trim() });
}

export function engNodeRemove(id: string, index: number): void {
  const item = specialCoreState.engProjects.find(i => i.id === id);
  if (!item) throw new Error('AUD-ENG-404 工程项目不存在');
  if (index < 0 || index >= item.nodes.length) throw new Error('AUD-ENG-404 节点不存在');
  item.nodes.splice(index, 1);
}

export function engReviewerAdd(id: string, reviewer: EngReviewer): void {
  const item = specialCoreState.engProjects.find(i => i.id === id);
  if (!item) throw new Error('AUD-ENG-404 工程项目不存在');
  if (!reviewer.org.trim()) throw new Error('AUD-ENG-400 审计/评审单位不能为空');
  item.reviewers.push({ ...reviewer, org: reviewer.org.trim() });
}

export function engReviewerRemove(id: string, index: number): void {
  const item = specialCoreState.engProjects.find(i => i.id === id);
  if (!item) throw new Error('AUD-ENG-404 工程项目不存在');
  if (index < 0 || index >= item.reviewers.length) throw new Error('AUD-ENG-404 评审记录不存在');
  item.reviewers.splice(index, 1);
}

// ---------- 合同采购 ----------

export interface ContractCmd {
  code?: string;
  name: string;
  type: ContractType;
  riskLevel: RiskLevel;
  signDate: string;
  performStartDate?: string;
  backSignDays?: number;
  amountWan?: number;
  counterparty: string;
  reviewer?: string;
  summary?: string;
}

export function contractCreate(cmd: ContractCmd): string {
  if (!cmd.name.trim()) throw new Error('AUD-HT-400 合同名称不能为空');
  if (!cmd.counterparty.trim()) throw new Error('AUD-HT-400 相对方不能为空');
  if (!cmd.signDate) throw new Error('AUD-HT-400 签订日期不能为空');
  const id = nextId('HT');
  const item: ContractAudit = {
    id,
    code: cmd.code?.trim() || id,
    name: cmd.name.trim(),
    type: cmd.type,
    riskLevel: cmd.riskLevel,
    signDate: cmd.signDate,
    performStartDate: cmd.performStartDate || cmd.signDate,
    backSignDays: Number(cmd.backSignDays) || 0,
    amountWan: Number(cmd.amountWan) || 0,
    counterparty: cmd.counterparty.trim(),
    status: 'PRECHECK',
    reviewer: cmd.reviewer?.trim() || '合同审计组',
    summary: cmd.summary?.trim() || '',
    opinion: ''
  };
  specialCoreState.contracts.unshift(item);
  return id;
}

export function contractUpdate(id: string, cmd: Partial<ContractCmd>): void {
  const item = specialCoreState.contracts.find(i => i.id === id);
  if (!item) throw new Error('AUD-HT-404 合同台账不存在');
  if (item.status === 'PASSED') throw new Error('AUD-HT-422 已预审通过合同不能直接编辑，请走复审');
  if (cmd.name !== undefined && !cmd.name.trim()) throw new Error('AUD-HT-400 合同名称不能为空');
  Object.assign(item, {
    code: cmd.code?.trim() || item.code,
    name: cmd.name?.trim() ?? item.name,
    type: cmd.type ?? item.type,
    riskLevel: cmd.riskLevel ?? item.riskLevel,
    signDate: cmd.signDate ?? item.signDate,
    performStartDate: cmd.performStartDate ?? item.performStartDate,
    backSignDays: cmd.backSignDays ?? item.backSignDays,
    amountWan: cmd.amountWan ?? item.amountWan,
    counterparty: cmd.counterparty?.trim() ?? item.counterparty,
    reviewer: cmd.reviewer?.trim() || item.reviewer,
    summary: cmd.summary ?? item.summary
  });
}

export function contractRemove(id: string): void {
  const idx = specialCoreState.contracts.findIndex(i => i.id === id);
  if (idx < 0) throw new Error('AUD-HT-404 合同台账不存在');
  if (specialCoreState.contracts[idx].status === 'PASSED') throw new Error('AUD-HT-422 已通过预审的合同不能删除');
  specialCoreState.contracts.splice(idx, 1);
}

// ---------- 费用资金 ----------

export interface ExpenseRuleCmd {
  code?: string;
  name: string;
  severity: Severity;
  ruleText: string;
  owner?: string;
}

export function expenseRuleCreate(cmd: ExpenseRuleCmd): string {
  if (!cmd.name.trim()) throw new Error('AUD-FEE-400 规则名称不能为空');
  if (!cmd.ruleText.trim()) throw new Error('AUD-FEE-400 规则口径不能为空');
  const id = nextId('FEE');
  const item: ExpenseRule = {
    id,
    code: cmd.code?.trim() || id,
    name: cmd.name.trim(),
    hitCount: 0,
    amountWan: 0,
    severity: cmd.severity,
    ruleText: cmd.ruleText.trim(),
    hits: [],
    owner: cmd.owner?.trim() || '费用审计组',
    updatedAt: now()
  };
  specialCoreState.expenseRules.unshift(item);
  return id;
}

export function expenseRuleUpdate(id: string, cmd: Partial<ExpenseRuleCmd>): void {
  const item = specialCoreState.expenseRules.find(i => i.id === id);
  if (!item) throw new Error('AUD-FEE-404 费用规则不存在');
  if (cmd.name !== undefined && !cmd.name.trim()) throw new Error('AUD-FEE-400 规则名称不能为空');
  if (cmd.ruleText !== undefined && !cmd.ruleText.trim()) throw new Error('AUD-FEE-400 规则口径不能为空');
  Object.assign(item, {
    code: cmd.code?.trim() || item.code,
    name: cmd.name?.trim() ?? item.name,
    severity: cmd.severity ?? item.severity,
    ruleText: cmd.ruleText?.trim() ?? item.ruleText,
    owner: cmd.owner?.trim() || item.owner
  });
  touch(item);
}

export function expenseRuleRemove(id: string): void {
  const idx = specialCoreState.expenseRules.findIndex(i => i.id === id);
  if (idx < 0) throw new Error('AUD-FEE-404 费用规则不存在');
  specialCoreState.expenseRules.splice(idx, 1);
}

export function expenseHitAdd(ruleId: string, hit: ExpenseHit): void {
  const rule = specialCoreState.expenseRules.find(i => i.id === ruleId);
  if (!rule) throw new Error('AUD-FEE-404 费用规则不存在');
  if (!hit.voucherNo.trim() || !hit.summary.trim()) throw new Error('AUD-FEE-400 凭证号与摘要不能为空');
  rule.hits.unshift({ ...hit, voucherNo: hit.voucherNo.trim(), summary: hit.summary.trim() });
  rule.hitCount = rule.hits.length;
  rule.amountWan = Math.round(rule.hits.reduce((s, h) => s + (Number(h.amountWan) || 0), 0) * 100) / 100;
  touch(rule);
}

export function expenseHitRemove(ruleId: string, index: number): void {
  const rule = specialCoreState.expenseRules.find(i => i.id === ruleId);
  if (!rule) throw new Error('AUD-FEE-404 费用规则不存在');
  if (index < 0 || index >= rule.hits.length) throw new Error('AUD-FEE-404 命中记录不存在');
  rule.hits.splice(index, 1);
  rule.hitCount = rule.hits.length;
  rule.amountWan = Math.round(rule.hits.reduce((s, h) => s + (Number(h.amountWan) || 0), 0) * 100) / 100;
  touch(rule);
}

export function bankAccountStatus(id: string, status: BankAccount['status']): void {
  const account = specialCoreState.bankAccounts.find(i => i.id === id);
  if (!account) throw new Error('AUD-BANK-404 银行账户不存在');
  if (account.status === 'CLOSED' && status !== 'CLOSED') throw new Error('AUD-BANK-422 已销户账户不能恢复');
  account.status = status;
}

export function reconcileCreate(cmd: { period: string; owner?: string; note?: string }): string {
  if (!cmd.period.trim()) throw new Error('AUD-REC-400 对账期间不能为空');
  const id = nextId('REC');
  const batch: ReconcileBatch = {
    id,
    code: id,
    period: cmd.period.trim(),
    diffCount: 0,
    diffAmountWan: 0,
    status: 'RUNNING',
    owner: cmd.owner?.trim() || '资金审计组',
    checkedAt: now(),
    note: cmd.note?.trim() || '对账任务已发起，等待银行流水归集'
  };
  specialCoreState.reconcileBatches.unshift(batch);
  return id;
}

export function reconcileRemove(id: string): void {
  const idx = specialCoreState.reconcileBatches.findIndex(i => i.id === id);
  if (idx < 0) throw new Error('AUD-REC-404 对账批次不存在');
  if (specialCoreState.reconcileBatches[idx].status === 'RUNNING') throw new Error('AUD-REC-422 对账进行中不能删除');
  specialCoreState.reconcileBatches.splice(idx, 1);
}
