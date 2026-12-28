/**
 * 20261227：专项审计 2.0 类型契约（11 大类 / 46 类专项审计）。
 * 仅定义类型、枚举、状态机与纯函数，不引入任何业务数据；数据按分区落在 special-data-a…e.ts，
 * 统一由 special-catalog.ts 注册，演示内存库 special-expansion-store.ts 读取目录初始化。
 *
 * 设计口径（超大型中央企业 / IIA 三线模型）：
 * 1. 每一类专项都具备「目标—范围—依据—重点风险—审计程序—评价指标—常见问题定性—数据模型—底稿模板」完整方法链；
 * 2. 专题页类型额外带项目台账与问题清单，可执行立项、状态流转、程序执行、问题整改闭环；
 * 3. 既有专项页（special/* 与 strategy/*、governance/*）不迁移数据源，只在目录层补齐方法链，供中心页与既有页方法库面板复用。
 */

/** 专项分类 */
export interface SpecialCategoryDef {
  key: string;
  name: string;
  icon: string;
  desc: string;
}

/** 专项优先级：核心必审（每年必排）/ 常规专项（按风险轮审）/ 新兴领域（试点+常态化） */
export type SpecialPriority = 'CORE' | 'COMMON' | 'EMERGING';

export type RiskLevelLite = 'HIGH' | 'MID' | 'LOW';

/** 专项项目状态机：PLANNED → ONGOING → REPORTING → RECTIFYING → CLOSED，ONGOING ⇄ SUSPENDED，REPORTING 可退回 ONGOING */
export type SpecialProjectStatus = 'PLANNED' | 'ONGOING' | 'REPORTING' | 'RECTIFYING' | 'CLOSED' | 'SUSPENDED';

/** 问题整改状态：OPEN → RECTIFYING → CLOSED */
export type SpecialFindingStatus = 'OPEN' | 'RECTIFYING' | 'CLOSED';

/** 审计程序执行状态 */
export type SpecialProgramStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE' | 'EXCEPTION';

export type SpecialGrade = 'A' | 'B' | 'C' | 'D';

export type SpecialTrendDir = 'UP' | 'DOWN' | 'FLAT';

export const SPECIAL_PRIORITY_MAP: Record<SpecialPriority, string> = {
  CORE: '核心必审',
  COMMON: '常规专项',
  EMERGING: '新兴领域'
};

export const SPECIAL_RISK_LEVEL_MAP: Record<RiskLevelLite, string> = {
  HIGH: '高',
  MID: '中',
  LOW: '低'
};

export const SPECIAL_PROJECT_STATUS_MAP: Record<SpecialProjectStatus, string> = {
  PLANNED: '待启动',
  ONGOING: '现场审计',
  REPORTING: '报告审理',
  RECTIFYING: '整改跟踪',
  CLOSED: '已归档',
  SUSPENDED: '已暂停'
};

export const SPECIAL_PROJECT_STATUS_OPTIONS = (Object.keys(SPECIAL_PROJECT_STATUS_MAP) as SpecialProjectStatus[]).map(
  k => ({
    label: SPECIAL_PROJECT_STATUS_MAP[k],
    value: k
  })
);

export const SPECIAL_PROJECT_NEXT: Record<
  SpecialProjectStatus,
  Array<{ value: SpecialProjectStatus; label: string }>
> = {
  PLANNED: [{ value: 'ONGOING', label: '启动现场审计' }],
  ONGOING: [
    { value: 'REPORTING', label: '提交报告审理' },
    { value: 'SUSPENDED', label: '暂停审计' }
  ],
  REPORTING: [
    { value: 'RECTIFYING', label: '转入整改跟踪' },
    { value: 'ONGOING', label: '退回补充取证' }
  ],
  RECTIFYING: [{ value: 'CLOSED', label: '验收归档' }],
  SUSPENDED: [{ value: 'ONGOING', label: '恢复现场审计' }],
  CLOSED: []
};

export const SPECIAL_FINDING_STATUS_MAP: Record<SpecialFindingStatus, string> = {
  OPEN: '待整改',
  RECTIFYING: '整改中',
  CLOSED: '已闭环'
};

export const SPECIAL_FINDING_STATUS_OPTIONS = (Object.keys(SPECIAL_FINDING_STATUS_MAP) as SpecialFindingStatus[]).map(
  k => ({
    label: SPECIAL_FINDING_STATUS_MAP[k],
    value: k
  })
);

export const SPECIAL_FINDING_NEXT: Record<
  SpecialFindingStatus,
  Array<{ value: SpecialFindingStatus; label: string }>
> = {
  OPEN: [{ value: 'RECTIFYING', label: '启动整改' }],
  RECTIFYING: [{ value: 'CLOSED', label: '验收闭环' }],
  CLOSED: []
};

export const SPECIAL_PROGRAM_STATUS_MAP: Record<SpecialProgramStatus, string> = {
  NOT_STARTED: '未开始',
  IN_PROGRESS: '执行中',
  DONE: '已完成',
  EXCEPTION: '存在例外'
};

export const SPECIAL_PROGRAM_STATUS_OPTIONS = (Object.keys(SPECIAL_PROGRAM_STATUS_MAP) as SpecialProgramStatus[]).map(
  k => ({
    label: SPECIAL_PROGRAM_STATUS_MAP[k],
    value: k
  })
);

