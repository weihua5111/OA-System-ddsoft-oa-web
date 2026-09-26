/**
 * 富文本消毒单测。
 * 实现已上移到 `@/utils/sanitizeHtml`，完整用例见 src/utils/sanitizeHtml.spec.ts；
 * 这里只验证转发仍然可用，避免改动引用时把 Studio 的富文本渲染放开口子。
 */

/* eslint-disable no-script-url */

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
