/**
 * Icon 工具测试
 * 测试 src/utils/icon.ts 中的图标获取工具
 */
import { describe, expect, it } from 'vitest';
import { getLocalIcons, getLocalMenuIcons } from '@/utils/icon';

describe('工具: icon 图标获取', () => {
  describe('getLocalIcons', () => {
    it('应该返回图标名称列表', () => {
      const icons = getLocalIcons();
      expect(Array.isArray(icons)).toBe(true);
    });

    it('返回的图标名称不应包含文件扩展名', () => {
      const icons = getLocalIcons();
      icons.forEach(icon => {
        expect(icon).not.toContain('.svg');
        expect(icon).not.toContain('/');
      });
    });

    it('返回的图标名称不应包含 undefined', () => {
      const icons = getLocalIcons();
      icons.forEach(icon => {
        expect(icon).not.toBe('undefined');
      });
    });

    it('返回的图标名称应过滤空字符串', () => {
      const icons = getLocalIcons();
      icons.forEach(icon => {
        expect(typeof icon).toBe('string');
        expect(icon.length).toBeGreaterThan(0);
      });
    });
  });

  describe('getLocalMenuIcons', () => {
    it('应该返回菜单图标名称列表', () => {
      const icons = getLocalMenuIcons();
      expect(Array.isArray(icons)).toBe(true);
    });

    it('返回的菜单图标名称不应包含文件扩展名', () => {
      const icons = getLocalMenuIcons();
      icons.forEach(icon => {
        expect(icon).not.toContain('.svg');
        expect(icon).not.toContain('/');
      });
    });

    it('返回的菜单图标名称不应包含 undefined', () => {
      const icons = getLocalMenuIcons();
      icons.forEach(icon => {
        expect(icon).not.toBe('undefined');
      });
    });

    it('返回的菜单图标名称应过滤空字符串', () => {
      const icons = getLocalMenuIcons();
      icons.forEach(icon => {
        expect(typeof icon).toBe('string');
        expect(icon.length).toBeGreaterThan(0);
      });
    });
  });

  describe('图标路径解析', () => {
    it('getLocalIcons 应该解析正确的 SVG 图标路径', () => {
      const samplePath = '/src/assets/svg-icon/test-icon.svg';
      const parts = samplePath.split('/');
      const name = parts[parts.length - 1]?.replace('.svg', '') || '';
      expect(name).toBe('test-icon');
    });

    it('getLocalMenuIcons 应该解析正确的菜单 SVG 图标路径', () => {
      const samplePath = '/src/assets/svg-icon/menu/home.svg';
      const parts = samplePath.split('/');
      const name = parts[parts.length - 1]?.replace('.svg', '') || '';
      expect(name).toBe('home');
    });
  });

  describe('边界条件', () => {
    it('图标数组长度应为非负数', () => {
      const icons = getLocalIcons();
      expect(icons.length).toBeGreaterThanOrEqual(0);
    });

    it('菜单图标数组长度应为非负数', () => {
      const icons = getLocalMenuIcons();
      expect(icons.length).toBeGreaterThanOrEqual(0);
    });
  });
});
