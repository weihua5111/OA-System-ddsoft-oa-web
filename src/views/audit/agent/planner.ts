/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 W3 —— Planner（本地意图匹配 + 模型计划校验）。
 * 20261228-R3：深审 B-F01~F06/F11 修复——特异性前置规则、写意图边界、
 * 已注册域覆盖（org/metric/admin/special/config）、多轮追问上下文继承。
 *
 * 边界：纯 TS，不依赖 Vue / DOM / 网络；DemoPlanner 无模型、无网络，仅做确定性关键词匹配。
 * 契约：
 * - 计划必须是严格 JSON 数组，元素为 { stepId, capabilityId, args, reason }；
 * - 只允许引用注册表可用能力（运行时二次校验，planner 内仅做结构校验）；
 * - 模型输出非法时允许 1 次 repair 重试，仍失败抛 code='PLAN_INVALID'；
 * - 无匹配抛 code='NO_MATCH'（runtime 转为 notice + 传统视图入口，状态 completed）。
 */
import { BUILTIN_CAPABILITY_IDS } from '../capabilities/registry';
import type { AgentPlanStep, AgentPlanner, ModelProvider, PlannerInput } from './types';
import { DEFAULT_PROMPT_VERSION } from './providers/model-provider';

/** 计划相关错误：code 供 runtime 映射 run.failed / notice */
export class PlannerError extends Error {
  code: string;
  repairHint?: string[];

  constructor(code: string, message: string, repairHint?: string[]) {
    super(message);
    this.name = 'PlannerError';
    this.code = code;
    this.repairHint = repairHint;
  }
}

/** 默认单 run 最大步骤数（规范 §5.2） */
export const DEFAULT_MAX_STEPS = 8;

/* ------------------------------------------------------------------ */
/* 意图解析（纯函数，可独立测试；DemoProvider 复用同一套意图）            */
/* ------------------------------------------------------------------ */

export interface ResolvedIntent {
  id: string;
  label: string;
  steps: AgentPlanStep[];
}

/** 多轮历史条目：PlannerInput.history 的超集（runtime 注入 steps/rows 等） */
export interface RuntimeHistoryEntry {
  prompt: string;
  summary?: string;
  capabilityIds?: string[];
  steps?: AgentPlanStep[];
  args?: Record<string, unknown>;
  rows?: Array<Record<string, unknown>>;
  status?: string;
}

// 计划步骤工厂字段固定为协议四元组，保持位置参数以降低意图表噪音
// eslint-disable-next-line max-params
function makeStep(
  stepId: string,
  capabilityId: string,
  args: Record<string, unknown>,
  reason: string
): AgentPlanStep {
  return { stepId, capabilityId, args, reason };
}

function cloneSteps(steps: AgentPlanStep[]): AgentPlanStep[] {
  return steps.map(step => ({ ...step, args: { ...step.args } }));
}

/* ===================== 页面级 AI 原生意图（契约 §3.3） ===================== */

/**
 * 页面级快捷任务前缀（与 ai-native/route-pages.ts 固定 prompt 格式逐字一致）。
 * 正则仅匹配行首 `【本页解读】/【本页分析】/【本页草稿】`，出现在文本中段不命中。
 */
const PAGE_INTENT_PREFIX_RE = /^【本页(解读|分析|草稿)】/;

const PAGE_INTENT_META: Record<
  string,
  { id: string; label: string; capabilityId: string }
> = {
  解读: { id: 'page-brief', label: '本页解读', capabilityId: 'audit.page.brief' },
  分析: { id: 'page-analyze', label: '本页分析', capabilityId: 'audit.page.analyze' },
  草稿: { id: 'page-draft', label: '本页草稿', capabilityId: 'audit.page.draft' }
};

/** 路径完全缺失时的兜底页面（契约 §3.3） */
export const DEFAULT_PAGE_ROUTE_PATH = '/audit/dashboard';

