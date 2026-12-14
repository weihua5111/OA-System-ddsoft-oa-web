/**
 * CSP 构建期插件回归测试（开源前独立安全审计 H1）。
 *
 * 锁住的是「不能被悄悄放宽」的安全属性：
 *  - frame-src 绝不回落 https://* 通配；
 *  - 非 https / 含通配的源一律丢弃；
 *  - 生产模式配置了值却全部非法时 fail-closed 抛错；
 *  - 三个占位符必须全部被替换，不能残留在产物里。
 *
 * 「生产未配置 connectExtra 仍回落 https://*」是当前历史兼容行为，
 * 这里只断言它会告警，不把通配本身当成正确行为固化。
 */
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  resolveConnectSrcValue,
  resolveFrameSrcValue,
  resolveScriptSrcExtra,
  resolveWsSrcValue,
  setupHtmlPlugin
} from '../../build/plugins/html';

type HtmlPluginLike = { transformIndexHtml?: unknown };

function transformOf(plugin: unknown): (html: string) => string {
  return (plugin as HtmlPluginLike).transformIndexHtml as (html: string) => string;
}

describe('CSP 源解析（审计 H1）', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('connect-src 只保留 https 且不含通配的条目', () => {
    expect(resolveConnectSrcValue('https://a.example.com http://b.example.com https://*.example.com')).toBe(
      'https://a.example.com'
    );
  });

  it('connect-src 条目全部非法时回落通配；生产模式配置非法会由插件直接抛错', () => {
    expect(resolveConnectSrcValue('http://b.example.com https://*.example.com')).toBe('https://*');
  });

  it('frame-src 空配置 / 通配 / http 都不产生任何附加源（绝不回落 https://*）', () => {
    expect(resolveFrameSrcValue(undefined)).toBe('');
    expect(resolveFrameSrcValue('')).toBe('');
    expect(resolveFrameSrcValue('https://*')).toBe('');
    expect(resolveFrameSrcValue('http://evil.example.com')).toBe('');
  });

  it('frame-src 合并 env 与业务源并去重，拒绝 http 与畸形 URL', () => {
    const value = resolveFrameSrcValue('https://kk.example.com', [
      'https://kk.example.com',
      'https://office.example.com:8443/path',
      'http://insecure.example.com',
      'not-a-url'
    ]);
    expect(value).toContain('https://kk.example.com');
    expect(value).toContain('https://office.example.com:8443');
    expect(value).not.toContain('http://');
    expect(value.split(' ').filter(part => part === 'https://kk.example.com')).toHaveLength(1);
  });

  it('ws 只接受 ws(s):// 且不含通配', () => {
    expect(resolveWsSrcValue('wss://im.example.com ws://localhost:9000 https://bad.example.com')).toBe(
      'wss://im.example.com ws://localhost:9000'
    );
    expect(resolveWsSrcValue('wss://*')).toBe('');
  });

  it('生产模式配置了值但全部非法时 fail-closed 抛错', () => {
    expect(() => setupHtmlPlugin('t', { mode: 'prod', connectExtra: 'http://bad.example.com' })).toThrow(
      /拒绝回落通配/u
    );
  });

  it('生产模式未配置白名单时显式告警（当前仍回落通配，需部署方枚举域名）', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const plugin = setupHtmlPlugin('t', { mode: 'prod' });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('https://*'));
    expect(transformOf(plugin)('<head>__CSP_CONNECT_WILDCARD__</head>')).toContain('https://*');
  });

  it('transformIndexHtml 替换全部四个占位符，产物不残留 token', () => {
    const plugin = setupHtmlPlugin('2026', {
      mode: 'test',
      connectExtra: 'https://api.example.com',
      frameExtra: 'https://kk.example.com',
      wsExtra: 'wss://im.example.com'
    });
    const out = transformOf(plugin)(
      '<head><meta content="connect __CSP_CONNECT_WILDCARD__ frame __CSP_FRAME_EXTRA__ ws __CSP_WS_EXTRA__ script __CSP_SCRIPT_EXTRA__"></head>'
    );
    expect(out).toContain('buildTime');
    expect(out).toContain('https://api.example.com');
    expect(out).toContain('https://kk.example.com');
    expect(out).toContain('wss://im.example.com');
    expect(out).not.toContain('__CSP_');
  });
});

/**
 * 20261115（审计 H1 收尾）：script-src 去 unsafe-* 的构建期行为。
 * 锁住的是「对外发布的生产产物不能悄悄带回 unsafe-*」这条安全属性。
 */
describe('script-src 严格化（审计 H1 收尾）', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('生产默认严格：script-src 附加指令为空', () => {
    expect(resolveScriptSrcExtra(undefined, 'prod')).toBe('');
    expect(resolveScriptSrcExtra('', 'prod')).toBe('');
    expect(resolveScriptSrcExtra('N', 'prod')).toBe('');
  });

  it('生产显式 Y 才放行 unsafe-eval，且绝不回带 unsafe-inline', () => {
    for (const value of ['Y', 'y', 'yes', 'TRUE', '1']) {
      expect(resolveScriptSrcExtra(value, 'prod')).toBe("'unsafe-eval'");
    }
    expect(resolveScriptSrcExtra('Y', 'prod')).not.toContain('unsafe-inline');
  });

  it('放行时打印风险登记告警（不能静默放宽）', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    resolveScriptSrcExtra('Y', 'prod');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('SECURITY.md'));
  });

  it('dev/test 保留两个 unsafe-*，但这些值不进生产产物', () => {
    for (const mode of ['dev', 'test', 'development']) {
      expect(resolveScriptSrcExtra(undefined, mode)).toBe("'unsafe-inline' 'unsafe-eval'");
    }
    expect(resolveScriptSrcExtra('Y', 'prod')).not.toContain('unsafe-inline');
  });

  it('生产构建的 meta CSP 不含任何 unsafe-*（script-src 只有 self）', () => {
    const plugin = setupHtmlPlugin('2026', { mode: 'prod' });
    const out = transformOf(plugin)('<head><meta content="script-src \'self\' __CSP_SCRIPT_EXTRA__"></head>');
    expect(out).toContain("script-src 'self'");
    expect(out).not.toContain('unsafe-inline');
    expect(out).not.toContain('unsafe-eval');
    expect(out).not.toContain('__CSP_');
  });

  it('index.html 的 script-src 必须含占位符（防止有人写死 unsafe-*）', async () => {
    const { readFile } = await import('node:fs/promises');
    const { resolve } = await import('node:path');
    // vitest 的 import.meta.url 不是 file:// 协议，用项目根 cwd 定位更稳
    const root = process.cwd();
    // 20261214：轻量预览入口（preview.html）已整体删除，入口只剩 index.html
    for (const name of ['index.html']) {
      const html = await readFile(resolve(root, name), 'utf8');
      // 只取 CSP meta 标签的 content，避免匹配到 HTML 注释里的说明文字
      const content = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/u.exec(html)?.[1] ?? '';
      const scriptSrc = /script-src\s+([^;]+);/u.exec(content)?.[1] ?? '';
      expect(scriptSrc, `${name} 缺少 script-src`).toContain('__CSP_SCRIPT_EXTRA__');
      expect(scriptSrc, `${name} 不应写死 unsafe-inline`).not.toContain('unsafe-inline');
      expect(scriptSrc, `${name} 不应写死 unsafe-eval`).not.toContain('unsafe-eval');
    }
  });
});
