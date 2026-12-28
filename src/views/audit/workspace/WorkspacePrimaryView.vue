<script setup lang="ts">
/**
 * 20261228-R4：主侧栏 6 主入口的 AI 原生受控视图（同一 /audit/workspace 路由，query.view 区分）。
 * - tasks / objects / reports / governance / config 均在工作台内渲染真实概览、口径指标、
 *   状态模型、可直接发送的 AI 快捷 prompt 与「AI 页面 · xxx」入口；
 * - 不 import 业务 demo store / HTTP / localStorage 业务键（B.1）；
 *   口径数字来自深审 C 报告对既有 GRC/专项演示库的实测快照（明确标注范围），
 *   能力注册表通过 runtime-client 只读动态获取，不写死 12/18 小种子。
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { AUDIT_OBJECT_DEFS, type AuditObjectType } from '../semantic/objects';
import { type SemanticMetric, getMetric } from '../semantic/metrics';
import { type AuditLocale, useAuditI18n } from '../locales';
import { type CapabilityOption, listRuntimeCapabilities } from './runtime-client';

type Localized = Record<AuditLocale, string>;
type PrimaryView = 'tasks' | 'objects' | 'reports' | 'governance' | 'config';

const props = defineProps<{
  view: PrimaryView;
  objectType?: string;
}>();

const emit = defineEmits<{
  (e: 'run-prompt', prompt: string): void;
}>();

const router = useRouter();
const { locale } = useAuditI18n();

function tr(value: Localized): string {
  return value[locale.value] ?? value['zh-CN'];
}

/* ---------------- 文案（组件内双语，避免改动 locales 强类型 schema） ---------------- */

const COPY: Record<AuditLocale, Record<string, string>> = {
  'zh-CN': {
    scopeBadge: 'AI 原生受控视图',
    caliberTitle: '统一数据口径（语义层只读实时指标）',
    caliberNote:
      '数字由 semantic/metrics 从既有 GRC 演示库、3.0 专项台账与深化演示数据源实时读取；AI 运行时返回演示种子，明细作业可在本页 AI 快捷任务或对应 AI 原生页面继续。',
    sourceLabel: '数据来源',
    noMetric: '语义层暂未提供该对象的统一指标，可使用 AI 助手或对象 AI 页面查看。',
    aiAction: '发送给 AI 助手',
    aiPagePrefix: 'AI 对象页 · ',
    aiPageHint: '本页为 AI 原生对象页（受控块 + 能力编排 + 审批留痕）',
    statusModel: '对象状态模型',
    capabilities: '覆盖能力',
    registryTitle: '运行时能力注册表（只读）',
    registryLoading: '能力注册表加载中…',
    registryEmpty: '能力注册表暂不可用，可使用 Ctrl+K 命令面板检索。',
    registryCount: '个已注册能力',
    registryGroup: '能力分组',
    registryWrite: '写操作（需审批）',
    registryRead: '只读 / 分析',
    backToWorkspace: '返回智能工作台',
    tabLabel: '对象类型',
    aiPrompts: 'AI 快捷任务',
    entries: '视图入口'
  },
  'en-US': {
    scopeBadge: 'AI-native controlled view',
    caliberTitle: 'Unified caliber (read-only live metrics from the semantic layer)',
    caliberNote:
      'Figures are read live by semantic/metrics from the existing GRC demo database, the 3.0 special-audit ledger and extension demo sources. The AI runtime returns demo seeds; continue detail work via AI quick tasks or the AI-native page.',
    sourceLabel: 'Source',
    noMetric: 'No unified metric is available for this object yet. Use AI or the AI object page.',
    aiAction: 'Send to AI assistant',
    aiPagePrefix: 'AI object page · ',
    aiPageHint: 'AI-native object page (blocks, capabilities, approval trail)',
    statusModel: 'Object status model',
    capabilities: 'Covered capabilities',
    registryTitle: 'Runtime capability registry (read-only)',
    registryLoading: 'Loading capability registry…',
    registryEmpty: 'Capability registry unavailable; use Ctrl+K palette search.',
    registryCount: 'registered capabilities',
    registryGroup: 'Capability group',
    registryWrite: 'Write (approval required)',
    registryRead: 'Read / analyze',
    backToWorkspace: 'Back to workspace',
    tabLabel: 'Object type',
    aiPrompts: 'AI quick tasks',
    entries: 'View entries'
  }
};
const copy = computed(() => COPY[locale.value] ?? COPY['zh-CN']);