/** 提取 prompt 中的 /audit/... 路径 token（允许动态参数实值与 query） */
const AUDIT_PATH_TOKEN_RE = /\/audit\/[A-Za-z0-9\-_.?=&%:#/]+/g;

/**
 * 规范化回退 routePath：
 * - 空值 → /audit/dashboard；
 * - 已是 /audit 开头（含 /audit 本身）原样返回；
 * - 裸路径（如 control/list、/control/list）补 /audit 前缀。
 */
export function normalizeAuditRoutePath(raw?: string | null): string {
  const value = String(raw ?? '').trim();
  if (!value) return DEFAULT_PAGE_ROUTE_PATH;
  if (value === '/audit' || value.startsWith('/audit/')) return value;
  if (value.startsWith('audit/')) return `/${value}`;
  if (value.startsWith('/')) return `/audit${value}`;
  return `/audit/${value}`;
}

/** 解析 prompt 内末尾的 /audit/... 路径；取最后一个 token 并剥离尾随中英文句读 */
export function extractAuditPathFromPrompt(prompt: string): string | null {
  const matches = String(prompt ?? '').match(AUDIT_PATH_TOKEN_RE);
  if (!matches || matches.length === 0) return null;
  const last = matches[matches.length - 1].replace(/[.,;，。；、]+$/g, '');
  return last || null;
}

/**
 * 页面级意图纯函数（契约 §3.3，可独立测试）。
 * 路径优先级：prompt 内 /audit/...（通常在末尾）→ fallbackRoutePath（context.routePath）→ /audit/dashboard。
 * 非行首页面前缀返回 null，调用方继续走既有 resolveIntent 匹配，保证 S1–S5/74 卡次结果不变。
 */
export function resolveRoutePageIntent(
  prompt: string,
  fallbackRoutePath?: string
): ResolvedIntent | null {
  const text = String(prompt ?? '').trim();
  const prefix = text.match(PAGE_INTENT_PREFIX_RE);
  if (!prefix) return null;
  const meta = PAGE_INTENT_META[prefix[1]];
  if (!meta) return null;

  const extracted = extractAuditPathFromPrompt(text);
  const path = normalizeAuditRoutePath(extracted ?? fallbackRoutePath);

  return {
    id: meta.id,
    label: `页面级 AI 原生任务：${meta.label}`,
    steps: [
      makeStep(
        's1',
        meta.capabilityId,
        { path },
        `页面级 AI 原生任务：${meta.label}`
      )
    ]
  };
}

/* ============================ 核心场景 S1–S5 ============================ */

/** S1 工程超概：强业务词组合；裸“工程/工程招标”不再触发，法规语境优先排除 */
function matchEngineering(text: string): ResolvedIntent | null {
  const strong = /超概|结算核减|变更签证|签证|工程审计|工程超概|工程项目/.test(text);
  const engineeringContext = /工程/.test(text) && /超概|签证|核减|审计|造价/.test(text);
  const regulationContext =
    /法规|制度|依据|条款|法条|监管规定/.test(text) && !/超概|结算核减|签证|工程审计/.test(text);
  const biddingContext = /招标|采购|围标|串标/.test(text) && !/超概|签证|核减/.test(text);
  if (regulationContext || biddingContext) return null;
  if (!strong && !engineeringContext) return null;
  return {
    id: 'S1-eng-overrun',
    label: '工程超概分析与底稿提纲',
    steps: [
      makeStep(
        's1',
        'audit.special.eng.overrun.analyze',
        { threshold: 0.1 },
        '先分析工程超概、变更签证命中与结算核减情况'
      ),
      makeStep(
        's2',
        'audit.workpaper.draft',
        { domain: 'eng', focus: ['超概', '变更签证', '结算核减'] },
        '基于工程分析结果生成底稿提纲草稿'
      )
    ]
  };
}

/** S2 经济责任画像：经责/经济责任/赵洪斌/画像/责任认定 */
function matchEconomicResponsibility(text: string): ResolvedIntent | null {
  const hit =
    /经责|经济责任|赵洪斌|责任认定/.test(text) ||
    (/画像/.test(text) && !/风险/.test(text));
  if (!hit) return null;
  return {
    id: 'S2-econ-profile',
    label: '经济责任审计画像与责任认定',
    steps: [
      makeStep(
        's1',
        'audit.special.econ.profile.analyze',
        { leaderName: '赵洪斌' },
        '生成经济责任审计画像与指标雷达'
      ),
      makeStep(
        's2',
        'audit.finding.analyze',
        { leaderName: '赵洪斌' },
        '汇总高风险问题并给出责任认定建议'
      )
    ]
  };
}

/** S3 ITGC：仅在明确 ITGC/IT 审计/信息系统一般控制语境触发；通用证据清单归证据域 */
function matchItgc(text: string): ResolvedIntent | null {
  const strongIt =
    /itgc|it\s*审计|it\s*控制|信息系统审计|信息系统一般控制|等保/i.test(text);
  const exceptionIt = /例外/.test(text) && /itgc|it\s*控制|信息系统|控制测试|it\s*审计/i.test(text);
  const evidenceIt =
    /证据核验清单|证据清单/.test(text) && /itgc|it\s*审计|信息系统|it\s*控制/i.test(text);
  if (!strongIt && !exceptionIt && !evidenceIt) return null;
  return {
    id: 'S3-itgc',
    label: 'ITGC 例外控制与证据核验清单',
    steps: [
      makeStep(
        's1',
        'audit.special.it.itgc.analyze',
        {},
        '分析 IT 一般控制（ITGC）例外与控制有效性'
      ),
      makeStep(
        's2',
        'audit.evidence.checklist',
        { domain: 'it' },
        '生成 IT 控制证据核验清单（READY/PARTIAL/MISSING）'
      )
    ]
  };
}

/** S4 境外敞口：境外/汇率/敞口/未套保/报告草稿 */
function matchOverseas(text: string): ResolvedIntent | null {
  const hit = /境外|汇率|敞口|未套保|套保/.test(text);
  if (!hit) return null;
  return {
    id: 'S4-overseas-exposure',
    label: '境外汇率敞口分析与报告草稿',
    steps: [
      makeStep(
        's1',
        'audit.special.overseas.exposure.analyze',
        {},
        '汇总境外审计汇率敞口与未套保金额'
      ),
      makeStep(
        's2',
        'audit.special.draft',
        { domain: 'overseas', focus: ['汇率敞口', '未套保金额'] },
        '生成境外敞口专项报告草稿'
      )
    ]
  };
}

/**
 * S5 整改写操作：必须出现明确写动作词（发起/创建/新建/提交/生成建议并发起）。
 * 只读列表/督办/状态/汇总与“仅生成建议”均不得进入写审批流（B-F02）。
 */
function matchRemediationWrite(text: string): ResolvedIntent | null {
  const writeAction =
    /发起整改|创建整改|新建整改|提交整改|生成整改建议并发起|整改建议并发起|发起整改任务|批准整改/.test(
      text
    );
  if (!writeAction) return null;
  return {
    id: 'S5-remediation-write',
    label: '未闭环高风险问题整改建议与发起整改（写操作）',
    steps: [
      makeStep(
        's1',
        'audit.finding.list',
        { unclosedOnly: true, highRiskOnly: true, limit: 10 },
        '筛选未闭环的高风险问题作为整改对象'
      ),
      makeStep(
        's2',
        'audit.remediation.suggest',
        { unclosedOnly: true, highRiskOnly: true },
        '基于问题结果生成整改建议与推荐责任主体'
      ),
      makeStep(
        's3',
        'audit.remediation.create',
        // findingId 由 runtime 在 WRITE 提案构造阶段从前序 sourceRefs 补齐；
        // 此处不得写死占位 ID（W3/W2 约定，见任务说明）。
        { unclosedOnly: true, highRiskOnly: true },
        '提交整改任务创建提案，须经确认与审批后仅执行一次'
      )
    ]
  };
}

/* ============================ 规则表类型 ============================ */

interface IntentRule {
  id: string;
  label: string;
  match: (text: string) => boolean;
  build: (text: string) => AgentPlanStep[];
}

/* ---------------- 高特异性前置规则（先于 S1–S5 与通用规则） ---------------- */

interface SpecialDomainHit {
  re: RegExp;
  keyword: string;
  /** 46 类专项真实 domain key（demo/ext/special-data-*.ts，audit.special.analyze 入参） */
  domain: string;
  focus: string[];
}

// R3 收口 B-F04：7 类具名专项均命中 46 类真实域，首步走 audit.special.analyze，项目台账作补充。
const SPECIAL_DOMAIN_KEYWORDS: SpecialDomainHit[] = [
  {
    re: /招标|采购|围标|串标/,
    keyword: '招标采购',
    domain: 'special/bidding',
    focus: ['招投标', '围标串标', '采购管理']
  },
  {
    re: /资金|支付|银行账户|现金流/,
    keyword: '资金管理',
    domain: 'special/treasury',
    focus: ['资金支付', '司库', '银行账户']
  },
  {
    re: /税务|增值税|所得税|发票|纳税/,
    keyword: '税务',
    domain: 'special/tax',
    focus: ['税务', '发票']
  },
  {
    re: /存货|库存|盘点|跌价|账实差异/,
    keyword: '存货',
    domain: 'special/asset',
    focus: ['存货', '盘点', '跌价准备']
  },
  {
    re: /合同|履约|用印|签约/,
    keyword: '合同管理',
    domain: 'special/contract',
    focus: ['合同履约', '用印', '付款条款']
  },
  {
    re: /网络安全|信息系统安全|账号权限|漏洞|cyber/i,
    keyword: '网络安全',
    domain: 'special/cyber',
    focus: ['网络安全', '账号权限', '漏洞']
  },
  {
    re: /预算/,
    keyword: '预算执行',
    domain: 'special/budget',
    focus: ['预算执行', '预算偏差']
  }
];

function matchSpecialNamed(text: string): IntentRule | null {
  if (!/专项|审计|围标|串标|增值税|盘点|履约|漏洞|预算执行/.test(text)) return null;
  const hit = SPECIAL_DOMAIN_KEYWORDS.find(item => item.re.test(text));
  if (!hit) return null;
  return {
    id: `special-named-${hit.domain}`,
    label: `${hit.keyword}专项分析（${hit.domain}）`,
    match: () => true,
    build: () => [
      makeStep(
        's1',
        'audit.special.analyze',
        { domain: hit.domain, focus: hit.focus, title: `${hit.keyword}专项审计分析` },
        `按 46 类专项真实 domain ${hit.domain} 返回方法链、KPI 与重点风险`
      ),
      makeStep(
        's2',
        'audit.special.project.list',
        { keyword: hit.keyword, limit: 20 },
        `补充“${hit.keyword}”专项项目台账`
      )
    ]
  };
}

function regulationKeyword(text: string): string {
  const terms = [
    '工程招标',
    '招标采购',
    '资金支付',
    '资金管理',
    '境外汇率',
    '汇率管理',
    '境外',
    '税务',
    '合同',
    '存货',
    '网络安全',
    '预算',
    '合规'
  ];
  return terms.find(term => text.includes(term)) ?? '';
}

const PRE_CORE_RULES: IntentRule[] = [
  {
    id: 'post-eval',
    label: '投资后评价',
    match: t => /投资后评价|后评价|投资评价/.test(t),
    build: () => [
      makeStep('s1', 'audit.special.inv.posteval.analyze', {}, '分析投资项目后评价结果与效益偏差')
    ]
  },
  {
    id: 'special-overview',
    label: '专项审计总览',
    match: t => /专项(审计)?(中心|总览|概览|看板)/.test(t),
    build: () => [makeStep('s1', 'audit.special.overview', {}, '返回专项审计总体概览')]
  },
  {
    id: 'special-catalog-explicit',
    label: '专项目录',
    match: t => /专项目录|专项列表|46\s*类|专项有哪些|专项清单/.test(t),
    build: () => [makeStep('s1', 'audit.special.catalog', {}, '返回审计专项目录（46 类专项）')]
  },
  {
    // 具名专项（招标/资金/税务/存货/合同/网络安全/预算）：真实台账优先，禁止仅回 46 行目录
    id: 'special-named',
    label: '具名专项审计',
    match: t => Boolean(matchSpecialNamed(t)),
    build: t => {
      const rule = matchSpecialNamed(t);
      return rule ? rule.build(t) : [];
    }
  },
  {
    id: 'global-overview',
    label: '全局概览',
    match: t =>
      /全局概览|全局总览|全局|驾驶舱|总览|概览|关键指标和待办|关键指标/.test(t) &&
      !/专项(审计)?(中心|总览|概览|看板)/.test(t),
    build: () => [makeStep('s1', 'audit.overview.get', {}, '获取审计全局概览指标与待办')]
  },
  {
    id: 'regulation-search',
    label: '法规搜索',
    match: t => /法规|法条|监管规定|制度依据|法规制度|依据.*条款|条款.*适用/.test(t),
    build: t => [
      makeStep('s1', 'audit.regulation.search', { keyword: regulationKeyword(t) }, '检索相关法规制度依据')
    ]
  },
  {
    id: 'rcm-summary',
    label: 'RCM 控制矩阵',
    match: t => /rcm|控制矩阵|内控矩阵|控制覆盖/i.test(t),
    build: () => [makeStep('s1', 'audit.rcm.summary', {}, '汇总 RCM 矩阵与控制覆盖情况')]
  },
  {
    id: 'evidence-checklist-generic',
    label: '证据核验清单（通用）',
    match: t =>
      /证据核验清单|证据清单|核验清单/.test(t) &&
      !/itgc|it\s*审计|信息系统|it\s*控制/i.test(t),
    build: () => [makeStep('s1', 'audit.evidence.checklist', {}, '返回核心审计证据核验清单')]
  },
  {
    id: 'org-list',
    label: '组织架构',
    match: t => /组织架构|部门与人员|人员配置|组织清单|组织机构|组织与人员/.test(t),
    build: () => [makeStep('s1', 'audit.org.list', {}, '列出审计组织架构、部门与人员配置')]
  },
  {
    id: 'metric-warning',
    label: '预警指标查询',
    // 明确“分析/评估/研判/画像”时归 risk-analyze（与 W5 risk-warn 卡声明一致）
    match: t =>
      !/分析|评估|研判|画像/.test(t) &&
      (/预警/.test(t) || (/指标/.test(t) && /最新状态|查询|查看|汇总|按等级|metric/i.test(t))),
    build: t => {
      let key = 'risk.high';
      if (/审批/.test(t)) key = 'approval.pending';
      else if (/整改/.test(t)) key = 'remediation.open';
      else if (/证据/.test(t)) key = 'evidence.missing';
      else if (/控制|rcm/i.test(t)) key = 'control.exception';
      else if (/项目|专项/.test(t)) key = 'special.projects.total';
      return [makeStep('s1', 'audit.metric.get', { key }, '查询预警相关统一指标（metricKey 口径）')];
    }
  },
  {
    id: 'admin-capability-catalog',
    label: '能力目录盘点',
    match: t => /已注册的审计能力|能力目录|能力清单|能力盘点|能力列表|capability\s*catalog/i.test(t),
    build: () => [
      makeStep(
        's1',
        'audit.object.search',
        { limit: 50 },
        '盘点审计对象中心可检索对象（W2 暂无独立 registry 盘点能力，声明 ID 为 audit.object.search）'
      )
    ]
  },
  {
    id: 'admin-runtime-status',
    label: '运行时状态',
    match: t => /运行时状态|运行时|当前模式|演示模式|模型模式|最近运行记录|runtime\s*status/i.test(t),
    build: () => [
      makeStep(
        's1',
        'audit.overview.get',
        {},
        '返回全局指标作为运行时看板（W2 暂无 audit.runtime.status 专用能力，建议 W5/W2 对齐）'
      )
    ]
  },
  {
    id: 'admin-config-entry',
    label: '系统配置入口',
    match: t => /系统配置|配置入口|项目隔离|外部账号|角色视角配置|权限配置|配置管理/.test(t),
    build: () => [
      makeStep('s1', 'audit.legacy.catalog', { keyword: '配置' }, '从传统审计视图目录定位配置入口（不触发项目列表）')
    ]
  },
  {
    id: 'admin-audit-trail',
    label: '操作留痕检索',
    match: t => /操作留痕|审计留痕|留痕检索|写操作执行结果|操作记录|审计轨迹/.test(t),
    build: () => [makeStep('s1', 'audit.approval.list', {}, '查询审批单与写操作执行留痕')]
  },
  {
    id: 'remediation-readonly',
    label: '整改只读查询/督办',
    match: t => {
      if (!/整改/.test(t)) return false;
      if (/发起整改|创建整改|新建整改|提交整改|生成整改建议并发起|整改建议并发起|发起整改任务/.test(t)) {
        return false;
      }
      // 报告草稿语境中的“整改情况/导出清单”不得被整改列表劫持（m15/base-report）
      const reportDraftContext =
        /报告|草稿|起草|撰写|导出/.test(t) && /生成|起草|撰写|草稿/.test(t);
      if (reportDraftContext) return false;
      return /列表|清单|台账|看板|状态|闭环|督办|进展|逾期|汇总|查询|查看|有哪些|跟踪|进度/.test(t);
    },
    build: () => [makeStep('s1', 'audit.remediation.list', {}, '查询整改任务、闭环状态与督办进展（只读，不发起写操作）')]
  },
  {
    id: 'remediation-suggest-only',
    label: '整改建议（不发起）',
    match: t =>
      /整改建议/.test(t) &&
      !/发起整改|创建整改|新建整改|提交整改|生成整改建议并发起|整改建议并发起|发起整改任务/.test(t),
    build: t => {
      // 首步取真实问题台账（与 W5 comp-check 卡声明 audit.finding.list 对齐），再出建议；全程无 WRITE
      const steps = [
        makeStep(
          's1',
          'audit.finding.list',
          { unclosedOnly: true, highRiskOnly: true, limit: 10 },
          '先取合规检查发现的未闭环高风险问题作为建议对象'
        ),
        makeStep(
          's2',
          'audit.remediation.suggest',
          { unclosedOnly: true, highRiskOnly: true },
          '基于问题结果生成整改建议（仅建议，不创建写任务、不触发审批）'
        )
      ];
      if (/证据材料|证据/.test(t)) {
        steps.push(makeStep('s3', 'audit.evidence.checklist', {}, '补充整改所需证据材料清单'));
      }
      return steps;
    }
  }
];

/* ---------------- 通用查询意图（顺序即优先级） ---------------- */

const COMMON_RULES: IntentRule[] = [
  {
    id: 'report-draft',
    label: '报告草稿',
    match: t =>
      /报告|汇报材料|委员会材料/.test(t) && /生成|起草|撰写|整理|草稿|素材/.test(t),
    build: () => [makeStep('s1', 'audit.report.draft', {}, '生成审计报告草稿')]
  },
  {
    id: 'report-export',
    label: '报告导出',
    match: t =>
      /报告/.test(t) && /导出|export|下载|打印|word|pdf/i.test(t) && !/草稿|起草|撰写/.test(t),
    build: () => [
      makeStep('s1', 'audit.report.export', { format: 'WORD' }, '按当前报告内容导出可分发文件')
    ]
  },
  {
    id: 'my-task',
    label: '我的任务/待办',
    match: t => /我的任务|我的待办|待办任务|待办|我的工作/.test(t),
    build: () => [makeStep('s1', 'audit.task.my', {}, '查询当前用户的审计任务与待办')]
  },
  {
    id: 'approval-list',
    label: '审批列表',
    match: t => /审批列表|我的审批|待审批|审批单|审批记录|审批进度/.test(t),
    build: () => [makeStep('s1', 'audit.approval.list', {}, '查询审批队列与审批记录')]
  },
  {
    id: 'risk-analyze',
    label: '风险分析',
    match: t => /风险/.test(t) && /分析|评估|画像|研判|热力/.test(t),
    build: () => [makeStep('s1', 'audit.risk.analyze', {}, '分析风险分布、等级与趋势')]
  },
  {
    id: 'risk-list',
    label: '风险列表',
    match: t => /风险/.test(t),
    build: () => [makeStep('s1', 'audit.risk.list', {}, '查询风险台账列表')]
  },
  {
    id: 'control-list',
    label: '控制列表',
    match: t => /控制/.test(t),
    build: () => [makeStep('s1', 'audit.control.list', {}, '查询内部控制点列表')]
  },
  {
    id: 'project-list',
    label: '项目列表',
    match: t => /项目/.test(t) && /列表|台账|清单|有哪些|查询/.test(t),
    build: () => [makeStep('s1', 'audit.project.list', {}, '查询审计项目台账')]
  },
  {
    id: 'project-overview',
    label: '项目概览',
    match: t => /项目/.test(t) && /概览|总览|概况|进度/.test(t),
    build: () => [makeStep('s1', 'audit.project.overview', {}, '汇总审计项目进度与状态')]
  },
  {
    id: 'project-list-fallback',
    label: '项目列表（兜底）',
    match: t => /项目/.test(t),
    build: () => [makeStep('s1', 'audit.project.list', {}, '查询审计项目台账')]
  },
  {
    id: 'procedure-checklist',
    label: '审计程序清单',
    match: t => /程序/.test(t) && /清单|checklist|步骤/.test(t),
    build: () => [makeStep('s1', 'audit.procedure.checklist', {}, '返回审计程序执行清单')]
  },
  {
    id: 'procedure-list',
    label: '审计程序',
    match: t => /程序/.test(t),
    build: () => [makeStep('s1', 'audit.procedure.list', {}, '查询审计程序列表')]
  },
  {
    id: 'finding-analyze',
    label: '问题分析',
    match: t => /问题|发现/.test(t) && /分析|定性|研判|责任/.test(t),
    build: () => [makeStep('s1', 'audit.finding.analyze', {}, '分析问题定性、严重度与责任')]
  },
  {
    id: 'finding-list',
    label: '问题列表',
    match: t => /问题|发现/.test(t),
    build: () => [makeStep('s1', 'audit.finding.list', {}, '查询审计发现问题台账')]
  },
  {
    id: 'evidence-gap',
    label: '证据缺口',
    match: t => /证据缺口|缺口|证据不足/.test(t),
    build: () => [makeStep('s1', 'audit.evidence.gap', {}, '识别证据缺口与补证建议')]
  },
  {
    id: 'evidence-checklist',
    label: '证据核验清单',
    match: t => /证据|核验/.test(t),
    build: () => [makeStep('s1', 'audit.evidence.checklist', {}, '返回证据核验清单')]
  },
  {
    id: 'workpaper-list',
    label: '底稿列表',
    match: t => /底稿/.test(t) && /列表|清单|有哪些|查询|台账/.test(t),
    build: () => [makeStep('s1', 'audit.workpaper.list', {}, '查询审计底稿台账')]
  },
  {
    id: 'workpaper-draft',
    label: '底稿草稿',
    match: t => /底稿/.test(t),
    build: () => [makeStep('s1', 'audit.workpaper.draft', {}, '生成审计底稿草稿')]
  },
  {
    id: 'remediation-list',
    label: '整改列表',
    match: t => /整改/.test(t),
    build: () => [makeStep('s1', 'audit.remediation.list', {}, '查询整改任务与闭环状态')]
  },
  {
    id: 'compliance-obligation',
    label: '合规义务',
    match: t => /合规义务|合规|制度义务/.test(t),
    build: () => [makeStep('s1', 'audit.compliance.obligation.list', {}, '查询合规义务清单')]
  },
  {
    id: 'special-catalog-fallback',
    label: '专项目录（兜底）',
    match: t => /专项/.test(t),
    build: () => [makeStep('s1', 'audit.special.catalog', {}, '返回审计专项目录')]
  },
  {
    id: 'object-search',
    label: '对象搜索',
    match: t => /搜索|查找|查一下|查询对象|检索/.test(t),
    build: t => [makeStep('s1', 'audit.object.search', { keyword: t.slice(0, 64) }, '按关键词检索审计对象')]
  }
];

/* ---------------- 块内 CAPABILITY 动作显式分发（B-F15） ---------------- */

const CAPABILITY_TOKEN_RE = /audit\.[a-z0-9]+(?:\.[a-z0-9]+)+/g;

function matchExplicitDispatch(text: string): ResolvedIntent | null {
  const tokens = text.match(CAPABILITY_TOKEN_RE) ?? [];
  const id = tokens.find(token => BUILTIN_CAPABILITY_IDS.includes(token));
  if (!id) return null;
  return {
    id: `capability-dispatch:${id}`,
    label: `显式能力分发 ${id}`,
    steps: [makeStep('s1', id, {}, '按块内 CAPABILITY 动作显式分发到已注册能力')]
  };
}

/* ============================ 多轮上下文追问 ============================ */

type CapabilityFamily =
  | 'risk'
  | 'finding'
  | 'remediation'
  | 'eng'
  | 'econ'
  | 'it'
  | 'overseas'
  | 'evidence'
  | 'control'
  | 'project'
  | 'special'
  | 'approval'
  | 'task'
  | 'org'
  | 'regulation'
  | 'report'
  | 'metric'
  | 'overview'
  | 'unknown';

const FAMILY_MATCHERS: Array<{ family: CapabilityFamily; test: (id: string) => boolean }> = [
  { family: 'risk', test: id => id.startsWith('audit.risk.') },
  { family: 'finding', test: id => id.startsWith('audit.finding.') },
  { family: 'remediation', test: id => id.startsWith('audit.remediation.') },
  { family: 'eng', test: id => id.includes('eng.overrun') },
  { family: 'econ', test: id => id.includes('econ.profile') },
  { family: 'it', test: id => id.includes('it.itgc') },
  { family: 'overseas', test: id => id.includes('overseas') },
  { family: 'evidence', test: id => id.startsWith('audit.evidence.') },
  {
    family: 'control',
    test: id => id.startsWith('audit.control.') || id.startsWith('audit.rcm.')
  },
  {
    family: 'project',
    test: id => id.startsWith('audit.project.') || id.startsWith('audit.procedure.')
  },
  { family: 'special', test: id => id.startsWith('audit.special.') },
  { family: 'approval', test: id => id.startsWith('audit.approval.') },
  { family: 'task', test: id => id.startsWith('audit.task.') },
  { family: 'org', test: id => id.startsWith('audit.org.') },
  { family: 'regulation', test: id => id.startsWith('audit.regulation.') },
  {
    family: 'report',
    test: id => id.startsWith('audit.report.') || id.startsWith('audit.workpaper.')
  },
  { family: 'metric', test: id => id.startsWith('audit.metric.') },
  { family: 'overview', test: id => id.startsWith('audit.overview.') }
];

function familyOf(capabilityId: string): CapabilityFamily {
  const hit = FAMILY_MATCHERS.find(item => item.test(capabilityId));
  return hit?.family ?? 'unknown';
}

interface FollowIncrement {
  severity?: 'HIGH' | 'MID' | 'LOW';
  highRiskOnly?: boolean;
  unclosedOnly?: boolean;
  groupBy?: string;
  focus?: string[];
  uncoveredOnly?: boolean;
  ownerQuestion?: boolean;
}

function detectIncrement(text: string): FollowIncrement {
  const inc: FollowIncrement = {};
  if (/高风险|高危|严重/.test(text)) {
    inc.severity = 'HIGH';
    inc.highRiskOnly = true;
  } else if (/中风险|中危/.test(text)) {
    inc.severity = 'MID';
  } else if (/低风险|低危/.test(text)) {
    inc.severity = 'LOW';
  }
  if (/未闭环|未关闭/.test(text)) inc.unclosedOnly = true;
  if (/标段/.test(text)) inc.groupBy = 'bidSection';
  else if (/币种|货币/.test(text)) inc.groupBy = 'currency';
  else if (/责任类型|责任部门|责任人类型/.test(text)) inc.groupBy = 'responsibilityType';
  else if (/板块|组织|单位/.test(text)) inc.groupBy = 'org';
  else if (/状态/.test(text)) inc.groupBy = 'status';
  else if (/等级/.test(text)) inc.groupBy = 'level';
  if (/签证/.test(text)) inc.focus = ['变更签证'];
  else if (/结算核减|核减/.test(text)) inc.focus = ['结算核减'];
  else if (/超概/.test(text)) inc.focus = ['超概'];
  if (/未套保|套保/.test(text)) inc.uncoveredOnly = true;
  if (/责任人|谁负责|负责人|责任部门/.test(text)) inc.ownerQuestion = true;
  return inc;
}

function isFollowUpText(text: string): boolean {
  return /(那|这|再|还|继续|接着|然后|另外|此外|上述|上文|刚才|这个|那个|这些|那些|它的|他的|她的|呢|一下|只看|只列|仅看|按[^，。；]{0,14}(汇总|展开|分组|统计|排序|看|筛选))/.test(
    text
  );
}

function hasWriteStep(steps: AgentPlanStep[]): boolean {
  return steps.some(step => step.capabilityId === 'audit.remediation.create');
}

/** 追问继承：始终剔除 WRITE 步，禁止追问触发写审批（显式写动作在外部放行） */
function inheritSteps(
  baseSteps: AgentPlanStep[],
  inc: FollowIncrement,
  fallbackFamily?: CapabilityFamily
): AgentPlanStep[] {
  let steps = cloneSteps(baseSteps).filter(step => step.capabilityId !== 'audit.remediation.create');
  if (!steps.length) {
    if (fallbackFamily === 'remediation' || fallbackFamily === 'finding') {
      steps = [
        makeStep(
          's1',
          'audit.finding.list',
          { highRiskOnly: Boolean(inc.highRiskOnly), unclosedOnly: Boolean(inc.unclosedOnly) },
          '追问继承：按上文对象过滤未闭环高风险问题'
        )
      ];
    } else {
      steps = [makeStep('s1', 'audit.overview.get', {}, '追问继承：返回全局概览')];
    }
  }
  const first = steps[0];
  if (first) {
    if (inc.severity) first.args.severity = inc.severity;
    if (inc.highRiskOnly) first.args.highRiskOnly = true;
    if (inc.unclosedOnly) first.args.unclosedOnly = true;
    if (inc.groupBy) first.args.groupBy = inc.groupBy;
    if (inc.focus) first.args.focus = inc.focus;
    if (inc.uncoveredOnly) first.args.uncoveredOnly = true;
  }
  return steps;
}

function looksRealId(id: unknown): id is string {
  if (typeof id !== 'string' || !id.trim()) return false;
  return !/^(risk|finding|remediation|evidence|control|org|approval|task|special)[-_]?(list|get|dashboard|search|summary)?$/i.test(
    id.trim()
  );
}

function ownerFollowUp(last: RuntimeHistoryEntry, family: CapabilityFamily): ResolvedIntent | null {
  const row = last.rows?.[0];
  const rawId = row ? row.id ?? row.code ?? row.findingId ?? row.riskId : undefined;
  if (family === 'risk' && looksRealId(rawId)) {
    return {
      id: 'followup-risk-owner',
      label: '追问：风险责任人详情',
      steps: [makeStep('s1', 'audit.risk.get', { id: rawId }, '按上文风险 ID 查询详情与责任人')]
    };
  }
  if (family === 'finding' && looksRealId(rawId)) {
    return {
      id: 'followup-finding-owner',
      label: '追问：问题责任人详情',
      steps: [makeStep('s1', 'audit.finding.get', { id: rawId }, '按上文问题 ID 查询详情与责任人')]
    };
  }
  return null;
}

/** 领域专属增量（标段/币种/责任类型/签证/等级等）是否命中上文能力家族 */
function domainIncrementMatches(family: CapabilityFamily, inc: FollowIncrement): boolean {
  if (family === 'eng') return inc.groupBy === 'bidSection' || Boolean(inc.focus);
  if (family === 'econ') return inc.groupBy === 'responsibilityType';
  if (family === 'overseas') return inc.groupBy === 'currency' || Boolean(inc.uncoveredOnly);
  if (family === 'risk') return Boolean(inc.severity);
  if (family === 'finding') return Boolean(inc.highRiskOnly) || Boolean(inc.unclosedOnly);
  return false;
}

/** 标杆分析轮次后的通用筛选：优先继承原分析能力，避免退化为通用列表 */
function benchmarkFilterMatches(family: CapabilityFamily, inc: FollowIncrement): boolean {
  return (
    ['eng', 'econ', 'it', 'overseas'].includes(family) &&
    Boolean(inc.severity || inc.highRiskOnly || inc.groupBy)
  );
}

/** 正常解析结果与上文家族的关系：同家族合并增量，异家族尊重新意图 */
function resolveNormalFollow(
  normal: ResolvedIntent | null,
  family: CapabilityFamily,
  inc: FollowIncrement
): ResolvedIntent | null {
  if (!normal || hasWriteStep(normal.steps)) return null;
  const normalFamily = familyOf(normal.steps[0].capabilityId);
  if (normalFamily === family) {
    return { ...normal, steps: inheritSteps(normal.steps, inc, family) };
  }
  return normal;
}

function resolveFollowUp(
  text: string,
  history: RuntimeHistoryEntry[],
  normal: ResolvedIntent | null
): ResolvedIntent | null {
  if (!history.length || !isFollowUpText(text)) return null;
  // 显式写动作交给正常 S5 规划（如 S5 建议后“给它发起整改”）
  if (/发起整改|创建整改|新建整改|提交整改/.test(text)) return null;

  const last = [...history].reverse().find(h => h.steps?.length || h.capabilityIds?.length);
  if (!last) return null;
  const baseSteps = last.steps?.length
    ? last.steps
    : (last.capabilityIds ?? []).map((id, index) =>
        makeStep(`s${index + 1}`, id, { ...(last.args ?? {}) }, '追问继承上一轮能力')
      );
  const baseFirst = baseSteps[0]?.capabilityId ?? last.capabilityIds?.[0] ?? '';
  const family = familyOf(baseFirst);
  const inc = detectIncrement(text);

  // 1) 责任人指代：优先对象详情
  if (inc.ownerQuestion) {
    const owner = ownerFollowUp(last, family);
    if (owner) return owner;
  }
  // 2) 领域专属增量命中上文家族
  if (domainIncrementMatches(family, inc)) {
    return {
      id: `followup-${family}`,
      label: '追问：继承上文并增量过滤',
      steps: inheritSteps(baseSteps, inc, family)
    };
  }
  // 3) 标杆分析后的通用筛选
  if (benchmarkFilterMatches(family, inc)) {
    return {
      id: `followup-${family}`,
      label: '追问：继承上文分析',
      steps: inheritSteps(baseSteps, inc, family)
    };
  }
  // 4) 正常解析结果（同家族合并 / 异家族尊重）
  const normalFollow = resolveNormalFollow(normal, family, inc);
  if (normalFollow) return normalFollow;
  // 5) 兜底：上下文延续（剔除写步，避免追问触发审批）
  return {
    id: `followup-${family}`,
    label: '追问：继承上一轮上下文',
    steps: inheritSteps(baseSteps, inc, family)
  };
}

/* ============================ 主解析入口 ============================ */

function resolveIntentOnce(text: string): ResolvedIntent | null {
  const dispatch = matchExplicitDispatch(text);
  if (dispatch) return dispatch;

  for (const rule of PRE_CORE_RULES) {
    if (rule.match(text)) {
      return { id: rule.id, label: rule.label, steps: rule.build(text) };
    }
  }

  const coreMatchers = [
    matchEngineering,
    matchEconomicResponsibility,
    matchItgc,
    matchOverseas,
    matchRemediationWrite
  ];
  for (const matcher of coreMatchers) {
    const hit = matcher(text);
    if (hit) return hit;
  }

  for (const rule of COMMON_RULES) {
    if (rule.match(text)) {
      return { id: rule.id, label: rule.label, steps: rule.build(text) };
    }
  }
  return null;
}

/**
 * 纯意图解析：返回匹配到的意图与严格计划；无匹配返回 null。
 * 匹配顺序：显式能力分发 → 高特异性前置规则 → S1–S5 核心场景 → 常用查询 → 多轮追问继承。
 * 传入 history（runtime 真实前序 run）时启用追问解析；无 history 时行为与首轮完全一致。
 */
export function resolveIntent(prompt: string, history?: RuntimeHistoryEntry[]): ResolvedIntent | null {
  const text = String(prompt ?? '').trim();
  if (!text) return null;

  // 页面级 AI 原生意图最高优先（契约 §3.3）：仅新增行首【本页…】前缀命中，
  // 既有 prompt（S1–S5、20 条快捷任务、74 卡次矩阵）不满足该前缀，匹配结果完全不变。
  const pageIntent = resolveRoutePageIntent(text);
  if (pageIntent) return pageIntent;

  const normal = resolveIntentOnce(text);
  if (history?.length) {
    const follow = resolveFollowUp(text, history, normal);
    if (follow) return follow;
  }
  return normal;
}

/** 供 DemoProvider / 测试复用：返回计划数组（无匹配为 []） */
export function buildDemoPlan(prompt: string, history?: RuntimeHistoryEntry[]): AgentPlanStep[] {
  return resolveIntent(prompt, history)?.steps.map(step => ({ ...step, args: { ...step.args } })) ?? [];
}

/* ------------------------------------------------------------------ */
/* Planner 实现                                                         */
/* ------------------------------------------------------------------ */

/** Demo 本地规划器：无网络、无模型，确定性输出；消费 runtime 注入的多轮 history */
export class DemoPlanner implements AgentPlanner {
  readonly id = 'demo-planner';
  /** DemoPlanner 输出天然合法，runtime 无需 repair 回调 */
  readonly supportsRepair = false;

  // 纯本地无状态规划器，不读取实例字段
  // eslint-disable-next-line class-methods-use-this
  async plan(input: PlannerInput): Promise<AgentPlanStep[]> {
    const history = (input.history ?? []) as RuntimeHistoryEntry[];
    // 页面级意图优先（契约 §3.3）：prompt 未带路径时回退 input.context.routePath，再缺省 /audit/dashboard
    const pageIntent = resolveRoutePageIntent(input.prompt, input.context?.routePath);
    if (pageIntent) {
      return pageIntent.steps.map(step => ({ ...step, args: { ...step.args } }));
    }
    const intent = resolveIntent(input.prompt, history);
    if (!intent) {
      throw new PlannerError('NO_MATCH', `未匹配到可执行的审计能力：${input.prompt}`);
    }
    return intent.steps.map(step => ({ ...step, args: { ...step.args } }));
  }
}

export function createDemoPlanner(): DemoPlanner {
  return new DemoPlanner();
}

/* ------------------------------------------------------------------ */
/* 计划 schema 校验（runtime 与 ModelPlanner 共用）                      */
/* ------------------------------------------------------------------ */

export interface PlanValidationOptions {
  maxSteps?: number;
  /** 已注册可用能力 ID 集合；提供时校验未知 capabilityId */
  availableIds?: string[] | Set<string>;
}

export interface PlanValidationResult {
  ok: boolean;
  errors: string[];
  /** 结构化错误码（如 PLAN_TOO_LONG），供 runtime 决定 retryable */
  code?: string;
  plan?: AgentPlanStep[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 严格校验 plan JSON：数组、1..maxSteps、stepId 唯一、能力已知、args 对象、reason 字符串 */
export function validatePlan(rawPlan: unknown, options: PlanValidationOptions = {}): PlanValidationResult {
  const maxSteps = options.maxSteps ?? DEFAULT_MAX_STEPS;
  const errors: string[] = [];

  if (!Array.isArray(rawPlan)) {
    return { ok: false, errors: ['计划必须是 JSON 数组'], code: 'PLAN_INVALID' };
  }
  if (rawPlan.length === 0) {
    return { ok: false, errors: ['计划至少包含 1 个步骤'], code: 'PLAN_INVALID' };
  }
  if (rawPlan.length > maxSteps) {
    return {
      ok: false,
      errors: [`计划步骤数 ${rawPlan.length} 超过上限 ${maxSteps}，请缩小查询范围`],
      code: 'PLAN_TOO_LONG'
    };
  }

  let available: Set<string> | null = null;
  if (options.availableIds instanceof Set) {
    available = options.availableIds;
  } else if (Array.isArray(options.availableIds)) {
    available = new Set(options.availableIds);
  }

  const stepIds = new Set<string>();
  const plan: AgentPlanStep[] = [];

  rawPlan.forEach((item, index) => {
    const where = `第 ${index + 1} 步`;
    if (!isPlainObject(item)) {
      errors.push(`${where}必须是对象`);
      return;
    }
    const stepId = item.stepId;
    const capabilityId = item.capabilityId;
    const args = item.args;
    const reason = item.reason;

    if (typeof stepId !== 'string' || !stepId.trim()) {
      errors.push(`${where}缺少非空 stepId`);
    } else if (stepIds.has(stepId)) {
      errors.push(`${where}stepId 重复：${stepId}`);
    } else {
      stepIds.add(stepId);
    }

    if (typeof capabilityId !== 'string' || !capabilityId.trim()) {
      errors.push(`${where}缺少非空 capabilityId`);
    } else if (available && !available.has(capabilityId)) {
      errors.push(`${where}引用了未注册/不可用的能力：${capabilityId}`);
    }

    if (!isPlainObject(args)) {
      errors.push(`${where}args 必须是对象`);
    }
    if (typeof reason !== 'string') {
      errors.push(`${where}reason 必须是字符串`);
    }

    if (
      typeof stepId === 'string' &&
      typeof capabilityId === 'string' &&
      isPlainObject(args) &&
      typeof reason === 'string'
    ) {
      plan.push({ stepId, capabilityId, args, reason });
    }
  });

  if (errors.length > 0) {
    return { ok: false, errors, code: 'PLAN_INVALID' };
  }
  return { ok: true, errors: [], plan };
}

/** 剥离 ```json 代码块围栏并解析；无法解析抛 PLAN_INVALID */
export function parsePlanContent(content: string): unknown {
  let text = String(content ?? '').trim();
  if (!text) {
    throw new PlannerError('PLAN_INVALID', '模型返回内容为空');
  }

  const fenced = text.match(/^```(?:json|JSON)?\s*([\s\S]*?)\s*```$/);
  if (fenced) {
    text = fenced[1].trim();
  } else if (text.startsWith('```')) {
    text = text.replace(/^```(?:json|JSON)?\s*/, '').replace(/\s*```$/, '');
  }

  try {
    return JSON.parse(text);
  } catch {
    // 容忍模型在数组前后输出解释文字：截取首个 [ 到末个 ]
    const start = text.indexOf('[');
    const end = text.lastIndexOf(']');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1));
      } catch {
        /* fallthrough */
      }
    }
    throw new PlannerError('PLAN_INVALID', '模型输出不是合法的计划 JSON 数组');
  }
}

