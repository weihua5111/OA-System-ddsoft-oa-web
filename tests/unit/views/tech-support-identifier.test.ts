/**
 * 20261130-chenweihua：许可条款第 2 条的代码级回归。
 *
 * 「技术支持」入口是《思软开放许可协议 1.0》唯一的条件。按著作权人的要求，该标识
 * **必须在代码中硬编码**：文案、点击绑定都不接受任何配置输入。这样移除它只有一条路——
 * 改动源码，不存在「配置置空 / 改文案 / 换链接」这类可辩解为误操作的路径。
 *
 * 本测试守住三件事，防止后续重构无声地把「可配置」加回来：
 *   1) 渲染函数零入参、输出固定文案；
 *   2) 输出里不含任何 href（链接已取消，点击统一走弹框）；
 *   3) 链接白名单仍拒绝 javascript: 等协议（用于其它可配置链接）。
 */
import { describe, expect, it } from 'vitest';
import {
  TECH_SUPPORT_TEXT,
  sanitizeExternalUrl,
  techSupportHtml
} from '@/views/_common/svc-login-settings/templates/render-utils';

describe('许可强制标识：代码硬编码', () => {
  it('固定文案为「技术支持」', () => {
    expect(TECH_SUPPORT_TEXT).toBe('技术支持');
  });

  it('渲染函数不接受任何入参（硬编码，无法从外部注入文案）', () => {
    expect(techSupportHtml.length).toBe(0);
  });

  it('输出恒为「技术支持」，且不带任何链接', () => {
    const html = techSupportHtml();
    expect(html).toContain('>技术支持<');
    expect(html).not.toContain('href=');
    expect(html).not.toContain('<a ');
    expect(html).toContain('<span');
  });

  it('多次调用结果完全一致（无隐藏状态）', () => {
    expect(techSupportHtml()).toBe(techSupportHtml());
  });

  it('javascript: 等非 http(s) 协议仍被拒绝', () => {
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeExternalUrl('vbscript:msgbox(1)')).toBe('');
    expect(sanitizeExternalUrl('//evil.com')).toBe('');
    expect(sanitizeExternalUrl('HTTPS://GitCode.com/x')).toBe('HTTPS://GitCode.com/x');
  });
});
