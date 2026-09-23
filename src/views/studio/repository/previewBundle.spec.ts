/**
 * preview-bundle 本地仓储单测（P2-T29-02）。
 * 20260923-chenweihua
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { localStudioRepository } from './local/localStudioRepository';

describe('localStudioRepository.getPreviewBundle', () => {
  beforeEach(async () => {
    // 每次新建独立项目，避免污染
  });

  it('一次返回项目+含 content 的页+画布+文件夹', async () => {
    const projectId = await localStudioRepository.createProject({
      projectName: '预览包测',
      projectType: 'design'
    });
    const bundle = await localStudioRepository.getPreviewBundle(projectId);
    expect(bundle).not.toBeNull();
    expect(bundle!.project.id).toBe(projectId);
    expect(bundle!.pages.length).toBeGreaterThan(0);
    expect(bundle!.pages.every(p => typeof p.content === 'string')).toBe(true);
    expect(bundle!.canvases.length).toBeGreaterThan(0);
    expect(bundle!.etag).toContain(`proj-${projectId}-`);
  });
});
