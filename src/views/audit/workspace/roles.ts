/**
 * 20261227-W5：AI 工作台 6 视角配置（规范 §7.2 / §7.3）。
 * 每个视角的欢迎语、快捷任务、默认对象范围与默认 AI 页面路由必须互不相同；
 * 角色共享 ref 来自 useAuditRole()（与主侧栏 .role-select 同一份模块级单例），
 * 切换后工作台实时变化。
 *
 * 20261228-R4：
 * - 每个角色至少覆盖「全局概览 + S1–S5 五大核心场景 + 报告/对象/任务/治理/配置」，
 *   基础卡由 BASE_QUICK_TASKS 统一供给，角色专属卡追加在其后；
 * - 每张卡 capabilityId 与当前磁盘 agent/planner.ts `resolveIntent(prompt)` 的
 *   实际首步能力严格对齐（多步写链如 S5 首步为 audit.finding.list，审批写操作在后续步骤）；
 * - 删除悬空的 audit.config.scope（planner 无此意图），配置类入口改为真实注册能力
 *   audit.object.search + 受控「系统配置」视图内的 AI 页面入口卡。
 *
 * 注意：quickTasks.prompt 是发给 DemoAgentRuntime planner 的功能输入，
 * 必须保留中文意图（planner 本地匹配中文场景 S1–S5）；label 仅用于界面展示，
 * 随当前语言切换。本文件只含 UI 种子，不 import 任何业务 demo store。
 */
import type { AuditNavRole } from '../nav';
import type { AuditObjectType } from '../semantic/objects';
import type { AuditLocale } from '../locales';

export interface WorkspaceQuickTask {
  id: string;
  label: Record<AuditLocale, string>;
  /** 发送给 runtime.start 的原始 prompt（中文意图，匹配本地 planner） */
  prompt: string;
  /** 可选：关联能力 ID，命令面板/能力动作复用；必须等于 planner 实际首步能力 */
  capabilityId?: string;
  /** 稳定测试钩子后缀（data-testid="workspace-quick-task" + data-quick-id） */
  testId: string;
}

export interface WorkspaceRoleProfile {
  role: AuditNavRole;
  welcome: Record<AuditLocale, string>;
  hint: Record<AuditLocale, string>;
  /** 当前视角默认对象范围（命令面板/上下文筛选使用） */
  objectTypes: AuditObjectType[];
  /** AI 原生页面默认路由 */
  defaultRoute: string;
  quickTasks: WorkspaceQuickTask[];
}

const ALL_OBJECTS: AuditObjectType[] = [
  'risk',
  'control',
  'project',
  'procedure',
  'finding',
  'evidence',
  'workpaper',
  'remediation',
  'regulation',
  'org',
  'special_type',
  'report',
  'task',
  'approval'
];

/**
 * 全角色共享基础卡：全局概览 + S1–S5 + 报告/对象/任务/治理/配置。
 * prompt 文案均按 agent/planner.ts 当前规则顺序逐条核对，避免被高优先级意图劫持
 * （例如概览卡不得出现“报告/风险/整改”等会提前命中的词；治理只读卡避开 S5 写触发词）。
 */
