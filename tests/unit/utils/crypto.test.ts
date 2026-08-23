/**
 * Crypto 加密工具测试
 * 测试 src/utils/crypto.ts 中所有导出函数
 */
import { describe, it, expect } from 'vitest';
import {
  generateAesKey,
  encryptBase64,
  decryptBase64,
  encryptWithAes,
  decryptWithAes
} from '@/utils/crypto';

describe('工具: crypto 加密', () => {
  describe('generateAesKey', () => {
    it('应该生成有效的 WordArray', () => {
      const key = generateAesKey();
      expect(key).toBeDefined();
      expect(key).toHaveProperty('words');
      expect(key).toHaveProperty('sigBytes');
    });

    it('每次调用应生成不同的密钥', () => {
      const key1 = generateAesKey();
      const key2 = generateAesKey();
      expect(key1.words.join(',')).not.toBe(key2.words.join(','));
    });

    it('生成的密钥应有 32 字符的 sigBytes', () => {
      const key = generateAesKey();
      expect(key.sigBytes).toBe(32);
    });

    it('生成的密钥应包含有效字符', () => {
      const key = generateAesKey();
      const keyStr = key.toString();
      expect(keyStr.length).toBeGreaterThan(0);
      expect(keyStr.length).toBeLessThanOrEqual(50);
    });
  });

  describe('encryptBase64', () => {
    it('应该将 WordArray 转为 Base64 字符串', () => {
      const key = generateAesKey();
      const encrypted = encryptBase64(key);
      expect(typeof encrypted).toBe('string');
      expect(encrypted.length).toBeGreaterThan(0);
    });

    it('加密结果应为有效的 Base64', () => {
      const key = generateAesKey();
      const encrypted = encryptBase64(key);
      expect(() => atob(encrypted)).not.toThrow();
    });

    it('不同密钥应产生不同 Base64', () => {
      const key1 = generateAesKey();
      const key2 = generateAesKey();
      expect(encryptBase64(key1)).not.toBe(encryptBase64(key2));
    });
  });

  describe('decryptBase64', () => {
    it('应该将 Base64 字符串转为 WordArray', () => {
      const key = generateAesKey();
      const encrypted = encryptBase64(key);
      const decrypted = decryptBase64(encrypted);
      expect(decrypted).toBeDefined();
      expect(decrypted).toHaveProperty('words');
      expect(decrypted).toHaveProperty('sigBytes');
    });

    it('往返加解密应保持密钥一致', () => {
      const key = generateAesKey();
      const encrypted = encryptBase64(key);
      const decrypted = decryptBase64(encrypted);
      expect(decrypted.words.join(',')).toBe(key.words.join(','));
      expect(decrypted.sigBytes).toBe(key.sigBytes);
    });
  });

  describe('encryptWithAes', () => {
    it('应该返回加密字符串', () => {
      const key = generateAesKey();
      const encrypted = encryptWithAes('hello world', key);
      expect(typeof encrypted).toBe('string');
      expect(encrypted.length).toBeGreaterThan(0);
    });

    it('加密后内容应与原文不同', () => {
      const key = generateAesKey();
      const original = 'secret message';
      const encrypted = encryptWithAes(original, key);
      expect(encrypted).not.toBe(original);
    });

    it('相同输入应产生相同输出', () => {
      const key = generateAesKey();
      const msg = 'consistent message';
      const enc1 = encryptWithAes(msg, key);
      const enc2 = encryptWithAes(msg, key);
      expect(enc1).toBe(enc2);
    });

    it('不同密钥应产生不同密文', () => {
      const key1 = generateAesKey();
      const key2 = generateAesKey();
      const msg = 'same message';
      expect(encryptWithAes(msg, key1)).not.toBe(encryptWithAes(msg, key2));
    });

    it('应该处理空字符串', () => {
      const key = generateAesKey();
      expect(() => encryptWithAes('', key)).not.toThrow();
    });

    it('应该处理中文内容', () => {
      const key = generateAesKey();
      const msg = '这是一条加密的中文消息';
      const encrypted = encryptWithAes(msg, key);
      expect(encrypted).toBeDefined();
      expect(encrypted.length).toBeGreaterThan(0);
    });

    it('应该处理特殊字符', () => {
      const key = generateAesKey();
      const msg = '!@#$%^&*()_+-=[]{}|;:\'",./<>?`~';
      const encrypted = encryptWithAes(msg, key);
      expect(encrypted).toBeDefined();
    });

    it('应该处理超长字符串', () => {
      const key = generateAesKey();
      const msg = 'a'.repeat(10000);
      const encrypted = encryptWithAes(msg, key);
      expect(encrypted).toBeDefined();
      expect(encrypted.length).toBeGreaterThan(0);
    });

    it('应该处理 JSON 数据', () => {
      const key = generateAesKey();
      const obj = { name: 'test', age: 25, items: [1, 2, 3] };
      const encrypted = encryptWithAes(JSON.stringify(obj), key);
      expect(encrypted).toBeDefined();
    });
  });

  describe('decryptWithAes', () => {
    it('应该正确解密加密后的内容', () => {
      const key = generateAesKey();
      const original = 'hello world';
      const encrypted = encryptWithAes(original, key);
      const decrypted = decryptWithAes(encrypted, key);
      expect(decrypted).toBe(original);
    });

    it('往返加解密应保持数据一致', () => {
      const key = generateAesKey();
      const messages = [
        '简单文本',
        'Hello World!',
        'Mixed 中文 and English',
        '数字 123 和符号 !@#',
        '第一行\n第二行\t制表符',
        '{"key":"value","num":42}',
        '[1, 2, 3, "four"]'
      ];
      messages.forEach(msg => {
        const encrypted = encryptWithAes(msg, key);
        const decrypted = decryptWithAes(encrypted, key);
        expect(decrypted).toBe(msg);
      });
    });

    it('应该处理空字符串', () => {
      const key = generateAesKey();
      const encrypted = encryptWithAes('', key);
      const decrypted = decryptWithAes(encrypted, key);
      expect(decrypted).toBe('');
    });

    it('应该处理中文内容', () => {
      const key = generateAesKey();
      const original = '这是一条加密的中文消息';
      const encrypted = encryptWithAes(original, key);
      const decrypted = decryptWithAes(encrypted, key);
      expect(decrypted).toBe(original);
    });

    it('应该处理特殊字符', () => {
      const key = generateAesKey();
      const original = '!@#$%^&*()_+-=[]{}|;:\'",./<>?`~';
      const encrypted = encryptWithAes(original, key);
      const decrypted = decryptWithAes(encrypted, key);
      expect(decrypted).toBe(original);
    });

    it('应该处理超长字符串', () => {
      const key = generateAesKey();
      const original = 'x'.repeat(10000);
      const encrypted = encryptWithAes(original, key);
      const decrypted = decryptWithAes(encrypted, key);
      expect(decrypted).toBe(original);
    });

    it('应该处理 JSON 数据', () => {
      const key = generateAesKey();
      const original = JSON.stringify({ name: 'test', age: 25, items: [1, 2, 3] });
      const encrypted = encryptWithAes(original, key);
      const decrypted = decryptWithAes(encrypted, key);
      expect(JSON.parse(decrypted)).toEqual(JSON.parse(original));
    });

    it('错误密钥解密应返回非原内容', () => {
      const key1 = generateAesKey();
      const key2 = generateAesKey();
      const original = 'secret';
      const encrypted = encryptWithAes(original, key1);
      const wrongDecrypted = decryptWithAes(encrypted, key2);
      expect(wrongDecrypted).not.toBe(original);
    });
  });

  describe('集成场景', () => {
    it('完整加解密流程', () => {
      const aesKey = generateAesKey();
      const originalMessage = '机密消息，包含敏感数据 12345';
      const encrypted = encryptWithAes(originalMessage, aesKey);
      expect(encrypted).toBeDefined();
      expect(encrypted.length).toBeGreaterThan(0);
      const decrypted = decryptWithAes(encrypted, aesKey);
      expect(decrypted).toBe(originalMessage);
    });

    it('批量消息加解密', () => {
      const key = generateAesKey();
      const messages = ['消息1', '消息2', '消息3', '消息4', '消息5'];
      const encryptedMessages = messages.map(msg => encryptWithAes(msg, key));
      const decryptedMessages = encryptedMessages.map(enc => decryptWithAes(enc, key));
      expect(decryptedMessages).toEqual(messages);
    });

    it('加密后使用 Base64 编码传输', () => {
      const key = generateAesKey();
      const message = 'Base64 传输测试';
      const encrypted = encryptWithAes(message, key);
      const keyBase64 = encryptBase64(key);
      expect(() => atob(keyBase64)).not.toThrow();
      const decoded = decryptBase64(keyBase64);
      const decrypted = decryptWithAes(encrypted, decoded);
      expect(decrypted).toBe(message);
    });
  });
});
