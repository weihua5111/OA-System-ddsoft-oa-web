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

  // 20261016：以下用例对应「自研黑名单消毒器」时代确认可绕过的载荷，
  // 升级 DOMPurify 后回归锁定，防止未来再改回弱实现。
  it('协议内插换行/制表符不能绕过（java\\nscript: 历史绕过点）', () => {
    const out = sanitizeRichTextHtml('<a href="java\nscript:alert(1)">x</a><a href="java\tscript:alert(2)">y</a>');
    expect(out).not.toContain('javascript:');
    expect(out).not.toContain('script:');
  });

  it('剥 style 标签与表单控件（保持既有渲染行为）', () => {
    const out = sanitizeRichTextHtml('<style>body{}</style><form><input><button>b</button></form><p>keep</p>');
    expect(out).not.toContain('<style');
    expect(out).not.toContain('<form');
    expect(out).not.toContain('<input');
    expect(out).toContain('keep');
  });

  it('保留富文本常用标签与 SVG 图标（菜单图标依赖内联 svg）', () => {
    const out = sanitizeRichTextHtml(
      '<p><strong>b</strong><em>i</em><mark>m</mark></p><svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>'
    );
    expect(out).toContain('<strong>b</strong>');
    expect(out).toContain('<mark>m</mark>');
    expect(out).toContain('<svg');
    expect(out).toContain('<path');
  });

  it('iframe / object / embed 等承载标签一律移除', () => {
    const out = sanitizeRichTextHtml('<iframe src="https://evil.com"></iframe><object data="x"></object><embed src="y">');
    expect(out).not.toContain('iframe');
    expect(out).not.toContain('object');
    expect(out).not.toContain('embed');
  });
});
