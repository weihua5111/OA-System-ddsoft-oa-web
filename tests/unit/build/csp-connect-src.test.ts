import { describe, expect, it } from 'vitest';
import { resolveConnectSrcValue, setupHtmlPlugin } from '../../../build/plugins/html';

describe('CSP connect-src env 驱动收敛（L-5）', () => {
  it('未配置/空白 → 维持 https://* 通配（零破坏默认）', () => {
    expect(resolveConnectSrcValue(undefined)).toBe('https://*');
    expect(resolveConnectSrcValue('')).toBe('https://*');
    expect(resolveConnectSrcValue('   ')).toBe('https://*');
  });

  it('白名单条目 → 空格拼接替换', () => {
    expect(resolveConnectSrcValue('https://teable.example.com https://api.iconify.design')).toBe(
      'https://teable.example.com https://api.iconify.design'
    );
  });

  it('拒绝通配后门：含 * 或非 https 的条目丢弃', () => {
    // 全被丢弃 → 回落通配（宁与历史一致，不产出全拦死）
    expect(resolveConnectSrcValue('https://*')).toBe('https://*');
    expect(resolveConnectSrcValue('https://*.x.com')).toBe('https://*');
    expect(resolveConnectSrcValue('http://a.b')).toBe('https://*');
    // 混合时只留合法条目
    expect(resolveConnectSrcValue('https://ok.example https://* http://nope')).toBe('https://ok.example');
  });

  it('占位符替换在 dev 与 build 都生效（apply 不再限 build）', () => {
    const plugin = setupHtmlPlugin('T0', 'https://only.example');
    const html = '<head><meta content="connect-src \'self\' __CSP_CONNECT_WILDCARD__ ;"></head>';
    // @ts-expect-error transformIndexHtml 签名是重载联合，测试里按字符串入参直调
    const out = plugin.transformIndexHtml(html);
    expect(out).toContain("connect-src 'self' https://only.example ;");
    expect(out).not.toContain('__CSP_CONNECT_WILDCARD__');
    expect(plugin.apply).toBeUndefined();
  });

  it('未配置时占位符替换回原通配', () => {
    const plugin = setupHtmlPlugin('T0');
    const html = '<head>x __CSP_CONNECT_WILDCARD__ y</head>';
    // @ts-expect-error transformIndexHtml 签名是重载联合，测试里按字符串入参直调
    const out = plugin.transformIndexHtml(html);
    expect(out).toContain('x https://* y');
    expect(out).toContain('buildTime');
  });
});
