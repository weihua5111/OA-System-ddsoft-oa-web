/**
 * 色盲 / 结构 / 对比度 / 总扫描单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { colorBlindCssFilter } from './colorBlind';
import { checkContrastNode, scanContrast } from './scanContrast';
import { checkTextSize, checkTouchTarget, checkZeroSize, TOUCH_MIN_PX } from './scanStructure';
import { countByRule, filterQualityIssues, scanQuality } from './scan';
import { normalizeQualitySettings, scoreQuality, DEFAULT_QUALITY_SETTINGS } from './types';
import type { QualityScanNode, QualityScanPage } from './types';

function node(partial: Partial<QualityScanNode> & { id: string }): QualityScanNode {
  return {
    type: 'rect',
    left: 0,
    top: 0,
    width: 100,
    height: 40,
    name: partial.id,
    ...partial
  };
}

function page(components: QualityScanNode[], bg?: QualityScanPage['background']): QualityScanPage {
  return { id: 'pg1', name: '首页', background: bg ?? { type: 'solid', color: '#ffffff' }, components };
}

describe('quality/colorBlind', () => {
  it('off 空串；灰度用 css；色盲用 svg url', () => {
    expect(colorBlindCssFilter('off')).toBe('');
    expect(colorBlindCssFilter('grayscale')).toBe('grayscale(1)');
    expect(colorBlindCssFilter('protanopia')).toContain('studio-cb-protanopia');
  });
});

describe('quality/scanStructure', () => {
  it('零尺寸报错', () => {
    const p = page([node({ id: 'a', width: 0, height: 10 })]);
    expect(checkZeroSize(p.components[0]!, p)?.rule).toBe('zero-size');
  });

  it('按钮边长不足触控', () => {
    const p = page([node({ id: 'b', type: 'button', width: 20, height: 20 })]);
    const issue = checkTouchTarget(p.components[0]!, p);
    expect(issue?.rule).toBe('touch-target');
    expect(issue?.message).toContain(String(TOUCH_MIN_PX));
  });

  it('字号过小', () => {
    const p = page([node({ id: 't', type: 'text', style: { fontSize: 10, color: '#000' } })]);
    expect(checkTextSize(p.components[0]!, p)?.rule).toBe('text-size');
  });
});

describe('quality/scanContrast', () => {
  it('浅灰字在白底失败', () => {
    const n = node({
      id: 't',
      type: 'text',
      style: { color: '#cccccc', fontSize: 14 },
      props: { text: 'hi' }
    });
    const p = page([n]);
    const byId = new Map([[n.id, n]]);
    const issue = checkContrastNode(n, p, byId);
    expect(issue?.rule).toBe('contrast');
    expect(issue?.severity).toBe('error');
  });

  it('黑字白底通过', () => {
    const n = node({
      id: 't',
      type: 'text',
      style: { color: '#111111', fontSize: 14 },
      props: { text: 'hi' }
    });
    const p = page([n]);
    expect(scanContrast([p])).toHaveLength(0);
  });
});

describe('quality/scan', () => {
  it('聚合命名与结构；filter/count', () => {
      const issues = scanQuality([page([
        node({ id: 'a', name: '矩形', type: 'rect', width: 0, height: 0 }),
        node({ id: 'b', type: 'button', width: 20, height: 20, name: '提交' })
      ])]);
      expect(issues.some(i => i.rule === 'naming')).toBe(true);
      expect(issues.some(i => i.rule === 'zero-size')).toBe(true);
      expect(issues.some(i => i.rule === 'touch-target')).toBe(true);
      const counts = countByRule(issues);
      expect(counts.all).toBe(issues.length);
      expect(filterQualityIssues(issues, 'touch-target').every(i => i.rule === 'touch-target')).toBe(true);
    });

    it('按启用规则过滤，并使分数随严重问题下降', () => {
      const pages = [page([node({ id: 'a', name: '矩形', width: 0, height: 0 })])];
      const baseline = scanQuality(pages);
      const disabledNaming = scanQuality(pages, { naming: { enabled: false, weight: 1 } });
      expect(disabledNaming.some(issue => issue.rule === 'naming')).toBe(false);
      expect(scoreQuality(baseline)).toBeLessThan(100);
      expect(scoreQuality([], normalizeQualitySettings(null))).toBe(100);
    });

    it('权重只影响相对重要性，严重度独立计分并封顶', () => {
      const issue = (rule: 'naming' | 'contrast', severity: 'error' | 'warn') => ({
        key: `${rule}:pg1:node1`,
        rule,
        severity,
        pageId: 'pg1',
        pageName: '首页',
        nodeId: 'node1',
        type: 'text',
        name: '标题',
        message: '检查失败',
        left: 0,
        top: 0,
        width: 100,
        height: 40
      } as const);
      const settings = normalizeQualitySettings(Object.fromEntries(
        (Object.keys(DEFAULT_QUALITY_SETTINGS) as (keyof typeof DEFAULT_QUALITY_SETTINGS)[]).map(rule => [
          rule,
          { enabled: rule === 'naming' || rule === 'contrast', weight: rule === 'naming' ? 1 : 3 }
        ])
      ));
      expect(scoreQuality([issue('naming', 'error'), issue('contrast', 'error')], settings)).toBe(90);
      expect(scoreQuality([issue('naming', 'warn')], settings)).toBe(99);
      expect(scoreQuality(Array.from({ length: 100 }, () => issue('contrast', 'error')), settings)).toBe(0);
      expect(scoreQuality([issue('naming', 'error')], {
        ...settings,
        naming: { enabled: false, weight: 1 },
        contrast: { enabled: false, weight: 3 }
      })).toBe(100);
    });

    it('评分入口独立规范化非法设置', () => {
      const pages = [page([node({ id: 'a', name: '矩形', width: 0, height: 0 })])];
      const issues = scanQuality(pages);
      expect(scoreQuality(issues, {
        ...DEFAULT_QUALITY_SETTINGS,
        naming: { enabled: true, weight: Number.NaN }
      })).toBe(scoreQuality(issues, DEFAULT_QUALITY_SETTINGS));
    });

    it('规范化缺失与非法权重并限制范围', () => {
      const settings = normalizeQualitySettings({
        naming: { enabled: false, weight: 99 },
        contrast: { enabled: true, weight: Number.NaN }
      });
      expect(settings.naming).toEqual({ enabled: false, weight: 10 });
      expect(settings.contrast).toEqual({ enabled: true, weight: 3 });
      expect(settings['text-size']).toEqual(DEFAULT_QUALITY_SETTINGS['text-size']);
    });
  });
