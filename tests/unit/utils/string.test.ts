/**
 * 工具函数测试 - String Utilities
 * 测试字符串处理工具函数
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock regex patterns
const pattern1 = /[?&]name=([^&]*)(&|$)/;
const regTag = /<text.+?<\/text>/;
const regContent = /(?<=>).+?(?=<)/;
const reg1 = /a(\S*)b/;
const regAllCharacter = /---([\s\S]*)---$/m;

describe('String Utils', () => {
  describe('pattern1 - URL参数提取', () => {
    it('应该匹配 URL 中的 name 参数', () => {
      const url = '/api?name=john&age=30';
      const match = url.match(pattern1);

      expect(match).not.toBeNull();
      expect(match?.[1]).toBe('john');
    });

    it('应该处理没有后续参数的 name', () => {
      const url = '/api?name=john';
      const match = url.match(pattern1);

      expect(match).not.toBeNull();
      expect(match?.[1]).toBe('john');
    });

    it('应该处理 name 为空的情况', () => {
      const url = '/api?name=&age=30';
      const match = url.match(pattern1);

      expect(match).not.toBeNull();
      expect(match?.[1]).toBe('');
    });

    it('应该处理没有 name 参数的情况', () => {
      const url = '/api?age=30';
      const match = url.match(pattern1);

      expect(match).toBeNull();
    });
  });

  describe('regTag - 标签匹配', () => {
    it('应该匹配 XML/HTML 标签', () => {
      const text = '<text>Hello</text>';
      const match = text.match(regTag);

      expect(match).not.toBeNull();
    });

    it('应该匹配带属性的标签', () => {
      const text = '<text class="test" id="1">Content</text>';
      const match = text.match(regTag);

      expect(match).not.toBeNull();
      expect(match?.[0]).toContain('text');
    });

    it('应该处理多个标签', () => {
      const text = '<text>First</text><text>Second</text>';
      const matches = text.match(new RegExp(regTag, 'g'));

      expect(matches?.length).toBe(2);
    });
  });

  describe('regContent - 标签内容提取', () => {
    it('应该提取标签内的内容', () => {
      const text = '<div>Hello World</div>';
      const match = text.match(regContent);

      expect(match).not.toBeNull();
      expect(match?.[0]).toBe('Hello World');
    });

    it('应该处理嵌套标签', () => {
      const text = '<div><span>Inner</span></div>';
      const match = text.match(regContent);

      expect(match).not.toBeNull();
      expect(match?.[0]).toContain('Inner');
    });
  });

  describe('reg1 - 字符间内容匹配', () => {
    it('应该匹配两个字符之间的内容', () => {
      const text = 'aHelloWorldb';
      const match = text.match(reg1);

      expect(match).not.toBeNull();
      expect(match?.[1]).toBe('HelloWorld');
    });

    it('应该匹配多个字符', () => {
      const text = 'axxxxb';
      const match = text.match(reg1);

      expect(match?.[1]).toBe('xxxx');
    });

    it('应该贪婪匹配', () => {
      const text = 'a12345b';
      const match = text.match(reg1);

      expect(match?.[1]).toBe('12345');
    });
  });

  describe('regAllCharacter - 多行内容匹配', () => {
    it('应该匹配 --- 之间的所有内容', () => {
      const text = 'prefix\n---content\nmore content\n---suffix';
      const match = text.match(regAllCharacter);

      expect(match).not.toBeNull();
      expect(match?.[1]).toContain('content');
    });

    it('应该支持多行匹配', () => {
      const text = `---\nLine 1\nLine 2\nLine 3\n---`;
      const match = text.match(regAllCharacter);

      expect(match).not.toBeNull();
      expect(match?.[1]).toContain('Line 1');
      expect(match?.[1]).toContain('Line 3');
    });

    it('应该处理空内容', () => {
      const text = '---\n---';
      const match = text.match(regAllCharacter);

      expect(match).not.toBeNull();
    });
  });
});
