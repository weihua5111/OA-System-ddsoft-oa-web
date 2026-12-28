/**
 * 20261227-chenweihua：AUDIT-TOP-TIER 3.0 L1 —— IT 审计差异化标杆（/audit/special/it）。
 *
 * 边界：本目录（special/bench/it/）自包含演示数据与组件，全部新增演示 ID 使用 `itb-` 前缀，
 * 不改动既有 special-it-inv.ts 种子与跨模块引用。
 * 口径：
 * 1. 全部为前端演示内存态，刷新页面复位（页面已显著披露），不写后端、不伪造接口；
 * 2. 平台统一口径（专项名称/依据/程序/指标/项目涉及金额/问题金额）运行时从
 *    getSpecialType('special/it') 只读读取，本文件只承载 IT 标杆专属测试样本与命中明细；
 * 3. 金额标签严格区分「项目涉及金额（项目台账口径）」与「问题金额（问题台账口径）」，不混用。
 */
import { reactive } from 'vue';
import { nowText } from '../../../demo/ext/depth-C10';
import type { SpecialTypeDef } from '../../../demo/ext/special-expansion-types';

// ---------------- 枚举与展示映射 ----------------

export type ItbLevel = 'LEVEL3' | 'LEVEL2' | 'LEVEL1' | 'UNRATED';
export type ItbRisk = 'HIGH' | 'MID' | 'LOW';
export type ItbClosure = 'OPEN' | 'RECTIFYING' | 'CLOSED';
export type ItbControlConclusion = 'EFFECTIVE' | 'EXCEPTION' | 'NA';
export type ItbDomain = 'ACCESS' | 'CHANGE' | 'DEV' | 'OPS' | 'IFACE';
export type ItbHitCategory = 'RESIGNED' | 'OVERPRIV' | 'SHARED_PRIV' | 'SOD' | 'ZOMBIE' | 'SHARED';
export type ItbOpsResult = 'EXCEPTION' | 'COMPLIANT' | 'PENDING';
export type ItbCheckStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE' | 'EXCEPTION';

export const ITB_LEVEL_MAP: Record<ItbLevel, string> = {
  LEVEL3: '等保三级',
  LEVEL2: '等保二级',
  LEVEL1: '等保一级',
  UNRATED: '未备案'
};

export const ITB_LEVEL_OPTIONS = (Object.keys(ITB_LEVEL_MAP) as ItbLevel[]).map(k => ({
  label: ITB_LEVEL_MAP[k],
  value: k
}));

export const ITB_RISK_MAP: Record<ItbRisk, string> = { HIGH: '高', MID: '中', LOW: '低' };

export const ITB_RISK_OPTIONS = (Object.keys(ITB_RISK_MAP) as ItbRisk[]).map(k => ({
  label: ITB_RISK_MAP[k],
  value: k
}));

export const ITB_CLOSURE_MAP: Record<ItbClosure, string> = {
  OPEN: '待整改',
  RECTIFYING: '整改中',
  CLOSED: '已闭环'
};

export const ITB_CLOSURE_NEXT: Record<ItbClosure, ItbClosure | null> = {
  OPEN: 'RECTIFYING',
  RECTIFYING: 'CLOSED',
  CLOSED: null
};

export const ITB_DOMAIN_MAP: Record<ItbDomain, string> = {
  ACCESS: '访问管理',
  CHANGE: '变更管理',
  DEV: '程序开发',
  OPS: '运维与备份',
  IFACE: '接口与日志'
};

export const ITB_DOMAIN_ORDER: ItbDomain[] = ['ACCESS', 'CHANGE', 'DEV', 'OPS', 'IFACE'];

export const ITB_CONCLUSION_MAP: Record<ItbControlConclusion, string> = {
  EFFECTIVE: '运行有效',
  EXCEPTION: '存在例外',
  NA: '不适用'
};

export const ITB_HIT_CATEGORY_MAP: Record<ItbHitCategory, string> = {
  RESIGNED: '离职/调岗未停权',
  OVERPRIV: '越权访问（岗权不匹配）',
  SHARED_PRIV: '特权账号共用',
  SOD: '不相容岗位互斥失效',
  ZOMBIE: '长期未登录僵尸账号',
  SHARED: '共享账号'
};

export const ITB_HIT_CATEGORY_ORDER: ItbHitCategory[] = [
  'RESIGNED',
  'OVERPRIV',
  'SHARED_PRIV',
  'SOD',
  'ZOMBIE',
  'SHARED'
];

export const ITB_OPS_RESULT_MAP: Record<ItbOpsResult, string> = {
  EXCEPTION: '检查异常',
  COMPLIANT: '符合要求',
  PENDING: '待核查'
};

export const ITB_CHECK_STATUS_MAP: Record<ItbCheckStatus, string> = {
  NOT_STARTED: '未开始',
  IN_PROGRESS: '执行中',
  DONE: '已完成',
  EXCEPTION: '存在例外'
};

export const ITB_CHECK_STATUS_OPTIONS = (Object.keys(ITB_CHECK_STATUS_MAP) as ItbCheckStatus[]).map(k => ({
  label: ITB_CHECK_STATUS_MAP[k],
  value: k
}));

// ---------------- 数据结构 ----------------

export interface ItbSystem {
  id: string;
  code: string;
  name: string;
  level: ItbLevel;
  critical: boolean;
  onlineYear: number;
  org: string;
  dept: string;
  users: number;
  interfaces: number;
  status: 'RUNNING' | 'DEPRECATED';
}

export interface ItbControl {
  id: string;
  domain: ItbDomain;
  code: string;
  name: string;
  objective: string;
  procedure: string;
  sample: string;
  sampleSize: number;
  testedAt: string;
  owner: string;
  conclusion: ItbControlConclusion;
  exceptionCount: number;
  exceptionSummary: string;
  evidence: string[];
  closure: ItbClosure;
  defectId?: string;
}

export interface ItbAccountHit {
  id: string;
  category: ItbHitCategory;
  systemId: string;
  account: string;
  holder: string;
  org: string;
  evidence: string;
  risk: ItbRisk;
  suggestion: string;
  foundAt: string;
  closure: ItbClosure;
  defectId: string;
}

export interface ItbOpsCheck {
  id: string;
  code: string;
  domain: string;
  item: string;
  criterion: string;
  sample: string;
  result: ItbOpsResult;
  evidence: string;
  owner: string;
  dueDate: string;
  closure: ItbClosure;
  defectId: string;
}

export interface ItbCheckItem {
  id: string;
  programCode: string;
  name: string;
  method: string;
  dataSource: string;
  sample: string;
  status: ItbCheckStatus;
  executor: string;
  conclusion: string;
  evidenceCount: number;
  updatedAt: string;
}

export interface ItbBenchState {
  systems: ItbSystem[];
  controls: ItbControl[];
  hits: ItbAccountHit[];
  ops: ItbOpsCheck[];
  checklist: ItbCheckItem[];
}

// ---------------- 种子：系统清单与分级（多组织 / 多板块，16 套） ----------------

const SEED_SYSTEMS: ItbSystem[] = [
  {
    id: 'itb-sys-01',
    code: 'ITB-SYS-001',
    name: 'ERP 财务核算系统',
    level: 'LEVEL3',
    critical: true,
    onlineYear: 2014,
    org: '集团总部·财务板块',
    dept: '财务共享服务中心',
    users: 12800,
    interfaces: 46,
    status: 'RUNNING'
  },
  {
    id: 'itb-sys-02',
    code: 'ITB-SYS-002',
    name: '资金管理系统（司库）',
    level: 'LEVEL3',
    critical: true,
    onlineYear: 2016,
    org: '集团总部·资金板块',
    dept: '资金结算中心',
    users: 3200,
    interfaces: 28,
    status: 'RUNNING'
  },
  {
    id: 'itb-sys-03',
    code: 'ITB-SYS-003',
    name: '财务共享服务平台',
    level: 'LEVEL3',
    critical: true,
    onlineYear: 2019,
    org: '集团总部·财务板块',
    dept: '财务共享服务中心',
    users: 8600,
    interfaces: 35,
    status: 'RUNNING'
  },
  {
    id: 'itb-sys-04',
    code: 'ITB-SYS-004',
    name: 'OA 协同办公平台',
    level: 'LEVEL3',
    critical: true,
    onlineYear: 2012,
    org: '集团总部·综合管理',
    dept: '集团办公室',
    users: 26000,
    interfaces: 22,
    status: 'RUNNING'
  },
  {
    id: 'itb-sys-05',
    code: 'ITB-SYS-005',
    name: 'SRM 供应商关系管理',
    level: 'LEVEL2',
    critical: true,
    onlineYear: 2018,
    org: '集团总部·采购板块',
    dept: '采购管理中心',
    users: 4200,
    interfaces: 19,
    status: 'RUNNING'
  },
  {
    id: 'itb-sys-06',
    code: 'ITB-SYS-006',
    name: 'HR 人力资源管理系统',
    level: 'LEVEL2',
    critical: true,
    onlineYear: 2015,
    org: '集团总部·人力板块',
    dept: '人力资源部',
    users: 15000,
    interfaces: 14,
    status: 'RUNNING'
  },
  {
    id: 'itb-sys-07',
    code: 'ITB-SYS-007',
    name: 'MES 制造执行系统',
    level: 'LEVEL3',
    critical: true,
    onlineYear: 2020,
    org: '智能制造事业部',
    dept: '制造信息化部',
    users: 6800,
    interfaces: 31,
    status: 'RUNNING'
  },
  {
    id: 'itb-sys-08',
    code: 'ITB-SYS-008',
    name: 'SCADA 工业控制系统',
    level: 'LEVEL3',
    critical: true,
    onlineYear: 2017,
    org: '能源板块·华南电厂',
    dept: '生产运行部',
    users: 1200,
    interfaces: 12,
    status: 'RUNNING'
  },
  {
    id: 'itb-sys-09',
    code: 'ITB-SYS-009',
    name: 'CRM 客户关系管理',
    level: 'LEVEL2',
    critical: false,
    onlineYear: 2019,
    org: '营销中心',
    dept: '客户管理部',
    users: 5400,
    interfaces: 16,
    status: 'RUNNING'
  },
  {
    id: 'itb-sys-10',
    code: 'ITB-SYS-010',
    name: '合同全生命周期管理系统',
    level: 'LEVEL2',
    critical: false,
    onlineYear: 2018,
    org: '集团总部·法务板块',
    dept: '法律合规部',
    users: 2600,
    interfaces: 9,
    status: 'RUNNING'
  },
  {
    id: 'itb-sys-11',
    code: 'ITB-SYS-011',
    name: '数据中台与 BI 平台',
    level: 'LEVEL3',
    critical: true,
    onlineYear: 2021,
    org: '信息科技子公司',
    dept: '数据平台部',
    users: 1800,
    interfaces: 58,
    status: 'RUNNING'
  },
  {
    id: 'itb-sys-12',
    code: 'ITB-SYS-012',
    name: 'MDM 主数据管理平台',
    level: 'LEVEL2',
    critical: true,
    onlineYear: 2017,
    org: '信息科技子公司',
    dept: '主数据管理组',
    users: 900,
    interfaces: 24,
    status: 'RUNNING'
  },
  {
    id: 'itb-sys-13',
    code: 'ITB-SYS-013',
    name: '数字档案管理系统',
    level: 'LEVEL1',
    critical: false,
    onlineYear: 2013,
    org: '集团总部·综合管理',
    dept: '档案馆',
    users: 1600,
    interfaces: 6,
    status: 'RUNNING'
  },
  {
    id: 'itb-sys-14',
    code: 'ITB-SYS-014',
    name: 'ITSM 运维服务管理平台',
    level: 'LEVEL2',
    critical: false,
    onlineYear: 2020,
    org: '信息科技子公司',
    dept: '运维管理部',
    users: 700,
    interfaces: 11,
    status: 'RUNNING'
  },
  {
    id: 'itb-sys-15',
    code: 'ITB-SYS-015',
    name: '堡垒机与特权账号管理（PAM）',
    level: 'LEVEL3',
    critical: true,
    onlineYear: 2018,
    org: '信息科技子公司',
    dept: '信息安全部',
    users: 450,
    interfaces: 8,
    status: 'RUNNING'
  },
  {
    id: 'itb-sys-16',
    code: 'ITB-SYS-016',
    name: '集团云平台（私有云+灾备云）',
    level: 'LEVEL3',
    critical: true,
    onlineYear: 2022,
    org: '信息科技子公司',
    dept: '云平台运营部',
    users: 320,
    interfaces: 40,
    status: 'RUNNING'
  }
];

