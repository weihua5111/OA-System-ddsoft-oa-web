/**
 * 20261225-chenweihua：W18 治理审计（新兴风险雷达）演示内存库。
 * 模块级单例 reactive，演示态登记风险、更新应对状态实时改写，resetGovEmergingDemo() 复位。
 * 返回形状与契约一致：分页 { rows, total, pageNum, pageSize }；口径对齐央企风险研判台账。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 枚举 ----------------

export type Trend = 'UP' | 'FLAT' | 'DOWN';

export const TREND_MAP: Record<Trend, string> = {
  UP: '上升',
  FLAT: '平稳',
  DOWN: '下降'
};

export const TREND_OPTIONS = (Object.keys(TREND_MAP) as Trend[]).map(k => ({
  label: TREND_MAP[k],
  value: k
}));

export type ResponseStatus = 'MONITORING' | 'PLANNING' | 'ACTING' | 'ACCEPTED';

export const RESPONSE_STATUS_MAP: Record<ResponseStatus, string> = {
  MONITORING: '持续监测',
  PLANNING: '预案制定',
  ACTING: '应对落实',
  ACCEPTED: '风险接受'
};

export const RESPONSE_STATUS_OPTIONS = (Object.keys(RESPONSE_STATUS_MAP) as ResponseStatus[]).map(k => ({
  label: RESPONSE_STATUS_MAP[k],
  value: k
}));

export interface EmergingRisk {
  id: string;
  code: string;
  name: string;
  domain: string;
  impact: number;
  uncertainty: number;
  trend: Trend;
  responseStatus: ResponseStatus;
  ownerName: string;
  updatedAt: string;
  desc: string;
}

const seedRisks: EmergingRisk[] = [
  {
    id: 'EMR-001',
    code: 'EMR-2026-001',
    name: '生成式 AI 滥用与合规风险',
    domain: '生成式 AI',
    impact: 4,
    uncertainty: 4,
    trend: 'UP',
    responseStatus: 'ACTING',
    ownerName: '数字化与信息化部',
    updatedAt: '2026-12-22',
    desc: '模型输出失真、敏感信息泄露与算法备案合规带来的经营与法律风险。'
  },
  {
    id: 'EMR-002',
    code: 'EMR-2026-002',
    name: '数据跨境与本地化监管收紧',
    domain: '数据安全',
    impact: 4,
    uncertainty: 3,
    trend: 'UP',
    responseStatus: 'PLANNING',
    ownerName: '法务合规部',
    updatedAt: '2026-12-20',
    desc: '境外机构数据回传、个人信息出境合规要求变化带来的调整压力。'
  },
  {
    id: 'EMR-003',
    code: 'EMR-2026-003',
    name: '关键零部件供应链断链',
    domain: '供应链断链',
    impact: 5,
    uncertainty: 3,
    trend: 'FLAT',
    responseStatus: 'ACTING',
    ownerName: '采购与供应链管理部',
    updatedAt: '2026-12-18',
    desc: '进口芯片、特种材料供应受限或单一来源导致的停产与交付风险。'
  },
  {
    id: 'EMR-004',
    code: 'EMR-2026-004',
    name: '气候转型与碳约束政策',
    domain: '气候转型',
    impact: 3,
    uncertainty: 4,
    trend: 'UP',
    responseStatus: 'PLANNING',
    ownerName: '安全环保部',
    updatedAt: '2026-12-16',
    desc: '碳核算、碳关税与能耗双控趋严对成本与产品准入的影响。'
  },
  {
    id: 'EMR-005',
    code: 'EMR-2026-005',
    name: '地缘政治与国别制裁风险',
    domain: '地缘政治',
    impact: 5,
    uncertainty: 4,
    trend: 'UP',
    responseStatus: 'MONITORING',
    ownerName: '战略与投资部',
    updatedAt: '2026-12-21',
    desc: '海外项目、结算与技术合作受制裁、出口管制与政局波动影响。'
  },
  {
    id: 'EMR-006',
    code: 'EMR-2026-006',
    name: '关键信息基础设施网络攻击',
    domain: '网络安全',
    impact: 4,
    uncertainty: 3,
    trend: 'UP',
    responseStatus: 'ACTING',
    ownerName: '数字化与信息化部',
    updatedAt: '2026-12-19',
    desc: '勒索软件、钓鱼与供应链攻击对生产经营连续性的冲击。'
  },
  {
    id: 'EMR-007',
    code: 'EMR-2026-007',
    name: '人口结构与技能迭代缺口',
    domain: '人力资源',
    impact: 3,
    uncertainty: 3,
    trend: 'FLAT',
    responseStatus: 'PLANNING',
    ownerName: '人力资源部',
    updatedAt: '2026-12-15',
    desc: '数字化、AI 与新装备技能人才供给不足，影响转型节奏。'
  },
  {
    id: 'EMR-008',
    code: 'EMR-2026-008',
    name: '原材料价格剧烈波动',
    domain: '市场价格',
    impact: 3,
    uncertainty: 4,
    trend: 'FLAT',
    responseStatus: 'MONITORING',
    ownerName: '采购与供应链管理部',
    updatedAt: '2026-12-14',
    desc: '大宗与金属材料价格波动对成本和报价的传导风险。'
  },
  {
    id: 'EMR-009',
    code: 'EMR-2026-009',
    name: 'ESG 披露与鉴证要求升级',
    domain: 'ESG 治理',
    impact: 2,
    uncertainty: 3,
    trend: 'UP',
    responseStatus: 'PLANNING',
    ownerName: '内控审计部',
    updatedAt: '2026-12-17',
    desc: 'ESG 指标强制披露与第三方鉴证范围扩大带来的体系建设压力。'
  },
  {
    id: 'EMR-010',
    code: 'EMR-2026-010',
    name: '技术路线替代与产品过时',
    domain: '技术变革',
    impact: 3,
    uncertainty: 4,
    trend: 'UP',
    responseStatus: 'MONITORING',
    ownerName: '战略与投资部',
    updatedAt: '2026-12-12',
    desc: '下游技术路线切换导致既有产品与产能贬值的风险。'
  },
  {
    id: 'EMR-011',
    code: 'EMR-2026-011',
    name: '合规经营与反商业贿赂压力',
    domain: '合规经营',
    impact: 3,
    uncertainty: 2,
    trend: 'FLAT',
    responseStatus: 'ACTING',
    ownerName: '纪检监察部',
    updatedAt: '2026-12-10',
    desc: '招投标、代理商与海外业务环节廉洁合规风险。'
  },
  {
    id: 'EMR-012',
    code: 'EMR-2026-012',
    name: '业务连续性与极端事件',
    domain: '运营韧性',
    impact: 4,
    uncertainty: 2,
    trend: 'DOWN',
    responseStatus: 'ACTING',
    ownerName: '工程装备部',
    updatedAt: '2026-12-08',
    desc: '自然灾害、公共卫生事件等对厂区与供应链连续性的冲击。'
  }
];

// ---------------- 内存状态 ----------------

export const govEmergingState = reactive({
  risks: [] as EmergingRisk[]
});

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export function resetGovEmergingDemo(): void {
  govEmergingState.risks = clone(seedRisks);
}

resetGovEmergingDemo();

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

let seq = 1000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

// ---------------- 查询 ----------------

export function emergingPage(params: {
  domain?: string | null;
  trend?: Trend | null;
  responseStatus?: ResponseStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<EmergingRisk> {
  const text = kw(params.keyword);
  const list = govEmergingState.risks.filter(r => {
    if (params.domain && r.domain !== params.domain) return false;
    if (params.trend && r.trend !== params.trend) return false;
    if (params.responseStatus && r.responseStatus !== params.responseStatus) return false;
    if (text && ![r.name, r.code, r.domain, r.ownerName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function emergingDetail(id: string): EmergingRisk {
  const r = govEmergingState.risks.find(x => x.id === id);
  if (!r) throw new Error('AUD-GOV-404 新兴风险不存在');
  return clone(r);
}

export function emergingDomains(): string[] {
  return [...new Set(govEmergingState.risks.map(r => r.domain))];
}

export function emergingRegister(cmd: {
  name: string;
  domain: string;
  impact: number;
  uncertainty: number;
  ownerName: string;
  desc: string;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-GOV-400 风险名称不能为空');
  if (!cmd.domain.trim()) throw new Error('AUD-GOV-400 请填写风险领域');
  const impact = Math.min(5, Math.max(1, Number(cmd.impact) || 3));
  const uncertainty = Math.min(5, Math.max(1, Number(cmd.uncertainty) || 3));
  const id = uid('emr');
  const risk: EmergingRisk = {
    id,
    code: `EMR-2026-${String(govEmergingState.risks.length + 1).padStart(3, '0')}`,
    name,
    domain: cmd.domain.trim(),
    impact,
    uncertainty,
    trend: 'FLAT',
    responseStatus: 'MONITORING',
    ownerName: cmd.ownerName || '内控审计部',
    updatedAt: dayjs().format('YYYY-MM-DD'),
    desc: cmd.desc || ''
  };
  govEmergingState.risks.push(risk);
  return id;
}
