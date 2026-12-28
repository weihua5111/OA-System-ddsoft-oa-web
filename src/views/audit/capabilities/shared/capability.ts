/**
 * 20261227-chenweihua：能力模块共享小工具（纯 TS）。
 */
import type { CapabilityContext } from '../types';
import { AUDIT_NAV_ALL } from '../../nav';

export function asObject(input: unknown): Record<string, unknown> {
  return input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
}

export function str(v: unknown, fallback = ''): string {
  if (v === null || v === undefined) return fallback;
  const s = String(v);
  return s || fallback;
}

export function num(v: unknown, fallback?: number): number | undefined {
  if (v === null || v === undefined || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function bool(v: unknown, fallback = false): boolean {
  if (typeof v === 'boolean') return v;
  if (v === 'true') return true;
  if (v === 'false') return false;
  return fallback;
}

export function strArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(x => String(x)).filter(Boolean);
  if (typeof v === 'string' && v.trim()) return [v.trim()];
  return [];
}

export function nowIso(ctx?: CapabilityContext): string {
  try {
    return ctx?.now ? ctx.now() : new Date().toISOString();
  } catch {
    return new Date().toISOString();
  }
}

export function actorOf(ctx?: CapabilityContext): { id: string; name: string } {
  return { id: ctx?.actor?.id || 'demo-user', name: ctx?.actor?.name || '演示审计用户' };
}

/** 已在 src/router/routes/index.ts 核实存在的传统视图路由（fallbackRoute 必须真实可下钻） */
export const ROUTES = {
  dashboard: '/audit/dashboard',
  riskList: '/audit/risk/list',
  riskHeatmap: '/audit/risk/heatmap',
  controlList: '/audit/control/list',
  rcmMatrix: '/audit/rcm/matrix',
  projectList: '/audit/project/list',
  findingList: '/audit/finding/list',
  evidenceList: '/audit/evidence/list',
  workpaperLibrary: '/audit/workpaper/library',
  remediationDashboard: '/audit/remediation/dashboard',
  complianceObligation: '/audit/compliance/obligation',
  rulebookList: '/audit/rulebook/list',
  orgGrc: '/audit/grc/org',
  taskMy: '/audit/timesheet/my',
  reportCenter: '/audit/report-center',
  specialCenter: '/audit/special/center',
  specialEng: '/audit/special/eng',
  specialEcon: '/audit/special/econ-resp',
  specialIt: '/audit/special/it',
  specialOverseas: '/audit/special/overseas',
  specialInv: '/audit/special/inv',
  /** W5 才新增的审批页契约路由：仅允许作为 ActionProposal.approvalRoute，禁止用于块 fallback/ROUTE 动作 */
  approvalContract: '/audit/approval'
} as const;

/**
 * 已核实存在的审计路由白名单：ROUTES 常量 + nav.ts AUDIT_NAV_ALL 传统视图（纯数据，无副作用）。
 * 块 fallbackRoute / nextActions ROUTE / 对象卡 route 必须经 resolveAuditRoute 校验，未知路径回退专项中心。
 */
function buildKnownAuditRoutes(): Set<string> {
  const set = new Set<string>(Object.values(ROUTES).filter(r => r !== ROUTES.approvalContract));
  for (const item of AUDIT_NAV_ALL) {
    const p = String(item.path || '').split('?')[0];
    if (p) {
      if (p.startsWith('/audit/')) set.add(p);
      else if (p.startsWith('/')) set.add(`/audit${p}`);
      else set.add(`/audit/${p}`);
    }
  }
  return set;
}

export const KNOWN_AUDIT_ROUTES: ReadonlySet<string> = buildKnownAuditRoutes();

/** 仅返回白名单内路由；未知/空值回退到 fallback（fallback 自身必须是真实路由） */
export function resolveAuditRoute(route: string | undefined | null, fallback: string = ROUTES.specialCenter): string {
  if (route) {
    const clean = String(route).split('?')[0];
    if (KNOWN_AUDIT_ROUTES.has(clean)) return clean;
  }
  return fallback;
}

/** 规范化 nav.ts 中绝对/相对两种 path 形式为真实 /audit 路由 */
export function auditNavRoute(path: string): string {
  const p = String(path || '').split('?')[0];
  if (!p) return ROUTES.dashboard;
  if (p.startsWith('/audit/')) return resolveAuditRoute(p, ROUTES.dashboard);
  if (p.startsWith('/')) return resolveAuditRoute(`/audit${p}`, ROUTES.dashboard);
  return resolveAuditRoute(`/audit/${p}`, ROUTES.dashboard);
}

const WORKPAPER_DOMAIN_ROUTES: Record<string, string> = {
  eng: ROUTES.specialEng,
  it: ROUTES.specialIt,
  overseas: ROUTES.specialOverseas,
  econ: ROUTES.specialEcon,
  inv: ROUTES.specialInv
};

/** 底稿/报告草稿按业务域解析真实传统视图路由 */
export function workpaperDomainRoute(domain: string): string {
  return WORKPAPER_DOMAIN_ROUTES[domain] || ROUTES.specialCenter;
}

export const EMPTY_OUTPUT_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    blocks: { type: 'array', description: '受控展示块（见 blocks/types.ts）' },
    sourceRefs: { type: 'array' },
    dataReady: { type: 'boolean' }
  }
};

export function objectSchema(properties: Record<string, unknown>, required: string[] = []): Record<string, unknown> {
  return { type: 'object', properties, required };
}