// ---------------- 种子：ITGC 控制域测试矩阵（5 域 24 项） ----------------

const SEED_CONTROLS: ItbControl[] = [
  // 访问管理 ACCESS（5）
  {
    id: 'itb-gc-01',
    domain: 'ACCESS',
    code: 'ITGC-AC-01',
    name: '账号开通、变更与注销审批',
    objective: '确保账号申请经业务负责人与系统管理员双审，权限按最小必要授予，离职调岗及时回收',
    procedure: '抽取近 12 个月账号开通/变更/注销工单，与 HR 入职离职名单、IAM 账号台账三方核对，检查审批留痕与生效时间',
    sample: '账号工单全量 486 笔，分层抽 60 笔；离职名单 38 人全量比对',
    sampleSize: 60,
    testedAt: '2026-12-18',
    owner: '林知远',
    conclusion: 'EFFECTIVE',
    exceptionCount: 0,
    exceptionSummary: '',
    evidence: ['IAM 账号审批流截图 12 张', 'HR-IAM 离职比对表（38 人）', '抽凭底稿 ITB-GC-AC-01'],
    closure: 'CLOSED'
  },
  {
    id: 'itb-gc-02',
    domain: 'ACCESS',
    code: 'ITGC-AC-02',
    name: '离职/调岗账号及时停用与权限变更',
    objective: '确保员工离职或岗位调整后 5 个工作日内停用账号、调整权限，无残留访问',
    procedure: '将 HR 离职生效名单、调岗名单与 IAM 及 16 套业务系统账号、近 30 天登录日志比对，对残留账号逐笔核查',
    sample: '离职 38 人、调岗 64 人全量比对，命中明细 6 条',
    sampleSize: 102,
    testedAt: '2026-12-19',
    owner: '林知远',
    conclusion: 'EXCEPTION',
    exceptionCount: 6,
    exceptionSummary:
      '6 个离职/调岗人员账号未按规定停用或权限未回收，其中 2 个账号离职后仍有登录记录（详见账号权限命中模型 ITB-AH 系列）',
    evidence: [
      'HR 离职/调岗名单（盖章版）',
      'IAM 与业务系统账号比对结果',
      '登录日志截图 6 份',
      '命中明细 itb-ah-01~06'
    ],
    closure: 'RECTIFYING',
    defectId: 'itb-def-ah-resigned'
  },
  {
    id: 'itb-gc-03',
    domain: 'ACCESS',
    code: 'ITGC-AC-03',
    name: '特权账号、堡垒机与口令管控',
    objective: '确保特权账号纳入 PAM/堡垒机统一管理，口令定期轮转、操作录屏可审计，杜绝多人共用',
    procedure: '导出特权账号清单与堡垒机纳管清单，检查纳管率、口令轮转记录、二次认证与近 90 天高危操作录屏抽查',
    sample: '特权账号 46 个全量检查，高危操作录屏抽 30 段',
    sampleSize: 76,
    testedAt: '2026-12-19',
    owner: '周砚秋',
    conclusion: 'EXCEPTION',
    exceptionCount: 5,
    exceptionSummary:
      '3 个特权账号存在多人共用、2 个特权账号超 90 天未复核；1 套数据库仍可绕过堡垒机直连（详见 ITB-AH-07~12）',
    evidence: ['PAM 特权账号台账', '堡垒机纳管率报表（91.3%）', '口令轮转记录', '直连数据库审计日志'],
    closure: 'OPEN',
    defectId: 'itb-def-ah-priv'
  },
  {
    id: 'itb-gc-04',
    domain: 'ACCESS',
    code: 'ITGC-AC-04',
    name: '不相容职责分离（SOD）与互斥角色',
    objective: '确保制单与审核、付款与记账、系统管理与业务操作等不相容职责由不同人员承担',
    procedure: '按岗位—角色—权限矩阵扫描互斥权限组合，对命中账号核对实际岗位职责与审批授权',
    sample: '16 套系统角色权限表全量扫描，命中 3 条',
    sampleSize: 16,
    testedAt: '2026-12-20',
    owner: '黄启明',
    conclusion: 'EFFECTIVE',
    exceptionCount: 3,
    exceptionSummary:
      '扫描发现 3 个账号存在互斥角色组合，均已取得临时授权并登记补偿性控制（定期复核），控制设计有效、例外在控',
    evidence: ['SOD 矩阵扫描报告', '临时授权审批单 3 份', '补偿性复核记录'],
    closure: 'RECTIFYING',
    defectId: 'itb-def-ah-sod'
  },
  {
    id: 'itb-gc-05',
    domain: 'ACCESS',
    code: 'ITGC-AC-05',
    name: '账号权限定期复核',
    objective: '确保业务部门按季度对账号权限进行复核并签字确认，及时清理冗余权限',
    procedure: '检查近 4 个季度权限复核计划、复核记录与问题整改，抽查复核结果与实际权限一致性',
    sample: 'Q3 复核记录全量，抽 12 个部门',
    sampleSize: 12,
    testedAt: '2026-12-20',
    owner: '林知远',
    conclusion: 'EFFECTIVE',
    exceptionCount: 0,
    exceptionSummary: '',
    evidence: ['季度权限复核通知与签收表', 'Q3 复核问题清单', '复核结果与 IAM 一致性抽查底稿'],
    closure: 'CLOSED'
  },
  // 变更管理 CHANGE（5）
  {
    id: 'itb-gc-06',
    domain: 'CHANGE',
    code: 'ITGC-CH-01',
    name: '生产变更审批、CAB 评审与回退方案',
    objective: '确保所有生产变更经审批与风险评估，具备测试记录与可执行回退方案，紧急变更事后补审',
    procedure: '抽取近 12 个月生产变更工单与发布记录、堡垒机操作时间比对，检查审批链、CAB 纪要、测试报告与回退方案',
    sample: '变更工单 128 笔全量，重点抽查窗口外与紧急变更',
    sampleSize: 128,
    testedAt: '2026-12-21',
    owner: '周砚秋',
    conclusion: 'EXCEPTION',
    exceptionCount: 37,
    exceptionSummary:
      '11 笔变更无审批工单、23 笔缺书面回退方案、3 笔窗口外发布；变更审批合规率 86.8%，低于 ≥98% 目标（详见运维检查 ITB-OP-01/02/04）',
    evidence: ['ITSM 变更工单导出 128 笔', 'CI/CD 发布记录', '堡垒机操作时间线比对表', 'CAB 会议纪要 12 期'],
    closure: 'RECTIFYING',
    defectId: 'itb-def-op-change'
  },
  {
    id: 'itb-gc-07',
    domain: 'CHANGE',
    code: 'ITGC-CH-02',
    name: '变更测试与上线验证',
    objective: '确保变更在测试环境完成功能与回归测试，上线后进行验证并留存记录',
    procedure: '抽查变更的测试用例、缺陷闭环与上线验证单，核对测试环境与生产环境版本一致性',
    sample: '抽 32 笔变更',
    sampleSize: 32,
    testedAt: '2026-12-21',
    owner: '黄启明',
    conclusion: 'EFFECTIVE',
    exceptionCount: 0,
    exceptionSummary: '',
    evidence: ['测试报告 32 份', '上线验证单', '版本基线比对表'],
    closure: 'CLOSED'
  },
  {
    id: 'itb-gc-08',
    domain: 'CHANGE',
    code: 'ITGC-CH-03',
    name: '紧急变更管理与事后补单',
    objective: '确保紧急变更有现场授权、事后 48 小时内补齐审批与评审，防止紧急通道滥用',
    procedure: '对全部紧急变更核查应急授权记录、补单时效与事后 CAB 追认情况',
    sample: '紧急变更 7 笔全量',
    sampleSize: 7,
    testedAt: '2026-12-21',
    owner: '周砚秋',
    conclusion: 'EFFECTIVE',
    exceptionCount: 0,
    exceptionSummary: '7 笔紧急变更均在 48 小时内完成补单与追认，未发现滥用紧急通道',
    evidence: ['紧急变更应急授权记录', '补单时间戳清单', 'CAB 追认纪要'],
    closure: 'CLOSED'
  },
  {
    id: 'itb-gc-09',
    domain: 'CHANGE',
    code: 'ITGC-CH-04',
    name: '版本发布与配置基线管理',
    objective: '确保生产配置基线受控，发布版本可追溯，禁止未授权手工改配置',
    procedure: '比对配置管理数据库（CMDB）基线与生产实际配置，抽查配置变更记录',
    sample: '核心系统 8 套配置项',
    sampleSize: 8,
    testedAt: '2026-12-22',
    owner: '黄启明',
    conclusion: 'EFFECTIVE',
    exceptionCount: 0,
    exceptionSummary: '',
    evidence: ['CMDB 基线报告', '配置漂移扫描结果', '配置变更审批单'],
    closure: 'CLOSED'
  },
  {
    id: 'itb-gc-10',
    domain: 'CHANGE',
    code: 'ITGC-CH-05',
    name: '变更失败回退与复盘',
    objective: '确保变更失败时按预案回退并开展复盘，同类问题重复发生得到遏制',
    procedure: '检查近 12 个月变更失败记录、回退执行记录与复盘改进项闭环情况',
    sample: '失败变更 6 笔全量',
    sampleSize: 6,
    testedAt: '2026-12-22',
    owner: '周砚秋',
    conclusion: 'EFFECTIVE',
    exceptionCount: 0,
    exceptionSummary: '',
    evidence: ['变更失败台账', '回退执行记录 6 份', '复盘改进项闭环表'],
    closure: 'CLOSED'
  },
  // 程序开发 DEV（4）
  {
    id: 'itb-gc-11',
    domain: 'DEV',
    code: 'ITGC-DEV-01',
    name: '开发、测试与生产环境分离',
    objective: '确保三套环境隔离，生产数据不得直接用于开发测试，开发人员无生产写权限',
    procedure: '核查环境网络隔离策略、账号权限矩阵与生产数据脱敏记录',
    sample: '8 套核心系统环境',
    sampleSize: 8,
    testedAt: '2026-12-22',
    owner: '黄启明',
    conclusion: 'EFFECTIVE',
    exceptionCount: 0,
    exceptionSummary: '',
    evidence: ['网络隔离架构图', '环境账号权限表', '脱敏作业记录'],
    closure: 'CLOSED'
  },
  {
    id: 'itb-gc-12',
    domain: 'DEV',
    code: 'ITGC-DEV-02',
    name: '需求评审、代码评审与版本管理',
    objective: '确保应用开发需求经过评审，代码合并执行同行评审与静态扫描，版本入库可追溯',
    procedure: '抽查需求文档、Git 提交记录、Merge Request 评审与 SAST 扫描结果',
    sample: '近 6 个月 24 个迭代、抽 30 个 MR',
    sampleSize: 30,
    testedAt: '2026-12-23',
    owner: '黄启明',
    conclusion: 'EFFECTIVE',
    exceptionCount: 0,
    exceptionSummary: '',
    evidence: ['需求评审纪要', 'MR 评审记录', 'SAST 扫描报告'],
    closure: 'CLOSED'
  },
  {
    id: 'itb-gc-13',
    domain: 'DEV',
    code: 'ITGC-DEV-03',
    name: '测试数据脱敏与个人信息保护',
    objective: '确保测试环境使用脱敏数据，敏感个人信息与财务数据不被违规复制',
    procedure: '抽查测试库数据样本与脱敏规则，核查生产数据导出审批',
    sample: '5 套系统测试库',
    sampleSize: 5,
    testedAt: '2026-12-23',
    owner: '林知远',
    conclusion: 'EFFECTIVE',
    exceptionCount: 0,
    exceptionSummary: '',
    evidence: ['脱敏规则清单', '测试库抽样截图', '生产数据导出审批单'],
    closure: 'CLOSED'
  },
  {
    id: 'itb-gc-14',
    domain: 'DEV',
    code: 'ITGC-DEV-04',
    name: '应用上线评审与安全测试',
    objective: '确保新系统/重大版本上线前完成功能、性能、安全测试与上线评审',
    procedure: '抽查上线评审表、渗透测试报告、漏洞整改闭环与验收签字',
    sample: '近 12 个月上线项目 14 个',
    sampleSize: 14,
    testedAt: '2026-12-23',
    owner: '周砚秋',
    conclusion: 'EFFECTIVE',
    exceptionCount: 0,
    exceptionSummary: '',
    evidence: ['上线评审委员会纪要', '渗透测试报告 4 份', '漏洞整改验收单'],
    closure: 'CLOSED'
  },
  // 运维与备份 OPS（6）
  {
    id: 'itb-gc-15',
    domain: 'OPS',
    code: 'ITGC-OPS-01',
    name: '补丁与漏洞管理 SLA',
    objective: '确保高危漏洞在规定期限内修复，暴露面收敛，补丁变更走审批',
    procedure: '核对漏洞扫描台账、补丁修复记录与 SLA 到期时间，检查公网暴露端口',
    sample: '高危漏洞 31 个全量，公网资产 126 台',
    sampleSize: 157,
    testedAt: '2026-12-24',
    owner: '周砚秋',
    conclusion: 'EFFECTIVE',
    exceptionCount: 4,
    exceptionSummary:
      '4 个高危漏洞超期未修复（高危修复及时率 88.5%），2 台主机公网开放 3389/22 端口，已纳入运维检查缺陷跟踪',
    evidence: ['漏扫平台报告', '补丁修复台账', '暴露面扫描结果'],
    closure: 'RECTIFYING',
    defectId: 'itb-def-op-patch'
  },
  {
    id: 'itb-gc-16',
    domain: 'OPS',
    code: 'ITGC-OPS-02',
    name: '数据备份作业与恢复演练',
    objective: '确保备份作业成功、告警有效，定期开展恢复演练并验证可恢复性',
    procedure: '检查备份策略、近 90 天作业成功率与失败告警，现场抽样执行恢复并查阅演练报告',
    sample: '核心系统 16 套备份策略全量，抽样恢复 5 套',
    sampleSize: 21,
    testedAt: '2026-12-24',
    owner: '周砚秋',
    conclusion: 'EXCEPTION',
    exceptionCount: 4,
    exceptionSummary:
      '3 套核心系统备份作业连续失败且告警未闭环；年度恢复演练计划 5 次仅完成 4 次，1 次恢复耗时超出 RTO（详见 ITB-OP-07/08）',
    evidence: ['备份作业成功率报表（97.1%）', '失败作业与告警记录', '恢复演练报告 4 份'],
    closure: 'OPEN',
    defectId: 'itb-def-op-backup'
  },
  {
    id: 'itb-gc-17',
    domain: 'OPS',
    code: 'ITGC-OPS-03',
    name: '灾备体系与切换演练',
    objective: '确保灾备资源可用，RTO/RPO 经演练验证，切换流程可执行',
    procedure: '审阅灾备预案与演练记录，现场观察 ERP 等核心系统切换演练，核对 RTO/RPO 实测值',
    sample: '核心系统 8 套，年度切换演练 4 次',
    sampleSize: 12,
    testedAt: '2026-12-24',
    owner: '周砚秋',
    conclusion: 'EXCEPTION',
    exceptionCount: 2,
    exceptionSummary: 'ERP 与资金系统切换实测 RTO 分别为 6.5h、5.2h，超过预案目标 4h；灾备云数据同步存在 2 个时段延迟',
    evidence: ['灾备切换演练记录', 'RTO/RPO 实测表', '同步延迟监控曲线'],
    closure: 'OPEN',
    defectId: 'itb-def-op-dr'
  },
  {
    id: 'itb-gc-18',
    domain: 'OPS',
    code: 'ITGC-OPS-04',
    name: '日志留存、审计与安全事件处置',
    objective: '确保日志集中采集、留存不少于 6 个月且防篡改，安全事件闭环处置',
    procedure: '检查日志平台接入范围、留存策略、审计策略与近 6 个月告警处置工单',
    sample: '16 套系统日志接入情况，告警工单 214 笔',
    sampleSize: 230,
    testedAt: '2026-12-25',
    owner: '林知远',
    conclusion: 'EFFECTIVE',
    exceptionCount: 1,
    exceptionSummary: '1 套非核心系统日志仅留存 3 个月，已要求整改；其余系统满足《网络安全法》不少于六个月要求',
    evidence: ['日志接入清单', '留存策略配置截图', '安全事件处置台账'],
    closure: 'RECTIFYING',
    defectId: 'itb-def-op-log'
  },
  {
    id: 'itb-gc-19',
    domain: 'OPS',
    code: 'ITGC-OPS-05',
    name: '运维事件、外包运维与离场管理',
    objective: '确保运维事件按 SLA 处置，外包人员账号最小授权、保密协议与离场回收完整',
    procedure: '分析事件工单 SLA 达成，核查前 10 大外包商合同、保密协议、账号与离场回收记录',
    sample: '事件单 326 笔，外包账号 58 个',
    sampleSize: 384,
    testedAt: '2026-12-25',
    owner: '黄启明',
    conclusion: 'EFFECTIVE',
    exceptionCount: 2,
    exceptionSummary: '2 个外包运维账号在人员离场后未及时回收（已冻结），其余外包管理规范；事件 SLA 达成率 96.8%',
    evidence: ['ITSM 事件报表', '外包合同与保密协议台账', '离场回收交接单'],
    closure: 'CLOSED',
    defectId: 'itb-def-op-outsource'
  },
  {
    id: 'itb-gc-20',
    domain: 'OPS',
    code: 'ITGC-OPS-06',
    name: '机房物理环境与基础设施控制',
    objective: '确保机房出入、消防、供电与环境监控受控（集团核心机房已托管至合规云数据中心）',
    procedure: '审阅云数据中心等保三级报告、SLA 与现场巡检记录，核查集团侧巡检与应急联动',
    sample: '2 个托管机房 + 1 个本地机房',
    sampleSize: 3,
    testedAt: '2026-12-25',
    owner: '周砚秋',
    conclusion: 'NA',
    exceptionCount: 0,
    exceptionSummary:
      '核心机房物理安全由云服务商承担并提供等保三级测评报告，本集团层面控制为供应商管理与季度巡检，故本控制项不适用，已在底稿说明',
    evidence: ['云服务商等保三级报告', '机房巡检记录', '供应商 SLA 协议'],
    closure: 'CLOSED'
  },
  // 接口与日志 IFACE（4）
  {
    id: 'itb-gc-21',
    domain: 'IFACE',
    code: 'ITGC-IF-01',
    name: '接口清单、授权与变更管理',
    objective: '确保系统间接口统一登记、授权清晰，接口变更纳入变更管理',
    procedure: '核对 ESB/集成平台接口清单与实际运行接口、接口授权审批与变更记录',
    sample: '接口 321 个全量清单，抽 40 个',
    sampleSize: 40,
    testedAt: '2026-12-26',
    owner: '黄启明',
    conclusion: 'EFFECTIVE',
    exceptionCount: 0,
    exceptionSummary: '',
    evidence: ['ESB 接口资产清单', '接口授权审批单', '接口变更记录'],
    closure: 'CLOSED'
  },
  {
    id: 'itb-gc-22',
    domain: 'IFACE',
    code: 'ITGC-IF-02',
    name: '接口对账、失败重试与监控告警',
    objective: '确保跨系统交易接口可对账，失败交易有重试、告警与人工处理闭环，防止单边账',
    procedure: '抽取 ERP 与 SRM、资金、总账接口近 3 个月流水双向对账，检查失败堆积与告警处置',
    sample: '接口交易 18.6 万笔，按金额分层抽 600 笔',
    sampleSize: 600,
    testedAt: '2026-12-26',
    owner: '林知远',
    conclusion: 'EXCEPTION',
    exceptionCount: 26,
    exceptionSummary:
      '发现对账差异 26 笔（差异率 1.3%，高于 ≤0.5% 目标），主要为失败重试未闭环与主数据不一致；详见账号/接口命中与运维检查',
    evidence: ['接口对账差异表 26 笔', 'ESB 失败交易监控截图', '主数据比对结果'],
    closure: 'OPEN',
    defectId: 'itb-def-if-recon'
  },
  {
    id: 'itb-gc-23',
    domain: 'IFACE',
    code: 'ITGC-IF-03',
    name: '日志集中采集与防篡改',
    objective: '确保关键系统日志集中至日志审计平台，传输与存储完整、防篡改，时间同步统一',
    procedure: '检查日志采集覆盖率、完整性校验、权限隔离与 NTP 时间同步配置',
    sample: '16 套系统 + 网络安全设备',
    sampleSize: 18,
    testedAt: '2026-12-26',
    owner: '周砚秋',
    conclusion: 'EFFECTIVE',
    exceptionCount: 0,
    exceptionSummary: '',
    evidence: ['日志平台接入拓扑', '完整性校验策略', 'NTP 同步配置核查表'],
    closure: 'CLOSED'
  },
  {
    id: 'itb-gc-24',
    domain: 'IFACE',
    code: 'ITGC-IF-04',
    name: '异常登录与批量导出监测',
    objective: '确保对异地登录、非工作时间登录、批量数据导出等异常行为有监测、告警与核查',
    procedure: '分析近 6 个月 SIEM 告警规则与处置记录，抽查批量导出审批与日志',
    sample: '安全告警 1,240 条，高危 38 条全量',
    sampleSize: 1278,
    testedAt: '2026-12-26',
    owner: '林知远',
    conclusion: 'EFFECTIVE',
    exceptionCount: 0,
    exceptionSummary: '38 条高危告警均已核查闭环，未发现未授权数据外泄事件',
    evidence: ['SIEM 告警规则清单', '高危告警处置工单', '批量导出审批台账'],
    closure: 'CLOSED'
  }
];

