/**
 * 演示数据仓储
 *
 * 依赖：contractRepository（契约）、model/types、model/metrics、model/status-machine（标记文案）
 * 被依赖：adapters/index.ts（统一出口）
 * 约束：演示数据只在适配层内构造；所有派生统计调用统一口径函数，页面不得直接读原始数组。
 *       日期按运行当天偏移生成，保证「临期/逾期」在任何一天打开都能复现，而不是写死某个历史日期。
 */

import {
  computeAmountTrend,
  computeRiskAlerts,
  computeStatusFacet,
  computeWorkbenchStats,
  isExpiring,
  isOverdue
} from '../model/metrics';
import type {
  Clause,
  ContractMark,
  ContractQuery,
  ContractStatus,
  ContractType,
  ContractVM,
  CreditRecord,
  OrgNode,
  PartyVM,
  Qualification,
  Seal,
  Template,
  TodoItem,
  WarningRule
} from '../model/types';
import type { ContractRepository, ContractSnapshot, DataSourceMeta, EngineData } from './contractRepository';
import { DEMO_TODAY } from './demoClock';
import { buildEngineData } from './demoEngineData';
import {
  buildContractDetail,
  demoClauses,
  demoCreditRecords,
  demoQualifications,
  demoSeals,
  demoTemplates,
  demoWarningRules
} from './demoDetailFactory';

export const demoSource: DataSourceMeta = {
  key: 'demo',
  label: '演示数据',
  note: '当前展示的是用于界面验证的静态演示数据，不代表真实合同。'
};