const VIEW_META: Record<PrimaryView, { title: Localized; sub: Localized }> = {
  tasks: {
    title: { 'zh-CN': '我的任务', 'en-US': 'My tasks' },
    sub: {
      'zh-CN': '聚合我的待办、待审批、整改跟踪与证据缺口，全部可直接交给 AI 助手推进。',
      'en-US': 'Aggregates my to-dos, approvals, remediation tracking and evidence gaps, ready to drive with AI.'
    }
  },
  objects: {
    title: { 'zh-CN': '对象中心', 'en-US': 'Object center' },
    sub: {
      'zh-CN': '风险、项目、问题、整改、底稿、证据与控制七类审计对象的统一概览、口径与 AI 入口。',
      'en-US': 'Unified overview, caliber and AI entry points for risks, projects, findings, remediation, workpapers, evidence and controls.'
    }
  },
  reports: {
    title: { 'zh-CN': '报告与成果', 'en-US': 'Reports & deliverables' },
    sub: {
      'zh-CN': '审计报告草稿、导出与委员会材料由 AI 生成；报告中心已升级为 AI 原生页面。',
      'en-US': 'AI-drafted audit reports, exports and board packs; the report center is now AI-native.'
    }
  },
  governance: {
    title: { 'zh-CN': '监督与治理', 'en-US': 'Oversight & governance' },
    sub: {
      'zh-CN': '整改督办、审批队列、合规义务与风险分析的统一监督入口，GRC 治理看板已升级为 AI 原生页面。',
      'en-US': 'Unified oversight for remediation, approvals, compliance obligations and risk analysis; the GRC dashboard is AI-native.'
    }
  },
  config: {
    title: { 'zh-CN': '系统配置', 'en-US': 'System configuration' },
    sub: {
      'zh-CN': '能力注册表只读盘点、AI 检索入口与配置/组织主数据 AI 原生页面；配置变更经 AI 建议走审批留痕。',
      'en-US': 'Read-only capability inventory, AI search and AI-native config/org pages; changes go through AI proposals with approval.'
    }
  }
};

/* ---------------- 对象中心 7 个 type tab（口径实时读 semantic/metrics，不写死数字） ---------------- */

interface ObjectTab {
  type: AuditObjectType;
  queryType: string;
  label: Localized;
  aiPageTo: string;
  /** semantic/metrics 指标 key；第一个为主 KPI，其余渲染为子口径 */
  metricKeys: string[];
  /** 主 KPI 本地双语标题（缺省回退指标 label / key） */
  mainLabel?: Localized;
  /** 主 KPI 对多个指标求和（如证据齐备/部分/待提供） */
  sumMain?: boolean;
  aiPrompt: string;
  aiTitle: Localized;
}

