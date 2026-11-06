/**
 * stripHtml 安全单测（FE-05：DOM XSS 残余回归守护）。
 * 用例必须构造真实的 img onerror 载荷，验证 DOMParser 方案不触发事件、仅取文本。
 */
/* eslint-disable no-script-url */

import { describe, expect, it } from 'vitest';
import { auditStatusMeta, stripHtml } from './info';

describe('stripHtml XSS 安全（FE-05）', () => {
  it('img onerror 载荷不触发、仅保留文本', () => {
    const out = stripHtml('<img src="x" onerror="window.xssFlag = 1">hello</img>');
    expect(out).toBe('hello');
    // DOMParser 解析不加载图片资源，onerror 不应被触发
    expect((globalThis as Record<string, unknown>).xssFlag).toBeUndefined();
  });

  it('script 与事件属性被剥离为纯文本', () => {
    const out = stripHtml('<script>alert(1)</script><p onclick="alert(2)">ok</p>');
    expect(out).toBe('ok');
    expect(out).not.toContain('<');
  });

  it('空串与仅空白输入返回空串', () => {
    expect(stripHtml('')).toBe('');
    expect(stripHtml(null)).toBe('');
    expect(stripHtml('   ')).toBe('');
  });

  it('超过 maxLen 截断并补省略号', () => {
    const long = `<p>${'字'.repeat(50)}</p>`;
    expect(stripHtml(long, 10)).toBe(`${'字'.repeat(10)}...`);
  });
});

/**
 * 审核状态字典口径（info 模块用 0/1/2，不是 wiki 模块的 pending/approved/rejected）。
 * 抄错域时表格整列恒显示「未知」，界面上看不出后端其实返回了正常值。
 */
describe('auditStatusMeta 状态字典（F3）', () => {
  it('0/1/2 分别映射待审核/已通过/已拒绝', () => {
    expect(auditStatusMeta('0')).toEqual({ type: 'warning', text: '待审核' });
    expect(auditStatusMeta('1')).toEqual({ type: 'success', text: '已通过' });
    expect(auditStatusMeta('2')).toEqual({ type: 'error', text: '已拒绝' });
  });

  it('wiki 域的值不再被当成 info 状态', () => {
    expect(auditStatusMeta('approved').text).toBe('approved');
  });

  it('字典外的值原样显示，不写「未知」这类占位词', () => {
    expect(auditStatusMeta('9')).toEqual({ type: 'default', text: '9' });
    expect(auditStatusMeta('')).toEqual({ type: 'default', text: '' });
    expect(auditStatusMeta(undefined).text).toBe('');
  });
});
