/**
 * PWA 路径判定单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { isApiPath, isStaticPath, isStudioNavigate } from './paths';

describe('pwa/paths', () => {
  it('识别 API，避免误缓存写接口', () => {
    expect(isApiPath('/api/studio/projects')).toBe(true);
    expect(isApiPath('/dev-api/foo')).toBe(true);
    expect(isApiPath('/studio')).toBe(false);
  });

  it('识别静态扩展名', () => {
    expect(isStaticPath('/assets/index-abc.js')).toBe(true);
    expect(isStaticPath('/favicon.svg')).toBe(true);
    expect(isStaticPath('/studio/editor/1')).toBe(false);
  });

  it('Studio 导航落入壳缓存范围', () => {
    expect(isStudioNavigate('/studio')).toBe(true);
    expect(isStudioNavigate('/studio/editor/p1')).toBe(true);
    expect(isStudioNavigate('/im')).toBe(false);
  });
});