const OBJECT_TABS: ObjectTab[] = [
  {
    type: 'risk',
    queryType: 'risk',
    label: { 'zh-CN': '风险', 'en-US': 'Risks' },
    aiPageTo: '/audit/risk/list',
    metricKeys: ['risk.total', 'risk.high', 'risk.mid', 'risk.low'],
    mainLabel: { 'zh-CN': 'GRC 风险库（demo-data.json）', 'en-US': 'GRC risk register (demo-data.json)' },
    aiPrompt: '列出当前风险台账中的全部风险，按等级排序。',
    aiTitle: { 'zh-CN': 'AI 列出风险台账并按等级排序', 'en-US': 'List risk register sorted by level' }
  },
  {
    type: 'project',
    queryType: 'project',
    label: { 'zh-CN': '审计项目', 'en-US': 'Projects' },
    aiPageTo: '/audit/project/list',
    metricKeys: ['project.total', 'project.active', 'project.highRisk'],
    mainLabel: { 'zh-CN': '专项审计项目台账（3.0）', 'en-US': 'Special-audit project ledger (3.0)' },
    // 避开“概览/总览/全局”（global-overview）与“风险”（risk-list 先于 project 规则）触发词
    aiPrompt: '汇总审计项目进度与状态，列出进行中与重点项目。',
    aiTitle: { 'zh-CN': 'AI 汇总项目进度与状态', 'en-US': 'AI project progress overview' }
  },
  {
    type: 'finding',
    queryType: 'finding',
    label: { 'zh-CN': '审计发现', 'en-US': 'Findings' },
    aiPageTo: '/audit/issue/list',
    metricKeys: ['finding.total', 'finding.open', 'finding.closed'],
    mainLabel: { 'zh-CN': '专项审计问题台账（3.0）', 'en-US': 'Special-audit finding ledger (3.0)' },
    aiPrompt: '列出审计发现问题台账，按严重程度排序。',
    aiTitle: { 'zh-CN': 'AI 列出问题台账并排序', 'en-US': 'List findings sorted by severity' }
  },
  {
    type: 'remediation',
    queryType: 'remediation',
    label: { 'zh-CN': '整改任务', 'en-US': 'Remediation' },
    aiPageTo: '/audit/remediation/dashboard',
    metricKeys: ['remediation.total', 'remediation.open'],
    mainLabel: { 'zh-CN': '缺陷整改动作台账（deficiencyActions）', 'en-US': 'Deficiency remediation actions' },
    aiPrompt: '查询整改清单与闭环状态，汇总督办进展。',
    aiTitle: { 'zh-CN': 'AI 查询整改清单与督办进展', 'en-US': 'AI remediation list & oversight' }
  },
  {
    type: 'workpaper',
    queryType: 'workpaper',
    label: { 'zh-CN': '审计底稿', 'en-US': 'Workpapers' },
    aiPageTo: '/audit/workpaper/library',
    metricKeys: ['workpaper.total', 'workpaper.reviewed'],
    mainLabel: { 'zh-CN': '审计底稿种子基线（workpaper-ext）', 'en-US': 'Workpaper seed baseline (workpaper-ext)' },
    aiPrompt: '查询审计底稿台账清单。',
    aiTitle: { 'zh-CN': 'AI 查询底稿台账', 'en-US': 'AI workpaper ledger query' }
  },
  {
    type: 'evidence',
    queryType: 'evidence',
    label: { 'zh-CN': '审计证据', 'en-US': 'Evidence' },
    aiPageTo: '/audit/evidence/list',
    metricKeys: ['evidence.ready', 'evidence.partial', 'evidence.missing'],
    sumMain: true,
    mainLabel: { 'zh-CN': 'PBC 资料请求（齐备 / 部分 / 待提供）', 'en-US': 'PBC requests (ready / partial / missing)' },
    aiPrompt: '列出审计证据核验清单。',
    aiTitle: { 'zh-CN': 'AI 生成证据核验清单', 'en-US': 'AI evidence checklist' }
  },
  {
    type: 'control',
    queryType: 'control',
    label: { 'zh-CN': '控制与 RCM', 'en-US': 'Controls & RCM' },
    aiPageTo: '/audit/control/list',
    metricKeys: ['control.total', 'control.effective', 'control.exception'],
    mainLabel: { 'zh-CN': 'GRC 控制库（demo-data.json）', 'en-US': 'GRC control library (demo-data.json)' },
    aiPrompt: '列出内部控制点清单。',
    aiTitle: { 'zh-CN': 'AI 列出内部控制点', 'en-US': 'AI list internal controls' }
  }
];

const activeTab = computed<ObjectTab>(() => {
  const key = String(props.objectType ?? 'risk');
  return OBJECT_TABS.find(tab => tab.queryType === key) ?? OBJECT_TABS[0];
});

/* ---------------- 指标实时读取（semantic/metrics，禁止写死数字） ---------------- */

const caliberMetrics = computed<SemanticMetric[]>(() =>
  activeTab.value.metricKeys.map(key => getMetric(key)).filter((m): m is SemanticMetric => Boolean(m))
);
const mainMetric = computed<SemanticMetric | undefined>(() => caliberMetrics.value[0]);
const subMetrics = computed<SemanticMetric[]>(() => caliberMetrics.value.slice(1));
const mainValue = computed<number | string | null>(() => {
  if (!caliberMetrics.value.length) return null;
  if (activeTab.value.sumMain) {
    return caliberMetrics.value.reduce((sum, m) => sum + (typeof m.value === 'number' ? m.value : 0), 0);
  }
  return mainMetric.value?.value ?? null;
});

function hasCjk(text: string): boolean {
  return /[一-鿿]/.test(text);
}
/** 指标名：中文环境用语义层 label；EN 环境语义层仅中文时回退英文 key，避免中文 UI 节点 */
function metricText(metric: SemanticMetric): string {
  return locale.value === 'en-US' && hasCjk(metric.label) ? metric.key : metric.label;
}
function metricUnit(metric: SemanticMetric): string {
  // 中文单位（个/条/项…）在 EN 模式下隐藏，数字本身与 key 已足够
  return locale.value === 'en-US' && hasCjk(metric.unit) ? '' : metric.unit;
}

const OBJECT_DESC_EN: Record<string, string> = {
  risk: 'Risk dimension, inherent/residual score, level, owner and status.',
  project: 'Audit project: audited entity, leader, period, status, progress and amount.',
  finding: 'Audit finding: classification, severity, amount, status and remediation deadline.',
  remediation: 'Remediation item: finding, owner, deadline, status and acceptance.',
  workpaper: 'Audit workpaper: index, review status, version and attachments.',
  evidence: 'Audit evidence: type, source, status and linked object.',
  control: 'Internal control: execution method, effectiveness and RCM mapping.'
};
function capName(cap: CapabilityOption): string {
  if (locale.value === 'en-US' && hasCjk(cap.title)) return cap.id;
  return cap.title || cap.id;
}
function groupTitle(group: { type?: string }, index: number): string {
  const type = group.type ?? '';
  if (locale.value === 'en-US' && (!type || hasCjk(type))) return `${copy.value.registryGroup} ${index + 1}`;
  return type || `${copy.value.registryGroup} ${index + 1}`;
}

