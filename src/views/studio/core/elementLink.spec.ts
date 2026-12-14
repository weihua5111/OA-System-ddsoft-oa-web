/**
 * elementLink 单测：链接的读取兜底、地址补全、弹窗尺寸换算、等价判定。
 *
 * 这一层是三条链路（面板回显 / 渲染光标 / 预览跳转）共用的判定源，
 * 任何一处口径错了都会表现为「面板看着有链接、预览点不开」这类难查的问题，
 * 所以用例只测纯函数本身，不牵 store 与组件。
 * 20261005-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ElementLink } from '../types/link';
import {
  ELEMENT_LINK_DEFAULT,
  LINK_SIZE_MAX,
  LINK_SIZE_MIN,
  clampLinkSize,
  hasElementLink,
  normalizeLinkUrl,
  readElementLink,
  resolveLinkTarget,
  sameElementLink
} from './elementLink';

function link(patch: Partial<ElementLink> = {}): ElementLink {
  return { ...ELEMENT_LINK_DEFAULT, url: 'https://example.com', ...patch };
}

describe('normalizeLinkUrl 地址补全', () => {
  it('没写协议时补 https://', () => {
    expect(normalizeLinkUrl('www.example.com')).toBe('https://www.example.com');
    expect(normalizeLinkUrl('example.com/a?b=1')).toBe('https://example.com/a?b=1');
  });

  it('已有协议原样保留（大小写不敏感）', () => {
    expect(normalizeLinkUrl('https://example.com')).toBe('https://example.com');
    expect(normalizeLinkUrl('HTTP://example.com')).toBe('HTTP://example.com');
    expect(normalizeLinkUrl('mailto:a@b.com')).toBe('mailto:a@b.com');
    expect(normalizeLinkUrl('tel:10086')).toBe('tel:10086');
  });

  it('站内相对地址不补协议，否则会变成打不开的 https:///home', () => {
    expect(normalizeLinkUrl('/studio/preview/1/2')).toBe('/studio/preview/1/2');
  });

  // 20261112-chenweihua：审计 C2 回归——危险协议必须被拒绝，防查看者点击即同源执行
  // 协议名分段拼接后再传：直接写字面量会被 no-script-url 当成真实的 script URL 拦下
  const SCRIPT_SCHEME = ['java', 'script:'].join('');
  const SCRIPT_SCHEME_MIXED = ['JaVa', 'ScRiPt:'].join('');
  it(`${SCRIPT_SCHEME}/data:/vbscript: 等危险协议一律返回空串`, () => {
    expect(normalizeLinkUrl(`${SCRIPT_SCHEME}alert(1)`)).toBe('');
    expect(normalizeLinkUrl(`${SCRIPT_SCHEME_MIXED}alert(1)`)).toBe('');
    expect(normalizeLinkUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(normalizeLinkUrl('vbscript:msgbox(1)')).toBe('');
    expect(normalizeLinkUrl('file:///etc/passwd')).toBe('');
  });

  it('首尾空白先裁掉；空值返回空串', () => {
    expect(normalizeLinkUrl('  https://example.com  ')).toBe('https://example.com');
    expect(normalizeLinkUrl('   ')).toBe('');
    expect(normalizeLinkUrl(undefined)).toBe('');
    expect(normalizeLinkUrl(123)).toBe('');
  });
});

describe('clampLinkSize 尺寸夹取', () => {
  it('低于下限抬到下限，高于上限压到上限', () => {
    expect(clampLinkSize(1, 800)).toBe(LINK_SIZE_MIN);
    expect(clampLinkSize(99999, 800)).toBe(LINK_SIZE_MAX);
  });

  it('数字字符串按数字处理，小数取整', () => {
    expect(clampLinkSize('320', 800)).toBe(320);
    expect(clampLinkSize(300.6, 800)).toBe(301);
  });

  it('非有限数沿用兜底值', () => {
    expect(clampLinkSize(undefined, 800)).toBe(800);
    expect(clampLinkSize(null, 600)).toBe(600);
    expect(clampLinkSize('abc', 600)).toBe(600);
    expect(clampLinkSize(Number.NaN, 600)).toBe(600);
  });
});

describe('readElementLink 读取兜底', () => {
  it('空值 / 非对象 / 空 URL 一律视为没有链接', () => {
    expect(readElementLink(undefined)).toBeNull();
    expect(readElementLink(null)).toBeNull();
    expect(readElementLink('https://example.com')).toBeNull();
    expect(readElementLink({})).toBeNull();
    expect(readElementLink({ url: '   ' })).toBeNull();
  });

  it('缺字段时补齐默认值，URL 去空白', () => {
    expect(readElementLink({ url: ' example.com ' })).toEqual({ ...ELEMENT_LINK_DEFAULT, url: 'example.com' });
  });

  it('非法枚举值退回默认档位', () => {
    const parsed = readElementLink({
      url: 'a.com',
      openType: 'popup',
      windowSizeType: 'huge',
      widthUnit: 'em',
      heightUnit: 42
    });
    expect(parsed).toEqual({ ...ELEMENT_LINK_DEFAULT, url: 'a.com' });
  });

  it('越界尺寸夹回区间内', () => {
    const parsed = readElementLink({ url: 'a.com', windowWidth: 10, windowHeight: 99999 });
    expect(parsed?.windowWidth).toBe(LINK_SIZE_MIN);
    expect(parsed?.windowHeight).toBe(LINK_SIZE_MAX);
  });
});

describe('hasElementLink 判定', () => {
  it('只认「对象 + 非空 url」，不构造对象', () => {
    expect(hasElementLink(undefined)).toBe(false);
    expect(hasElementLink({})).toBe(false);
    expect(hasElementLink({ url: '' })).toBe(false);
    expect(hasElementLink({ url: '  ' })).toBe(false);
    expect(hasElementLink({ url: 'a.com' })).toBe(true);
  });
});

describe('resolveLinkTarget 打开方式', () => {
  it('新窗口：只回地址，补协议', () => {
    expect(resolveLinkTarget(link({ openType: 'blank', url: 'a.com' }))).toEqual({
      mode: 'blank',
      url: 'https://a.com'
    });
  });

  it('固定档位换算成 px 尺寸', () => {
    expect(resolveLinkTarget(link({ windowSizeType: 'small' }))).toEqual({
      mode: 'modal',
      url: 'https://example.com',
      width: '400px',
      height: '300px'
    });
    expect(resolveLinkTarget(link({ windowSizeType: 'medium' }))).toMatchObject({ width: '600px', height: '450px' });
    expect(resolveLinkTarget(link({ windowSizeType: 'large' }))).toMatchObject({ width: '800px', height: '600px' });
  });

  it('全屏铺满弹窗容器', () => {
    expect(resolveLinkTarget(link({ windowSizeType: 'fullscreen' }))).toMatchObject({ width: '100%', height: '100%' });
  });

  it('自定义档位带单位，越界值夹取', () => {
    expect(resolveLinkTarget(link({ windowWidth: 320, windowHeight: 480 }))).toMatchObject({
      width: '320px',
      height: '480px'
    });
    expect(resolveLinkTarget(link({ windowWidth: 90, heightUnit: '%' }))).toMatchObject({
      width: '100px',
      height: '600%'
    });
  });

  it('档位异常时退回自定义，仍能给出可用尺寸', () => {
    const target = resolveLinkTarget({ ...link(), windowSizeType: 'huge' as ElementLink['windowSizeType'] });
    expect(target).toMatchObject({ width: '800px', height: '600px' });
  });
});

describe('sameElementLink 等价判定', () => {
  it('同引用、逐字段相同都算等价', () => {
    const base = link();
    expect(sameElementLink(base, base)).toBe(true);
    expect(sameElementLink(base, { ...base })).toBe(true);
  });

  it('任一字段不同即不等价', () => {
    expect(sameElementLink(link(), link({ windowWidth: 801 }))).toBe(false);
    expect(sameElementLink(link(), link({ openType: 'blank' }))).toBe(false);
  });

  it('缺值场景不误判为等价', () => {
    expect(sameElementLink(null, link())).toBe(false);
    expect(sameElementLink(undefined, undefined)).toBe(true);
    expect(sameElementLink({ url: 'a.com' }, link())).toBe(false);
  });
});