/* ------------------------------------------------------------------ */
/* ModelPlanner：注入 ModelProvider，严格校验 + 1 次 repair              */
/* ------------------------------------------------------------------ */

export interface ModelPlannerOptions {
  maxSteps?: number;
  promptVersion?: string;
}

function buildCapabilityCatalog(capabilities: PlannerInput['capabilities']): string {
  if (!capabilities.length) return '（当前未提供能力清单，请勿编造 capabilityId）';
  return capabilities
    .map(c => `- ${c.id} [${c.kind}] ${c.title}：${c.description}`)
    .join('\n');
}

function buildPlannerSystemPrompt(input: PlannerInput, maxSteps: number): string {
  return [
    '你是 AUDIT AI-NATIVE 4.0 的审计任务规划器。只输出严格 JSON 数组，不要输出解释、Markdown 或代码围栏。',
    `规则：`,
    `1. 只能使用“可用能力列表”中的 capabilityId，禁止编造；`,
    `2. 数组元素结构为 {"stepId":"s1","capabilityId":"...","args":{},"reason":"..."}，stepId 从 s1 开始且唯一；`,
    `3. args 必须是 JSON 对象，参数遵循能力描述；单轮最多 ${maxSteps} 步；`,
    `4. 写操作能力（kind=WRITE 或 requiresApproval）照常列入计划，由运行时发起人工确认与审批，不要自行执行；`,
    `5. 无匹配能力时输出空数组 []。`,
    '',
    '可用能力列表：',
    buildCapabilityCatalog(input.capabilities),
    '',
    'JSON 示例：',
    '[{"stepId":"s1","capabilityId":"audit.special.eng.overrun.analyze","args":{"threshold":0.1},"reason":"分析工程超概"}]'
  ].join('\n');
}