const BASE = DEMO_TODAY;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function day(offset: number): string {
  const d = new Date(BASE.getFullYear(), BASE.getMonth(), BASE.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function stamp(offset: number): string {
  return `${day(offset)}T09:30:00`;
}

const parties: PartyVM[] = [
  {
    id: 'P01',
    name: '华东建设集团有限公司',
    type: 'supplier',
    level: 'strategic',
    creditLevel: 'AAA',
    blacklisted: false,
    contact: '周立新'
  },
  {
    id: 'P02',
    name: '云启科技有限公司',
    type: 'supplier',
    level: 'important',
    creditLevel: 'AA',
    blacklisted: false,
    contact: '徐芳'
  },
  {
    id: 'P03',
    name: '中远物流有限公司',
    type: 'supplier',
    level: 'normal',
    creditLevel: 'A',
    blacklisted: false,
    contact: '马骏'
  },
  {
    id: 'P04',
    name: '星海信息技术有限公司',
    type: 'customer',
    level: 'strategic',
    creditLevel: 'AAA',
    blacklisted: false,
    contact: '高翔'
  },
  {
    id: 'P05',
    name: '北辰物业服务有限公司',
    type: 'supplier',
    level: 'normal',
    creditLevel: 'B',
    blacklisted: false,
    contact: '何静'
  },
  {
    id: 'P06',
    name: '恒信法律咨询有限公司',
    type: 'supplier',
    level: 'normal',
    creditLevel: 'A',
    blacklisted: false,
    contact: '罗成'
  },
  {
    id: 'P07',
    name: '蓝天环保工程有限公司',
    type: 'supplier',
    level: 'watch',
    creditLevel: 'C',
    blacklisted: true,
    contact: '邓超'
  },
  {
    id: 'P08',
    name: '城投基础设施运营有限公司',
    type: 'customer',
    level: 'important',
    creditLevel: 'AA',
    blacklisted: false,
    contact: '沈洁'
  },
  {
    id: 'P09',
    name: '华瑞医疗器械有限公司',
    type: 'supplier',
    level: 'important',
    creditLevel: 'AA',
    blacklisted: false,
    contact: '叶楠'
  },
  {
    id: 'P10',
    name: '远景能源科技有限公司',
    type: 'supplier',
    level: 'strategic',
    creditLevel: 'AAA',
    blacklisted: false,
    contact: '钟磊'
  }
];

const organizations: OrgNode[] = [
  { id: 'G01', name: '华创集团', shortName: '集团', level: 'group' },
  { id: 'S01', name: '建设板块', shortName: '建设', level: 'sector', parentId: 'G01' },
  { id: 'S02', name: '科技板块', shortName: '科技', level: 'sector', parentId: 'G01' },
  { id: 'C01', name: '华东建设有限公司', shortName: '华东建设', level: 'company', parentId: 'S01' },
  { id: 'C02', name: '云启智能科技有限公司', shortName: '云启智能', level: 'company', parentId: 'S02' },
  { id: 'C03', name: '集团本部', shortName: '本部', level: 'company', parentId: 'G01' },
  { id: 'D01', name: '采购中心', shortName: '采购', level: 'dept', parentId: 'C03' },
  { id: 'D02', name: '法务部', shortName: '法务', level: 'dept', parentId: 'C03' },
  { id: 'D03', name: '项目管理部', shortName: '项目', level: 'dept', parentId: 'C01' }
];

interface RawContract {
  name: string;
  type: ContractType;
  status: ContractStatus;
  partyId: string;
  amount: number;
  principalId: string;
  orgId: string;
  signOffset: number;
  startOffset: number;
  endOffset: number;
  progress: number;
  receivedRatio: number;
  paidRatio: number;
  marks?: ContractMark[];
}

const principalNames: Record<string, string> = {
  U01: '陈伟',
  U02: '李娜',
  U03: '王强',
  U04: '赵敏',
  U05: '刘洋',
  U06: '孙浩'
};

const rawContracts: RawContract[] = [
  {
    name: '华东区域总部基地土建工程总承包',
    type: 'ENGINEERING',
    status: 'EXECUTING',
    partyId: 'P01',
    amount: 128000000,
    principalId: 'U01',
    orgId: 'C01',
    signOffset: -320,
    startOffset: -300,
    endOffset: 210,
    progress: 72,
    receivedRatio: 0.55,
    paidRatio: 0.48,
    marks: ['changed']
  },
  {
    name: '云启智能办公平台年度授权',
    type: 'SERVICE',
    status: 'EXECUTING',
    partyId: 'P02',
    amount: 8600000,
    principalId: 'U02',
    orgId: 'C02',
    signOffset: -210,
    startOffset: -180,
    endOffset: 45,
    progress: 80,
    receivedRatio: 0.62,
    paidRatio: 0.58
  },
  {
    name: '集团总部物业服务协议',
    type: 'SERVICE',
    status: 'EXECUTING',
    partyId: 'P05',
    amount: 4200000,
    principalId: 'U03',
    orgId: 'C03',
    signOffset: -150,
    startOffset: -120,
    endOffset: 18,
    progress: 65,
    receivedRatio: 0.5,
    paidRatio: 0.5
  },
  {
    name: '城投轨道交通弱电系统集成',
    type: 'ENGINEERING',
    status: 'EXECUTING',
    partyId: 'P08',
    amount: 215000000,
    principalId: 'U04',
    orgId: 'C01',
    signOffset: -400,
    startOffset: -360,
    endOffset: -12,
    progress: 91,
    receivedRatio: 0.7,
    paidRatio: 0.64,
    marks: ['overdue']
  },
  {
    name: '华瑞医疗设备采购合同',
    type: 'PURCHASE',
    status: 'EXECUTING',
    partyId: 'P09',
    amount: 35700000,
    principalId: 'U05',
    orgId: 'C03',
    signOffset: -95,
    startOffset: -60,
    endOffset: 275,
    progress: 48,
    receivedRatio: 0.35,
    paidRatio: 0.3
  },
  {
    name: '远景新能源光伏设备采购',
    type: 'PURCHASE',
    status: 'SIGNING',
    partyId: 'P10',
    amount: 68000000,
    principalId: 'U01',
    orgId: 'C02',
    signOffset: -8,
    startOffset: 30,
    endOffset: 420,
    progress: 0,
    receivedRatio: 0,
    paidRatio: 0
  },
  {
    name: '中远物流全国运输服务框架',
    type: 'FRAMEWORK',
    status: 'EXECUTING',
    partyId: 'P03',
    amount: 12000000,
    principalId: 'U06',
    orgId: 'C03',
    signOffset: -260,
    startOffset: -240,
    endOffset: 120,
    progress: 68,
    receivedRatio: 0.6,
    paidRatio: 0.55
  },
  {
    name: '恒信集团常年法律顾问服务',
    type: 'SERVICE',
    status: 'EXECUTING',
    partyId: 'P06',
    amount: 1800000,
    principalId: 'U03',
    orgId: 'C03',
    signOffset: -180,
    startOffset: -180,
    endOffset: 185,
    progress: 50,
    receivedRatio: 0.45,
    paidRatio: 0.42
  },
  {
    name: '蓝天环保废气治理工程',
    type: 'ENGINEERING',
    status: 'SUSPENDED',
    partyId: 'P07',
    amount: 24500000,
    principalId: 'U04',
    orgId: 'C01',
    signOffset: -280,
    startOffset: -250,
    endOffset: -40,
    progress: 35,
    receivedRatio: 0.2,
    paidRatio: 0.18,
    marks: ['risky', 'blocked', 'overdue']
  },
  {
    name: '星海客户数据中台建设',
    type: 'SERVICE',
    status: 'EXECUTING',
    partyId: 'P04',
    amount: 19800000,
    principalId: 'U02',
    orgId: 'C02',
    signOffset: -140,
    startOffset: -120,
    endOffset: 90,
    progress: 74,
    receivedRatio: 0.65,
    paidRatio: 0.6
  },
  {
    name: '华东建设混凝土专项采购',
    type: 'PURCHASE',
    status: 'COMPLETED',
    partyId: 'P01',
    amount: 9600000,
    principalId: 'U01',
    orgId: 'C01',
    signOffset: -500,
    startOffset: -470,
    endOffset: -30,
    progress: 100,
    receivedRatio: 1,
    paidRatio: 0.95
  },
  {
    name: '云启智能终端租赁',
    type: 'LEASE',
    status: 'EXECUTING',
    partyId: 'P02',
    amount: 2400000,
    principalId: 'U02',
    orgId: 'C02',
    signOffset: -110,
    startOffset: -100,
    endOffset: 260,
    progress: 55,
    receivedRatio: 0.5,
    paidRatio: 0.45
  },
  {
    name: '城投基础设施运维服务',
    type: 'SERVICE',
    status: 'EXECUTING',
    partyId: 'P08',
    amount: 15600000,
    principalId: 'U04',
    orgId: 'C03',
    signOffset: -200,
    startOffset: -180,
    endOffset: 12,
    progress: 60,
    receivedRatio: 0.55,
    paidRatio: 0.5,
    marks: ['changed']
  },
  {
    name: '中远仓配一体化合作',
    type: 'FRAMEWORK',
    status: 'APPROVED',
    partyId: 'P03',
    amount: 9000000,
    principalId: 'U06',
    orgId: 'C03',
    signOffset: -5,
    startOffset: 20,
    endOffset: 380,
    progress: 0,
    receivedRatio: 0,
    paidRatio: 0
  },
  {
    name: '集团劳务外包服务框架',
    type: 'LABOR',
    status: 'EXECUTING',
    partyId: 'P05',
    amount: 5800000,
    principalId: 'U03',
    orgId: 'C03',
    signOffset: -330,
    startOffset: -300,
    endOffset: 35,
    progress: 82,
    receivedRatio: 0.78,
    paidRatio: 0.72
  },
  {
    name: '华瑞医疗器械区域经销协议',
    type: 'SALES',
    status: 'SIGNING',
    partyId: 'P09',
    amount: 42000000,
    principalId: 'U05',
    orgId: 'C03',
    signOffset: -4,
    startOffset: 15,
    endOffset: 360,
    progress: 0,
    receivedRatio: 0,
    paidRatio: 0
  },
  {
    name: '星海软件续费及运维',
    type: 'SERVICE',
    status: 'PENDING_APPROVAL',
    partyId: 'P04',
    amount: 3200000,
    principalId: 'U02',
    orgId: 'C02',
    signOffset: -2,
    startOffset: 10,
    endOffset: 375,
    progress: 0,
    receivedRatio: 0,
    paidRatio: 0
  },
  {
    name: '远景储能电站 EPC 总承包',
    type: 'ENGINEERING',
    status: 'APPROVING',
    partyId: 'P10',
    amount: 186000000,
    principalId: 'U01',
    orgId: 'C02',
    signOffset: -1,
    startOffset: 45,
    endOffset: 720,
    progress: 0,
    receivedRatio: 0,
    paidRatio: 0
  },
  {
    name: '蓝天环保危废处置服务',
    type: 'SERVICE',
    status: 'TERMINATED',
    partyId: 'P07',
    amount: 7800000,
    principalId: 'U04',
    orgId: 'C01',
    signOffset: -420,
    startOffset: -390,
    endOffset: -120,
    progress: 28,
    receivedRatio: 0.15,
    paidRatio: 0.14,
    marks: ['disputed', 'risky']
  },
  {
    name: '华东建设钢材集中采购',
    type: 'PURCHASE',
    status: 'COMPLETED',
    partyId: 'P01',
    amount: 54000000,
    principalId: 'U01',
    orgId: 'C01',
    signOffset: -600,
    startOffset: -560,
    endOffset: -90,
    progress: 100,
    receivedRatio: 1,
    paidRatio: 1
  },
  {
    name: '云启智慧园区租赁',
    type: 'LEASE',
    status: 'DRAFT',
    partyId: 'P02',
    amount: 11400000,
    principalId: 'U02',
    orgId: 'C02',
    signOffset: -1,
    startOffset: 60,
    endOffset: 1180,
    progress: 0,
    receivedRatio: 0,
    paidRatio: 0
  },
  {
    name: '城投道路养护工程',
    type: 'ENGINEERING',
    status: 'EXECUTING',
    partyId: 'P08',
    amount: 73000000,
    principalId: 'U04',
    orgId: 'C01',
    signOffset: -230,
    startOffset: -210,
    endOffset: 160,
    progress: 57,
    receivedRatio: 0.5,
    paidRatio: 0.46
  },
  {
    name: '恒信知识产权专项服务',
    type: 'SERVICE',
    status: 'COMPLETED',
    partyId: 'P06',
    amount: 960000,
    principalId: 'U03',
    orgId: 'C03',
    signOffset: -300,
    startOffset: -280,
    endOffset: -60,
    progress: 100,
    receivedRatio: 1,
    paidRatio: 1
  },
  {
    name: '中远国际货运代理',
    type: 'SERVICE',
    status: 'EXECUTING',
    partyId: 'P03',
    amount: 16800000,
    principalId: 'U06',
    orgId: 'C03',
    signOffset: -70,
    startOffset: -50,
    endOffset: 295,
    progress: 42,
    receivedRatio: 0.35,
    paidRatio: 0.3
  },
  {
    name: '华瑞耗材年度供应',
    type: 'PURCHASE',
    status: 'PENDING_APPROVAL',
    partyId: 'P09',
    amount: 6300000,
    principalId: 'U05',
    orgId: 'C03',
    signOffset: -3,
    startOffset: 12,
    endOffset: 377,
    progress: 0,
    receivedRatio: 0,
    paidRatio: 0
  },
  {
    name: '星海数据安全服务',
    type: 'SERVICE',
    status: 'REJECTED',
    partyId: 'P04',
    amount: 4800000,
    principalId: 'U02',
    orgId: 'C02',
    signOffset: -6,
    startOffset: 20,
    endOffset: 380,
    progress: 0,
    receivedRatio: 0,
    paidRatio: 0
  },
  {
    name: '远景海上风电运维',
    type: 'SERVICE',
    status: 'EXECUTING',
    partyId: 'P10',
    amount: 92000000,
    principalId: 'U01',
    orgId: 'C02',
    signOffset: -310,
    startOffset: -280,
    endOffset: 85,
    progress: 66,
    receivedRatio: 0.6,
    paidRatio: 0.55,
    marks: ['risky']
  },
  {
    name: '华东建设劳务分包',
    type: 'LABOR',
    status: 'ARCHIVED',
    partyId: 'P01',
    amount: 13500000,
    principalId: 'U01',
    orgId: 'C01',
    signOffset: -720,
    startOffset: -680,
    endOffset: -200,
    progress: 100,
    receivedRatio: 1,
    paidRatio: 1
  },
  {
    name: '城投综合管廊特许经营',
    type: 'FRAMEWORK',
    status: 'VOID',
    partyId: 'P08',
    amount: 260000000,
    principalId: 'U04',
    orgId: 'C03',
    signOffset: -20,
    startOffset: 30,
    endOffset: 1800,
    progress: 0,
    receivedRatio: 0,
    paidRatio: 0
  },
  {
    name: '云启研发服务外包',
    type: 'SERVICE',
    status: 'DRAFT',
    partyId: 'P02',
    amount: 7600000,
    principalId: 'U02',
    orgId: 'C02',
    signOffset: -1,
    startOffset: 30,
    endOffset: 395,
    progress: 0,
    receivedRatio: 0,
    paidRatio: 0
  },
  {
    name: '北辰办公场地续租',
    type: 'LEASE',
    status: 'EXECUTING',
    partyId: 'P05',
    amount: 3100000,
    principalId: 'U03',
    orgId: 'C03',
    signOffset: -45,
    startOffset: -30,
    endOffset: 335,
    progress: 40,
    receivedRatio: 0.3,
    paidRatio: 0.28
  },
  {
    name: '恒信合规培训服务',
    type: 'SERVICE',
    status: 'DRAFT',
    partyId: 'P06',
    amount: 580000,
    principalId: 'U03',
    orgId: 'C03',
    signOffset: -1,
    startOffset: 15,
    endOffset: 380,
    progress: 0,
    receivedRatio: 0,
    paidRatio: 0
  }
];

const partyNames = new Map(parties.map(p => [p.id, p.name]));

const contracts: ContractVM[] = rawContracts.map((raw, index) => {
  const id = `C${String(index + 1).padStart(4, '0')}`;
  return {
    id,
    contractNo: `HT-${BASE.getFullYear()}-${String(index + 1).padStart(4, '0')}`,
    name: raw.name,
    type: raw.type,
    status: raw.status,
    signEntity: organizations.find(o => o.id === raw.orgId)?.name ?? '集团本部',
    partyIds: [raw.partyId],
    partyName: partyNames.get(raw.partyId) ?? '',
    amount: raw.amount,
    receivedAmount: Math.round(raw.amount * raw.receivedRatio),
    paidAmount: Math.round(raw.amount * raw.paidRatio),
    progress: raw.progress,
    principalId: raw.principalId,
    principalName: principalNames[raw.principalId] ?? '',
    deptId: raw.orgId === 'C01' ? 'D03' : 'D01',
    orgId: raw.orgId,
    signDate: day(raw.signOffset),
    startDate: day(raw.startOffset),
    endDate: day(raw.endOffset),
    marks: raw.marks ?? [],
    createdAt: stamp(raw.signOffset),
    updatedAt: stamp(Math.min(0, raw.signOffset + 6)),
    version: raw.status === 'DRAFT' ? 1 : 2
  };
});

interface TodoSeed {
  contract: ContractVM;
  category: TodoItem['category'];
  title: string;
  dueOffset: number;
  severity: TodoItem['severity'];
}

function buildTodos(list: ContractVM[]): TodoItem[] {
  const items: TodoItem[] = [];
  const push = (seed: TodoSeed) => {
    const { contract, category, title, dueOffset, severity } = seed;
    items.push({
      id: `${category}-${contract.id}`,
      contractId: contract.id,
      contractNo: contract.contractNo,
      contractName: contract.name,
      category,
      title,
      dueDate: day(dueOffset),
      severity
    });
  };

  list
    .filter(c => c.status === 'PENDING_APPROVAL' || c.status === 'APPROVING')
    .forEach(c => push({ contract: c, category: 'approval', title: '合同审批待处理', dueOffset: 3, severity: 'high' }));
  list
    .filter(c => c.marks.includes('risky') || c.marks.includes('blocked'))
    .forEach(c => push({ contract: c, category: 'risk', title: '风险事项待处置', dueOffset: 2, severity: 'high' }));
  list.forEach(c => {
    if (isExpiring(c, 30, DEMO_TODAY))
      push({ contract: c, category: 'expiry', title: '合同即将到期', dueOffset: 5, severity: 'medium' });
  });
  list.forEach(c => {
    if (isOverdue(c, DEMO_TODAY))
      push({ contract: c, category: 'expiry', title: '履约已逾期', dueOffset: 1, severity: 'high' });
  });
  list
    .filter(c => c.status === 'EXECUTING' && c.progress >= 80 && c.paidAmount < c.amount)
    .forEach(c =>
      push({ contract: c, category: 'acceptance', title: '验收与尾款确认', dueOffset: 10, severity: 'medium' })
    );

  return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 10);
}

function matchKeyword(c: ContractVM, q: ContractQuery): boolean {
  const kw = q.keyword?.trim().toLowerCase();
  return !kw || [c.name, c.contractNo, c.partyName, c.principalName].some(v => v.toLowerCase().includes(kw));
}

function matchDimensions(c: ContractVM, q: ContractQuery): boolean {
  if (q.status?.length && !q.status.includes(c.status)) return false;
  if (q.type?.length && !q.type.includes(c.type)) return false;
  if (q.orgId && c.orgId !== q.orgId) return false;
  if (q.partyId && !c.partyIds.includes(q.partyId)) return false;
  if (q.principalId && c.principalId !== q.principalId) return false;
  return true;
}

function matchRange(c: ContractVM, q: ContractQuery): boolean {
  if (q.amountMin !== undefined && c.amount < q.amountMin) return false;
  if (q.amountMax !== undefined && c.amount > q.amountMax) return false;
  if (q.dateFrom && c.signDate < q.dateFrom) return false;
  if (q.dateTo && c.signDate > q.dateTo) return false;
  return true;
}

function matchMarks(c: ContractVM, q: ContractQuery): boolean {
  if (q.marks?.length && !q.marks.some(m => c.marks.includes(m))) return false;
  if (q.overdueOnly && !isOverdue(c, DEMO_TODAY)) return false;
  return true;
}

function matchQuery(c: ContractVM, q: ContractQuery): boolean {
  return matchKeyword(c, q) && matchDimensions(c, q) && matchRange(c, q) && matchMarks(c, q);
}

function snapshot(): ContractSnapshot {
  return {
    contracts,
    organizations,
    parties,
    todos: buildTodos(contracts),
    risks: computeRiskAlerts(contracts, DEMO_TODAY),
    stats: computeWorkbenchStats(contracts, DEMO_TODAY),
    trend: computeAmountTrend(contracts, 12, DEMO_TODAY),
    statusFacet: computeStatusFacet(contracts),
    source: demoSource
  };
}

// 演示快照与引擎派生都由静态基期数据算出，重复调用的结论完全一致。
// 缓存 Promise/快照，避免外壳、工作台、洞察及 7 个引擎页各自重算一份（口径也更容易漂移）。
let snapshotCache: ContractSnapshot | null = null;
let engineCache: Promise<EngineData> | null = null;

export const demoContractRepository: ContractRepository = {
  source: demoSource,
  async load() {
    snapshotCache ??= snapshot();
    return snapshotCache;
  },
  async listContracts(query = {}) {
    return contracts.filter(c => matchQuery(c, query));
  },
  async getContract(id) {
    return contracts.find(c => c.id === id) ?? null;
  },
  async getContractDetail(id) {
    const contract = contracts.find(c => c.id === id);
    return contract ? buildContractDetail(contract) : null;
  },
  async listParties(keyword = '') {
    const kw = keyword.trim().toLowerCase();
    return kw ? parties.filter(p => p.name.toLowerCase().includes(kw)) : parties;
  },
  async listOrganizations() {
    return organizations;
  },
  async listTemplates(): Promise<Template[]> {
    return demoTemplates;
  },
  async listClauses(): Promise<Clause[]> {
    return demoClauses;
  },
  async listSeals(): Promise<Seal[]> {
    return demoSeals;
  },
  async listQualifications(partyId?: string): Promise<Qualification[]> {
    return demoQualifications(partyId);
  },
  async listCreditRecords(partyId?: string): Promise<CreditRecord[]> {
    return demoCreditRecords(partyId);
  },
  async listWarningRules(): Promise<WarningRule[]> {
    return demoWarningRules;
  },
  loadEngineData(): Promise<EngineData> {
    engineCache ??= buildEngineData(contracts);
    return engineCache;
  }
};