// ---------------- 种子：账号权限快照比对命中明细（6 类 23 条） ----------------

const SEED_HITS: ItbAccountHit[] = [
  // 离职/调岗未停权 6
  {
    id: 'itb-ah-01',
    category: 'RESIGNED',
    systemId: 'itb-sys-01',
    account: 'zhangwei.cw',
    holder: '张伟（已离职）',
    org: '财务共享服务中心',
    evidence: 'HR 离职生效日 2026-09-12；IAM 账号状态仍为启用，2026-09-18、09-25 有登录记录，最近登录 2026-11-02',
    risk: 'HIGH',
    suggestion: '立即停用并冻结账号，核查离职后操作凭证；按 P-03 程序追溯其操作日志，补办离职权限回收手续',
    foundAt: '2026-12-19',
    closure: 'RECTIFYING',
    defectId: 'itb-def-ah-resigned'
  },
  {
    id: 'itb-ah-02',
    category: 'RESIGNED',
    systemId: 'itb-sys-02',
    account: 'liuna.zj',
    holder: '刘娜（已离职）',
    org: '资金结算中心',
    evidence: 'HR 离职生效日 2026-08-30；资金系统 U-KEY 与复核权限未回收，账号近 30 天无登录但权限仍有效',
    risk: 'HIGH',
    suggestion: '回收 U-KEY 与复核权限，核对离职后资金支付记录；纳入离职交接清单强制校验',
    foundAt: '2026-12-19',
    closure: 'OPEN',
    defectId: 'itb-def-ah-resigned'
  },
  {
    id: 'itb-ah-03',
    category: 'RESIGNED',
    systemId: 'itb-sys-04',
    account: 'chenqiang.oa',
    holder: '陈强（调岗至华南区域）',
    org: '集团办公室',
    evidence: '2026-10-08 调岗至区域公司，OA 集团发文管理员角色未变更，仍可发布集团红头文件',
    risk: 'HIGH',
    suggestion: '按新岗位职责回收集团发文管理员权限，补做调岗权限复核与审批',
    foundAt: '2026-12-19',
    closure: 'RECTIFYING',
    defectId: 'itb-def-ah-resigned'
  },
  {
    id: 'itb-ah-04',
    category: 'RESIGNED',
    systemId: 'itb-sys-05',
    account: 'wangfang.srm',
    holder: '王芳（已离职）',
    org: '采购管理中心',
    evidence: '离职日 2026-07-21，SRM 供应商准入审批权限保留至 2026-10 月，期间审批 3 笔供应商变更',
    risk: 'MID',
    suggestion: '核查 3 笔审批合理性，停用账号并完善离职系统联动注销',
    foundAt: '2026-12-19',
    closure: 'CLOSED',
    defectId: 'itb-def-ah-resigned'
  },
  {
    id: 'itb-ah-05',
    category: 'RESIGNED',
    systemId: 'itb-sys-07',
    account: 'zhaolei.mes',
    holder: '赵磊（调岗至设备部）',
    org: '智能制造事业部',
    evidence: '调岗后仍保留 MES 工艺参数修改权限，近 30 天修改参数 14 次',
    risk: 'MID',
    suggestion: '回收工艺修改权限，核查参数变更是否经审批，补录变更记录',
    foundAt: '2026-12-19',
    closure: 'OPEN',
    defectId: 'itb-def-ah-resigned'
  },
  {
    id: 'itb-ah-06',
    category: 'RESIGNED',
    systemId: 'itb-sys-11',
    account: 'sunli.dp',
    holder: '孙丽（已离职）',
    org: '信息科技子公司',
    evidence: '离职日 2026-11-05，数据中台账号未注销，仍具备 3 个主题库查询权限',
    risk: 'MID',
    suggestion: '立即注销并审计其近 90 天数据导出行为',
    foundAt: '2026-12-19',
    closure: 'RECTIFYING',
    defectId: 'itb-def-ah-resigned'
  },
  // 越权访问 4
  {
    id: 'itb-ah-07',
    category: 'OVERPRIV',
    systemId: 'itb-sys-01',
    account: 'huangmin.cw',
    holder: '黄敏（费用会计）',
    org: '财务共享服务中心',
    evidence: '岗位为费用报销制单，角色却包含总账凭证审核与银行账户维护权限，近 90 天审核凭证 216 张',
    risk: 'HIGH',
    suggestion: '按岗权矩阵收回审核与账户维护权限，抽查已审核凭证，落实制单与审核分离',
    foundAt: '2026-12-20',
    closure: 'RECTIFYING',
    defectId: 'itb-def-ah-overpriv'
  },
  {
    id: 'itb-ah-08',
    category: 'OVERPRIV',
    systemId: 'itb-sys-02',
    account: 'wutao.zj',
    holder: '吴涛（资金专员）',
    org: '资金结算中心',
    evidence: '岗位为付款执行，拥有付款审批与 U-KEY 复核权限，存在自行付款自行复核风险',
    risk: 'HIGH',
    suggestion: '拆分执行与复核权限，U-KEY 分人保管，追溯近 6 个月付款流水',
    foundAt: '2026-12-20',
    closure: 'OPEN',
    defectId: 'itb-def-ah-overpriv'
  },
  {
    id: 'itb-ah-09',
    category: 'OVERPRIV',
    systemId: 'itb-sys-05',
    account: 'xujing.cg',
    holder: '徐静（采购专员）',
    org: '采购管理中心',
    evidence: '可同时创建供应商、审批供应商准入并维护采购价格，违背供应商管理不相容职责',
    risk: 'MID',
    suggestion: '收回供应商主数据维护与准入审批权限，补建职责分离矩阵',
    foundAt: '2026-12-20',
    closure: 'OPEN',
    defectId: 'itb-def-ah-overpriv'
  },
  {
    id: 'itb-ah-10',
    category: 'OVERPRIV',
    systemId: 'itb-sys-09',
    account: 'hejun.crm',
    holder: '何军（销售代表）',
    org: '营销中心',
    evidence: '销售代表账号具备客户主数据删除与批量导出权限，近 30 天导出客户信息 2.4 万条',
    risk: 'HIGH',
    suggestion: '关闭删除与批量导出权限，核查导出数据去向并启动数据安全评估',
    foundAt: '2026-12-20',
    closure: 'RECTIFYING',
    defectId: 'itb-def-ah-overpriv'
  },
  // 特权账号共用 3
  {
    id: 'itb-ah-11',
    category: 'SHARED_PRIV',
    systemId: 'itb-sys-15',
    account: 'pam-root-01',
    holder: '运维组共用（5 人）',
    org: '信息科技子公司',
    evidence: 'PAM 中 root 级账号登记使用人 5 名，口令 90 天未轮转，无法从操作日志定位实际操作人',
    risk: 'HIGH',
    suggestion: '改为一人一账号并纳入堡垒机录屏，立即轮转口令，启用二次认证',
    foundAt: '2026-12-19',
    closure: 'OPEN',
    defectId: 'itb-def-ah-priv'
  },
  {
    id: 'itb-ah-12',
    category: 'SHARED_PRIV',
    systemId: 'itb-sys-01',
    account: 'erp-dba',
    holder: 'DBA 组共用（3 人）',
    org: '信息科技子公司',
    evidence: 'ERP 数据库管理员账号 3 人共用，存在堡垒机外直连，近 90 天执行 17 次手工 UPDATE',
    risk: 'HIGH',
    suggestion: '收归 PAM 纳管，禁止直连，手工变更走审批与备份，复核 17 次 UPDATE',
    foundAt: '2026-12-19',
    closure: 'RECTIFYING',
    defectId: 'itb-def-ah-priv'
  },
  {
    id: 'itb-ah-13',
    category: 'SHARED_PRIV',
    systemId: 'itb-sys-16',
    account: 'cloud-admin',
    holder: '云平台运维共用（4 人）',
    org: '信息科技子公司',
    evidence: '云平台主账号多人共用，未启用 MFA，操作审计仅记录账号不记录自然人',
    risk: 'MID',
    suggestion: '主账号仅保留应急使用，日常使用子账号+MFA，开启操作审计',
    foundAt: '2026-12-19',
    closure: 'CLOSED',
    defectId: 'itb-def-ah-priv'
  },
  // 不相容岗位互斥 3
  {
    id: 'itb-ah-14',
    category: 'SOD',
    systemId: 'itb-sys-01',
    account: 'zhouli.cw',
    holder: '周丽（会计主管）',
    org: '财务共享服务中心',
    evidence: '同一账号同时拥有凭证制单与凭证审核角色，近 90 天自制自审凭证 89 张',
    risk: 'HIGH',
    suggestion: '拆分制单/审核角色，对 89 张凭证进行抽查复核并补偿性复核',
    foundAt: '2026-12-20',
    closure: 'RECTIFYING',
    defectId: 'itb-def-ah-sod'
  },
  {
    id: 'itb-ah-15',
    category: 'SOD',
    systemId: 'itb-sys-02',
    account: 'wutao.zj',
    holder: '吴涛（资金专员）',
    org: '资金结算中心',
    evidence: '同时拥有付款申请与付款审批权限（与 itb-ah-08 关联），互斥矩阵命中',
    risk: 'HIGH',
    suggestion: '按 SOD 矩阵重配角色，付款审批上收资金经理',
    foundAt: '2026-12-20',
    closure: 'OPEN',
    defectId: 'itb-def-ah-sod'
  },
  {
    id: 'itb-ah-16',
    category: 'SOD',
    systemId: 'itb-sys-05',
    account: 'xujing.cg',
    holder: '徐静（采购专员）',
    org: '采购管理中心',
    evidence: '同时拥有供应商创建与采购订单审批权限，存在虚假供应商与舞弊风险',
    risk: 'MID',
    suggestion: '供应商主数据维护与订单审批分离，开展供应商真实性穿行测试',
    foundAt: '2026-12-20',
    closure: 'OPEN',
    defectId: 'itb-def-ah-sod'
  },
  // 僵尸账号 4
  {
    id: 'itb-ah-17',
    category: 'ZOMBIE',
    systemId: 'itb-sys-04',
    account: 'guest_oa_2019',
    holder: '历史访客账号',
    org: '集团办公室',
    evidence: '账号创建于 2019 年，近 1,280 天无登录，仍为启用状态并挂有 3 个共享文档权限',
    risk: 'LOW',
    suggestion: '核实后停用删除，清理历史共享授权',
    foundAt: '2026-12-18',
    closure: 'CLOSED',
    defectId: 'itb-def-ah-zombie'
  },
  {
    id: 'itb-ah-18',
    category: 'ZOMBIE',
    systemId: 'itb-sys-10',
    account: 'legacy_contract',
    holder: '旧合同系统接口账号',
    org: '法律合规部',
    evidence: '近 412 天无登录，旧系统已下线但账号未注销，具备合同库只读权限',
    risk: 'MID',
    suggestion: '确认无接口依赖后注销，纳入下线系统账号清理清单',
    foundAt: '2026-12-18',
    closure: 'RECTIFYING',
    defectId: 'itb-def-ah-zombie'
  },
  {
    id: 'itb-ah-19',
    category: 'ZOMBIE',
    systemId: 'itb-sys-07',
    account: 'mes_test_01',
    holder: '测试账号',
    org: '智能制造事业部',
    evidence: '测试账号长期启用且拥有生产 MES 查询权限，近 260 天未登录',
    risk: 'LOW',
    suggestion: '停用测试账号，测试权限与生产环境隔离',
    foundAt: '2026-12-18',
    closure: 'OPEN',
    defectId: 'itb-def-ah-zombie'
  },
  {
    id: 'itb-ah-20',
    category: 'ZOMBIE',
    systemId: 'itb-sys-13',
    account: 'archive_scan',
    holder: '扫描设备账号',
    org: '档案馆',
    evidence: '设备账号近 500 天无登录，口令为初始默认口令',
    risk: 'MID',
    suggestion: '重置强口令或注销，设备账号纳入定期复核',
    foundAt: '2026-12-18',
    closure: 'OPEN',
    defectId: 'itb-def-ah-zombie'
  },
  // 共享账号 3
  {
    id: 'itb-ah-21',
    category: 'SHARED',
    systemId: 'itb-sys-03',
    account: 'fssc_shift',
    holder: '共享中心值班账号（8 人共用）',
    org: '财务共享服务中心',
    evidence: '值班共用账号用于单据审核，无法追溯具体审核人，近 30 天审核单据 1,420 笔',
    risk: 'HIGH',
    suggestion: '改为每人实名账号，值班场景使用临时授权并留痕',
    foundAt: '2026-12-20',
    closure: 'RECTIFYING',
    defectId: 'itb-def-ah-shared'
  },
  {
    id: 'itb-ah-22',
    category: 'SHARED',
    systemId: 'itb-sys-14',
    account: 'itsm-duty',
    holder: '运维值班账号（6 人共用）',
    org: '信息科技子公司',
    evidence: 'ITSM 值班账号共用，工单处理记录无法归属自然人',
    risk: 'MID',
    suggestion: '实名登录+值班角色授权，操作日志关联个人',
    foundAt: '2026-12-20',
    closure: 'OPEN',
    defectId: 'itb-def-ah-shared'
  },
  {
    id: 'itb-ah-23',
    category: 'SHARED',
    systemId: 'itb-sys-08',
    account: 'scada-op',
    holder: '电厂运行共用账号（12 人）',
    org: '能源板块·华南电厂',
    evidence: 'SCADA 操作账号班组共用，关键控制操作无个人追溯，违反工业控制安全管理要求',
    risk: 'HIGH',
    suggestion: '落实实名账号与操作授权，关键操作双人复核并对接堡垒机审计',
    foundAt: '2026-12-20',
    closure: 'OPEN',
    defectId: 'itb-def-ah-shared'
  }
];

