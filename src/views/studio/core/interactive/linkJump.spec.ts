/**
 * 预览态链接跳转判定（先写测试，红）。
 * 20261013-chenweihua
 *
 * 依赖：core/elementLink.ts（URL 归一）、core/specific/read.ts
 * 被依赖：engine/dom/DomNode.vue onPointerDown（readonly 分支）
 * 约束：
 *   1. 纯函数，不碰 window —— 真实跳转由调用方执行，否则单测里会真开标签页。
 *   2. 「预览态普通点击即跳转、编辑态要 Alt+点」这个差异必须落在纯函数里判定，
 *      埋在组件的 pointerdown 里既无法断言，改错了也只有手点页面才发现。
 */

import { describe, expect, it } from 'vitest';
import { resolveButtonLinkJump } from './linkJump';

describe('linkJump · 按钮 href 跳转判定', () => {
  // 面板 SpecificPanel.vue:4909 的 placeholder 是 'https://'，
  // 引导用户填完整地址；readHttpUrl 只放行 http(s) 绝对地址是有意的安全边界。
  const btn = { type: 'button', props: { href: 'https://example.com' } };

  it('预览态普通点击即跳转 —— 预览没有拖拽，Alt 的约束不成立', () => {
    expect(resolveButtonLinkJump(btn, { readonly: true, altKey: false })).toEqual({
      open: true,
      url: 'https://example.com',
      newTab: true
    });
  });

  it('编辑态不按 Alt 不跳 —— 要留给选中与拖拽', () => {
    expect(resolveButtonLinkJump(btn, { readonly: false, altKey: false }).open).toBe(false);
  });

  it('编辑态 Alt+点跳转，与改动前行为一致', () => {
    const r = resolveButtonLinkJump(btn, { readonly: false, altKey: true });
    expect(r.open).toBe(true);
    if (r.open) expect(r.url).toBe('https://example.com');
  });

  it('预览态 Alt+点不跳 —— 已在新标签打开，再开一次是重复动作', () => {
    expect(resolveButtonLinkJump(btn, { readonly: true, altKey: true }).open).toBe(false);
  });

  it('非按钮节点永不跳', () => {
    expect(
      resolveButtonLinkJump({ type: 'rect', props: { href: 'https://a.com' } }, { readonly: true, altKey: false }).open
    ).toBe(false);
  });

  it('按钮无 href 时不跳', () => {
    expect(resolveButtonLinkJump({ type: 'button', props: {} }, { readonly: true, altKey: false }).open).toBe(false);
  });

  it('禁用态按钮不跳（disabled 优先于一切）', () => {
    const dis = { type: 'button', props: { href: 'https://a.com', disabled: true } };
    expect(resolveButtonLinkJump(dis, { readonly: true, altKey: false }).open).toBe(false);
  });

  it('openInNewTab=false 时同标签跳转', () => {
    const same = { type: 'button', props: { href: 'https://a.com', openInNewTab: false } };
    expect(resolveButtonLinkJump(same, { readonly: true, altKey: false })).toEqual({
      open: true,
      url: 'https://a.com',
      newTab: false
    });
  });

  it('非 http(s) 协议不跳（readHttpUrl 已拦，这里再确认一次）', () => {
    // scheme 走数组 join 而不是字面量拼接：这里要的就是把 script 协议喂进函数、
    // 断言它被安全边界拦下，字面量会被 eslint 的 no-script-url / no-useless-concat 拦掉。
    const scheme = ['java', 'script:alert(1)'].join('');
    const js = { type: 'button', props: { href: scheme } };
    expect(resolveButtonLinkJump(js, { readonly: true, altKey: false }).open).toBe(false);
  });

  it('站内相对地址不放行：按钮 href 只认 http(s) 绝对地址', () => {
    const rel = { type: 'button', props: { href: '/studio/preview/1/2' } };
    expect(resolveButtonLinkJump(rel, { readonly: true, altKey: false }).open).toBe(false);
  });
});
