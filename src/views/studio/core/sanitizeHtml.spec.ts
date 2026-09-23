/**
 * 富文本消毒单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { sanitizeRichTextHtml } from './sanitizeHtml';

describe('sanitizeRichTextHtml', () => {
  it('剥 script 与事件属性', () => {
    const out = sanitizeRichTextHtml(
      '<p onclick="alert(1)">ok</p><script>alert(2)</script><a href="javascript:alert(3)">x</a>'
    );
    expect(out).not.toContain('script');
    expect(out).not.toContain('onclick');
    expect(out).not.toContain('javascript:');
    expect(out).toContain('ok');
  });

  it('空串回空', () => {
    expect(sanitizeRichTextHtml('')).toBe('');
    expect(sanitizeRichTextHtml('   ')).toBe('');
  });
});
