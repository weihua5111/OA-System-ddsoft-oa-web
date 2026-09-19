/**
 * 20260918-chenweihua
 * 保存失败时的 localStorage 草稿兜底（文档 11 T21-03 / 12.32）。
 *
 * 主存仍走 repository；仅在两次自动保存都失败时写入草稿，
 * 下次进入同项目可合并回内存，避免刷新丢改动。
 *
 * 依赖：route STUDIO_LS_PREFIX
 * 被依赖：composables/useDocumentSession
 */

import { STUDIO_LS_PREFIX } from '../route';

/** 单页草稿快照 */
export interface StudioPageDraft {
  content: string;
  pageName: string;
  revision: number;
}

/** 项目级草稿包 */
export interface StudioSaveDraft {
  projectId: string;
  /** 写入时间戳 ms */
  savedAt: number;
  pages: Record<string, StudioPageDraft>;
}

function draftKey(projectId: string): string {
  return `${STUDIO_LS_PREFIX}draft.${projectId}`;
}

/** 读草稿；坏 JSON / 项目不符 → null */
export function readSaveDraft(projectId: string): StudioSaveDraft | null {
  if (!projectId || typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(draftKey(projectId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudioSaveDraft>;
    if (parsed.projectId !== projectId || !parsed.pages || typeof parsed.pages !== 'object') return null;
    return {
      projectId,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : 0,
      pages: parsed.pages as Record<string, StudioPageDraft>
    };
  } catch {
    return null;
  }
}

/** 覆盖写草稿（容量失败时静默，不抛到保存主路径） */
export function writeSaveDraft(draft: StudioSaveDraft): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(draftKey(draft.projectId), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

/** 主存成功后清草稿 */
export function clearSaveDraft(projectId: string): void {
  if (!projectId || typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(draftKey(projectId));
  } catch {
    // 忽略
  }
}
