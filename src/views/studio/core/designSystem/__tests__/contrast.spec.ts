/**
 * STUDIO-AI-06-WP1 单测：双主题 WCAG 对比度检查（正例 snapshot blocking=0 / 低对比负例被标记）。
 * 20261227-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  buildDesignSystemSnapshot,
  contrastRatio,
  evaluateDesignSystemContrast,
  evaluateDesignSystemContrastAll,
  parseContrastHexColor
} from '../index';

describe('contrast helpers', () => {
  it('解析 #rgb/#rrggbb/#rrggbbaa 并忽略 alpha；非法值返回 null', () => {
    expect(parseContrastHexColor('#fff')).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseContrastHexColor('#1e1e1e')).toEqual({ r: 30, g: 30, b: 30 });
    expect(parseContrastHexColor('#11223380')).toEqual({ r: 17, g: 34, b: 51 });
    expect(parseContrastHexColor('rgb(0,0,0)')).toBeNull();
    expect(parseContrastHexColor('#12345')).toBeNull();
    expect(parseContrastHexColor(123)).toBeNull();
  });

  it('WCAG 对比度：黑白 = 21，同色 = 1', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#0d99ff', '#0d99ff')).toBeCloseTo(1, 5);
    expect(contrastRatio('bad', '#ffffff')).toBeNull();
  });
});

describe('evaluateDesignSystemContrast', () => {
  const snapshot = buildDesignSystemSnapshot();

  it('内置设计系统 light/dark 双主题无阻断项（blocking=0）', () => {
    const all = evaluateDesignSystemContrastAll(snapshot);
    expect(all.themes.map(theme => theme.mode)).toEqual(['light', 'dark']);
    expect(all.blockingCount).toBe(0);
    expect(all.ok).toBe(true);
    expect(all.blocking).toEqual([]);
    // light 主题存在非阻断提醒（如 secondary/surface、accent 等未达推荐值），但不能是 blocking
    expect(all.warningCount).toBeGreaterThan(0);
    for (const theme of all.themes) {
      expect(theme.ok).toBe(true);
      expect(theme.blocking).toEqual([]);
      expect(theme.checks).toHaveLength(6);
      expect(theme.skipped).toEqual([]);
    }
  });

  it('关键 token 对比度数值与状态符合预期', () => {
    const light = evaluateDesignSystemContrast(snapshot.themes.light);
    const primaryOnDefault = light.checks.find(check => check.id === 'text-primary-on-bg-default')!;
    expect(primaryOnDefault.status).toBe('pass');
    expect(primaryOnDefault.ratio).toBeGreaterThan(15);
    const secondaryOnDefault = light.checks.find(check => check.id === 'text-secondary-on-bg-default')!;
    expect(secondaryOnDefault.status).toBe('warning');
    expect(secondaryOnDefault.ratio).toBeGreaterThanOrEqual(4.5);
    expect(secondaryOnDefault.ratio).toBeLessThan(7);
    const accent = light.checks.find(check => check.id === 'accent-on-bg-default')!;
    expect(accent.status).toBe('warning');
    expect(accent.ratio).toBeLessThan(3);
    expect(light.blocking).toEqual([]);

    const dark = evaluateDesignSystemContrast(snapshot.themes.dark);
    expect(dark.checks.find(check => check.id === 'text-primary-on-bg-default')!.status).toBe('pass');
    expect(dark.checks.find(check => check.id === 'accent-on-bg-default')!.status).toBe('pass');
    expect(dark.warnings).toEqual([]);
  });

  it('低对比度负例（主文字 #999999 在 #ffffff 上）被标记为 blocking', () => {
    const lowContrast = {
      ...snapshot.themes.light,
      tokens: {
        ...snapshot.themes.light.tokens,
        'color/text/primary': '#999999'
      }
    };
    const result = evaluateDesignSystemContrast(lowContrast);
    expect(result.ok).toBe(false);
    const blockingIds = result.blocking.map(issue => issue.id);
    expect(blockingIds).toContain('text-primary-on-bg-default');
    expect(blockingIds).toContain('text-primary-on-bg-surface');
    for (const issue of result.blocking) {
      expect(issue.severity).toBe('blocking');
      expect(issue.ratio).toBeLessThan(4.5);
      expect(issue.message).toContain('低于 WCAG AA');
    }
  });

  it('缺失或非法颜色 token 跳过并记录 skipped，不误报 blocking', () => {
    const result = evaluateDesignSystemContrast({ mode: 'demo', tokens: {} });
    expect(result.checks).toEqual([]);
    expect(result.skipped).toHaveLength(6);
    expect(result.blocking).toEqual([]);
    expect(result.ok).toBe(true);

    const invalid = evaluateDesignSystemContrast({
      mode: 'demo',
      tokens: {
        'color/text/primary': 'not-a-color',
        'color/bg/default': '#ffffff',
        'color/bg/surface': '#f5f5f5',
        'color/text/secondary': '#757575',
        'color/accent': '#0d99ff',
        'color/danger': '#f24822'
      }
    });
    expect(invalid.skipped.some(item => item.reason.includes('颜色格式无法解析'))).toBe(true);
    expect(invalid.checks).toHaveLength(4);
    expect(invalid.ok).toBe(true);
  });

  it('支持通过 aliases 解析前景/背景 token', () => {
    const aliased = evaluateDesignSystemContrast({
      mode: 'aliased',
      tokens: {
        'color/text/primary': '#1e1e1e',
        'color/bg/default': '#ffffff',
        'color/bg/surface': '#f5f5f5',
        'color/text/secondary': '#757575',
        'color/accent': '#0d99ff',
        'color/danger': '#f24822'
      },
      aliases: { primary: 'color/text/primary', background: 'color/bg/default' }
    });
    expect(aliased.checks).toHaveLength(6);
    expect(aliased.ok).toBe(true);
  });
});
