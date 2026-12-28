/**
 * 20261228 任务 D：AiNativeRoutePage 纯工具/文案壳（§3.4）。
 *
 * 边界：
 * - 只依赖 A 交付的冻结描述器类型（./route-pages）、blocks 事件类型与 vue-router 类型；
 * - 不依赖 Vue 组件、不 import 业务 demo store、不访问 DOM；
 * - 描述器解析异常时返回安全默认描述器，保证路由页不白屏（A 模块正常时以 A 为准）。
 */
import type { Router } from 'vue-router';
import type { LocationQuery } from 'vue-router';
import type { AuditBlockAction, BlockEmitPayload } from '../blocks/types';
import { resolveRoutePage } from './route-pages';
import type { RoutePageDescriptor, RoutePageDomain, RoutePageQuickPrompt } from './route-pages';

export type AiPageLocale = 'zh-CN' | 'en-US';

export interface AiPageCopy {
  backWorkspace: string;
  aiNativeBadge: string;
  domainLabel: string;
  inputPlaceholder: string;
  followupPlaceholder: string;
  send: string;
  cancel: string;
  retry: string;
  stageUnderstand: string;
  stagePlan: string;
  stageCall: string;
  stageGenerate: string;
  statusIdle: string;
  statusPlanning: string;
  statusCalling: string;
  statusStreaming: string;
  statusAwaitingConfirm: string;
  statusAwaitingApproval: string;
  statusExecuting: string;
  statusCompleted: string;
  statusFailed: string;
  statusCancelled: string;
  errorTitle: string;
  initErrorFallback: string;
  pending: string;
  blocksEmpty: string;
  exportRecorded: string;
  actionRouteMissing: string;
  actionCapabilityUnregistered: string;
  actionUnknown: string;
  rejectReason: string;
  domainLabels: Record<RoutePageDomain, string>;
  quickLabels: Record<RoutePageQuickPrompt['id'], string>;
}

export const PAGE_COPY: Record<AiPageLocale, AiPageCopy> = {
  'zh-CN': {
    backWorkspace: '返回工作台',
    aiNativeBadge: 'AI 原生',
    domainLabel: '业务域',
    inputPlaceholder: '向 AI 提问本页数据、风险或整改建议，Enter 发送',
    followupPlaceholder: '继续追问本页（Enter 发送，Shift+Enter 换行）',
    send: '发送',
    cancel: '取消运行',
    retry: '失败重试',
    stageUnderstand: '理解',
    stagePlan: '计划',
    stageCall: '调用能力',
    stageGenerate: '生成结果',
    statusIdle: '待运行',
    statusPlanning: '理解与计划中…',
    statusCalling: '调用审计能力中…',
    statusStreaming: '生成结果中…',
    statusAwaitingConfirm: '待确认',
    statusAwaitingApproval: '待审批',
    statusExecuting: '执行写操作中…',
    statusCompleted: '已完成',
    statusFailed: '运行失败',
    statusCancelled: '已取消',
    errorTitle: 'AI 运行异常',
    initErrorFallback: 'AI 运行时初始化失败，请稍后重试。',
    pending: '正在生成 AI 原生块…',
    blocksEmpty: '本次运行未返回内容块，可换个问法继续追问。',
    exportRecorded: '已导出 / 已记录',
    actionRouteMissing: '目标路由不存在或不可访问：{route}',
    actionCapabilityUnregistered: '能力未注册，已阻止执行：{id}',
    actionUnknown: '该动作暂不支持，请使用输入框继续追问。',
    rejectReason: '用户在 AI 原生路由页拒绝该操作',
    domainLabels: {
      risk: '风险',
      control: '控制',
      audit: '审计',
      remediation: '整改',
      special: '专项',
      compliance: '合规',
      oversight: '监督',
      intelligence: '情报',
      system: '系统',
      report: '报告'
    },
    quickLabels: {
      brief: 'AI 解读本页',
      analyze: 'AI 分析本页',
      draft: 'AI 生成草稿',
      write: '发起整改任务'
    }
  },
  'en-US': {
    backWorkspace: 'Back to workspace',
    aiNativeBadge: 'AI Native',
    domainLabel: 'Domain',
    inputPlaceholder: 'Ask AI about this page, risks or remediation. Press Enter to send',
    followupPlaceholder: 'Follow-up question (Enter to send, Shift+Enter for newline)',
    send: 'Send',
    cancel: 'Cancel run',
    retry: 'Retry',
    stageUnderstand: 'Understand',
    stagePlan: 'Plan',
    stageCall: 'Call capability',
    stageGenerate: 'Generate',
    statusIdle: 'Idle',
    statusPlanning: 'Planning…',
    statusCalling: 'Calling capability…',
    statusStreaming: 'Generating…',
    statusAwaitingConfirm: 'Awaiting confirm',
    statusAwaitingApproval: 'Awaiting approval',
    statusExecuting: 'Executing…',
    statusCompleted: 'Completed',
    statusFailed: 'Run failed',
    statusCancelled: 'Cancelled',
    errorTitle: 'AI run error',
    initErrorFallback: 'Failed to initialize the AI runtime. Please retry.',
    pending: 'Generating AI-native blocks…',
    blocksEmpty: 'No blocks were returned. Try another question.',
    exportRecorded: 'Exported / recorded',
    actionRouteMissing: 'Route does not exist or is inaccessible: {route}',
    actionCapabilityUnregistered: 'Capability is not registered; execution blocked: {id}',
    actionUnknown: 'This action is not supported yet. Please ask in the input box.',
    rejectReason: 'Rejected by user on the AI-native route page',
    domainLabels: {
      risk: 'Risk',
      control: 'Control',
      audit: 'Audit',
      remediation: 'Remediation',
      special: 'Special audit',
      compliance: 'Compliance',
      oversight: 'Oversight',
      intelligence: 'Intelligence',
      system: 'System',
      report: 'Report'
    },
    quickLabels: {
      brief: 'AI Brief',
      analyze: 'AI Analysis',
      draft: 'AI Draft',
      write: 'Create Remediation Task'
    }
  }
};