// ---------------- 种子：变更与运维检查（11 项，含缺陷闭环） ----------------

const SEED_OPS: ItbOpsCheck[] = [
  {
    id: 'itb-op-01',
    code: 'ITB-CHK-CHG-01',
    domain: '变更管理',
    item: '生产变更审批完整性',
    criterion: '生产变更 100% 有审批工单与 CAB 评审记录',
    sample: '近 12 个月变更 128 笔',
    result: 'EXCEPTION',
    evidence: '11 笔无审批工单即发布，占 8.6%；其中 3 笔为窗口外发布',
    owner: '周砚秋',
    dueDate: '2027-01-31',
    closure: 'RECTIFYING',
    defectId: 'itb-def-op-change'
  },
  {
    id: 'itb-op-02',
    code: 'ITB-CHK-CHG-02',
    domain: '变更管理',
    item: '变更回退方案完备性',
    criterion: '生产变更必须附可执行回退方案并演练',
    sample: '128 笔变更',
    result: 'EXCEPTION',
    evidence: '23 笔变更未附书面回退方案，占 18.0%，其中 4 笔涉及资金系统',
    owner: '周砚秋',
    dueDate: '2027-01-20',
    closure: 'OPEN',
    defectId: 'itb-def-op-change'
  },
  {
    id: 'itb-op-03',
    code: 'ITB-CHK-CHG-03',
    domain: '变更管理',
    item: '紧急变更事后补单时效',
    criterion: '紧急变更 48 小时内补齐审批与 CAB 追认',
    sample: '紧急变更 7 笔',
    result: 'COMPLIANT',
    evidence: '7 笔均在 48 小时内补单，时间戳可追溯',
    owner: '周砚秋',
    dueDate: '—',
    closure: 'CLOSED',
    defectId: 'itb-def-op-change-urgent'
  },
  {
    id: 'itb-op-04',
    code: 'ITB-CHK-CHG-04',
    domain: '变更管理',
    item: '变更窗口与发布记录一致性',
    criterion: '生产发布须在批准窗口内执行',
    sample: '发布记录 128 条',
    result: 'EXCEPTION',
    evidence: '3 笔在周三 14:00 业务高峰窗口外发布，已补审批并对责任人通报',
    owner: '黄启明',
    dueDate: '2026-12-31',
    closure: 'CLOSED',
    defectId: 'itb-def-op-change-window'
  },
  {
    id: 'itb-op-05',
    code: 'ITB-CHK-PATCH-01',
    domain: '补丁漏洞',
    item: '高危漏洞修复及时率',
    criterion: '高危漏洞 15 个工作日内修复，及时率 ≥95%',
    sample: '高危漏洞 31 个',
    result: 'EXCEPTION',
    evidence: '4 个高危漏洞超期未修复（最长 62 天），及时率 88.5%；2 个涉及 ERP 中间件',
    owner: '周砚秋',
    dueDate: '2027-01-15',
    closure: 'RECTIFYING',
    defectId: 'itb-def-op-patch'
  },
  {
    id: 'itb-op-06',
    code: 'ITB-CHK-PATCH-02',
    domain: '补丁漏洞',
    item: '公网暴露面收敛',
    criterion: '公网仅开放必要端口，禁止 3389/22 等管理端口直暴露',
    sample: '公网资产 126 台',
    result: 'EXCEPTION',
    evidence: '2 台云主机公网开放 3389 与 22 端口，存在弱口令风险',
    owner: '周砚秋',
    dueDate: '2027-01-10',
    closure: 'OPEN',
    defectId: 'itb-def-op-exposure'
  },
  {
    id: 'itb-op-07',
    code: 'ITB-CHK-BAK-01',
    domain: '备份灾备',
    item: '备份作业成功率与告警',
    criterion: '核心系统备份成功率 ≥99%，失败即时告警',
    sample: '计划备份作业 1,842 个',
    result: 'EXCEPTION',
    evidence: '成功率 97.1%；ERP、资金、SRM 共 3 套系统备份连续失败 5-9 天，告警未闭环',
    owner: '周砚秋',
    dueDate: '2027-01-08',
    closure: 'RECTIFYING',
    defectId: 'itb-def-op-backup'
  },
  {
    id: 'itb-op-08',
    code: 'ITB-CHK-BAK-02',
    domain: '备份灾备',
    item: '恢复演练完成率',
    criterion: '年度恢复演练计划 100% 完成并记录 RTO',
    sample: '年度计划 5 次',
    result: 'EXCEPTION',
    evidence: '仅完成 4 次（80.0%），其中财务共享平台恢复耗时 9.5h 超 RTO 目标 6h',
    owner: '周砚秋',
    dueDate: '2027-02-28',
    closure: 'OPEN',
    defectId: 'itb-def-op-backup'
  },
  {
    id: 'itb-op-09',
    code: 'ITB-CHK-DR-01',
    domain: '备份灾备',
    item: '灾备切换 RTO 达标',
    criterion: 'ERP RTO≤4h、资金系统 RTO≤2h',
    sample: '2026 年切换演练 4 次',
    result: 'EXCEPTION',
    evidence: 'ERP 实测 6.5h、资金系统实测 5.2h，均超时；灾备云数据同步存在 2 个延迟时段',
    owner: '周砚秋',
    dueDate: '2027-03-31',
    closure: 'OPEN',
    defectId: 'itb-def-op-dr'
  },
  {
    id: 'itb-op-10',
    code: 'ITB-CHK-LOG-01',
    domain: '接口日志',
    item: '日志留存期限合规',
    criterion: '网络日志留存不少于六个月（网络安全法第二十一条）',
    sample: '16 套系统日志策略',
    result: 'EXCEPTION',
    evidence: '数字档案系统日志仅留存 3 个月，其余系统达标；日志平台容量扩容已立项',
    owner: '林知远',
    dueDate: '2027-01-31',
    closure: 'RECTIFYING',
    defectId: 'itb-def-op-log'
  },
  {
    id: 'itb-op-11',
    code: 'ITB-CHK-OUT-01',
    domain: '外包运维',
    item: '外包账号离场回收',
    criterion: '外包人员离场当日冻结账号并完成交接',
    sample: '外包账号 58 个、离场 9 人',
    result: 'EXCEPTION',
    evidence: '2 个离场外包账号未回收（已冻结），缺少离场回收签字单',
    owner: '黄启明',
    dueDate: '2026-12-31',
    closure: 'CLOSED',
    defectId: 'itb-def-op-outsource'
  }
];

