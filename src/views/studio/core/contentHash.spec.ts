/**
 * 内容指纹单测（P2 短路保存）。
 * 20260929-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { contentHash } from './contentHash';

describe('contentHash', () => {
  it('相同内容得到相同指纹', () => {
    const json = '{"nodes":[],"comments":[],"view":{"x":0,"y":0,"zoom":1}}';
    expect(contentHash(json)).toBe(contentHash(json));
  });

  it('空串稳定且结果非空', () => {
    expect(contentHash('')).toBe(contentHash(''));
    expect(contentHash('')).not.toBe('');
  });

  it('内容变化必然换指纹', () => {
    expect(contentHash('a')).not.toBe(contentHash('b'));
    expect(contentHash('{"x":1}')).not.toBe(contentHash('{"x":2}'));
    expect(contentHash('{"x":12}')).not.toBe(contentHash('{"x":21}'));
  });

  it('长度不同不会撞（长度已拼进指纹）', () => {
    expect(contentHash('a')).not.toBe(contentHash('aa'));
  });

  it('中文与代理对稳定，尾部空格可识别', () => {
    const text = '页面内容😀🎨';
    expect(contentHash(text)).toBe(contentHash(text));
    expect(contentHash(text)).not.toBe(contentHash(`${text} `));
  });

  it('大字符串的局部差异也能识别（模拟 MB 级快照）', () => {
    const base = 'x'.repeat(200000);
    expect(contentHash(`${base}a`)).not.toBe(contentHash(`${base}b`));
  });
});
