/**
 * 20261226-chenweihua：内控审计 AI 页面上下文与工具清单。
 *
 * 审计子系统所有页面共用同一份上下文协议：路由、菜单相对路径、数据源（demo/backend）、
 * 当前页面后台实时数据快照（actualData，仅后台态有值）与审计 P0 工具清单提示。
 * 全局悬浮助手与 Audit Copilot 抽屉都通过 buildAuditPageContext 组装 pageContext，
 * 后端 workai 能力执行器据此识别内控审计领域并按工具查询真实数据。
 */
import { auditDataVersion, getAuditPageSnapshots } from './page-data';

/** 与后端 AuditCopilotCapabilities 对齐：10 个只读 + 4 个审批写工具 */
export const AUDIT_AI_TOOL_CODES = [
  'audit.dashboard.overview',
  'audit.risk.query',
  'audit.risk.detail',
  'audit.risk.heatmap',
  'audit.control.query',
  'audit.rcm.coverage',
  'audit.test.query',
  'audit.csa.query',
  'audit.deficiency.query',
  'audit.sod.conflict.query',
  'audit.risk.assess',
  'audit.risk.status.change',
  'audit.deficiency.action.verify',
  'audit.deficiency.close'
] as const;

export interface AuditPageContextInput {
  routePath: string;
  title: string;
  demoMode: boolean;
  backendReady: boolean;
  navPath?: string;
  extra?: Record<string, unknown>;
}

export function auditNavPathOf(routePath: string): string {
  const p = (routePath || '').trim();
  if (p === '/audit' || p === '/audit/') return '';
  return p.replace(/^\/audit\/?/, '').replace(/\/+$/, '');
}

/** 当前审计页面的 AI 上下文；后台态附带最近 4 个 /audit/v1 响应的脱敏摘要 */
export function buildAuditPageContext(input: AuditPageContextInput): Record<string, unknown> {
  const snapshots = input.demoMode ? [] : getAuditPageSnapshots(input.routePath).slice(-4);
  const actualData: Record<string, unknown> = {};
  for (const s of snapshots) {
    actualData[s.resource] = s.summary;
  }
  const ctx: Record<string, unknown> = {
    module: 'audit',
    namespace: 'audit',
    routePath: input.routePath,
    pageTitle: input.title,
    navPath: input.navPath ?? auditNavPathOf(input.routePath),
    dataSource: input.demoMode ? 'demo' : 'backend',
    demoMode: input.demoMode,
    backendReady: input.backendReady
  };
  // actualData 放在前面：后端 buildEmbedContext 对 pageContext 截断 2000 字，优先保留页面实时数据
  if (Object.keys(actualData).length) ctx.actualData = actualData;
  ctx.auditDataVersion = auditDataVersion.value;
  if (input.extra) Object.assign(ctx, input.extra);
  ctx.toolHints = AUDIT_AI_TOOL_CODES;
  return ctx;
}