function switchTab(type: string): void {
  if (type === activeTab.value.queryType) return;
  router.replace({ path: '/audit/workspace', query: { view: 'objects', type } }).catch(() => undefined);
}

function openAiPage(to: string, query?: Record<string, string>): void {
  router.push({ path: to, query }).catch(() => undefined);
}

/* ---------------- 任务/报告/治理/配置 视图车道 ---------------- */

interface Lane {
  id: string;
  title: Localized;
  desc: Localized;
  prompt?: string;
  capabilityId?: string;
  aiPage?: { to: string; label: Localized; query?: Record<string, string> };
  metric?: { value: string; label: Localized; sub?: Localized };
}

const LANES: Record<Exclude<PrimaryView, 'objects'>, Lane[]> = {
  tasks: [
    {
      id: 'task-mine',
      title: { 'zh-CN': '我的任务 / 待办', 'en-US': 'My tasks & to-dos' },
      desc: { 'zh-CN': '聚合当前用户的审计任务、工时待办与交办事项，AI 可直接列出并跟进。', 'en-US': 'Audit tasks, timesheet to-dos and assignments for the current user.' },
      prompt: '查询我的审计任务与待办。',
      capabilityId: 'audit.task.my',
      aiPage: { to: '/audit/timesheet/my', label: { 'zh-CN': 'AI 页面 · 工时与待办', 'en-US': 'AI page · timesheet & to-dos' } }
    },
    {
      id: 'task-approval',
      title: { 'zh-CN': '审批队列', 'en-US': 'Approval queue' },
      desc: { 'zh-CN': '待确认/待审批的整改与写操作提案，审批动作在工作台卡片内完成并留痕。', 'en-US': 'Pending remediation and write proposals; approve inside workspace cards with audit trail.' },
      prompt: '查询待审批单和审批记录。',
      capabilityId: 'audit.approval.list',
      aiPage: { to: '/workflow/workflow/approval', label: { 'zh-CN': 'AI 页面 · 流程审批', 'en-US': 'AI page · workflow approvals' } }
    },
    {
      id: 'task-remediation',
      title: { 'zh-CN': '整改跟踪', 'en-US': 'Remediation tracking' },
      desc: { 'zh-CN': '未闭环整改清单、逾期与验收状态；只读查询不会发起写操作。', 'en-US': 'Open remediation list, overdue and acceptance status; read-only query performs no writes.' },
      prompt: '查询整改清单与闭环状态，汇总督办进展。',
      capabilityId: 'audit.remediation.list',
      aiPage: { to: '/audit/remediation/dashboard', label: { 'zh-CN': 'AI 页面 · 整改看板', 'en-US': 'AI page · remediation dashboard' } }
    },
    {
      id: 'task-evidence',
      title: { 'zh-CN': '证据缺口', 'en-US': 'Evidence gaps' },
      desc: { 'zh-CN': '识别缺失/不足证据并给出补证建议，可打开证据库 AI 页面继续处理。', 'en-US': 'Identify missing/insufficient evidence with supplementation advice; continue in the evidence AI page.' },
      prompt: '识别证据缺口与补证建议。',
      capabilityId: 'audit.evidence.gap',
      aiPage: { to: '/audit/evidence/list', label: { 'zh-CN': 'AI 页面 · 证据库', 'en-US': 'AI page · evidence library' } }
    }
  ],
  reports: [
    {
      id: 'report-draft',
      title: { 'zh-CN': 'AI 审计报告草稿', 'en-US': 'AI audit report draft' },
      desc: { 'zh-CN': '基于当前审计发现、整改与风险结果生成报告草稿，可在对话中继续修订。', 'en-US': 'Draft a report from current findings, remediation and risks; refine in conversation.' },
      prompt: '基于当前审计发现与整改情况，生成一份审计报告草稿。',
      capabilityId: 'audit.report.draft'
    },
    {
      id: 'report-export',
      title: { 'zh-CN': '报告导出 Word', 'en-US': 'Export report to Word' },
      desc: { 'zh-CN': '将报告内容按 WORD 格式导出可分发文件（由报告能力执行）。', 'en-US': 'Export report content as a distributable WORD file via the report capability.' },
      prompt: '导出审计报告 Word 文件。',
      capabilityId: 'audit.report.export'
    },
    {
      id: 'report-board',
      title: { 'zh-CN': '审计委员会材料', 'en-US': 'Audit committee pack' },
      desc: { 'zh-CN': '汇总本期审计成果、重大问题、整改进展与下一步计划，形成委员会汇报素材。', 'en-US': 'Consolidate period results, major findings, remediation progress and next steps for the board.' },
      prompt: '整理审计委员会工作报告素材：本期审计成果、重大问题、整改与下一步计划。',
      capabilityId: 'audit.report.draft'
    },
    {
      id: 'report-center',
      title: { 'zh-CN': '报告中心（AI 原生）', 'en-US': 'Report center (AI-native)' },
      desc: { 'zh-CN': '报告模板、报告台账与归档的 AI 原生页面，支持 AI 解读、草稿与导出。', 'en-US': 'AI-native report templates, ledger and archive with AI brief, drafting and export.' },
      aiPage: { to: '/audit/report-center', label: { 'zh-CN': 'AI 页面 · 报告中心', 'en-US': 'AI page · report center' } }
    }
  ],
  governance: [
    {
      id: 'gov-remediation',
      title: { 'zh-CN': '整改督办', 'en-US': 'Remediation oversight' },
      desc: { 'zh-CN': '按闭环状态与逾期情况汇总督办进展；需要发起整改时走 S5 审批写链。', 'en-US': 'Oversight by closure status and overdue items; initiating remediation uses the approved S5 write flow.' },
      prompt: '查询整改清单与闭环状态，汇总督办进展。',
      capabilityId: 'audit.remediation.list',
      aiPage: { to: '/audit/remediation/dashboard', label: { 'zh-CN': 'AI 页面 · 整改看板', 'en-US': 'AI page · remediation dashboard' } }
    },
    {
      id: 'gov-approval',
      title: { 'zh-CN': '审批监督', 'en-US': 'Approval supervision' },
      desc: { 'zh-CN': '查看审批队列、审批记录与写操作留痕，监督提案确认/批准/拒绝全过程。', 'en-US': 'Review approval queue, records and write audit trail across confirm/approve/reject.' },
      prompt: '查询待审批单和审批记录。',
      capabilityId: 'audit.approval.list',
      aiPage: { to: '/workflow/workflow/approval', label: { 'zh-CN': 'AI 页面 · 流程审批', 'en-US': 'AI page · workflow approvals' } }
    },
    {
      id: 'gov-compliance',
      title: { 'zh-CN': '合规义务', 'en-US': 'Compliance obligations' },
      desc: { 'zh-CN': '合规义务库落实情况、责任部门与到期提醒，附法规依据检索。', 'en-US': 'Obligation fulfillment, owners and due reminders, with regulation search.' },
      prompt: '列出当前合规义务库中未落实的义务、责任部门和到期情况。',
      capabilityId: 'audit.compliance.obligation.list',
      aiPage: { to: '/audit/compliance/obligation', label: { 'zh-CN': 'AI 页面 · 合规义务', 'en-US': 'AI page · obligations' } }
    },
    {
      id: 'gov-risk',
      title: { 'zh-CN': '风险分析', 'en-US': 'Risk analysis' },
      desc: { 'zh-CN': '风险分布、等级趋势与热力分析，支撑治理层风险研判。', 'en-US': 'Risk distribution, level trends and heatmap analysis for governance review.' },
      prompt: '分析风险分布、等级与趋势。',
      capabilityId: 'audit.risk.analyze',
      aiPage: { to: '/audit/dashboard', query: { tab: 'grc' }, label: { 'zh-CN': 'AI 页面 · GRC 治理看板', 'en-US': 'AI page · GRC dashboard' } }
    }
  ],
  config: [
    {
      id: 'cfg-search',
      title: { 'zh-CN': '检索能力与审计对象', 'en-US': 'Search capabilities & objects' },
      desc: { 'zh-CN': '按关键词检索已注册审计能力与对象目录，结果可直接发起 AI 任务。', 'en-US': 'Search registered capabilities and the object catalog by keyword; launch AI tasks from results.' },
      prompt: '搜索审计能力目录与审计对象。',
      capabilityId: 'audit.object.search'
    },
    {
      id: 'cfg-scope',
      title: { 'zh-CN': '审计范围与视角配置', 'en-US': 'Audit scope & perspectives' },
      desc: { 'zh-CN': '审计范围、项目隔离、角色视角与外部账号的 AI 原生配置页。', 'en-US': 'AI-native configuration for audit scope, project isolation, role perspectives and external accounts.' },
      aiPage: { to: '/audit/config/scope', label: { 'zh-CN': 'AI 页面 · 配置范围', 'en-US': 'AI page · config scope' } }
    },
    {
      id: 'cfg-org',
      title: { 'zh-CN': '组织主数据', 'en-US': 'Organization master data' },
      desc: { 'zh-CN': 'GRC 组织架构与责任部门的 AI 原生页面。', 'en-US': 'AI-native page for GRC organization structure and responsible-department master data.' },
      aiPage: { to: '/audit/grc/org', label: { 'zh-CN': 'AI 页面 · GRC 组织', 'en-US': 'AI page · GRC org' } }
    },
    {
      id: 'cfg-risk',
      title: { 'zh-CN': '风险库配置', 'en-US': 'Risk register config' },
      desc: { 'zh-CN': '风险分类、等级与评估规则的 AI 原生配置页。', 'en-US': 'AI-native configuration for risk categories, levels and assessment rules.' },
      aiPage: { to: '/audit/risk/list', label: { 'zh-CN': 'AI 页面 · 风险库', 'en-US': 'AI page · risk register' } }
    }
  ]
};