function buildPlannerUserPrompt(input: PlannerInput, repairHint?: string[]): string {
  const lines = [`用户需求：${input.prompt}`];
  if (input.context?.role) lines.push(`当前视角：${input.context.role}`);
  if (input.context?.routePath) lines.push(`当前传统页面：${input.context.routePath}`);
  if (input.history?.length) {
    lines.push('历史轮次：');
    input.history.slice(-3).forEach((h, i) => {
      lines.push(`${i + 1}. ${h.prompt}${h.summary ? ` → ${h.summary}` : ''}`);
    });
  }
  if (repairHint?.length) {
    lines.push('', '上一次计划未通过校验，请修复以下问题后仅输出 JSON 数组：');
    repairHint.forEach(h => lines.push(`- ${h}`));
  }
  return lines.join('\n');
}

export class ModelPlanner implements AgentPlanner {
  readonly id = 'model-planner';
  /** 支持 runtime 层 repair 回调 */
  readonly supportsRepair = true;

  private readonly provider: ModelProvider;
  private readonly maxSteps: number;
  private readonly promptVersion: string;

  constructor(provider: ModelProvider, options: ModelPlannerOptions = {}) {
    this.provider = provider;
    this.maxSteps = options.maxSteps ?? DEFAULT_MAX_STEPS;
    this.promptVersion = options.promptVersion ?? DEFAULT_PROMPT_VERSION;
  }

