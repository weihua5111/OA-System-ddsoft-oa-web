/**
 * Studio 路由常量的纯函数单测（20261214）。
 *
 * 覆盖 isStudioPreviewPathname：启动期（main.ts / App.vue / 空闲预热调度器）要在路由尚未注册时
 * 判断「这一屏是不是只读预览深链」，判错的后果很具体 ——
 * 判成 false 会让 IM 悬浮球与菜单弹框挂上预览页并开始发请求。
 */

import { describe, expect, it } from 'vitest';
import { STUDIO_PREVIEW_PATH, isStudioPreviewPathname } from './route';

describe('views/studio/route', () => {
  it('预览深链本身与子路径判定为真', () => {
    expect(isStudioPreviewPathname(STUDIO_PREVIEW_PATH)).toBe(true);
    expect(isStudioPreviewPathname('/studio/preview/2100402580249108482')).toBe(true);
    expect(isStudioPreviewPathname('/studio/preview/2100402580249108482/2100402580249108483')).toBe(true);
  });

  it('编辑器、列表页与相近前缀一律为假', () => {
    expect(isStudioPreviewPathname('/studio')).toBe(false);
    expect(isStudioPreviewPathname('/studio/editor/123')).toBe(false);
    // 前缀相近但不是预览：不能被 startsWith 误伤
    expect(isStudioPreviewPathname('/studio/previewer')).toBe(false);
    expect(isStudioPreviewPathname('/studio/preview-old/1')).toBe(false);
    expect(isStudioPreviewPathname('')).toBe(false);
    expect(isStudioPreviewPathname('/')).toBe(false);
  });
});