const lanes = computed<Lane[]>(() => (props.view === 'objects' ? [] : LANES[props.view]));

/* ---------------- 配置视图：实时能力注册表 ---------------- */

const capabilities = ref<CapabilityOption[]>([]);
const registryLoading = ref(false);

async function loadCapabilities(): Promise<void> {
  registryLoading.value = true;
  try {
    capabilities.value = await listRuntimeCapabilities();
  } finally {
    registryLoading.value = false;
  }
}
onMounted(loadCapabilities);

const capabilityGroups = computed(() => {
  const map = new Map<string, CapabilityOption[]>();
  for (const cap of capabilities.value) {
    const key = cap.type || 'other';
    if (!map.has(key)) map.set(key, []);
    map.get(key)?.push(cap);
  }
  return Array.from(map.entries()).map(([type, items]) => ({ type, items }));
});

const activeObjectDef = computed(() => AUDIT_OBJECT_DEFS[activeTab.value.type]);

function objectDesc(type: string): string {
  if (locale.value === 'en-US') return OBJECT_DESC_EN[type] ?? activeObjectDef.value.description;
  return activeObjectDef.value.description;
}

function onSend(prompt?: string): void {
  if (prompt) emit('run-prompt', prompt);
}

function backToWorkspace(): void {
  router.push('/audit/workspace').catch(() => undefined);
}
</script>