/** 审计依据（法规/制度条款） */
export interface SpecialBasis {
  name: string;
  clause: string;
  usage: string;
}

/** 重点风险点 */
export interface SpecialRiskPoint {
  area: string;
  risk: string;
  level: RiskLevelLite;
  signal: string;
  programCode: string;
  alert: boolean;
  hits: number;
  amountWan: number;
}

/** 必做审计程序模板 */
export interface SpecialProgramDef {
  code: string;
  name: string;
  method: string;
  dataSource: string;
  sample: string;
  risk: string;
}

/** 评价指标（权重合计 100） */
export interface SpecialIndicatorDef {
  code: string;
  name: string;
  formula: string;
  target: string;
  actual: string;
  unit: string;
  weight: number;
  score: number;
  level: SpecialGrade;
  trend: SpecialTrendDir;
}

/** 常见问题定性库 */
export interface SpecialQuestionDef {
  type: string;
  symptom: string;
  basis: string;
  handling: string;
  severity: RiskLevelLite;
}

/** 数据审计模型 */
export interface SpecialModelDef {
  name: string;
  logic: string;
  source: string;
  hits: number;
  amountWan: number;
}

/** 底稿模板 */
export interface SpecialTemplateDef {
  name: string;
  phase: string;
  required: boolean;
}

/** 年度趋势 */
export interface SpecialTrendPoint {
  year: string;
  projects: number;
  findings: number;
  amountWan: number;
}

/** 专项项目（台账） */
export interface SpecialProject {
  id: string;
  code: string;
  name: string;
  org: string;
  leader: string;
  period: string;
  status: SpecialProjectStatus;
  progress: number;
  riskLevel: RiskLevelLite;
  findings: number;
  amountWan: number;
  rectRate: number;
  planEnd: string;
  teamSize: number;
  scope: string;
}

/** 问题清单 */
export interface SpecialFinding {
  id: string;
  code: string;
  projectId: string;
  projectName: string;
  title: string;
  basis: string;
  amountWan: number;
  severity: RiskLevelLite;
  owner: string;
  dueDate: string;
  status: SpecialFindingStatus;
}

/** 审计程序执行记录（专题页按类型维护，key 为 program.code） */
export interface SpecialProgramState {
  status: SpecialProgramStatus;
  executor: string;
  conclusion: string;
  evidenceCount: number;
}

/** 专项类型完整定义（数据文件 SPECIAL_DATA_A…E 的数组元素） */
export interface SpecialTypeDef {
  /** 唯一键 = 去 /audit/ 前缀的导航路径，如 special/finance、special/econ-resp、strategy/audit */
  key: string;
  /** 分类 key（SPECIAL_CATEGORIES[].key） */
  category: string;
  /** 专项名称 */
  name: string;
  /** 目录编号，如 ZX-FIN-01 */
  code: string;
  priority: SpecialPriority;
  /** 一句话定位（≤ 28 字） */
  tagline: string;
  /** 专项说明（2–3 句，说明审什么、为什么审） */
  summary: string;
  /** 审计目标（3–5 条） */
  objectives: string[];
  /** 审计范围与对象（1–2 句） */
  scope: string;
  basis: SpecialBasis[];
  risks: SpecialRiskPoint[];
  programs: SpecialProgramDef[];
  indicators: SpecialIndicatorDef[];
  questions: SpecialQuestionDef[];
  models: SpecialModelDef[];
  templates: SpecialTemplateDef[];
  trend: SpecialTrendPoint[];
  projects: SpecialProject[];
  findings: SpecialFinding[];
}

/** 依据综合得分映射等级 */
export function specialScoreGrade(score: number): SpecialGrade {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  return 'D';
}

/** 加权综合得分（权重合计不为 100 时按权重和归一） */
export function specialOverallScore(indicators: SpecialIndicatorDef[]): number {
  if (!indicators.length) return 0;
  const totalWeight = indicators.reduce((s, i) => s + (Number(i.weight) || 0), 0);
  if (totalWeight <= 0) {
    return Math.round((indicators.reduce((s, i) => s + (Number(i.score) || 0), 0) / indicators.length) * 10) / 10;
  }
  const weighted = indicators.reduce((s, i) => s + (Number(i.score) || 0) * (Number(i.weight) || 0), 0);
  return Math.round((weighted / totalWeight) * 10) / 10;
}

/** 新建项目入参 */
export interface SpecialProjectCmd {
  code?: string;
  name: string;
  org: string;
  leader: string;
  period: string;
  riskLevel: RiskLevelLite;
  planEnd: string;
  teamSize: number;
  scope: string;
}

/** 编辑项目入参 */
export interface SpecialProjectPatch {
  name?: string;
  org?: string;
  leader?: string;
  period?: string;
  riskLevel?: RiskLevelLite;
  planEnd?: string;
  teamSize?: number;
  scope?: string;
  progress?: number;
  rectRate?: number;
}

/** 新建问题入参 */
export interface SpecialFindingCmd {
  projectId: string;
  title: string;
  basis: string;
  amountWan: number;
  severity: RiskLevelLite;
  owner: string;
  dueDate: string;
}
