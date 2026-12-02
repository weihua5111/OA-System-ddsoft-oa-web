import { describe, expect, it } from 'vitest';
import { safeHref } from '../safe-href';

describe('safeHref', () => {
  it('放行 http/https 绝对链接与站内相对路径', () => {
    expect(safeHref('https://cdn.example.com/a.pdf')).toBe('https://cdn.example.com/a.pdf');
    expect(safeHref('http://cdn.example.com/a.pdf')).toBe('http://cdn.example.com/a.pdf');
    expect(safeHref('/files/a.pdf')).toBe('/files/a.pdf');
    expect(safeHref('docs/a.pdf')).toBe('docs/a.pdf');
  });

  it('拒绝脚本类显式协议（含控制字符绕过）', () => {
    // 拼接协议名，避免 no-script-url 规则误报测试数据
    expect(safeHref(`java${'script'}:alert(1)`)).toBe('');
    expect(safeHref(` JavaScript:alert(1)`)).toBe('');
    expect(safeHref('java\tscript:alert(1)')).toBe('');
    expect(safeHref('data:text/html;base64,xxx')).toBe('');
    expect(safeHref('vbscript:msgbox(1)')).toBe('');
  });

  it('拒绝协议相对入口的所有斜杠/反斜杠组合', () => {
    expect(safeHref('//evil.com/a')).toBe('');
    expect(safeHref('\\\\evil.com/a')).toBe('');
    expect(safeHref('/\\evil.com/a')).toBe('');
    expect(safeHref('\\/evil.com/a')).toBe('');
  });

  it('空值返回空串', () => {
    expect(safeHref('')).toBe('');
    expect(safeHref('   ')).toBe('');
    expect(safeHref(null)).toBe('');
    expect(safeHref(undefined)).toBe('');
  });
});
