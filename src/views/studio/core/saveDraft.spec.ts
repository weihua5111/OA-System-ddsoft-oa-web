/**
 * 20260918-chenweihua
 * 保存失败草稿兜底单测（T21-03）。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSaveDraft, readSaveDraft, writeSaveDraft } from './saveDraft';

const PROJECT_ID = 'prj-e2e-draft';

describe('core/saveDraft', () => {
  beforeEach(() => {
    clearSaveDraft(PROJECT_ID);
  });

  afterEach(() => {
    clearSaveDraft(PROJECT_ID);
  });

  it('读写往返保留页快照', () => {
    const ok = writeSaveDraft({
      projectId: PROJECT_ID,
      savedAt: 1000,
      pages: {
        pg1: { content: '{"nodes":[]}', pageName: '页', revision: 2 }
      }
    });
    expect(ok).toBe(true);
    expect(readSaveDraft(PROJECT_ID)).toEqual({
      projectId: PROJECT_ID,
      savedAt: 1000,
      pages: {
        pg1: { content: '{"nodes":[]}', pageName: '页', revision: 2 }
      }
    });
  });

  it('clear 后读不到；项目 id 不符返回 null', () => {
    writeSaveDraft({
      projectId: PROJECT_ID,
      savedAt: 1,
      pages: { pg1: { content: '{}', pageName: 'a', revision: 0 } }
    });
    clearSaveDraft(PROJECT_ID);
    expect(readSaveDraft(PROJECT_ID)).toBeNull();

    writeSaveDraft({
      projectId: PROJECT_ID,
      savedAt: 1,
      pages: { pg1: { content: '{}', pageName: 'a', revision: 0 } }
    });
    // 篡改键内容使 projectId 不一致
    const key = `studio.draft.${PROJECT_ID}`;
    localStorage.setItem(key, JSON.stringify({ projectId: 'other', savedAt: 1, pages: {} }));
    expect(readSaveDraft(PROJECT_ID)).toBeNull();
  });

  it('localStorage 抛错时 write 返回 false', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(
      writeSaveDraft({
        projectId: PROJECT_ID,
        savedAt: 1,
        pages: { pg1: { content: '{}', pageName: 'a', revision: 0 } }
      })
    ).toBe(false);
    spy.mockRestore();
  });
});
