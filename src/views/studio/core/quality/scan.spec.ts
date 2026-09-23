/**
 * 色盲 / 结构 / 对比度 / 总扫描单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { colorBlindCssFilter } from './colorBlind';
import { checkContrastNode, scanContrast } from './scanContrast';
import { checkTextSize, checkTouchTarget, checkZeroSize, TOUCH_MIN_PX } from './scanStructure';
import { countByRule, filterQualityIssues, scanQuality } from './scan';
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
    const issues = scanQuality([
      page([
        node({ id: 'a', name: '矩形', type: 'rect', width: 0, height: 0 }),
        node({ id: 'b', type: 'button', width: 20, height: 20, name: '提交' })
      ])
    ]);
    expect(issues.some(i => i.rule === 'naming')).toBe(true);
    expect(issues.some(i => i.rule === 'zero-size')).toBe(true);
    expect(issues.some(i => i.rule === 'touch-target')).toBe(true);
    const counts = countByRule(issues);
    expect(counts.all).toBe(issues.length);
    expect(filterQualityIssues(issues, 'touch-target').every(i => i.rule === 'touch-target')).toBe(
      true
    );
  });
});