<template>
  <section class="pv-view" :data-view="view" data-testid="workspace-primary-view">
    <header class="pv-view__head">
      <div class="pv-view__title-wrap">
        <span class="pv-view__badge">{{ copy.scopeBadge }}</span>
        <h2 class="pv-view__title">{{ tr(VIEW_META[view].title) }}</h2>
        <p class="pv-view__sub">{{ tr(VIEW_META[view].sub) }}</p>
      </div>
      <button type="button" class="pv-view__back" data-testid="primary-view-back" @click="backToWorkspace">
        {{ copy.backToWorkspace }}
      </button>
    </header>

    <!-- ============ 对象中心：tab + 口径 + 状态/能力 + AI 对象页入口 ============ -->
    <template v-if="view === 'objects'">
      <div class="pv-tabs" role="tablist" :aria-label="copy.tabLabel" data-testid="objects-tabs">
        <button
          v-for="tab in OBJECT_TABS"
          :key="tab.queryType"
          type="button"
          role="tab"
          class="pv-tab"
          :class="{ active: tab.queryType === activeTab.queryType }"
          :aria-selected="tab.queryType === activeTab.queryType"
          :data-type="tab.queryType"
          @click="switchTab(tab.queryType)"
        >
          {{ tr(tab.label) }}
        </button>
      </div>

      <div class="pv-kpi-grid">
        <div class="pv-kpi" data-testid="object-caliber">
          <template v-if="mainValue !== null && mainMetric">
            <div class="pv-kpi__value">
              {{ mainValue }}<span class="pv-kpi__unit">{{ metricUnit(mainMetric) }}</span>
            </div>
            <div class="pv-kpi__label">
              {{ activeTab.mainLabel ? tr(activeTab.mainLabel) : metricText(mainMetric) }}
            </div>
            <div class="pv-kpi__sub pv-kpi__sub--metrics">
              <span v-for="metric in subMetrics" :key="metric.key" class="pv-metric-chip">
                {{ metricText(metric) }}：{{ metric.value }}{{ metricUnit(metric) }}
              </span>
            </div>
          </template>
          <div v-else class="pv-kpi__sub">{{ copy.noMetric }}</div>
        </div>
        <div class="pv-kpi pv-kpi--meta">
          <div class="pv-kpi__label">{{ copy.statusModel }}</div>
          <div class="pv-chips">
            <span v-for="status in activeObjectDef.statuses" :key="status" class="pv-chip">{{ status }}</span>
          </div>
          <div class="pv-kpi__sub">{{ objectDesc(activeTab.type) }}</div>
        </div>
        <div class="pv-kpi pv-kpi--meta">
          <div class="pv-kpi__label">{{ copy.capabilities }}</div>
          <div class="pv-chips">
            <span v-for="cap in activeObjectDef.capabilities" :key="cap" class="pv-chip pv-chip--cap">{{ cap }}</span>
          </div>
        </div>
      </div>

      <p class="pv-caliber-note">
        {{ copy.caliberTitle }}：{{ copy.caliberNote }}
        <template v-if="mainMetric">
          <br />{{ copy.sourceLabel }}：{{ locale === 'en-US' ? mainMetric.sourceRefs[0]?.route || mainMetric.key : mainMetric.source }}
        </template>
      </p>

      <div class="pv-lane-grid">
        <article class="pv-lane pv-lane--ai" data-testid="object-ai-card">
          <h3 class="pv-lane__title">{{ tr(activeTab.aiTitle) }}</h3>
          <p class="pv-lane__desc">
            {{ tr(activeTab.label) }} · {{ activeTab.mainLabel ? tr(activeTab.mainLabel) : mainMetric ? metricText(mainMetric) : '' }}
          </p>
          <button type="button" class="pv-btn pv-btn--primary" data-testid="object-ai-run" @click="onSend(activeTab.aiPrompt)">
            {{ copy.aiAction }}
          </button>
        </article>
        <article class="pv-lane pv-lane--ai-page">
          <h3 class="pv-lane__title">{{ copy.aiPagePrefix }}{{ tr(activeTab.label) }}</h3>
          <p class="pv-lane__desc">{{ copy.aiPageHint }}：{{ activeTab.aiPageTo }}</p>
          <button type="button" class="pv-btn" data-testid="object-ai-page-open" @click="openAiPage(activeTab.aiPageTo)">
            {{ copy.aiPagePrefix }}{{ tr(activeTab.label) }}
          </button>
        </article>
      </div>
    </template>

    <!-- ============ 任务 / 报告 / 治理 / 配置：车道卡 ============ -->
    <template v-else>
      <div class="pv-lane-grid">
        <article v-for="lane in lanes" :key="lane.id" class="pv-lane" :data-lane="lane.id">
          <h3 class="pv-lane__title">{{ tr(lane.title) }}</h3>
          <p class="pv-lane__desc">{{ tr(lane.desc) }}</p>
          <div v-if="lane.capabilityId" class="pv-lane__cap">{{ lane.capabilityId }}</div>
          <div class="pv-lane__actions">
            <button
              v-if="lane.prompt"
              type="button"
              class="pv-btn pv-btn--primary"
              :data-testid="`lane-ai-${lane.id}`"
              @click="onSend(lane.prompt)"
            >
              {{ copy.aiAction }}
            </button>
            <button
              v-if="lane.aiPage"
              type="button"
              class="pv-btn"
              :data-testid="`lane-ai-page-${lane.id}`"
              @click="openAiPage(lane.aiPage?.to ?? '', lane.aiPage?.query)"
            >
              {{ tr(lane.aiPage.label) }}
            </button>
          </div>
        </article>
      </div>

      <!-- 配置视图：实时能力注册表 -->
      <section v-if="view === 'config'" class="pv-registry" data-testid="config-registry">
        <div class="pv-registry__head">
          <h3>{{ copy.registryTitle }}</h3>
          <span v-if="!registryLoading" class="pv-registry__count">{{ capabilities.length }} {{ copy.registryCount }}</span>
        </div>
        <div v-if="registryLoading" class="pv-registry__state">{{ copy.registryLoading }}</div>
        <div v-else-if="capabilities.length === 0" class="pv-registry__state">{{ copy.registryEmpty }}</div>
        <div v-else class="pv-registry__body">
          <div v-for="(group, groupIndex) in capabilityGroups" :key="group.type || groupIndex" class="pv-registry__group">
            <div class="pv-registry__group-title">{{ groupTitle(group, groupIndex) }}（{{ group.items.length }}）</div>
            <ul class="pv-registry__list">
              <li v-for="cap in group.items" :key="cap.id" class="pv-registry__item">
                <span class="pv-registry__id">{{ cap.id }}</span>
                <span class="pv-registry__name">{{ capName(cap) }}</span>
                <span class="pv-chip" :class="cap.write ? 'pv-chip--write' : 'pv-chip--read'">
                  {{ cap.write ? copy.registryWrite : copy.registryRead }}
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </template>
  </section>
