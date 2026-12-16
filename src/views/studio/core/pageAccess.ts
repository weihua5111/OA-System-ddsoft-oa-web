/**
 * 页级访问控制（页面列表右键设置的隐藏 / 口令）。
 *
 * 依赖：utils/sha256（纯 JS，非安全上下文也可用）
 * 被依赖：preview/index.vue（预览闸门）、components/navigator/PageActionMenu.vue、
 *         composables/usePageActions.ts
 * 约束：只判定「本页此刻能不能看」，不写状态；标记本身存在 StudioPage 上，随 libraryJson 落库。
 *      口令只存 SHA-256 摘要，明文不落库、不进历史、不发协同。
 *      预览包内含页内容，前端口令属「防误看」而非加密边界 —— 文案与注释都不承诺安全强度。
 * 20261216-chenweihua
 */

import { ref } from 'vue';
import { Sha256 } from '@/utils/sha256';
import type { PageAccessFlags } from '../types';

/** 闸门判定结果：open 直接渲染；password 先要口令；hidden 不给进 */
export type PageAccessState = 'open' | 'password' | 'hidden';

/** 口令摘要（小写十六进制）；空串 = 未设口令。 */
export function hashPagePassword(password: string): string {
  const sha = new Sha256();
  sha.update(new TextEncoder().encode(password));
  return sha.digest();
}

/**
 * 会话内已验过口令的页。
 * 模块单例：预览页换页不该反复要口令，刷新页面才重新验（不落 storage，
 * 免得口令状态跨会话残留，也和「访问口令是一次性门禁」的直觉一致）。
 */
const unlocked = ref<Record<string, true>>({});

/** 口令校验通过：记住本页，本次会话内不再问。 */
export function markPageUnlocked(pageId: string): void {
  if (!pageId) return;
  unlocked.value = { ...unlocked.value, [pageId]: true };
}

/** 改/清口令后作废该页的通过记录，避免旧口令继续放行。 */
export function revokePageUnlocked(pageId: string): void {
  if (!unlocked.value[pageId]) return;
  const next: Record<string, true> = {};
  // 重建而不是 delete：整表替换才让依赖 unlocked 的 computed 失效，也避开动态删键
  for (const id of Object.keys(unlocked.value)) {
    if (id !== pageId) next[id] = true;
  }
  unlocked.value = next;
}

/** 口令比对：摘要相同才算通过。 */
export function matchPagePassword(storedHash: string | undefined, input: string): boolean {
  return Boolean(storedHash) && storedHash === hashPagePassword(input);
}

/**
 * 本页此刻在预览/运行态能不能展示。
 * 隐藏优先于口令：页都藏了，口令正确也不给看。
 * 响应式：unlocked 变化会让调用方的 computed 重算。
 */
export function resolvePageAccess(page: (PageAccessFlags & { id: string }) | undefined): PageAccessState {
  if (!page) return 'open';
  if (page.hidden) return 'hidden';
  if (page.accessHash && !unlocked.value[page.id]) return 'password';
  return 'open';
}