const BASE_QUICK_TASKS: WorkspaceQuickTask[] = [
  {
    id: 'base-overview',
    testId: 'quick-overview',
    label: { 'zh-CN': '全局概览与驾驶舱', 'en-US': 'Global overview & cockpit' },
    // 命中 overview 规则（驾驶舱/总览/首页/概览），且避开 report/risk/remediation 等前置规则词
    prompt: '打开审计驾驶舱，查看全局总览指标与首页看板。',
    capabilityId: 'audit.overview.get'
  },
  {
    id: 'base-s1',
    testId: 'quick-s1',
    label: { 'zh-CN': 'S1 工程超概分析', 'en-US': 'S1 Engineering overrun' },
    prompt: '分析工程审计超概项目，检查签证和结算核减，生成底稿提纲',
    capabilityId: 'audit.special.eng.overrun.analyze'
  },
  {
    id: 'base-s2',
    testId: 'quick-s2',
    label: { 'zh-CN': 'S2 经济责任画像', 'en-US': 'S2 Economic responsibility profile' },
    prompt: '给赵洪斌做经济责任审计画像，列出高风险问题和责任认定建议',
    capabilityId: 'audit.special.econ.profile.analyze'
  },
  {
    id: 'base-s3',
    testId: 'quick-s3',
    label: { 'zh-CN': 'S3 ITGC 例外与证据', 'en-US': 'S3 ITGC exceptions & evidence' },
    prompt: '列出 IT 审计 ITGC 例外控制，给我证据核验清单',
    capabilityId: 'audit.special.it.itgc.analyze'
  },
  {
    id: 'base-s4',
    testId: 'quick-s4',
    label: { 'zh-CN': 'S4 境外敞口分析', 'en-US': 'S4 Overseas exposure' },
    prompt: '汇总境外审计汇率敞口和未套保金额，生成报告草稿',
    capabilityId: 'audit.special.overseas.exposure.analyze'
  },
  {
    id: 'base-s5',
    testId: 'quick-s5',
    label: { 'zh-CN': 'S5 整改建议与发起（需审批）', 'en-US': 'S5 Remediation write (approval)' },
    // S5 多步写链首步为 audit.finding.list，随后 suggest → create（确认+审批后才执行）
    prompt: '给未闭环高风险问题生成整改建议并发起整改任务',
    capabilityId: 'audit.finding.list'
  },
  {
    id: 'base-report',
    testId: 'quick-report',
    label: { 'zh-CN': '生成审计报告草稿', 'en-US': 'Draft audit report' },
    // 不含“导出/下载/word/pdf”，避免被 report-export 抢先命中
    prompt: '基于当前审计发现与整改情况，生成一份审计报告草稿。',
    capabilityId: 'audit.report.draft'
  },
  {
    id: 'base-objects',
    testId: 'quick-objects',
    label: { 'zh-CN': '对象中心 · 风险台账', 'en-US': 'Objects · risk register' },
    prompt: '列出当前风险台账中的全部风险，按等级排序。',
    capabilityId: 'audit.risk.list'
  },
  {
    id: 'base-tasks',
    testId: 'quick-tasks',
    label: { 'zh-CN': '我的任务与待办', 'en-US': 'My tasks & to-dos' },
    prompt: '查询我的审计任务与待办。',
    capabilityId: 'audit.task.my'
  },
  {
    id: 'base-governance',
    testId: 'quick-governance',
    label: { 'zh-CN': '整改督办与闭环跟踪', 'en-US': 'Remediation oversight' },
    // 只读查询：避开 S5 写触发词（未闭环/高风险/整改任务/整改建议/生成整改）
    prompt: '查询整改清单与闭环状态，汇总督办进展。',
    capabilityId: 'audit.remediation.list'
  },
  {
    id: 'base-config',
    testId: 'quick-config',
    label: { 'zh-CN': '检索能力与审计对象', 'en-US': 'Search capabilities & objects' },
    // 替代已删除的悬空 audit.config.scope；planner 无配置写意图，配置浏览走受控视图 AI 页面入口
    prompt: '搜索审计能力目录与审计对象。',
    capabilityId: 'audit.object.search'
  }
];

function buildTasks(extras: WorkspaceQuickTask[], excludeBaseIds: string[] = []): WorkspaceQuickTask[] {
  const excluded = new Set(excludeBaseIds);
  return [...BASE_QUICK_TASKS.filter(task => !excluded.has(task.id)), ...extras];
}

