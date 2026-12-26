/**
 * 20261225-chenweihua：W31 GRC 架构模块（扩展组）演示内存库。
 * 覆盖：环境扫描 / 能力模型 / 试点管理 / 持续改进 / 境外拓展 / 文化活动。
 * 模块级单例 reactive，演示态新增、推进、归档等操作实时改写，resetGrcArchExtendDemo() 复位。
 * 返回形状与契约一致：分页 { rows, total, pageNum, pageSize }；口径对齐超大型中央企业 GRC 台账。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 10): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 10);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ================= 环境扫描 =================

export type EnvFactorType = 'REGULATION' | 'MARKET' | 'TECH' | 'GEO' | 'SOCIETY' | 'SUPPLY';
export type EnvImpact = 'HIGH' | 'MEDIUM' | 'LOW';
export type EnvTrend = 'UP' | 'FLAT' | 'DOWN';

export const ENV_FACTOR_MAP: Record<EnvFactorType, string> = {
  REGULATION: '监管政策',
  MARKET: '市场环境',
  TECH: '技术变革',
  GEO: '地缘政治',
  SOCIETY: '社会期望',
  SUPPLY: '供应链'
};
export const ENV_FACTOR_OPTIONS = (Object.keys(ENV_FACTOR_MAP) as EnvFactorType[]).map(k => ({
  label: ENV_FACTOR_MAP[k],
  value: k
}));

export const ENV_IMPACT_MAP: Record<EnvImpact, string> = { HIGH: '高影响', MEDIUM: '中影响', LOW: '低影响' };
export const ENV_IMPACT_OPTIONS = (Object.keys(ENV_IMPACT_MAP) as EnvImpact[]).map(k => ({
  label: ENV_IMPACT_MAP[k],
  value: k
}));

export const ENV_TREND_MAP: Record<EnvTrend, string> = { UP: '趋紧', FLAT: '平稳', DOWN: '趋缓' };

export interface EnvRecord {
  id: string;
  code: string;
  factor: EnvFactorType;
  name: string;
  changeNote: string;
  impact: EnvImpact;
  trend: EnvTrend;
  scannedAt: string;
}

const seedEnv: EnvRecord[] = [
  {
    id: 'ENV-001',
    code: 'ENV-2026-01',
    factor: 'REGULATION',
    name: '数据合规监管强化',
    changeNote: '数据出境、个人信息保护与算法合规要求持续收紧，合规审查范围扩大。',
    impact: 'HIGH',
    trend: 'UP',
    scannedAt: '2026-12-18 09:30'
  },
  {
    id: 'ENV-002',
    code: 'ENV-2026-02',
    factor: 'REGULATION',
    name: '境外投资监管政策',
    changeNote: '重点国别对外资审查与制裁清单更新，境外并购与贸易合规要求提高。',
    impact: 'HIGH',
    trend: 'UP',
    scannedAt: '2026-12-16 14:00'
  },
  {
    id: 'ENV-003',
    code: 'ENV-2026-03',
    factor: 'MARKET',
    name: '行业竞争与客户预期',
    changeNote: '客户对交付质量、履约透明度与售后服务预期提升，合同纠纷风险上行。',
    impact: 'MEDIUM',
    trend: 'UP',
    scannedAt: '2026-12-12 10:10'
  },
  {
    id: 'ENV-004',
    code: 'ENV-2026-04',
    factor: 'TECH',
    name: 'AI 与数字化技术变革',
    changeNote: '生成式 AI 与数据分析工具普及，带来新的信息安全与算法治理风险，也提升审计效率。',
    impact: 'MEDIUM',
    trend: 'UP',
    scannedAt: '2026-12-10 16:20'
  },
  {
    id: 'ENV-005',
    code: 'ENV-2026-05',
    factor: 'GEO',
    name: '地缘政治与贸易摩擦',
    changeNote: '区域供应链与结算通道存在不确定性，汇率与跨境资金安排风险需持续关注。',
    impact: 'MEDIUM',
    trend: 'FLAT',
    scannedAt: '2026-12-08 11:40'
  },
  {
    id: 'ENV-006',
    code: 'ENV-2026-06',
    factor: 'SOCIETY',
    name: '社会责任与 ESG 期望',
    changeNote: '利益相关方对安全生产、环境保护与廉洁经营的关注增强，声誉风险敏感度提高。',
    impact: 'MEDIUM',
    trend: 'UP',
    scannedAt: '2026-12-05 15:00'
  },
  {
    id: 'ENV-007',
    code: 'ENV-2026-07',
    factor: 'SUPPLY',
    name: '供应链集中度风险',
    changeNote: '部分关键物料与外包服务商集中度偏高，备选供应商与合同条款保障需补强。',
    impact: 'MEDIUM',
    trend: 'FLAT',
    scannedAt: '2026-11-30 10:30'
  },
  {
    id: 'ENV-008',
    code: 'ENV-2026-08',
    factor: 'TECH',
    name: '网络安全威胁演变',
    changeNote: '勒索攻击与内部权限滥用事件增多，账号权限与日志监控控制需持续加固。',
    impact: 'HIGH',
    trend: 'UP',
    scannedAt: '2026-11-26 09:50'
  },
  {
    id: 'ENV-009',
    code: 'ENV-2026-09',
    factor: 'MARKET',
    name: '原材料价格波动',
    changeNote: '主要原材料价格区间震荡，成本传导与合同调价条款设计影响毛利稳定性。',
    impact: 'LOW',
    trend: 'DOWN',
    scannedAt: '2026-11-22 13:15'
  }
];

// ================= 能力模型 =================

export type CapLevel = 'L1' | 'L2' | 'L3' | 'L4' | 'L5';

export const CAP_LEVEL_MAP: Record<CapLevel, string> = {
  L1: '初始级',
  L2: '规范级',
  L3: '集成级',
  L4: '量化级',
  L5: '智能级'
};
export const CAP_LEVEL_OPTIONS = (Object.keys(CAP_LEVEL_MAP) as CapLevel[]).map(k => ({
  label: CAP_LEVEL_MAP[k],
  value: k
}));

export interface CapDomain {
  id: string;
  code: string;
  name: string;
  level: CapLevel;
  score: number;
  desc: string;
}

export interface CapabilityItem {
  id: string;
  code: string;
  name: string;
  domain: string;
  level: CapLevel;
  ownerName: string;
  gap: string;
  plan: string;
}

const seedCapDomains: CapDomain[] = [
  {
    id: 'CD-01',
    code: 'CD-RISK',
    name: '风险识别',
    level: 'L3',
    score: 72,
    desc: '风险分类、地图与信号收集机制基本健全，覆盖主要业务流程。'
  },
  {
    id: 'CD-02',
    code: 'CD-CTRL',
    name: '控制设计',
    level: 'L3',
    score: 70,
    desc: '关键控制清单完整，控制活动嵌入流程，设计有效性持续复核。'
  },
  {
    id: 'CD-03',
    code: 'CD-CMPL',
    name: '合规管理',
    level: 'L3',
    score: 68,
    desc: '合规义务台账与审查流程运行，境外与数据合规能力待补强。'
  },
  {
    id: 'CD-04',
    code: 'CD-AUD',
    name: '审计监督',
    level: 'L2',
    score: 62,
    desc: '专项与年度审计按计划开展，持续审计与数据取证能力不足。'
  },
  {
    id: 'CD-05',
    code: 'CD-DATA',
    name: '数据洞察',
    level: 'L2',
    score: 58,
    desc: 'GRC 台账已归集，指标口径与自动取数、量化分析仍在建设。'
  },
  {
    id: 'CD-06',
    code: 'CD-SYN',
    name: '协同治理',
    level: 'L3',
    score: 71,
    desc: '风险、内控、合规、审计跨职能例会与协同事项机制固化。'
  }
];

const seedCapItems: CapabilityItem[] = [
  {
    id: 'CAP-001',
    code: 'CAP-01',
    name: '重大风险定期评估',
    domain: 'CD-RISK',
    level: 'L3',
    ownerName: '赵立群',
    gap: '子企业风险评估参与度不足，一线信号上报渠道有限。',
    plan: '完善风险信号直报渠道，年度评估覆盖全部子企业。'
  },
  {
    id: 'CAP-002',
    code: 'CAP-02',
    name: '风险地图动态维护',
    domain: 'CD-RISK',
    level: 'L3',
    ownerName: '赵立群',
    gap: '风险状态更新依赖人工汇总，联动业务数据不及时。',
    plan: '打通业务台账取数，风险地图按季度自动刷新。'
  },
  {
    id: 'CAP-003',
    code: 'CAP-03',
    name: '关键控制设计复核',
    domain: 'CD-CTRL',
    level: 'L3',
    ownerName: '钱思敏',
    gap: '部分控制活动描述偏原则化，可执行性有待细化。',
    plan: '逐项细化控制步骤、责任岗位与验证标准。'
  },
  {
    id: 'CAP-004',
    code: 'CAP-04',
    name: '控制测试与穿行验证',
    domain: 'CD-CTRL',
    level: 'L2',
    ownerName: '钱思敏',
    gap: '测试样本与证据留存分散，运行有效性判断依据不足。',
    plan: '统一测试底稿模板，证据归档至审计作业平台。'
  },
  {
    id: 'CAP-005',
    code: 'CAP-05',
    name: '合规义务跟踪',
    domain: 'CD-CMPL',
    level: 'L3',
    ownerName: '孙悦宁',
    gap: '监管政策来源依赖人工检索，新义务映射存在滞后。',
    plan: '建立政策来源清单与定期跟踪机制。'
  },
  {
    id: 'CAP-006',
    code: 'CAP-06',
    name: '境外合规支持',
    domain: 'CD-CMPL',
    level: 'L2',
    ownerName: '孙悦宁',
    gap: '重点国别法规库与本地化合规指引不足。',
    plan: '完善境外合规台账，配备外部法律顾问资源。'
  },
  {
    id: 'CAP-007',
    code: 'CAP-07',
    name: '审计计划管理',
    domain: 'CD-AUD',
    level: 'L3',
    ownerName: '周明轩',
    gap: '风险导向选项目前依赖经验判断，数据支撑不足。',
    plan: '结合风险评分与预警记录确定年度审计重点。'
  },
  {
    id: 'CAP-008',
    code: 'CAP-08',
    name: '持续审计监控',
    domain: 'CD-AUD',
    level: 'L1',
    ownerName: '周明轩',
    gap: '缺少常态化监控指标，异常事项事后发现比例偏高。',
    plan: '选取资金、采购、销售场景试点持续审计指标。'
  },
  {
    id: 'CAP-009',
    code: 'CAP-09',
    name: 'GRC 指标口径统一',
    domain: 'CD-DATA',
    level: 'L2',
    ownerName: '郑凯文',
    gap: '覆盖率、整改率等指标各部门口径不完全一致。',
    plan: '建设指标口径中心，统一定义与计算规则。'
  },
  {
    id: 'CAP-010',
    code: 'CAP-10',
    name: '风险量化分析',
    domain: 'CD-DATA',
    level: 'L2',
    ownerName: '郑凯文',
    gap: '风险敞口多为定性描述，量化模型尚未建立。',
    plan: '选取高价值场景试点概率—影响量化评价。'
  },
  {
    id: 'CAP-011',
    code: 'CAP-11',
    name: '跨职能协同例会',
    domain: 'CD-SYN',
    level: 'L3',
    ownerName: '吴佳怡',
    gap: '协同事项记录与跟踪闭环口径不统一。',
    plan: '固化协同事项台账与状态跟踪规则。'
  },
  {
    id: 'CAP-012',
    code: 'CAP-12',
    name: '整改缺陷联合跟踪',
    domain: 'CD-SYN',
    level: 'L3',
    ownerName: '吴佳怡',
    gap: '超期缺陷升级提醒机制不健全。',
    plan: '建立超期缺陷分级上报与联席会议机制。'
  }
];

// ================= 试点管理 =================

export type PilotStage = 'PREPARING' | 'TRYING' | 'EXTENDING' | 'DONE';
export type PilotStatus = 'ONGOING' | 'PAUSED' | 'DONE';

export const PILOT_STAGE_MAP: Record<PilotStage, string> = {
  PREPARING: '筹备中',
  TRYING: '试点中',
  EXTENDING: '推广中',
  DONE: '已完成'
};
export const PILOT_STAGE_OPTIONS = (Object.keys(PILOT_STAGE_MAP) as PilotStage[]).map(k => ({
  label: PILOT_STAGE_MAP[k],
  value: k
}));

export const PILOT_STATUS_MAP: Record<PilotStatus, string> = { ONGOING: '进行中', PAUSED: '暂缓', DONE: '已完成' };
export const PILOT_STATUS_OPTIONS = (Object.keys(PILOT_STATUS_MAP) as PilotStatus[]).map(k => ({
  label: PILOT_STATUS_MAP[k],
  value: k
}));

export interface PilotNode {
  stage: string;
  date: string;
  note: string;
}

export interface PilotProject {
  id: string;
  code: string;
  name: string;
  pilotUnit: string;
  scope: string;
  stage: PilotStage;
  progress: number;
  status: PilotStatus;
  result: string;
  recommendation: string;
  timeline: PilotNode[];
}

const seedPilots: PilotProject[] = [
  {
    id: 'PLT-001',
    code: 'PLT-2026-01',
    name: '资金支付控制自动化试点',
    pilotUnit: '财务共享中心',
    scope: '大额支付审批、凭证校验与对账核对环节',
    stage: 'EXTENDING',
    progress: 82,
    status: 'ONGOING',
    result: '试点单位支付复核效率提升，越权支付信号下降，控制证据自动留存。',
    recommendation: '向各子企业财务条线推广，配套权限与对账规则模板。',
    timeline: [
      { stage: '筹备中', date: '2026-08-10', note: '完成方案设计与试点单位确认。' },
      { stage: '试点中', date: '2026-09-15', note: '上线支付校验规则，试运行样本采集。' },
      { stage: '推广中', date: '2026-12-01', note: '总结试点结果，形成推广方案。' }
    ]
  },
  {
    id: 'PLT-002',
    code: 'PLT-2026-02',
    name: '采购风险预警指标试点',
    pilotUnit: '采购管理部',
    scope: '供应商准入、评标定标与合同执行环节',
    stage: 'TRYING',
    progress: 56,
    status: 'ONGOING',
    result: '识别价格异常、关联关系等预警信号，辅助采购复核。',
    recommendation: '补充供应商历史合作与履约数据，扩大预警覆盖场景。',
    timeline: [
      { stage: '筹备中', date: '2026-09-20', note: '梳理采购风险点与预警规则。' },
      { stage: '试点中', date: '2026-11-05', note: '预警规则上线试运行，跟踪误报情况。' }
    ]
  },
  {
    id: 'PLT-003',
    code: 'PLT-2026-03',
    name: '持续审计监控试点',
    pilotUnit: '内部审计部',
    scope: '费用报销、合同付款与往来款项场景',
    stage: 'PREPARING',
    progress: 18,
    status: 'ONGOING',
    result: '完成监控场景选取与指标框架设计，待数据接入后试运行。',
    recommendation: '先在费用报销场景落地，形成监控报表与异常核查流程。',
    timeline: [{ stage: '筹备中', date: '2026-12-08', note: '确定试点场景与数据需求清单。' }]
  },
  {
    id: 'PLT-004',
    code: 'PLT-2026-04',
    name: '合规义务台账管理试点',
    pilotUnit: '法律合规部',
    scope: '监管政策跟踪、合规义务映射与审查留痕',
    stage: 'DONE',
    progress: 100,
    status: 'DONE',
    result: '义务台账、政策来源与审查记录集中管理，合规更新响应时效提升。',
    recommendation: '纳入集团 GRC 平台标准功能，各职能部门按域维护。',
    timeline: [
      { stage: '筹备中', date: '2026-06-12', note: '确定台账字段与流转流程。' },
      { stage: '试点中', date: '2026-07-20', note: '试点运行并收集部门反馈。' },
      { stage: '已完成', date: '2026-10-30', note: '验收通过，转入标准功能。' }
    ]
  },
  {
    id: 'PLT-005',
    code: 'PLT-2026-05',
    name: '境外合规风险排查试点',
    pilotUnit: '国际业务部',
    scope: '东南亚区域子企业合规义务与风险敞口',
    stage: 'EXTENDING',
    progress: 70,
    status: 'ONGOING',
    result: '完成重点国别合规清单与风险应对建议，审计取证同步归档。',
    recommendation: '扩展至欧洲与中东区域，完善本地化合规指引。',
    timeline: [
      { stage: '筹备中', date: '2026-09-05', note: '确定试点区域与机构范围。' },
      { stage: '试点中', date: '2026-10-18', note: '开展国别政策梳理与风险访谈。' },
      { stage: '推广中', date: '2026-12-10', note: '形成区域排查模板，准备扩展。' }
    ]
  },
  {
    id: 'PLT-006',
    code: 'PLT-2026-06',
    name: '内控手册条目化落地试点',
    pilotUnit: '内控合规部',
    scope: '重点业务流程控制事项条目化管理',
    stage: 'PAUSED',
    progress: 40,
    status: 'PAUSED',
    result: '条目框架与责任分工初步形成，因业务流程调整暂缓推进。',
    recommendation: '待流程优化定稿后恢复试点，衔接控制清单更新。',
    timeline: [
      { stage: '筹备中', date: '2026-08-25', note: '选取流程并拆解控制事项。' },
      { stage: '试点中', date: '2026-10-12', note: '条目初稿编制，暂缓于流程调整。' }
    ]
  }
];

// ================= 持续改进 =================

export type ImproveSource = 'REVIEW' | 'ASSESS' | 'AUDIT' | 'SELFCHECK';
export type ImprovePriority = 'HIGH' | 'MEDIUM' | 'LOW';
export type ImproveStatus = 'OPEN' | 'DOING' | 'CLOSED';

export const IMPROVE_SOURCE_MAP: Record<ImproveSource, string> = {
  REVIEW: '管理评审',
  ASSESS: '成熟度评估',
  AUDIT: '审计发现',
  SELFCHECK: '自查发现'
};
export const IMPROVE_SOURCE_OPTIONS = (Object.keys(IMPROVE_SOURCE_MAP) as ImproveSource[]).map(k => ({
  label: IMPROVE_SOURCE_MAP[k],
  value: k
}));

export const IMPROVE_PRIORITY_MAP: Record<ImprovePriority, string> = { HIGH: '高', MEDIUM: '中', LOW: '低' };
export const IMPROVE_STATUS_MAP: Record<ImproveStatus, string> = { OPEN: '待推进', DOING: '推进中', CLOSED: '已闭环' };
export const IMPROVE_STATUS_OPTIONS = (Object.keys(IMPROVE_STATUS_MAP) as ImproveStatus[]).map(k => ({
  label: IMPROVE_STATUS_MAP[k],
  value: k
}));

export interface ImproveItem {
  id: string;
  code: string;
  name: string;
  source: ImproveSource;
  dept: string;
  ownerName: string;
  priority: ImprovePriority;
  progress: number;
  status: ImproveStatus;
  plan: string;
  createdAt: string;
}

const seedImprove: ImproveItem[] = [
  {
    id: 'IMP-001',
    code: 'IMP-2026-01',
    name: '统一 GRC 指标计算口径',
    source: 'REVIEW',
    dept: '风险管理部',
    ownerName: '郑凯文',
    priority: 'HIGH',
    progress: 45,
    status: 'DOING',
    plan: '梳理覆盖率、整改率等指标定义，形成口径中心方案。',
    createdAt: '2026-10-25'
  },
  {
    id: 'IMP-002',
    code: 'IMP-2026-02',
    name: '补全子企业 GRC 联络人配置',
    source: 'REVIEW',
    dept: '内控合规部',
    ownerName: '钱思敏',
    priority: 'MEDIUM',
    progress: 30,
    status: 'DOING',
    plan: '逐户明确联络人及其职责，纳入岗位说明。',
    createdAt: '2026-10-28'
  },
  {
    id: 'IMP-003',
    code: 'IMP-2026-03',
    name: '提升风险量化分析能力',
    source: 'ASSESS',
    dept: '风险管理部',
    ownerName: '赵立群',
    priority: 'MEDIUM',
    progress: 20,
    status: 'DOING',
    plan: '选取高价值场景试点概率—影响量化模型。',
    createdAt: '2026-11-05'
  },
  {
    id: 'IMP-004',
    code: 'IMP-2026-04',
    name: '完善境外合规台账',
    source: 'AUDIT',
    dept: '法律合规部',
    ownerName: '孙悦宁',
    priority: 'HIGH',
    progress: 60,
    status: 'DOING',
    plan: '补充重点国别法规清单与合规义务映射。',
    createdAt: '2026-11-10'
  },
  {
    id: 'IMP-005',
    code: 'IMP-2026-05',
    name: '加固账号权限与日志监控',
    source: 'AUDIT',
    dept: '信息化部',
    ownerName: '陈国栋',
    priority: 'HIGH',
    progress: 50,
    status: 'DOING',
    plan: '季度权限复核常态化，异常登录日志纳入预警。',
    createdAt: '2026-11-14'
  },
  {
    id: 'IMP-006',
    code: 'IMP-2026-06',
    name: '细化采购控制活动步骤',
    source: 'SELFCHECK',
    dept: '采购管理部',
    ownerName: '林婉清',
    priority: 'MEDIUM',
    progress: 100,
    status: 'CLOSED',
    plan: '逐项明确审批层级、校验要点与凭证要求。',
    createdAt: '2026-09-20'
  },
  {
    id: 'IMP-007',
    code: 'IMP-2026-07',
    name: '建立超期缺陷分级上报机制',
    source: 'REVIEW',
    dept: '内部审计部',
    ownerName: '周明轩',
    priority: 'MEDIUM',
    progress: 10,
    status: 'OPEN',
    plan: '明确超期阈值、上报路径与联席会议安排。',
    createdAt: '2026-12-02'
  },
  {
    id: 'IMP-008',
    code: 'IMP-2026-08',
    name: '完善审计证据归档规范',
    source: 'AUDIT',
    dept: '内部审计部',
    ownerName: '周明轩',
    priority: 'LOW',
    progress: 100,
    status: 'CLOSED',
    plan: '统一底稿、样本与凭证归档模板与命名规则。',
    createdAt: '2026-08-30'
  },
  {
    id: 'IMP-009',
    code: 'IMP-2026-09',
    name: '强化供应链集中度风险管理',
    source: 'SELFCHECK',
    dept: '市场经营部',
    ownerName: '吴佳怡',
    priority: 'MEDIUM',
    progress: 25,
    status: 'OPEN',
    plan: '梳理关键物料备选供应商，完善合同保障条款。',
    createdAt: '2026-12-09'
  },
  {
    id: 'IMP-010',
    code: 'IMP-2026-10',
    name: '推进持续审计监控试点',
    source: 'ASSESS',
    dept: '内部审计部',
    ownerName: '周明轩',
    priority: 'HIGH',
    progress: 15,
    status: 'DOING',
    plan: '在费用报销与付款场景上线监控指标。',
    createdAt: '2026-12-12'
  }
];

// ================= 境外拓展 =================

export type OverseasModuleStatus = 'COVERED' | 'PARTIAL' | 'MISSING';

export const OVERSEAS_MODULE_MAP: Record<OverseasModuleStatus, string> = {
  COVERED: '已覆盖',
  PARTIAL: '部分覆盖',
  MISSING: '未覆盖'
};
export const OVERSEAS_MODULE_OPTIONS = (Object.keys(OVERSEAS_MODULE_MAP) as OverseasModuleStatus[]).map(k => ({
  label: OVERSEAS_MODULE_MAP[k],
  value: k
}));

export interface OverseasModules {
  risk: OverseasModuleStatus;
  compliance: OverseasModuleStatus;
  control: OverseasModuleStatus;
  audit: OverseasModuleStatus;
}

export interface OverseasEntity {
  id: string;
  code: string;
  region: string;
  country: string;
  orgName: string;
  modules: OverseasModules;
  maturity: number;
  note: string;
}

const seedOverseas: OverseasEntity[] = [
  {
    id: 'OVS-001',
    code: 'OVS-2026-01',
    region: '东南亚',
    country: '新加坡',
    orgName: '东南亚区域总部',
    modules: { risk: 'COVERED', compliance: 'COVERED', control: 'COVERED', audit: 'PARTIAL' },
    maturity: 4,
    note: '区域统筹与合规台账健全，本地审计取证待加强。'
  },
  {
    id: 'OVS-002',
    code: 'OVS-2026-02',
    region: '东南亚',
    country: '泰国',
    orgName: '曼谷销售服务公司',
    modules: { risk: 'PARTIAL', compliance: 'PARTIAL', control: 'PARTIAL', audit: 'MISSING' },
    maturity: 2,
    note: '风险与控制按集团制度执行，本地化合规指引不足。'
  },
  {
    id: 'OVS-003',
    code: 'OVS-2026-03',
    region: '欧洲',
    country: '德国',
    orgName: '欧洲技术有限公司',
    modules: { risk: 'COVERED', compliance: 'COVERED', control: 'PARTIAL', audit: 'PARTIAL' },
    maturity: 3,
    note: '数据合规与劳工合规要求较高，控制设计需本地化。'
  },
  {
    id: 'OVS-004',
    code: 'OVS-2026-04',
    region: '欧洲',
    country: '荷兰',
    orgName: '鹿特丹贸易公司',
    modules: { risk: 'PARTIAL', compliance: 'PARTIAL', control: 'PARTIAL', audit: 'MISSING' },
    maturity: 2,
    note: '贸易合规与结算流程纳入集团复核，审计尚未进场。'
  },
  {
    id: 'OVS-005',
    code: 'OVS-2026-05',
    region: '中东',
    country: '阿联酋',
    orgName: '海湾代表处',
    modules: { risk: 'PARTIAL', compliance: 'PARTIAL', control: 'MISSING', audit: 'MISSING' },
    maturity: 1,
    note: '代表处规模较小，GRC 职能依托集团后台支持。'
  },
  {
    id: 'OVS-006',
    code: 'OVS-2026-06',
    region: '拉美',
    country: '巴西',
    orgName: '南美装配基地',
    modules: { risk: 'COVERED', compliance: 'PARTIAL', control: 'COVERED', audit: 'PARTIAL' },
    maturity: 3,
    note: '生产基地控制流程完整，税务与劳工合规需持续关注。'
  },
  {
    id: 'OVS-007',
    code: 'OVS-2026-07',
    region: '非洲',
    country: '南非',
    orgName: '约堡工程项目部',
    modules: { risk: 'PARTIAL', compliance: 'MISSING', control: 'PARTIAL', audit: 'MISSING' },
    maturity: 1,
    note: '项目周期制，合规义务随项目滚动梳理。'
  },
  {
    id: 'OVS-008',
    code: 'OVS-2026-08',
    region: '东南亚',
    country: '马来西亚',
    orgName: '槟城仓储中心',
    modules: { risk: 'COVERED', compliance: 'PARTIAL', control: 'COVERED', audit: 'PARTIAL' },
    maturity: 3,
    note: '仓储与库存控制纳入集团内控复核，审计证据待补。'
  }
];

// ================= 文化活动 =================

export type ActivityType = 'TRAINING' | 'CONTEST' | 'SEMINAR' | 'ESSAY';
export type ActivityStatus = 'PLANNED' | 'HELD' | 'ARCHIVED';

export const ACTIVITY_TYPE_MAP: Record<ActivityType, string> = {
  TRAINING: '培训',
  CONTEST: '竞赛',
  SEMINAR: '宣讲',
  ESSAY: '征稿'
};
export const ACTIVITY_TYPE_OPTIONS = (Object.keys(ACTIVITY_TYPE_MAP) as ActivityType[]).map(k => ({
  label: ACTIVITY_TYPE_MAP[k],
  value: k
}));

export const ACTIVITY_STATUS_MAP: Record<ActivityStatus, string> = {
  PLANNED: '待开展',
  HELD: '已开展',
  ARCHIVED: '已归档'
};
export const ACTIVITY_STATUS_OPTIONS = (Object.keys(ACTIVITY_STATUS_MAP) as ActivityStatus[]).map(k => ({
  label: ACTIVITY_STATUS_MAP[k],
  value: k
}));

export interface CultureActivity {
  id: string;
  code: string;
  name: string;
  type: ActivityType;
  date: string;
  participants: number;
  satisfaction: number;
  status: ActivityStatus;
  organizer: string;
  desc: string;
}

const seedActivities: CultureActivity[] = [
  {
    id: 'ACT-001',
    code: 'ACT-2026-01',
    name: '风险与合规专题培训',
    type: 'TRAINING',
    date: '2026-09-18',
    participants: 486,
    satisfaction: 92,
    status: 'ARCHIVED',
    organizer: '内控合规部',
    desc: '覆盖重大风险、关键控制与合规义务要点，配套在线测试。'
  },
  {
    id: 'ACT-002',
    code: 'ACT-2026-02',
    name: '内控知识竞赛',
    type: 'CONTEST',
    date: '2026-10-22',
    participants: 214,
    satisfaction: 95,
    status: 'ARCHIVED',
    organizer: '内部审计部',
    desc: '按部门组队参赛，围绕控制流程、缺陷识别与案例判断答题。'
  },
  {
    id: 'ACT-003',
    code: 'ACT-2026-03',
    name: '廉洁合规宣讲会',
    type: 'SEMINAR',
    date: '2026-11-12',
    participants: 352,
    satisfaction: 89,
    status: 'ARCHIVED',
    organizer: '法律合规部',
    desc: '解读廉洁从业要求与典型案例，明确岗位合规红线。'
  },
  {
    id: 'ACT-004',
    code: 'ACT-2026-04',
    name: '我的风险防控实践征稿',
    type: 'ESSAY',
    date: '2026-11-28',
    participants: 138,
    satisfaction: 90,
    status: 'HELD',
    organizer: '风险管理部',
    desc: '征集一线风险防控案例与改进建议，优秀稿件汇编成册。'
  },
  {
    id: 'ACT-005',
    code: 'ACT-2026-05',
    name: '境外合规专题宣讲',
    type: 'SEMINAR',
    date: '2026-12-15',
    participants: 176,
    satisfaction: 88,
    status: 'HELD',
    organizer: '法律合规部',
    desc: '面向国际业务团队讲解重点国别合规义务与风险案例。'
  },
  {
    id: 'ACT-006',
    code: 'ACT-2026-06',
    name: '审计案例复盘培训',
    type: 'TRAINING',
    date: '2026-12-20',
    participants: 128,
    satisfaction: 0,
    status: 'PLANNED',
    organizer: '内部审计部',
    desc: '复盘本年度典型审计案例，讲解缺陷认定与整改思路。'
  },
  {
    id: 'ACT-007',
    code: 'ACT-2026-07',
    name: '内控标兵评选活动',
    type: 'CONTEST',
    date: '2027-01-10',
    participants: 0,
    satisfaction: 0,
    status: 'PLANNED',
    organizer: '内控合规部',
    desc: '评选流程控制与合规执行先进个人，发挥示范带动作用。'
  },
  {
    id: 'ACT-008',
    code: 'ACT-2026-08',
    name: '数据安全与个人信息保护培训',
    type: 'TRAINING',
    date: '2026-08-20',
    participants: 395,
    satisfaction: 91,
    status: 'ARCHIVED',
    organizer: '信息化部',
    desc: '讲解数据分类分级、个人信息保护与操作权限要求。'
  }
];

// ---------------- 内存状态与复位 ----------------

export const grcArchExtendState = reactive({
  env: [...seedEnv],
  capDomains: [...seedCapDomains],
  capItems: [...seedCapItems],
  pilots: [...seedPilots],
  improves: [...seedImprove],
  overseas: [...seedOverseas],
  activities: [...seedActivities]
});

export function resetGrcArchExtendDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  grcArchExtendState.env = clone(seedEnv);
  grcArchExtendState.capDomains = clone(seedCapDomains);
  grcArchExtendState.capItems = clone(seedCapItems);
  grcArchExtendState.pilots = clone(seedPilots);
  grcArchExtendState.improves = clone(seedImprove);
  grcArchExtendState.overseas = clone(seedOverseas);
  grcArchExtendState.activities = clone(seedActivities);
}

resetGrcArchExtendDemo();

// ---------------- 环境扫描 ----------------

export function envPage(params: {
  factor?: EnvFactorType;
  impact?: EnvImpact;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<EnvRecord> {
  const text = kw(params.keyword);
  const list = grcArchExtendState.env.filter(e => {
    if (params.factor && e.factor !== params.factor) return false;
    if (params.impact && e.impact !== params.impact) return false;
    if (text && ![e.name, e.changeNote, e.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function envDetail(id: string): EnvRecord {
  const e = grcArchExtendState.env.find(x => x.id === id);
  if (!e) throw new Error('AUD-GRC-404 环境要素不存在');
  return e;
}

let envSeq = seedEnv.length;
export function envScan(cmd: { factor: EnvFactorType; name: string; changeNote: string; impact: EnvImpact }): string {
  if (!cmd.name?.trim()) throw new Error('AUD-GRC-400 要素名称不能为空');
  if (!cmd.changeNote?.trim()) throw new Error('AUD-GRC-400 变化说明不能为空');
  envSeq += 1;
  const item: EnvRecord = {
    id: `ENV-${String(envSeq).padStart(3, '0')}`,
    code: `ENV-2026-${String(envSeq).padStart(2, '0')}`,
    factor: cmd.factor,
    name: cmd.name.trim(),
    changeNote: cmd.changeNote.trim(),
    impact: cmd.impact,
    trend: 'UP',
    scannedAt: '2026-12-25 09:00'
  };
  grcArchExtendState.env.unshift(item);
  return item.id;
}

// ---------------- 能力模型 ----------------

export function capDomains(): CapDomain[] {
  return grcArchExtendState.capDomains;
}

export function capItemPage(params: {
  domain?: string;
  level?: CapLevel;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<CapabilityItem> {
  const text = kw(params.keyword);
  const list = grcArchExtendState.capItems.filter(c => {
    if (params.domain && c.domain !== params.domain) return false;
    if (params.level && c.level !== params.level) return false;
    if (text && ![c.name, c.ownerName, c.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function capItemDetail(id: string): CapabilityItem {
  const c = grcArchExtendState.capItems.find(x => x.id === id);
  if (!c) throw new Error('AUD-GRC-404 能力项不存在');
  return c;
}

// ---------------- 试点管理 ----------------

export function pilotPage(params: {
  stage?: PilotStage;
  status?: PilotStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<PilotProject> {
  const text = kw(params.keyword);
  const list = grcArchExtendState.pilots.filter(p => {
    if (params.stage && p.stage !== params.stage) return false;
    if (params.status && p.status !== params.status) return false;
    if (text && ![p.name, p.pilotUnit, p.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function pilotDetail(id: string): PilotProject {
  const p = grcArchExtendState.pilots.find(x => x.id === id);
  if (!p) throw new Error('AUD-GRC-404 试点项目不存在');
  return p;
}

let pilotSeq = seedPilots.length;
export function pilotCreate(cmd: { name: string; pilotUnit: string; scope: string }): string {
  if (!cmd.name?.trim()) throw new Error('AUD-GRC-400 试点名称不能为空');
  pilotSeq += 1;
  const item: PilotProject = {
    id: `PLT-${String(pilotSeq).padStart(3, '0')}`,
    code: `PLT-2026-${String(pilotSeq).padStart(2, '0')}`,
    name: cmd.name.trim(),
    pilotUnit: cmd.pilotUnit || '集团总部',
    scope: cmd.scope || '',
    stage: 'PREPARING',
    progress: 0,
    status: 'ONGOING',
    result: '',
    recommendation: '',
    timeline: [{ stage: '筹备中', date: '2026-12-25', note: '试点项目已立项，方案与范围待细化。' }]
  };
  grcArchExtendState.pilots.unshift(item);
  return item.id;
}

// ---------------- 持续改进 ----------------

export function improvePage(params: {
  source?: ImproveSource;
  status?: ImproveStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<ImproveItem> {
  const text = kw(params.keyword);
  const list = grcArchExtendState.improves.filter(i => {
    if (params.source && i.source !== params.source) return false;
    if (params.status && i.status !== params.status) return false;
    if (text && ![i.name, i.dept, i.ownerName, i.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function improveDetail(id: string): ImproveItem {
  const i = grcArchExtendState.improves.find(x => x.id === id);
  if (!i) throw new Error('AUD-GRC-404 改进项不存在');
  return i;
}

export function improveAdvance(id: string, progress: number): void {
  const item = grcArchExtendState.improves.find(x => x.id === id);
  if (!item) throw new Error('AUD-GRC-404 改进项不存在');
  if (item.status === 'CLOSED') throw new Error('AUD-GRC-409 已闭环改进项不可推进');
  const next = Math.max(0, Math.min(100, Number(progress) || 0));
  item.progress = next;
  if (next >= 100) {
    item.status = 'CLOSED';
  } else if (next > 0) {
    item.status = 'DOING';
  } else {
    item.status = 'OPEN';
  }
}

let impSeq = seedImprove.length;
export function improveCreate(cmd: {
  name: string;
  source: ImproveSource;
  dept: string;
  priority: ImprovePriority;
  plan: string;
}): string {
  if (!cmd.name?.trim()) throw new Error('AUD-GRC-400 改进项名称不能为空');
  impSeq += 1;
  const item: ImproveItem = {
    id: `IMP-${String(impSeq).padStart(3, '0')}`,
    code: `IMP-2026-${String(impSeq).padStart(2, '0')}`,
    name: cmd.name.trim(),
    source: cmd.source,
    dept: cmd.dept || '集团总部',
    ownerName: '待定',
    priority: cmd.priority,
    progress: 0,
    status: 'OPEN',
    plan: cmd.plan || '',
    createdAt: '2026-12-25'
  };
  grcArchExtendState.improves.unshift(item);
  return item.id;
}

// ---------------- 境外拓展 ----------------

export function overseasPage(params: {
  region?: string;
  level?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<OverseasEntity> {
  const text = kw(params.keyword);
  const level = params.level ? Number(params.level) : undefined;
  const list = grcArchExtendState.overseas.filter(o => {
    if (params.region && o.region !== params.region) return false;
    if (level && o.maturity !== level) return false;
    if (text && ![o.orgName, o.country, o.code, o.region].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function overseasDetail(id: string): OverseasEntity {
  const o = grcArchExtendState.overseas.find(x => x.id === id);
  if (!o) throw new Error('AUD-GRC-404 境外机构不存在');
  return o;
}

let ovsSeq = seedOverseas.length;
export function overseasCreate(cmd: { region: string; country: string; orgName: string; note: string }): string {
  if (!cmd.orgName?.trim()) throw new Error('AUD-GRC-400 机构名称不能为空');
  ovsSeq += 1;
  const item: OverseasEntity = {
    id: `OVS-${String(ovsSeq).padStart(3, '0')}`,
    code: `OVS-2026-${String(ovsSeq).padStart(2, '0')}`,
    region: cmd.region || '其他',
    country: cmd.country || '',
    orgName: cmd.orgName.trim(),
    modules: { risk: 'PARTIAL', compliance: 'PARTIAL', control: 'PARTIAL', audit: 'MISSING' },
    maturity: 1,
    note: cmd.note || ''
  };
  grcArchExtendState.overseas.unshift(item);
  return item.id;
}

// ---------------- 文化活动 ----------------

export function activityPage(params: {
  type?: ActivityType;
  status?: ActivityStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<CultureActivity> {
  const text = kw(params.keyword);
  const list = grcArchExtendState.activities.filter(a => {
    if (params.type && a.type !== params.type) return false;
    if (params.status && a.status !== params.status) return false;
    if (text && ![a.name, a.organizer, a.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function activityDetail(id: string): CultureActivity {
  const a = grcArchExtendState.activities.find(x => x.id === id);
  if (!a) throw new Error('AUD-GRC-404 活动不存在');
  return a;
}

export function activityArchive(id: string, status: ActivityStatus): void {
  const a = grcArchExtendState.activities.find(x => x.id === id);
  if (!a) throw new Error('AUD-GRC-404 活动不存在');
  a.status = status;
}

let actSeq = seedActivities.length;
export function activityCreate(cmd: {
  name: string;
  type: ActivityType;
  date: string;
  organizer: string;
  desc: string;
}): string {
  if (!cmd.name?.trim()) throw new Error('AUD-GRC-400 活动名称不能为空');
  actSeq += 1;
  const item: CultureActivity = {
    id: `ACT-${String(actSeq).padStart(3, '0')}`,
    code: `ACT-2026-${String(actSeq).padStart(2, '0')}`,
    name: cmd.name.trim(),
    type: cmd.type,
    date: cmd.date || '2026-12-25',
    participants: 0,
    satisfaction: 0,
    status: 'PLANNED',
    organizer: cmd.organizer || '内控合规部',
    desc: cmd.desc || ''
  };
  grcArchExtendState.activities.unshift(item);
  return item.id;
}
