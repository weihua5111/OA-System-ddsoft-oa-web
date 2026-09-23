/**
 * 模板解析 / 画布投放。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { nodesBounds } from './apply';
import { placeTemplateAtWorld, resolveTemplateBuild, templateInsertLabel } from './resolve';

describe('templates/resolve', () => {
  it('resolveTemplateBuild 三类来源可解析', () => {
    expect(resolveTemplateBuild('ui', 'tabs-line')).toBeTypeOf('function');
    expect(resolveTemplateBuild('page', 'page-login')).toBeTypeOf('function');
    expect(resolveTemplateBuild('board', 'swot')).toBeTypeOf('function');
    expect(resolveTemplateBuild('ui', 'no-such')).toBeNull();
  });

  it('placeTemplateAtWorld 落点钳入画布', () => {
    const nodes = placeTemplateAtWorld('ui', 'tabs-line', { x: 1900, y: 1000 }, { width: 1920, height: 1080 });
    expect(nodes).not.toBeNull();
    const box = nodesBounds(nodes!);
    expect(box!.left + box!.width).toBeLessThanOrEqual(1920);
    expect(box!.top + box!.height).toBeLessThanOrEqual(1080);
    expect(nodes![0]!.width).toBe(320);
    expect(nodes![0]!.height).toBe(44);
  });

  it('tabs-line 保持设计尺寸不被放大', () => {
    const nodes = placeTemplateAtWorld('ui', 'tabs-line', { x: 100, y: 100 }, { width: 1920, height: 1080 });
    expect(nodes![0]!.width).toBe(320);
    expect(nodes![0]!.height).toBe(44);
    expect(nodes![0]!.left).toBe(100);
    expect(nodes![0]!.top).toBe(100);
  });

  it('templateInsertLabel', () => {
    expect(templateInsertLabel('ui')).toContain('组件');
    expect(templateInsertLabel('page')).toContain('页面');
    expect(templateInsertLabel('board')).toBe('插入模板');
  });
});