export const WORKSPACE_ROLE_PROFILES: Record<AuditNavRole, WorkspaceRoleProfile> = {
  all: {
    role: 'all',
    welcome: {
      'zh-CN': '你好，审计负责人（全部视角）。我可以跨风险、控制、项目、问题、整改与报告汇总分析，直接告诉我今天要推进的审计任务。',
      'en-US':
        'Hello, audit lead (all perspectives). I can analyze across risks, controls, projects, findings, remediation and reports. Tell me what to advance today.'
    },
    hint: {
      'zh-CN': '全部视角：基础快捷卡覆盖全局概览、S1–S5 五大场景与报告/对象/任务/治理/配置。',
      'en-US':
        'All perspectives: base cards cover the overview, five core scenarios S1–S5 and reports/objects/tasks/governance/config.'
    },
    objectTypes: ALL_OBJECTS,
    defaultRoute: '/audit/dashboard',
    quickTasks: buildTasks([])
  },
  leader: {
    role: 'leader',
    welcome: {
      'zh-CN': '你好，领导视角。我聚焦经济责任画像、境外敞口、整改督办与委员会报告，可直接给出风险结论与责任认定建议。',
      'en-US':
        'Hello, leadership view. I focus on economic-responsibility profiles, overseas exposure, remediation oversight and board reports, with risk conclusions and accountability recommendations.'
    },
    hint: {
      'zh-CN': '领导视角：基础卡覆盖五大场景，另附委员会材料与督办视图；明细作业可下钻 AI 原生页面。',
      'en-US':
        'Leadership view: base cards cover all five scenarios, plus board pack and oversight; drill into traditional pages for details.'
    },
    objectTypes: ['special_type', 'finding', 'remediation', 'report', 'risk', 'org', 'approval'],
    defaultRoute: '/audit/insight/dashboard',
    quickTasks: buildTasks([
      {
        id: 'leader-board',
        testId: 'quick-board',
        label: { 'zh-CN': '审计委员会材料', 'en-US': 'Audit committee pack' },
        prompt: '整理审计委员会工作报告素材：本期审计成果、重大问题、整改与下一步计划。',
        capabilityId: 'audit.report.draft'
      }
    ])
  },
  risk: {
    role: 'risk',
    welcome: {
      'zh-CN': '你好，风险内控视角。我聚焦风险库、控制/RCM、ITGC 例外、预警指标与缺陷整改，帮你把风险和控制证据对齐。',
      'en-US':
        'Hello, risk & internal-control view. I focus on the risk register, controls/RCM, ITGC exceptions, early-warning indicators and deficiencies, aligning risks with control evidence.'
    },
    hint: {
      'zh-CN': '风险内控视角：基础卡之外另附 RCM 覆盖摘要与风险预警分析；写操作仍需审批。',
      'en-US':
        'Risk & IC view: base cards plus RCM coverage and risk-warning analysis; writes still require approval.'
    },
    objectTypes: ['risk', 'control', 'finding', 'remediation', 'evidence', 'regulation', 'special_type'],
    defaultRoute: '/audit/risk/list',
    quickTasks: buildTasks([
      {
        id: 'risk-rcm',
        testId: 'quick-rcm',
        label: { 'zh-CN': 'RCM 控制覆盖摘要', 'en-US': 'RCM coverage summary' },
        // 去掉“例外控制”，避免被 S3 ITGC 规则提前劫持
        prompt: '汇总 RCM 控制矩阵覆盖情况与控制有效性，给出控制缺口清单。',
        capabilityId: 'audit.rcm.summary'
      },
      {
        id: 'risk-warn',
        testId: 'quick-warn',
        label: { 'zh-CN': '风险预警分析', 'en-US': 'Risk warning analysis' },
        // 显式“风险+分析”命中 risk-analyze（原 audit.metric.get 无 planner 意图，已替换）
        prompt: '分析风险预警指标的等级分布与处置情况。',
        capabilityId: 'audit.risk.analyze'
      }
    ])
  },
  compliance: {
    role: 'compliance',
    welcome: {
      'zh-CN': '你好，合规视角。我聚焦合规义务、法规制度、监管处罚、境外合规与合规检查，可检索依据并生成合规审查草稿。',
      'en-US':
        'Hello, compliance view. I focus on compliance obligations, regulations and policies, regulatory penalties, overseas compliance and checks, with citation search and review drafts.'
    },
    hint: {
      'zh-CN': '合规视角：基础卡之外另附义务清单、法规检索与合规检查整改；结论附来源引用。',
      'en-US':
        'Compliance view: base cards plus obligations, regulation search and compliance-check remediation; conclusions carry source refs.'
    },
    objectTypes: ['regulation', 'finding', 'risk', 'org', 'report', 'evidence'],
    defaultRoute: '/audit/compliance/obligation',
    quickTasks: buildTasks([
      {
        id: 'comp-obligation',
        testId: 'quick-obligation',
        label: { 'zh-CN': '合规义务清单', 'en-US': 'Compliance obligations' },
        prompt: '列出当前合规义务库中未落实的义务、责任部门和到期情况。',
        capabilityId: 'audit.compliance.obligation.list'
      },
      {
        id: 'comp-regulation',
        testId: 'quick-regulation',
        label: { 'zh-CN': '法规制度检索', 'en-US': 'Regulation search' },
        // 去掉“工程招标/境外汇率/合规”等会被 S1/S4/compliance 规则提前命中的词
        prompt: '检索与招标采购、资金支付和内控管理相关的法规制度依据，列出条款与适用场景。',
        capabilityId: 'audit.regulation.search'
      },
      {
        id: 'comp-check',
        testId: 'quick-compliance-check',
        label: { 'zh-CN': '合规检查整改建议（需审批）', 'en-US': 'Compliance-check remediation (approval)' },
        // 该诉求在当前 planner 走 S5 写链（finding.list → suggest → create），首步为 finding.list
        prompt: '基于合规检查发现的问题生成整改建议，并说明需要的证据材料。',
        capabilityId: 'audit.finding.list'
      }
    ])
  },
  audit: {
    role: 'audit',
    welcome: {
      'zh-CN': '你好，审计作业视角。我覆盖 S1–S5 核心审计场景：工程超概、经责画像、ITGC、境外敞口与整改写操作，支持底稿、证据与审批留痕。',
      'en-US':
        'Hello, audit operations view. I cover core scenarios S1–S5: engineering overrun, economic profiles, ITGC, overseas exposure and remediation writes, with workpapers, evidence and approval trail.'
    },
    hint: {
      'zh-CN': '审计作业视角：基础卡可直接发起五大场景，另附证据缺口识别；写操作必须确认+审批。',
      'en-US':
        'Audit operations view: base cards launch all five scenarios plus evidence-gap review; writes require confirm + approve.'
    },
    objectTypes: ALL_OBJECTS,
    defaultRoute: '/audit/project/list',
    quickTasks: buildTasks([
      {
        id: 'audit-evidence',
        testId: 'quick-evidence',
        label: { 'zh-CN': '证据缺口与补证建议', 'en-US': 'Evidence gaps & remediation' },
        prompt: '识别证据缺口与补证建议。',
        capabilityId: 'audit.evidence.gap'
      }
    ])
  },
  admin: {
    role: 'admin',
    welcome: {
      'zh-CN': '你好，系统管理视角。我聚焦审计能力目录、运行时模式、操作留痕与权限视角，可只读盘点平台配置；配置浏览在「系统配置」受控视图。',
      'en-US':
        'Hello, system administration view. I focus on the capability registry, runtime mode, audit trail and role perspectives, with read-only inventory; browse settings in the Config workspace view.'
    },
    hint: {
      'zh-CN': '系统管理视角：基础卡覆盖全局与五大场景，配置类能力检索与审批留痕见专属卡；配置页由全部 AI 页面目录进入。',
      'en-US':
        'Admin view: base cards cover overview and five scenarios; capability search and approval trail are extra cards; legacy settings open via traditional-view entries.'
    },
    objectTypes: ['task', 'approval', 'org', 'regulation', 'report'],
    defaultRoute: '/audit/config/scope',
    // 用 admin-caps 能力目录检索替换基础配置卡，避免同角色两张近似搜索卡
    quickTasks: buildTasks(
      [
        {
          id: 'admin-caps',
          testId: 'quick-capabilities',
          label: { 'zh-CN': '盘点审计能力目录', 'en-US': 'Inventory audit capabilities' },
          // “审批要求”不命中 approval-list 的任何触发短语，最终走 object-search
          prompt: '搜索审计能力目录、能力类型与审批要求。',
          capabilityId: 'audit.object.search'
        },
        {
          id: 'admin-logs',
          testId: 'quick-logs',
          label: { 'zh-CN': '审批队列与操作留痕', 'en-US': 'Approvals & audit trail' },
          prompt: '查询待审批单和审批记录。',
          capabilityId: 'audit.approval.list'
        }
      ],
      ['base-config']
    )
  }
};

export function getRoleProfile(role: AuditNavRole): WorkspaceRoleProfile {
  return WORKSPACE_ROLE_PROFILES[role] || WORKSPACE_ROLE_PROFILES.all;
}
