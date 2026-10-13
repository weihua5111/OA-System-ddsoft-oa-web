/**
 * 预览态/编辑态的按钮链接跳转判定（纯函数，不碰 window）。
 * 20261013-chenweihua
 *
 * 依赖：core/specific/read.ts 的 readHttpUrl / readBool、core/elementLink.ts 的 normalizeLinkUrl
 * 被依赖：engine/dom/DomNode.vue onPointerDown（readonly 分支与编辑态 Alt 分支共用）
 * 约束：
 *   1. **只判定不执行**：真实 window.open / location.assign 由调用方做，
 *      放在这里会让单测真开标签页，且无法覆盖「同一判定在两处复用」这件事。
 *   2. 编辑态要 Alt、预览态不要 —— 这个差异是本模块存在的唯一理由。
 *      编辑态按下 Alt 才跳是为了不与「选中 + 拖拽」冲突；预览态没有拖拽，
 *      沿用 Alt 会让用户以为链接坏了。
 *   3. 预览态按了 Alt 反而**不跳**：普通点击已经开过一次新标签，
 *      再开一次是重复动作。编辑态相反（Alt 正是它的触发方式）。
 */

import { normalizeLinkUrl } from '../elementLink';
import { readBool, readHttpUrl } from '../specific/read';

export interface LinkJumpNode {
  type: string;
  props?: Record<string, unknown>;
}

export interface LinkJumpEvent {
  /** true = 预览态（CanvasDom readonly）。 */
  readonly: boolean;
  altKey: boolean;
}

export type LinkJumpDecision = { open: false } | { open: true; url: string; newTab: boolean };

/**
 * 判定一次指针按下是否要跳转。
 *
 * URL 处理分两段，顺序不能反：
 *   1. readHttpUrl 做**准入**——只放行 http(s) 绝对地址，这是安全边界，
 *      javascript:/data: 之类在这里就被挡掉，不会走到 window.open。
 *   2. normalizeLinkUrl 做**补全**——把 example.com 补成 https://example.com。
 * 先准入后补全，才不会给 javascript: 补出 https://javascript:alert(1) 这种可点开的地址。
 */
export function resolveButtonLinkJump(node: LinkJumpNode, event: LinkJumpEvent): LinkJumpDecision {
  if (node.type !== 'button') return { open: false };
  if (readBool(node.props?.disabled, false)) return { open: false };
  // 预览态：普通点击即跳，按了 Alt 反而不跳（避免同一次意图开两个标签）。
  // 编辑态：必须 Alt，不按 Alt 是选中与拖拽。
  const shouldJump = event.readonly ? !event.altKey : event.altKey;
  if (!shouldJump) return { open: false };
  const raw = readHttpUrl(node.props?.href);
  if (!raw) return { open: false };
  return {
    open: true,
    url: normalizeLinkUrl(raw),
    newTab: readBool(node.props?.openInNewTab, true)
  };
}