  async plan(input: PlannerInput): Promise<AgentPlanStep[]> {
    const availableIds = input.capabilities.map(c => c.id);
    const system = buildPlannerSystemPrompt(input, this.maxSteps);
    const baseRequest = {
      system,
      promptVersion: this.promptVersion,
      signal: input.signal,
      context: { capabilities: input.capabilities, history: input.history ?? [] }
    };

    const first = await this.provider.complete({
      ...baseRequest,
      prompt: buildPlannerUserPrompt(input, input.repairHint)
    });

    let parsed: unknown;
    try {
      parsed = parsePlanContent(first.content);
    } catch (error) {
      return this.repairOnce({
        input,
        baseRequest,
        availableIds,
        firstError: error instanceof Error ? error.message : 'JSON 解析失败'
      });
    }

    if (Array.isArray(parsed) && parsed.length === 0) {
      throw new PlannerError('NO_MATCH', '模型未生成可执行步骤');
    }

    const validation = validatePlan(parsed, { maxSteps: this.maxSteps, availableIds });
    if (validation.ok && validation.plan) return validation.plan;

    return this.repairOnce({
      input,
      baseRequest,
      availableIds,
      firstError: validation.errors.join('；')
    });
  }

  /** 带 repairHint 重试 1 次；仍失败抛 PLAN_INVALID / PLAN_TOO_LONG */
  private async repairOnce(options: {
    input: PlannerInput;
    baseRequest: {
      system: string;
      promptVersion: string;
      signal?: AbortSignal;
      context: Record<string, unknown>;
    };
    availableIds: string[];
    firstError: string;
  }): Promise<AgentPlanStep[]> {
    const { input, baseRequest, availableIds, firstError } = options;
    const repairHints = [...(input.repairHint ?? []), firstError];
    const repaired = await this.provider.complete({
      ...baseRequest,
      prompt: buildPlannerUserPrompt(input, repairHints)
    });

    let parsed: unknown;
    try {
      parsed = parsePlanContent(repaired.content);
    } catch (error) {
      throw new PlannerError(
        'PLAN_INVALID',
        `模型计划修复后仍无法解析：${error instanceof Error ? error.message : '未知解析错误'}`,
        repairHints
      );
    }

    if (Array.isArray(parsed) && parsed.length === 0) {
      throw new PlannerError('NO_MATCH', '模型修复后仍未生成可执行步骤');
    }

    const validation = validatePlan(parsed, { maxSteps: this.maxSteps, availableIds });
    if (!validation.ok || !validation.plan) {
      const code = validation.code === 'PLAN_TOO_LONG' ? 'PLAN_TOO_LONG' : 'PLAN_INVALID';
      throw new PlannerError(code, `模型计划两次校验失败：${validation.errors.join('；')}`, validation.errors);
    }
    return validation.plan;
  }
}

export function createModelPlanner(provider: ModelProvider, options?: ModelPlannerOptions): ModelPlanner {
  return new ModelPlanner(provider, options);
}
