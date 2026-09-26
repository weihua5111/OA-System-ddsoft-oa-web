/**
 * 富文本消毒单测。
 * 用例必须构造真实的攻击载荷（含 javascript: 字面量），故关闭 no-script-url。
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

  it('剥 data: 与 vbscript: 协议', () => {
    const out = sanitizeRichTextHtml(
      '<a href="data:text/html;base64,PHNjcmlwdD4=">a</a><a href="vbscript:msgbox(1)">b</a>'
    );
    expect(out).not.toContain('data:');
    expect(out).not.toContain('vbscript:');
  });
});