</template>

<style scoped>
.pv-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 2px 16px;
  min-width: 0;
}
.pv-view__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.pv-view__title-wrap {
  min-width: 0;
}
.pv-view__badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-size: 11px;
  font-weight: 600;
  margin-bottom: 6px;
}
.pv-view__title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--pv-text);
}
.pv-view__sub {
  margin: 6px 0 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--pv-text-2);
  max-width: 760px;
}
.pv-view__back {
  flex: 0 0 auto;
  height: 30px;
  padding: 0 12px;
  border-radius: var(--pv-radius-sm);
  border: 1px solid var(--pv-border);
  background: var(--pv-surface);
  color: var(--pv-text-2);
  font-size: 12px;
  cursor: pointer;
}
.pv-view__back:hover {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.pv-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.pv-tab {
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--pv-border);
  background: var(--pv-surface);
  color: var(--pv-text-2);
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.pv-tab:hover {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.pv-tab.active {
  background: var(--pv-primary);
  border-color: var(--pv-primary);
  color: #fff;
  font-weight: 600;
}
.pv-kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 10px;
}
.pv-kpi {
  min-width: 0;
  padding: 14px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
}
.pv-kpi__value {
  font-size: 28px;
  font-weight: 700;
  line-height: 1.15;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.pv-kpi__unit {
  margin-left: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--pv-muted);
}
.pv-kpi__label {
  margin-top: 4px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pv-text);
}
.pv-kpi__sub {
  margin-top: 6px;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--pv-muted);
}
.pv-kpi__sub--metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
}
.pv-metric-chip {
  white-space: nowrap;
}
.pv-kpi--meta .pv-kpi__label {
  margin-top: 0;
}
.pv-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 8px 0;
}
.pv-chip {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--pv-fill);
  color: var(--pv-text-2);
  font-size: 11px;
  line-height: 1.6;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pv-chip--cap {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10.5px;
}
.pv-chip--write {
  background: color-mix(in srgb, var(--pv-warning) 14%, transparent);
  color: var(--pv-warning);
}
.pv-chip--read {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
}
.pv-caliber-note {
  margin: 0;
  padding: 8px 12px;
  border-left: 3px solid var(--pv-info);
  border-radius: 0 var(--pv-radius-sm) var(--pv-radius-sm) 0;
  background: var(--pv-fill);
  font-size: 11.5px;
  line-height: 1.65;
  color: var(--pv-text-2);
}
.pv-lane-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
}
.pv-lane {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 14px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
}
.pv-lane--ai {
  border-color: color-mix(in srgb, var(--pv-primary) 35%, var(--pv-border-soft));
  background:
    linear-gradient(180deg, var(--pv-primary-softer, transparent), transparent 120px),
    var(--pv-surface);
}
.pv-lane__title {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--pv-text);
}
.pv-lane__desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
  flex: 1;
}
.pv-lane__cap {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10.5px;
  color: var(--pv-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pv-lane__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.pv-btn {
  height: 30px;
  padding: 0 12px;
  border-radius: var(--pv-radius-sm);
  border: 1px solid var(--pv-border);
  background: var(--pv-fill);
  color: var(--pv-text-2);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.pv-btn:hover {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.pv-btn--primary {
  border-color: var(--pv-primary);
  background: var(--pv-primary);
  color: #fff;
  font-weight: 600;
}
.pv-btn--primary:hover {
  filter: brightness(1.05);
  color: #fff;
}
.pv-registry {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
  padding: 14px 16px;
}
.pv-registry__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}
.pv-registry__head h3 {
  margin: 0;
  font-size: 13.5px;
  color: var(--pv-text);
}
.pv-registry__count {
  font-size: 11.5px;
  color: var(--pv-muted);
}
.pv-registry__state {
  padding: 12px;
  font-size: 12px;
  color: var(--pv-muted);
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.pv-registry__body {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
  max-height: 320px;
  overflow-y: auto;
  padding-right: 4px;
}
.pv-registry__group-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 6px;
}
.pv-registry__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pv-registry__item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  font-size: 11.5px;
  min-width: 0;
}
.pv-registry__id {
  flex: 0 0 auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10.5px;
  color: var(--pv-primary);
}
.pv-registry__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--pv-text-2);
}
@media (max-width: 768px) {
  .pv-kpi-grid,
  .pv-lane-grid {
    grid-template-columns: 1fr;
  }
  .pv-view__head {
    flex-direction: column;
  }
  .pv-view__back {
    align-self: flex-start;
  }
}
</style>
