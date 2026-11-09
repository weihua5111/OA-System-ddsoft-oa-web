/**
 * 浏览器标签标题（document.title）写入工具
 * 20261109-chenweihua：
 *   全项目标签标题统一从这里写，避免同一窗口在加载过程中被各处反复改写：
 *     DDSoft（index.html 构建期标题）→ 思软OA办公系统（启动默认值 / 站点设置异步返回）
 *       → 业务表格（路由 meta）→ 应用名（页面自己赋值）
 *   现在的口径：标签标题只由「当前页面」决定（路由 meta 标题 / 页面业务标题 / 应用名），
 *   站点标题只用于界面品牌展示，不再写浏览器标题。
 *   应用宫格打开的新窗口还会通过 URL 的 _title 参数带上应用名并加锁：
 *   锁定后站点标题、路由 meta 标题、页面自身的标题赋值都不会覆盖应用名；
 *   用户在窗口内跳到其他路由时自动解锁，恢复正常的路由标题逻辑。
 */

/** 当前锁定的标题（空串表示未锁定） */
let lockedTitle = '';
/** 锁定标题所属的路由路径：同一路径内保持锁定，跳走后解锁 */
let lockedPath = '';

/**
 * 统一路径口径：去掉部署子路径前缀（BASE_URL）与末尾斜杠，
 * 保证 main.ts 用 location.pathname 加锁、路由守卫用 to.path 判断时能对上。
 */
function normalizePath(path: string): string {
  let result = path || '/';
  const base = import.meta.env.BASE_URL || '/';
  if (base !== '/' && result.startsWith(base)) result = `/${result.slice(base.length)}`;
  if (result.length > 1 && result.endsWith('/')) result = result.slice(0, -1);
  return result;
}

/** 读取 URL 上的 _title 参数（打开方传入的窗口标题），没有或解码失败返回空串 */
export function readTitleFromUrl(): string {
  const match = /[?&]_title=([^&#]*)/.exec(window.location.search);
  if (!match) return '';
  try {
    return decodeURIComponent(match[1]);
  } catch {
    // 非法编码时放弃标题参数，保持原有标题逻辑
    return '';
  }
}

/** 锁定标签标题（应用窗口首次进入时调用） */
export function lockDocumentTitle(title: string, path = window.location.pathname): void {
  if (!title) return;
  lockedTitle = title;
  lockedPath = normalizePath(path);
  document.title = title;
}

/**
 * 写入标签标题。
 * 已锁定且仍在锁定路由内时忽略写入；跳到其他路由则解除锁定后正常写入。
 */
export function setDocumentTitle(title?: string, path = window.location.pathname): void {
  if (!title) return;
  if (lockedTitle) {
    // 还在应用自己的页面内：保持应用名，不被路由 meta / 页面逻辑改掉
    if (normalizePath(path) === lockedPath) return;
    // 已跳出应用页面，解除锁定
    lockedTitle = '';
    lockedPath = '';
  }
  document.title = title;
}
