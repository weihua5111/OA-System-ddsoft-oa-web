import { describe, expect, it } from 'vitest';
import { decodeHtmlEntities } from '@/utils/htmlEntities';

describe('decodeHtmlEntities 纯文本实体解码', () => {
  it('解码常见命名实体', () => {
    expect(decodeHtmlEntities('&amp;&lt;&gt;&quot;&apos;&nbsp;')).toBe('&<>"\'\u00A0');
  });

  it('解码十进制与十六进制数字实体', () => {
    expect(decodeHtmlEntities('&#65;&#x42;')).toBe('AB');
  });

  it('单遍解码：&amp;lt; 只解成 &lt; 而非 <（与 textarea.value 语义一致）', () => {
    expect(decodeHtmlEntities('&amp;lt;')).toBe('&lt;');
  });

  it('字面标签文本原样保留，不被当标签剥掉', () => {
    expect(decodeHtmlEntities('<b>hi</b>')).toBe('<b>hi</b>');
  });

  it('textarea 逃逸载荷解码后仍是纯文本，不会变成可执行标签结构', () => {
    const payload = '&lt;/textarea&gt;&lt;img src=x onerror=alert(1)&gt;';
    expect(decodeHtmlEntities(payload)).toBe('</textarea><img src=x onerror=alert(1)>');
  });

  it('非法/越界码点原样保留，不抛异常', () => {
    expect(decodeHtmlEntities('&#0;&#x110000;&#xD800;')).toBe('&#0;&#x110000;&#xD800;');
  });

  it('空串与无实体文本原样返回', () => {
    expect(decodeHtmlEntities('')).toBe('');
    expect(decodeHtmlEntities('plain text')).toBe('plain text');
  });
});