// ---------------- 种子：专属审计程序模板 / checklist（12 项，内存态留痕） ----------------

const SEED_CHECKLIST: ItbCheckItem[] = [
  {
    id: 'itb-cl-01',
    programCode: 'P-01',
    name: 'IT 治理与制度审阅',
    method: '访谈 IT 治理委员会与信息化部门，审阅 IT 战略、职责矩阵、制度清单与年度预算',
    dataSource: 'OA 制度库、会议纪要、年度预算',
    sample: '近 2 年会议纪要与 12 项核心制度',
    status: 'DONE',
    executor: '陈慕云',
    conclusion: '治理架构健全，IT 战略与集团数字化规划衔接，制度修订及时',
    evidenceCount: 14,
    updatedAt: '2026-12-16 10:20'
  },
  {
    id: 'itb-cl-02',
    programCode: 'P-02',
    name: '信息系统清单与资产核对',
    method: 'CMDB、资产台账与实际运行系统、云资源比对，核实定级备案与负责人',
    dataSource: 'CMDB、IT 资产台账、云平台、等保备案库',
    sample: '全部在用系统 16 套及 20% 云资源',
    status: 'DONE',
    executor: '陈慕云',
    conclusion: '账实基本相符；1 套影子 SaaS 已补登记并纳入分级管理',
    evidenceCount: 9,
    updatedAt: '2026-12-17 15:40'
  },
  {
    id: 'itb-cl-03',
    programCode: 'P-03',
    name: '账号权限与职责分离测试',
    method: '导出账号角色权限表，结合 HR 离职名单与登录日志，测试授权、复核与 SOD',
    dataSource: 'IAM、应用账号库、HR、OA 审批流',
    sample: '特权账号全量 46 个 + 普通账号 10% 抽样',
    status: 'EXCEPTION',
    executor: '林知远',
    conclusion: '命中 23 条账号权限问题，高风险 8 条，已逐笔取证并下发整改',
    evidenceCount: 31,
    updatedAt: '2026-12-19 18:05'
  },
  {
    id: 'itb-cl-04',
    programCode: 'P-04',
    name: '特权账号与堡垒机审计',
    method: '检查堡垒机纳管、口令轮转、录屏与数据库直连，抽查特权操作日志',
    dataSource: '堡垒机、PAM、数据库审计平台',
    sample: '全部特权账号及近 90 天高危操作',
    status: 'IN_PROGRESS',
    executor: '周砚秋',
    conclusion: '',
    evidenceCount: 12,
    updatedAt: '2026-12-20 09:30'
  },
  {
    id: 'itb-cl-05',
    programCode: 'P-05',
    name: '变更发布与版本管理测试',
    method: '生产变更工单与发布记录、堡垒机时间比对，检查审批、测试、回退与补单',
    dataSource: 'ITSM、CI/CD、堡垒机、OA 审批流',
    sample: '近 12 个月变更 128 笔全量',
    status: 'EXCEPTION',
    executor: '周砚秋',
    conclusion: '11 笔无审批、23 笔缺回退方案，变更合规率 86.8%',
    evidenceCount: 26,
    updatedAt: '2026-12-21 17:12'
  },
  {
    id: 'itb-cl-06',
    programCode: 'P-06',
    name: '运维事件与补丁漏洞检查',
    method: '分析事件工单、漏扫与补丁记录，核查 SLA、弱口令与暴露面',
    dataSource: 'ITSM、漏扫平台、SOC、堡垒机',
    sample: '高危漏洞 31 个全量 + 近 6 个月事件单',
    status: 'IN_PROGRESS',
    executor: '周砚秋',
    conclusion: '',
    evidenceCount: 18,
    updatedAt: '2026-12-24 11:00'
  },
  {
    id: 'itb-cl-07',
    programCode: 'P-07',
    name: '日志审计与安全事件分析',
    method: '核查日志留存、审计策略与事件闭环，分析异常登录与批量导出',
    dataSource: '日志审计平台、SOC/SIEM、堡垒机、数据库审计',
    sample: '近 6 个月告警与事件全量',
    status: 'DONE',
    executor: '林知远',
    conclusion: '高危告警均闭环；1 套系统日志留存不足 6 个月',
    evidenceCount: 22,
    updatedAt: '2026-12-25 16:20'
  },
  {
    id: 'itb-cl-08',
    programCode: 'P-08',
    name: '备份恢复与灾备演练验证',
    method: '检查备份策略、成功率与告警，现场抽样恢复演练，核对 RTO/RPO',
    dataSource: '备份系统、容灾平台、演练报告',
    sample: '核心系统 100% 覆盖、抽样恢复 5 套',
    status: 'EXCEPTION',
    executor: '周砚秋',
    conclusion: '3 套备份连续失败，灾备切换 RTO 超时，演练完成率 80%',
    evidenceCount: 15,
    updatedAt: '2026-12-24 18:40'
  },
  {
    id: 'itb-cl-09',
    programCode: 'P-09',
    name: '应用控制（ITAC）穿行测试',
    method: '选取付款、收款、采购、总账流程穿行，测试输入、审批、处理与输出控制',
    dataSource: 'ERP、财务共享、资金系统、OA 审批流',
    sample: '4 条流程各 25 笔共 100 笔',
    status: 'IN_PROGRESS',
    executor: '黄启明',
    conclusion: '',
    evidenceCount: 8,
    updatedAt: '2026-12-26 10:05'
  },
  {
    id: 'itb-cl-10',
    programCode: 'P-10',
    name: '接口与数据一致性核对',
    method: '跨系统接口流水双向对账，检查失败重试、监控告警与主数据一致性',
    dataSource: 'ESB、ERP、SRM、资金与总账',
    sample: '近 3 个月接口交易按金额分层抽样 600 笔',
    status: 'EXCEPTION',
    executor: '林知远',
    conclusion: '对账差异 26 笔，差异率 1.3%，高于 0.5% 目标',
    evidenceCount: 11,
    updatedAt: '2026-12-26 15:30'
  },
  {
    id: 'itb-cl-11',
    programCode: 'P-11',
    name: '外包与云服务管理审查',
    method: '审阅外包合同、SLA、保密与离场记录，核查云账号、安全组与配置基线',
    dataSource: 'SRM、合同台账、云平台、堡垒机',
    sample: '前 10 大外包商及全部核心云账号',
    status: 'NOT_STARTED',
    executor: '',
    conclusion: '',
    evidenceCount: 0,
    updatedAt: ''
  },
  {
    id: 'itb-cl-12',
    programCode: 'ITB-X-01',
    name: 'ITGC 控制矩阵复核与缺陷汇总',
    method: '汇总五大控制域测试结论，复核例外证据充分性，形成 ITGC 缺陷与整改台账',
    dataSource: '本标杆矩阵、命中模型、运维检查',
    sample: '24 项 ITGC 控制 + 23 条命中 + 11 项检查',
    status: 'NOT_STARTED',
    executor: '',
    conclusion: '',
    evidenceCount: 0,
    updatedAt: ''
  }
];