/** 去掉 /audit 前缀与 query/hash，得到 A 描述器使用的不含前缀路径。 */
export function stripAuditPrefix(rawPath: string): string {
  let path = String(rawPath || '').split('?')[0].split('#')[0];
  if (path === '/audit') {
    path = '';
  } else if (path.startsWith('/audit/')) {
    path = path.slice('/audit/'.length);
  } else if (path.startsWith('audit/')) {
    path = path.slice('audit/'.length);
  }
  return path.replace(/^\/+/, '');
}

/** 归一化为以 /audit/ 开头的完整实际路径（供 prompt 与 data-page-path 使用）。 */
export function normalizeAuditFullPath(rawPath: string): string {
  const path = String(rawPath || '').split('?')[0].split('#')[0];
  if (!path || path === '/audit') return '/audit/dashboard';
  if (path.startsWith('/audit/')) return path;
  if (path.startsWith('/')) return `/audit${path}`;
  return `/audit/${path}`;
}

/** vue-router query（string | string[] | null）归一化为字符串字典。 */
export function queryToRecord(query: LocationQuery | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!query) return result;
  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) {
      if (value.length > 0 && value[0] != null) result[key] = String(value[0]);
    } else if (value != null) {
      result[key] = String(value);
    }
  }
  return result;
}

function buildFallbackDescriptor(stripped: string, fullPath: string, query: Record<string, string>): RoutePageDescriptor {
  const quickPrompts: RoutePageQuickPrompt[] = [
    { id: 'brief', label: 'AI 解读本页', prompt: `【本页解读】${fullPath}` },
    { id: 'analyze', label: 'AI 分析本页', prompt: `【本页分析】${fullPath}` },
    { id: 'draft', label: 'AI 生成草稿', prompt: `【本页草稿】${fullPath}` },
    { id: 'write', label: '发起整改任务', prompt: '给未闭环高风险问题生成整改建议并发起整改任务' }
  ];
  return {
    path: stripped,
    routePath: stripped,
    fullPath,
    title: stripped || '/audit',
    group: '',
    category: '',
    domain: 'system',
    metrics: [],
    capabilities: [],
    quickPrompts,
    params: {},
    query
  };
}

/**
 * 解析页面描述器（A 交付 resolveRoutePage）。
 * A 模块缺失/抛错/返回畸形时使用安全默认描述器，保证页面仍可渲染与自动运行。
 */
export function resolvePageDescriptor(rawPath: string, query: Record<string, string>): RoutePageDescriptor {
  const stripped = stripAuditPrefix(rawPath);
  const fullPath = normalizeAuditFullPath(rawPath);
  try {
    const descriptor = resolveRoutePage(stripped, query);
    if (!descriptor || typeof descriptor.fullPath !== 'string' || typeof descriptor.title !== 'string') {
      return buildFallbackDescriptor(stripped, fullPath, query);
    }
    return descriptor;
  } catch {
    return buildFallbackDescriptor(stripped, fullPath, query);
  }
}

/** ROUTE 动作必须命中真实路由；audit_not_found 兜底不计为真实页面。 */
export function isRealAuditRoute(router: Router, route: string): boolean {
  try {
    const resolved = router.resolve(route);
    if (!resolved.matched.length) return false;
    const last = resolved.matched[resolved.matched.length - 1];
    return last?.name !== 'audit_not_found';
  } catch {
    return false;
  }
}

/** ASK 动作取词优先级：action.prompt → payload.prompt → action.params.prompt。 */
export function resolveAskPrompt(
  payload: BlockEmitPayload,
  action?: AuditBlockAction
): string | undefined {
  const target = action ?? payload.action;
  const paramsPrompt =
    target && typeof target.params?.prompt === 'string' ? target.params.prompt : undefined;
  return target?.prompt ?? payload.prompt ?? paramsPrompt;
}

export function quickPromptLabel(q: RoutePageQuickPrompt, locale: AiPageLocale): string {
  return PAGE_COPY[locale].quickLabels[q.id] ?? q.label;
}
