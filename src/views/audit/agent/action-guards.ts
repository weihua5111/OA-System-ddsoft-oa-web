/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 v1.1 附录 B.2.3 —— 块动作合法性校验（纯 TS）。
 *
 * 规则：
 * - CAPABILITY 动作仅允许指向注册表中已存在的能力；
 * - ROUTE 动作仅允许指向语义层 fallbackRoutes、W2 能力实际下发路由与 W5 已注册壳内路由；
 * - ASK 动作必须携带非空 prompt；
 * - runtime 在 block.upsert 前统一清洗，非法动作直接剔除（不影响块主体与其他动作）。
 *
 * 边界：不 import vue / router / DOM；路由事实来自 semantic 层与已核对的 W2/W5 路由清单。
 */
import { AUDIT_OBJECT_DEFS } from '../semantic/objects';
import type { AuditBlock, AuditBlockAction, NextActionItem } from '../blocks/types';

/** W2 shared/capability.ts ROUTES 与 W5 壳内路由中、未被语义 fallbackRoutes 覆盖的真实路由 */
const EXTRA_KNOWN_ROUTES = new Set<string>([
  '/audit/dashboard',
  '/audit/workspace',
  // W5 已注册 audit_approval，壳内重定向到真实 /workflow/approval
  '/audit/approval',
  '/audit/special/center',
  '/audit/special/econ-resp',
  '/audit/special/eng',
  '/audit/special/it',
  '/audit/special/overseas',
  '/audit/special/inv',
  '/audit/special/contract',
  '/audit/special/expense',
  '/audit/special/inspection',
  '/audit/special/scene',
  '/audit/special/policy',
  '/audit/special/performance',
  // 审批中心：/audit/approval 已在上方放行（W2 提案 approvalRoute，壳内重定向）；
  // /workflow/approval 为 routes/index.ts 中 name=workflow_approval 的真实路由（audit_approval 重定向目标）；
  // /workflow/workflow/approval 为 workflow 模块真实审批页（view.workflow_workflow_approval，elegant 路由表同步）。
  '/workflow/approval',
  '/workflow/workflow/approval'
]);

/** 语义层注明真实存在的动态子路由（:id 段匹配） */
const DYNAMIC_ROUTE_PATTERNS: RegExp[] = [
  /^\/audit\/rcm\/[^/]+$/,
  /^\/audit\/project\/[^/]+\/home$/
];

export const KNOWN_AUDIT_ROUTES: ReadonlySet<string> = new Set<string>([
  ...Object.values(AUDIT_OBJECT_DEFS).flatMap(def => def.fallbackRoutes),
  ...EXTRA_KNOWN_ROUTES
]);

export function isKnownAuditRoute(route: unknown): route is string {
  if (typeof route !== 'string' || !route.startsWith('/')) return false;
  if (KNOWN_AUDIT_ROUTES.has(route)) return true;
  return DYNAMIC_ROUTE_PATTERNS.some(pattern => pattern.test(route));
}

export interface ActionValidationContext {
  capabilityIds: ReadonlySet<string>;
}

type ActionLike = Partial<AuditBlockAction> | Partial<NextActionItem>;

/** 校验单个动作/下一步项；未知 kind 一律视为非法（fail-closed） */
export function isActionValid(action: ActionLike | null | undefined, ctx: ActionValidationContext): boolean {
  if (!action || typeof action !== 'object') return false;
  if (action.kind === 'CAPABILITY') {
    return typeof action.capabilityId === 'string' && ctx.capabilityIds.has(action.capabilityId);
  }
  if (action.kind === 'ROUTE') {
    return isKnownAuditRoute(action.route);
  }
  if (action.kind === 'ASK') {
    return typeof action.prompt === 'string' && action.prompt.trim().length > 0;
  }
  return false;
}

function filterActions(
  actions: AuditBlockAction[] | undefined,
  ctx: ActionValidationContext
): AuditBlockAction[] | undefined {
  if (!Array.isArray(actions)) return actions;
  const kept = actions.filter(action => isActionValid(action, ctx));
  return kept.length === actions.length ? actions : kept;
}

/**
 * 清洗一个块上的全部动作载体：
 * block.actions、notice.data.actions、dataTable.data.rowActions、nextActions.data.items。
 * 无非法动作时原样返回（保持引用稳定）；存在剔除时返回浅克隆块。
 */
export function sanitizeBlockActions(block: AuditBlock, ctx: ActionValidationContext): AuditBlock {
  let result: AuditBlock = block;
  let changed = false;

  const actions = filterActions(block.actions, ctx);
  if (actions !== block.actions) {
    result = { ...block, actions } as AuditBlock;
    changed = true;
  }

  if (block.type === 'notice' && Array.isArray(block.data.actions)) {
    const kept = filterActions(block.data.actions, ctx);
    if (kept !== block.data.actions) {
      result = { ...result, data: { ...block.data, actions: kept } } as AuditBlock;
      changed = true;
    }
  }

  if (block.type === 'dataTable' && Array.isArray(block.data.rowActions)) {
    const kept = filterActions(block.data.rowActions, ctx);
    if (kept !== block.data.rowActions) {
      result = { ...result, data: { ...block.data, rowActions: kept } } as AuditBlock;
      changed = true;
    }
  }

  if (block.type === 'nextActions' && Array.isArray(block.data.items)) {
    const keptItems = block.data.items.filter(item => isActionValid(item, ctx));
    if (keptItems.length !== block.data.items.length) {
      result = { ...result, data: { ...block.data, items: keptItems } } as AuditBlock;
      changed = true;
    }
  }

  return changed ? result : block;
}
