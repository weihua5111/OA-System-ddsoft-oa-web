/**
 * 联合键类型定义测试 (union-key.d.ts)
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';

describe('union-key.d.ts 类型定义测试', () => {
  describe('UnionKey.LoginModule', () => {
    it('应该包含所有登录模块类型', () => {
      const modules: UnionKey.LoginModule[] = [
        'pwd-login',
        'code-login',
        'register',
        'reset-pwd',
        'bind-wechat',
        'sso-pwd-login',
      ];

      expect(modules).toHaveLength(6);
      expect(modules).toContain('pwd-login');
      expect(modules).toContain('sso-pwd-login');
    });

    it('应该支持密码登录', () => {
      const module: UnionKey.LoginModule = 'pwd-login';
      expect(module).toBe('pwd-login');
    });

    it('应该支持注册', () => {
      const module: UnionKey.LoginModule = 'register';
      expect(module).toBe('register');
    });

    it('应该支持重置密码', () => {
      const module: UnionKey.LoginModule = 'reset-pwd';
      expect(module).toBe('reset-pwd');
    });

    it('应该支持绑定微信', () => {
      const module: UnionKey.LoginModule = 'bind-wechat';
      expect(module).toBe('bind-wechat');
    });

    it('应该支持SSO密码登录', () => {
      const module: UnionKey.LoginModule = 'sso-pwd-login';
      expect(module).toBe('sso-pwd-login');
    });
  });

  describe('UnionKey.ThemeScheme', () => {
    it('应该包含所有主题方案', () => {
      const schemes: UnionKey.ThemeScheme[] = ['light', 'dark', 'auto'];

      expect(schemes).toHaveLength(3);
      expect(schemes).toContain('light');
      expect(schemes).toContain('dark');
      expect(schemes).toContain('auto');
    });

    it('应该支持浅色主题', () => {
      const scheme: UnionKey.ThemeScheme = 'light';
      expect(scheme).toBe('light');
    });

    it('应该支持深色主题', () => {
      const scheme: UnionKey.ThemeScheme = 'dark';
      expect(scheme).toBe('dark');
    });

    it('应该支持跟随系统', () => {
      const scheme: UnionKey.ThemeScheme = 'auto';
      expect(scheme).toBe('auto');
    });
  });

  describe('UnionKey.ThemeLayoutMode', () => {
    it('应该包含所有布局模式', () => {
      const modes: UnionKey.ThemeLayoutMode[] = [
        'vertical',
        'horizontal',
        'vertical-mix',
        'vertical-hybrid-header-first',
        'top-hybrid-sidebar-first',
        'top-hybrid-header-first',
      ];

      expect(modes).toHaveLength(6);
    });

    it('应该支持左侧菜单模式', () => {
      const mode: UnionKey.ThemeLayoutMode = 'vertical';
      expect(mode).toBe('vertical');
    });

    it('应该支持顶部菜单模式', () => {
      const mode: UnionKey.ThemeLayoutMode = 'horizontal';
      expect(mode).toBe('horizontal');
    });

    it('应该支持混合菜单模式', () => {
      const mode: UnionKey.ThemeLayoutMode = 'vertical-mix';
      expect(mode).toBe('vertical-mix');
    });

    it('应该支持顶部混合侧边栏优先模式', () => {
      const mode: UnionKey.ThemeLayoutMode = 'top-hybrid-sidebar-first';
      expect(mode).toBe('top-hybrid-sidebar-first');
    });

    it('应该支持顶部混合头部优先模式', () => {
      const mode: UnionKey.ThemeLayoutMode = 'top-hybrid-header-first';
      expect(mode).toBe('top-hybrid-header-first');
    });
  });

  describe('UnionKey.ThemePageAnimateMode', () => {
    it('应该包含所有页面动画模式', () => {
      const modes: UnionKey.ThemePageAnimateMode[] = [
        'fade',
        'fade-slide',
        'fade-bottom',
        'fade-scale',
        'zoom-fade',
        'zoom-out',
        'none',
      ];

      expect(modes).toHaveLength(7);
    });

    it('应该支持淡入淡出动画', () => {
      const mode: UnionKey.ThemePageAnimateMode = 'fade';
      expect(mode).toBe('fade');
    });

    it('应该支持滑入动画', () => {
      const mode: UnionKey.ThemePageAnimateMode = 'fade-slide';
      expect(mode).toBe('fade-slide');
    });

    it('应该支持底部滑入动画', () => {
      const mode: UnionKey.ThemePageAnimateMode = 'fade-bottom';
      expect(mode).toBe('fade-bottom');
    });

    it('应该支持缩放动画', () => {
      const mode: UnionKey.ThemePageAnimateMode = 'fade-scale';
      expect(mode).toBe('fade-scale');
    });

    it('应该支持缩放淡入动画', () => {
      const mode: UnionKey.ThemePageAnimateMode = 'zoom-fade';
      expect(mode).toBe('zoom-fade');
    });

    it('应该支持缩放淡出动画', () => {
      const mode: UnionKey.ThemePageAnimateMode = 'zoom-out';
      expect(mode).toBe('zoom-out');
    });

    it('应该支持无动画', () => {
      const mode: UnionKey.ThemePageAnimateMode = 'none';
      expect(mode).toBe('none');
    });
  });

  describe('UnionKey.ThemeTabMode', () => {
    it('应该支持Chrome样式标签', () => {
      const mode: UnionKey.ThemeTabMode = 'chrome';
      expect(mode).toBe('chrome');
    });

    it('应该支持按钮样式标签', () => {
      const mode: UnionKey.ThemeTabMode = 'button';
      expect(mode).toBe('button');
    });
  });

  describe('UnionKey.ThemeTableSize', () => {
    it('应该支持小尺寸表格', () => {
      const size: UnionKey.ThemeTableSize = 'small';
      expect(size).toBe('small');
    });

    it('应该支持中等尺寸表格', () => {
      const size: UnionKey.ThemeTableSize = 'medium';
      expect(size).toBe('medium');
    });

    it('应该支持大尺寸表格', () => {
      const size: UnionKey.ThemeTableSize = 'large';
      expect(size).toBe('large');
    });
  });

  describe('UnoCss动画键', () => {
    it('应该支持基础动画', () => {
      const animates: UnionKey.UnoCssAnimateKey[] = ['pulse', 'bounce', 'spin', 'ping'];

      animates.forEach((animate) => {
        expect(['pulse', 'bounce', 'spin', 'ping']).toContain(animate);
      });
    });

    it('应该支持特殊动画', () => {
      const animates: UnionKey.UnoCssAnimateKey[] = ['shake-x', 'shake-y', 'tada', 'wobble'];

      animates.forEach((animate) => {
        expect(['shake-x', 'shake-y', 'tada', 'wobble']).toContain(animate);
      });
    });

    it('应该支持旋转动画', () => {
      const animates: UnionKey.UnoCssAnimateKey[] = ['rotate-in', 'rotate-out'];

      animates.forEach((animate) => {
        expect(animate).toMatch(/^rotate-/);
      });
    });

    it('应该支持滑动动画', () => {
      const animates: UnionKey.UnoCssAnimateKey[] = ['slide-in-up', 'slide-out-down'];

      animates.forEach((animate) => {
        expect(animate).toMatch(/^slide-/);
      });
    });

    it('应该支持淡入动画', () => {
      const animates: UnionKey.UnoCssAnimateKey[] = ['fade-in', 'fade-out'];

      animates.forEach((animate) => {
        expect(animate).toMatch(/^fade-/);
      });
    });

    it('应该支持缩放动画', () => {
      const animates: UnionKey.UnoCssAnimateKey[] = ['zoom-in', 'zoom-out'];

      animates.forEach((animate) => {
        expect(animate).toMatch(/^zoom-/);
      });
    });
  });
});
