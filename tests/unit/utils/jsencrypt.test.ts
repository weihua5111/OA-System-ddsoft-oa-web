/**
 * JSEncrypt RSA 加解密工具测试
 * 测试 src/utils/jsencrypt.ts 中所有导出函数
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { decrypt, encrypt } from '@/utils/jsencrypt';

describe('工具: jsencrypt RSA 加解密', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('encrypt - 加密函数', () => {
    it('应为可调用的函数', () => {
      expect(typeof encrypt).toBe('function');
    });

    it('应加密字符串并返回结果', () => {
      const result = encrypt('test string');
      expect(result).toBeDefined();
    });

    it('应加密用户名字符串', () => {
      const result = encrypt('admin');
      expect(result).toBeDefined();
    });

    it('应加密密码字符串', () => {
      const result = encrypt('password123');
      expect(result).toBeDefined();
    });

    it('应加密敏感信息', () => {
      const result = encrypt('credit-card-number-1234');
      expect(result).toBeDefined();
    });

    it('加密结果应为字符串', () => {
      const result = encrypt('test');
      expect(typeof result).toBe('string');
    });

    it('加密结果应非空', () => {
      const result = encrypt('test');
      expect(result).toBeTruthy();
    });

    it('不同输入应产生不同加密结果', () => {
      const result1 = encrypt('input1');
      const result2 = encrypt('input2');
      expect(result1).not.toBe(result2);
    });

    it('应处理空字符串', () => {
      const result = encrypt('');
      expect(result).toBeDefined();
      expect(typeof result).toBe('string');
    });

    it('应处理中文输入', () => {
      const result = encrypt('中文测试内容');
      expect(result).toBeDefined();
    });

    it('应处理特殊字符输入', () => {
      const result = encrypt('!@#$%^&*()');
      expect(result).toBeDefined();
    });

    it('应处理长字符串', () => {
      const longString = 'a'.repeat(1000);
      const result = encrypt(longString);
      expect(result).toBeDefined();
    });

    it('应处理 Unicode 字符', () => {
      const result = encrypt('你好世界 🌍 مرحبا');
      expect(result).toBeDefined();
    });

    it('应处理 JSON 字符串', () => {
      const result = encrypt('{"username":"admin","password":"123456"}');
      expect(result).toBeDefined();
    });

    it('加密结果长度应合理', () => {
      const result = encrypt('test');
      expect(result.length).toBeGreaterThan(10);
    });
  });

  describe('decrypt - 解密函数', () => {
    it('应为可调用的函数', () => {
      expect(typeof decrypt).toBe('function');
    });

    it('应解密字符串并返回结果', () => {
      const result = decrypt('encrypted string');
      expect(result).toBeDefined();
    });

    it('解密结果应为字符串', () => {
      const result = decrypt('some-encrypted-data');
      expect(typeof result).toBe('string');
    });
  });

  describe('加解密往返', () => {
    it('加密后解密应得到原文（使用测试密钥）', () => {
      const original = 'test-password-123';
      const encrypted = encrypt(original);
      const decrypted = decrypt(encrypted!);
      expect(decrypted).toBe(original);
    });

    it('加密解密应支持中文字符', () => {
      const original = '测试密码中文';
      const encrypted = encrypt(original);
      const decrypted = decrypt(encrypted!);
      expect(decrypted).toBe(original);
    });

    it('加密解密应支持特殊字符', () => {
      const original = 'P@$$w0rd!#$%^&*()';
      const encrypted = encrypt(original);
      const decrypted = decrypt(encrypted!);
      expect(decrypted).toBe(original);
    });

    it('加密解密应支持 JSON 格式', () => {
      const original = '{"username":"admin","password":"secret"}';
      const encrypted = encrypt(original);
      const decrypted = decrypt(encrypted!);
      expect(decrypted).toBe(original);
    });

    it('加密解密应支持空字符串', () => {
      const original = '';
      const encrypted = encrypt(original);
      const decrypted = decrypt(encrypted!);
      expect(decrypted).toBe(original);
    });
  });

  describe('RSA 密钥环境变量', () => {
    it('公钥环境变量应被定义', () => {
      expect(import.meta.env.VITE_APP_RSA_PUBLIC_KEY).toBeDefined();
    });

    it('私钥环境变量应被定义', () => {
      expect(import.meta.env.VITE_APP_RSA_PRIVATE_KEY).toBeDefined();
    });

    it('RSA 公钥应为非空字符串', () => {
      const publicKey = import.meta.env.VITE_APP_RSA_PUBLIC_KEY as string;
      expect(publicKey.length).toBeGreaterThan(0);
    });

    it('RSA 私钥应为非空字符串', () => {
      const privateKey = import.meta.env.VITE_APP_RSA_PRIVATE_KEY as string;
      expect(privateKey.length).toBeGreaterThan(0);
    });

    it('公钥应为有效的 RSA 公钥格式', () => {
      const publicKey = import.meta.env.VITE_APP_RSA_PUBLIC_KEY as string;
      expect(publicKey).toContain('-----BEGIN PUBLIC KEY-----');
      expect(publicKey).toContain('-----END PUBLIC KEY-----');
    });

    it('私钥应为有效的 RSA 私钥格式', () => {
      const privateKey = import.meta.env.VITE_APP_RSA_PRIVATE_KEY as string;
      expect(privateKey).toContain('-----BEGIN PRIVATE KEY-----');
      expect(privateKey).toContain('-----END PRIVATE KEY-----');
    });
  });

  describe('边界条件', () => {
    it('空字符串应被正常处理', () => {
      expect(() => encrypt('')).not.toThrow();
    });

    it('中文输入应被正常处理', () => {
      expect(() => encrypt('中文测试内容')).not.toThrow();
    });

    it('特殊字符输入应被正常处理', () => {
      expect(() => encrypt('!@#$%^&*()')).not.toThrow();
    });

    it('长字符串应被正常处理', () => {
      const longString = 'a'.repeat(1000);
      expect(() => encrypt(longString)).not.toThrow();
    });

    it('Unicode 字符串应被正常处理', () => {
      expect(() => encrypt('你好世界 🌍 مرحبا')).not.toThrow();
    });

    it('数字字符串应被正常处理', () => {
      expect(() => encrypt('1234567890')).not.toThrow();
    });

    it('混合内容应被正常处理', () => {
      const mixed = 'Admin123!@# 中文测试';
      expect(() => encrypt(mixed)).not.toThrow();
    });
  });
});
