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
    const out = sanitizeRichTextHtml(
      '<iframe src="https://evil.com"></iframe><object data="x"></object><embed src="y">'
    );
    expect(out).not.toContain('iframe');
    expect(out).not.toContain('object');
    expect(out).not.toContain('embed');
  });

  /**
   * 20261105-富文本表格展示端回归守卫。
   *
   * 共用富文本编辑器（components/workflow/RichTextEditor.vue）保存的表格在 HTML 里
   * 带 class="rich-editor-table"，展示端全部走 v-html + 本函数。
   * 消毒若把 class / 表格结构剥掉，global.css 里的全局边框规则就命中不了，
   * 各页面看到的表格又会退回「一堆没有分隔线的格子」。故锁死结构与类名。
   */
  it('保留表格结构与 rich-editor-table 类（展示端全局边框规则的命中前提）', () => {
    const out = sanitizeRichTextHtml(
      '<table class="rich-editor-table"><colgroup><col style="width: 120px"></colgroup>' +
        '<tbody><tr><th>表头</th><td>单元格</td></tr></tbody></table>'
    );

    expect(out).toContain('<table');
    expect(out).toContain('rich-editor-table');
    expect(out).toContain('<colgroup');
    expect(out).toContain('<th');
    expect(out).toContain('表头');
    expect(out).toContain('单元格');
  });
});