// ---------------- 内存态 store 与操作（刷新复位） ----------------

function buildSeedState(): ItbBenchState {
  return {
    systems: SEED_SYSTEMS.map(i => ({ ...i })),
    controls: SEED_CONTROLS.map(i => ({ ...i, evidence: [...i.evidence] })),
    hits: SEED_HITS.map(i => ({ ...i })),
    ops: SEED_OPS.map(i => ({ ...i })),
    checklist: SEED_CHECKLIST.map(i => ({ ...i }))
  };
}

export const itbStore = reactive<ItbBenchState>(buildSeedState());

export function resetItbDemo(): void {
  Object.assign(itbStore, buildSeedState());
}

export function resetChecklist(): void {
  itbStore.checklist = SEED_CHECKLIST.map(i => ({ ...i }));
}

export function advanceClosure(target: 'hit' | 'ops' | 'control', id: string): ItbClosure | null {
  let list: Array<{ id: string; closure: ItbClosure }>;
  if (target === 'hit') list = itbStore.hits;
  else if (target === 'ops') list = itbStore.ops;
  else list = itbStore.controls;
  const row = list.find(r => r.id === id);
  if (!row) return null;
  const next = ITB_CLOSURE_NEXT[row.closure];
  if (next) row.closure = next;
  return row.closure;
}

