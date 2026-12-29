/**
 * 20261228-AUDIT-FALLBACK：/audit 传统视图（兜底）路径与目标解析。
 *
 * 约束：
 * - 默认 /audit/** 仍全部进入 AI 原生实现；
 * - 只有用户显式点击侧栏/命令面板/抽屉的兜底入口，或直接访问 /audit/traditional/**
 *   时，才进入传统视图；
 * - 不读取 localStorage 历史偏好，禁止把默认 /audit/workspace 自动重定向到传统页。
 */

export const TRADITIONAL_PREFIX = '/audit/traditional';
export const TRADITIONAL_DIRECTORY_PATH = TRADITIONAL_PREFIX;

/** 是否位于显式传统视图（兜底）路径下 */
export function isTraditionalPath(path: string): boolean {
  const clean = String(path ?? '').split(/[?#]/)[0];
  return clean === TRADITIONAL_PREFIX || clean.startsWith(`${TRADITIONAL_PREFIX}/`);
}

/** 从 /audit/traditional/xxx 提取原始 /audit 相对路径（目录页返回空串） */
export function traditionalRelFromPath(path: string): string {
  const clean = String(path ?? '').split(/[?#]/)[0];
  if (!isTraditionalPath(clean)) return '';
  return clean
    .slice(TRADITIONAL_PREFIX.length)
    .replace(/^\/+/, '')
    .replace(/\/+$/, '');
}

/** 归一化为 /audit 下的相对路径（如 /audit/risk/list?x=1 -> risk/list） */
export function normalizeAuditAiRel(path: string): string {
  return String(path ?? '')
    .split(/[?#]/)[0]
    .replace(/^\/?audit\/?/, '')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '');
}

/** /audit/xxx -> /audit/traditional/xxx；/audit/workspace 与 /audit 根回目录页 */
export function traditionalPathForAiPath(path: string): string {
  const clean = String(path ?? '').split(/[?#]/)[0];
  if (isTraditionalPath(clean)) return clean;
  if (!clean || clean === '/audit' || clean === '/audit/' || clean === '/audit/workspace') {
    return TRADITIONAL_DIRECTORY_PATH;
  }
  const rel = normalizeAuditAiRel(clean);
  return rel ? `${TRADITIONAL_PREFIX}/${rel}` : TRADITIONAL_DIRECTORY_PATH;
}

/** 当前路由 → 侧栏/命令面板/抽屉兜底入口目标（上下文感知，不写偏好） */
export function traditionalTargetForCurrentRoute(routePath: string): string {
  return traditionalPathForAiPath(routePath);
}

/** /audit/traditional/xxx -> 对应 AI 原生路径；目录页回 AI 工作台 */
export function aiPathForTraditionalPath(path: string): string {
  const rel = traditionalRelFromPath(path);
  if (!rel || rel === 'workspace') return '/audit/workspace';
  return `/audit/${rel}`;
}