export function updateCheckItem(id: string, patch: Partial<ItbCheckItem>): void {
  const item = itbStore.checklist.find(i => i.id === id);
  if (!item) return;
  Object.assign(item, patch);
  item.updatedAt = nowText();
}

export function systemName(systemId: string): string {
  return itbStore.systems.find(s => s.id === systemId)?.name || systemId;
}

// ---------------- 汇总统计（KPI / 图表 / AI 共用，避免口径分叉） ----------------

export interface ItbOverview {
  systemTotal: number;
  criticalTotal: number;
  userTotal: number;
  interfaceTotal: number;
  levelCounts: Record<ItbLevel, number>;
  orgCount: number;
  controlTotal: number;
  effectiveCount: number;
  exceptionCount: number;
  naCount: number;
  testedRate: number;
  hitTotal: number;
  hitHigh: number;
  hitOpen: number;
  hitByCategory: Record<ItbHitCategory, number>;
  opsTotal: number;
  opsException: number;
  opsOpen: number;
  defectTotal: number;
  defectClosed: number;
  closureRate: number;
  checkTotal: number;
  checkDone: number;
  checkException: number;
  checkRate: number;
}

export function itbOverview(state: ItbBenchState = itbStore): ItbOverview {
  const levelCounts: Record<ItbLevel, number> = { LEVEL3: 0, LEVEL2: 0, LEVEL1: 0, UNRATED: 0 };
  let userTotal = 0;
  let interfaceTotal = 0;
  const orgs = new Set<string>();
  state.systems.forEach(s => {
    levelCounts[s.level] += 1;
    userTotal += s.users;
    interfaceTotal += s.interfaces;
    orgs.add(s.org);
  });

  const effectiveCount = state.controls.filter(c => c.conclusion === 'EFFECTIVE').length;
  const exceptionCount = state.controls.filter(c => c.conclusion === 'EXCEPTION').length;
  const naCount = state.controls.filter(c => c.conclusion === 'NA').length;
  const tested = state.controls.length - naCount;

  const hitByCategory: Record<ItbHitCategory, number> = {
    RESIGNED: 0,
    OVERPRIV: 0,
    SHARED_PRIV: 0,
    SOD: 0,
    ZOMBIE: 0,
    SHARED: 0
  };
  state.hits.forEach(h => {
    hitByCategory[h.category] += 1;
  });
  const hitHigh = state.hits.filter(h => h.risk === 'HIGH').length;
  const hitOpen = state.hits.filter(h => h.closure !== 'CLOSED').length;

  const opsException = state.ops.filter(o => o.result === 'EXCEPTION').length;
  const opsOpen = state.ops.filter(o => o.result === 'EXCEPTION' && o.closure !== 'CLOSED').length;

  const defectRows: Array<{ closure: ItbClosure }> = [
    ...state.hits,
    ...state.ops.filter(o => o.result === 'EXCEPTION'),
    ...state.controls.filter(c => c.conclusion === 'EXCEPTION')
  ];
  const defectClosed = defectRows.filter(d => d.closure === 'CLOSED').length;

  const checkDone = state.checklist.filter(c => c.status === 'DONE').length;
  const checkException = state.checklist.filter(c => c.status === 'EXCEPTION').length;

  return {
    systemTotal: state.systems.length,
    criticalTotal: state.systems.filter(s => s.critical).length,
    userTotal,
    interfaceTotal,
    levelCounts,
    orgCount: orgs.size,
    controlTotal: state.controls.length,
    effectiveCount,
    exceptionCount,
    naCount,
    testedRate: tested ? Math.round((effectiveCount / tested) * 1000) / 10 : 0,
    hitTotal: state.hits.length,
    hitHigh,
    hitOpen,
    hitByCategory,
    opsTotal: state.ops.length,
    opsException,
    opsOpen,
    defectTotal: defectRows.length,
    defectClosed,
    closureRate: defectRows.length ? Math.round((defectClosed / defectRows.length) * 1000) / 10 : 0,
    checkTotal: state.checklist.length,
    checkDone,
    checkException,
    checkRate: state.checklist.length ? Math.round((checkDone / state.checklist.length) * 1000) / 10 : 0
  };
}

// ---------------- 本地确定性 AI 研判（不伪造后端，只读本页数据） ----------------

export interface ItbAiRiskTip {
  level: ItbRisk;
  title: string;
  detail: string;
  suggestion: string;
}

export interface ItbAiEvidence {
  item: string;
  source: string;
  status: 'READY' | 'MISSING';
  owner?: string;
}

export interface ItbAiOutlineSection {
  heading: string;
  points: string[];
}

export interface ItbAiResult {
  generatedAt: string;
  refreshSeq: number;
  engine: string;
  riskTips: ItbAiRiskTip[];
  evidence: ItbAiEvidence[];
  outline: ItbAiOutlineSection[];
  disclaimer: string;
}

function indicatorActual(cat: SpecialTypeDef | undefined, code: string): string {
  return cat?.indicators.find(i => i.code === code)?.actual || '—';
}

export function buildItbAi(state: ItbBenchState = itbStore, cat?: SpecialTypeDef, refreshSeq = 0): ItbAiResult {
  const ov = itbOverview(state);
  const riskTips: ItbAiRiskTip[] = [
    {
      level: 'HIGH',
      title: `账号权限快照比对命中 ${ov.hitTotal} 条，其中高风险 ${ov.hitHigh} 条`,
      detail: `覆盖离职/调岗未停权 ${ov.hitByCategory.RESIGNED} 条、越权访问 ${ov.hitByCategory.OVERPRIV} 条、特权账号共用 ${ov.hitByCategory.SHARED_PRIV} 条、互斥岗位失效 ${ov.hitByCategory.SOD} 条、僵尸账号 ${ov.hitByCategory.ZOMBIE} 条、共享账号 ${ov.hitByCategory.SHARED} 条；尚有 ${ov.hitOpen} 条未闭环。`,
      suggestion:
        '优先处置离职未停权与特权共用类命中，冻结高风险账号并追溯操作日志；按 P-03/P-04 程序补充取证，整改结果纳入 ITGC 缺陷台账。'
    },
    {
      level: 'HIGH',
      title: `ITGC 五大控制域测试 ${ov.controlTotal} 项，例外 ${ov.exceptionCount} 项，样本有效率 ${ov.testedRate}%`,
      detail: `例外集中在访问管理（离职停权、特权管控）、变更管理（审批与回退）、运维备份（备份演练与灾备切换）与接口对账；平台指标 I-08「ITGC 控制测试有效率」目录口径为 ${indicatorActual(cat, 'I-08')}（含 ITAC 全量控制加权），与本矩阵样本口径不同，引用时须注明范围。`,
      suggestion: '对例外控制逐项评估补偿性控制与缺陷等级，抽样扩大到全部关键系统；例外整改完成后执行控制再测试。'
    },
    {
      level: 'MID',
      title: `变更与运维检查 ${ov.opsTotal} 项中 ${ov.opsException} 项异常，${ov.opsOpen} 项未闭环`,
      detail:
        '生产变更无审批 11 笔、缺回退方案 23 笔、窗口外发布 3 笔；高危漏洞超期 4 个、公网高危端口暴露 2 台；3 套核心系统备份连续失败，ERP/资金灾备切换 RTO 超时（6.5h/5.2h，目标 4h/2h）。',
      suggestion:
        '按 ITB-OP 编号建立缺陷闭环台账，明确责任人与到期日；变更审批与回退方案纳入发布门禁，备份与灾备问题优先在报告中定性。'
    },
    {
      level: 'MID',
      title: `系统分级覆盖 ${ov.systemTotal} 套，关键系统 ${ov.criticalTotal} 套，承载用户 ${ov.userTotal.toLocaleString('zh-CN')} 人、接口 ${ov.interfaceTotal} 个`,
      detail: `等保三级 ${ov.levelCounts.LEVEL3} 套、二级 ${ov.levelCounts.LEVEL2} 套、一级 ${ov.levelCounts.LEVEL1} 套；覆盖 ${ov.orgCount} 个总部部门、事业部与板块单位，系统分级与等保备案总体匹配，但需关注 1 套影子 SaaS 已补登记后的持续纳管。`,
      suggestion: '将关键系统清单与 CMDB、等保备案库季度核对，接口资产纳入 ESB 统一登记与对账。'
    },
    {
      level: 'LOW',
      title: `审计程序 checklist 完成 ${ov.checkDone}/${ov.checkTotal} 项（${ov.checkRate}%），例外程序 ${ov.checkException} 项`,
      detail:
        'P-11 外包与云服务审查、ITB-X-01 矩阵复核尚未启动；已完成程序的执行人与证据数量为演示内存态记录，刷新后复位，正式底稿须归档至审计作业系统。',
      suggestion: '现场审计结束前完成剩余程序并复核例外证据；checklist 仅作执行辅助，结论以正式底稿与证据为准。'
    }
  ];

  const evidence: ItbAiEvidence[] = [
    {
      item: '信息系统清单与分级表（16 套，含等保/关键标记/用户/接口）',
      source: 'ITB-SYS 种子数据 + CMDB 核对底稿 P-02',
      status: 'READY'
    },
    {
      item: 'ITGC 五域控制测试矩阵（24 项，含程序/样本/结论/证据索引）',
      source: 'ITB-GC-01~24 测试底稿',
      status: 'READY'
    },
    {
      item: '账号权限快照比对命中明细（23 条，含系统/账号/证据/建议程序）',
      source: 'IAM + 业务系统账号库 + HR 名单 + 登录日志',
      status: 'READY'
    },
    {
      item: '变更与运维检查记录（11 项，含缺陷编号与闭环状态）',
      source: 'ITSM/CI-CD/漏扫/备份/灾备平台',
      status: 'READY'
    },
    {
      item: 'HR 离职/调岗正式名单（盖章版）与离职交接单',
      source: '人力资源部',
      status: 'MISSING',
      owner: '人力资源部'
    },
    {
      item: '特权账号复核签字记录与堡垒机录屏抽查样本',
      source: '信息安全部 / PAM 平台',
      status: 'MISSING',
      owner: '信息安全部'
    },
    { item: 'CAB 变更评审纪要与紧急变更事后追认记录', source: '信息技术中心', status: 'MISSING', owner: '运维管理部' },
    {
      item: '备份恢复演练报告、灾备切换演练记录与 RTO/RPO 实测表',
      source: '灾备平台 / 云服务商',
      status: 'MISSING',
      owner: '云平台运营部'
    },
    {
      item: '接口双向对账差异调节表与主数据清洗记录',
      source: 'ESB / 财务共享中心',
      status: 'MISSING',
      owner: '数据平台部'
    },
    {
      item: '外包合同、保密协议与离场回收签字单（前 10 大外包商）',
      source: '采购管理中心 / 法务部',
      status: 'MISSING',
      owner: '采购管理中心'
    }
  ];

  const outline: ItbAiOutlineSection[] = [
    {
      heading: '一、审计概况',
      points: [
        '审计依据：《网络安全法》第二十一条、GB/T 22239-2019、《数据安全法》、《企业内部控制基本规范》及配套指引、COBIT 2019、GB/T 28827.1-2022（以目录登记依据为准）',
        `审计范围：${ov.systemTotal} 套在用系统（关键系统 ${ov.criticalTotal} 套）、${ov.orgCount} 个组织单位，覆盖访问、变更、开发、运维备份、接口日志五大 ITGC 域及账号权限模型`,
        `审计方法：访谈、底稿检查、控制测试、账号权限快照比对、接口流水对账、备份恢复与灾备演练观察、数据分析（样本量见 ITGC 矩阵）`
      ]
    },
    {
      heading: '二、ITGC 控制测试结论',
      points: [
        `测试控制 ${ov.controlTotal} 项：运行有效 ${ov.effectiveCount} 项、例外 ${ov.exceptionCount} 项、不适用 ${ov.naCount} 项，样本有效率 ${ov.testedRate}%（样本口径，平台 I-08 指标为全量加权口径）`,
        '访问管理：离职调岗停权、特权账号共用与 SOD 互斥存在例外，已逐笔定位',
        '变更管理：生产变更审批、回退方案与窗口管控执行不到位，紧急变更补单机制运行有效',
        '运维与备份：补丁 SLA、备份成功率、恢复演练与灾备 RTO 存在缺陷；物理环境控制因托管而不适用',
        '接口与日志：接口对账差异率 1.3% 高于目标，日志留存与防篡改总体有效'
      ]
    },
    {
      heading: '三、账号权限快照比对发现',
      points: [
        `六类模型共命中 ${ov.hitTotal} 条，高风险 ${ov.hitHigh} 条：离职/调岗未停权 ${ov.hitByCategory.RESIGNED}、越权 ${ov.hitByCategory.OVERPRIV}、特权共用 ${ov.hitByCategory.SHARED_PRIV}、互斥失效 ${ov.hitByCategory.SOD}、僵尸账号 ${ov.hitByCategory.ZOMBIE}、共享账号 ${ov.hitByCategory.SHARED}`,
        '典型问题：离职账号仍有登录、资金专员付款与复核权限未分离、PAM 外数据库直连、SCADA 班组共用账号无法追溯自然人',
        '每条命中均含系统、账号、证据与建议审计程序，详见附件《账号权限命中明细表》'
      ]
    },
    {
      heading: '四、变更运维与灾备缺陷',
      points: [
        `变更与运维检查 ${ov.opsTotal} 项中异常 ${ov.opsException} 项：无审批变更 11 笔、缺回退方案 23 笔、窗口外发布 3 笔`,
        '高危漏洞超期 4 个、公网高危端口暴露 2 台；备份成功率 97.1%，3 套核心系统备份连续失败',
        '恢复演练完成率 80.0%，ERP/资金灾备切换 RTO 实测超时，需修订预案并补强灾备资源'
      ]
    },
    {
      heading: '五、问题汇总、定性与整改建议',
      points: [
        `缺陷台账共 ${ov.defectTotal} 项（账号命中 + 运维检查异常 + ITGC 例外），已闭环 ${ov.defectClosed} 项，闭环率 ${ov.closureRate}%；其余按 OPEN/RECTIFYING 跟踪`,
        '定性依据：网络安全法等级保护与日志留存义务、GB/T 22239-2019 访问控制/安全审计/备份恢复要求、企业内部控制应用指引第 18 号',
        '整改建议：账号清理与 SOD 重配、变更发布门禁、补丁与暴露面治理、备份演练与灾备 RTO 达标、接口每日对账与主数据治理、外包离场闭环',
        '金额口径：本报告「项目涉及金额」取专项项目台账合计，「问题金额」取问题台账合计，二者口径不同、不得混用；IT 风险模型测算金额另行标注为演示测算'
      ]
    },
    {
      heading: '六、审计建议与后续安排',
      points: [
        '建立 HR-IAM-业务系统账号联动注销机制与季度权限复核签字制度',
        '将变更审批、回退方案、漏洞 SLA、备份成功率纳入 IT 治理 KPI 与月度通报',
        '整改完成后开展控制再测试与灾备切换复测，验收证据归档',
        '本草稿由本地确定性规则基于演示数据生成，仅作审计辅助建议，不修改任何业务事实；正式报告以审计底稿与核实证据为准'
      ]
    }
  ];

  return {
    generatedAt: nowText(),
    refreshSeq,
    engine: 'IT-Bench 本地确定性规则引擎（itb-local-rules v1，无后端调用）',
    riskTips,
    evidence,
    outline,
    disclaimer:
      'AI 只给建议、不修改业务事实；本研判由前端确定性规则基于本页演示数据实时计算，不代表真实审计结论，关闭 AI 后业务功能不受影响。'
  };
}
