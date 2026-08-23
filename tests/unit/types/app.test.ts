/**
 * 应用全局类型定义测试 (app.d.ts)
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';

describe('app.d.ts 类型定义测试', () => {
  describe('App.Theme.ThemeSetting', () => {
    it('应该包含主题方案配置', () => {
      const setting: App.Theme.ThemeSetting = {
        themeScheme: 'light',
        grayscale: false,
        colourWeakness: false,
        recommendColor: true,
        themeColor: '#1890ff',
        themeRadius: 8,
        otherColor: {
          info: '#909399',
          success: '#67c23a',
          warning: '#e6a23c',
          error: '#f56c6c',
        },
        isInfoFollowPrimary: true,
        layout: {
          mode: 'vertical',
          scrollMode: 'content',
        },
        page: {
          animate: true,
          animateMode: 'fade-slide',
        },
        header: {
          height: 64,
          breadcrumb: {
            visible: true,
            showIcon: true,
          },
          multilingual: {
            visible: true,
          },
          globalSearch: {
            visible: true,
          },
        },
        tab: {
          visible: true,
          cache: true,
          height: 44,
          mode: 'chrome',
          closeTabByMiddleClick: true,
        },
        fixedHeaderAndTab: true,
        sider: {
          inverted: false,
          width: 200,
          collapsedWidth: 64,
          mixWidth: 80,
          mixCollapsedWidth: 48,
          mixChildMenuWidth: 200,
          autoSelectFirstMenu: false,
        },
        footer: {
          visible: false,
          fixed: false,
          height: 48,
          right: false,
        },
        watermark: {
          visible: false,
          text: '',
          enableUserName: false,
          enableTime: false,
          timeFormat: 'YYYY-MM-DD HH:mm:ss',
        },
        table: {
          bordered: false,
          bottomBordered: true,
          singleColumn: false,
          singleLine: true,
          size: 'medium',
          striped: false,
        },
        tokens: {
          light: {
            colors: {
              nprogress: undefined,
              container: '#ffffff',
              layout: '#ffffff',
              inverted: '#001529',
              'base-text': '#000000',
            },
            boxShadow: {
              header: 'none',
              sider: 'none',
              tab: 'none',
            },
          },
        },
      };

      expect(setting.themeScheme).toBe('light');
      expect(setting.themeColor).toBe('#1890ff');
      expect(setting.layout.mode).toBe('vertical');
    });

    it('应该支持深色主题', () => {
      const setting: App.Theme.ThemeSetting = {
        themeScheme: 'dark',
        grayscale: false,
        colourWeakness: false,
        recommendColor: false,
        themeColor: '#1890ff',
        themeRadius: 8,
        otherColor: {
          info: '#909399',
          success: '#67c23a',
          warning: '#e6a23c',
          error: '#f56c6c',
        },
        isInfoFollowPrimary: true,
        layout: {
          mode: 'horizontal',
          scrollMode: 'content',
        },
        page: {
          animate: true,
          animateMode: 'fade',
        },
        header: {
          height: 64,
          breadcrumb: {
            visible: true,
            showIcon: false,
          },
          multilingual: {
            visible: false,
          },
          globalSearch: {
            visible: true,
          },
        },
        tab: {
          visible: true,
          cache: false,
          height: 44,
          mode: 'button',
          closeTabByMiddleClick: false,
        },
        fixedHeaderAndTab: false,
        sider: {
          inverted: true,
          width: 200,
          collapsedWidth: 64,
          mixWidth: 80,
          mixCollapsedWidth: 48,
          mixChildMenuWidth: 200,
          autoSelectFirstMenu: true,
        },
        footer: {
          visible: true,
          fixed: true,
          height: 48,
          right: true,
        },
        watermark: {
          visible: true,
          text: 'FlowEngine',
          enableUserName: true,
          enableTime: true,
          timeFormat: 'YYYY-MM-DD HH:mm',
        },
        table: {
          bordered: true,
          bottomBordered: true,
          singleColumn: true,
          singleLine: false,
          size: 'small',
          striped: true,
        },
        tokens: {
          light: {
            colors: {
              container: '#ffffff',
              layout: '#ffffff',
              inverted: '#001529',
              'base-text': '#000000',
            },
            boxShadow: {
              header: 'none',
              sider: 'none',
              tab: 'none',
            },
          },
          dark: {
            colors: {
              container: '#141414',
              layout: '#141414',
              inverted: '#ffffff',
              'base-text': '#ffffff',
            },
          },
        },
      };

      expect(setting.themeScheme).toBe('dark');
      expect(setting.sider.inverted).toBe(true);
      expect(setting.tokens.dark).toBeDefined();
    });
  });

  describe('App.Global.Tab', () => {
    it('应该正确表示标签页', () => {
      const tab: App.Global.Tab = {
        id: 'tab-1',
        label: '首页',
        newLabel: undefined,
        oldLabel: undefined,
        routeKey: 'home',
        routePath: '/home',
        fullPath: '/home',
        fixedIndex: null,
        icon: 'i-carbon-home',
        localIcon: undefined,
        i18nKey: null,
      };

      expect(tab.id).toBe('tab-1');
      expect(tab.label).toBe('首页');
    });
  });

  describe('App.I18n.LangType', () => {
    it('应该支持中英文', () => {
      const zh: App.I18n.LangType = 'zh-CN';
      const en: App.I18n.LangType = 'en-US';

      expect(zh).toBe('zh-CN');
      expect(en).toBe('en-US');
    });
  });

  describe('App.Service.Response', () => {
    it('应该正确表示服务响应', () => {
      const response: App.Service.Response<{ name: string }> = {
        code: '0000',
        msg: 'success',
        data: { name: 'test' },
        rows: [{ name: 'row1' }],
        total: 100,
      };

      expect(response.code).toBe('0000');
      expect(response.data.name).toBe('test');
      expect(response.rows).toHaveLength(1);
      expect(response.total).toBe(100);
    });
  });

  describe('UnionKey.ThemeScheme', () => {
    it('应该支持所有主题方案', () => {
      const light: UnionKey.ThemeScheme = 'light';
      const dark: UnionKey.ThemeScheme = 'dark';
      const auto: UnionKey.ThemeScheme = 'auto';

      expect(light).toBe('light');
      expect(dark).toBe('dark');
      expect(auto).toBe('auto');
    });
  });

  describe('UnionKey.ThemeLayoutMode', () => {
    it('应该支持所有布局模式', () => {
      const modes: UnionKey.ThemeLayoutMode[] = [
        'vertical',
        'horizontal',
        'vertical-mix',
        'vertical-hybrid-header-first',
        'top-hybrid-sidebar-first',
        'top-hybrid-header-first',
      ];

      modes.forEach((mode) => {
        expect([
          'vertical',
          'horizontal',
          'vertical-mix',
          'vertical-hybrid-header-first',
          'top-hybrid-sidebar-first',
          'top-hybrid-header-first',
        ]).toContain(mode);
      });
    });
  });

  describe('UnionKey.ThemePageAnimateMode', () => {
    it('应该支持所有页面动画模式', () => {
      const modes: UnionKey.ThemePageAnimateMode[] = [
        'fade',
        'fade-slide',
        'fade-bottom',
        'fade-scale',
        'zoom-fade',
        'zoom-out',
        'none',
      ];

      modes.forEach((mode) => {
        expect([
          'fade',
          'fade-slide',
          'fade-bottom',
          'fade-scale',
          'zoom-fade',
          'zoom-out',
          'none',
        ]).toContain(mode);
      });
    });
  });

  describe('UnionKey.ThemeTableSize', () => {
    it('应该支持所有表格尺寸', () => {
      const sizes: UnionKey.ThemeTableSize[] = ['small', 'medium', 'large'];

      sizes.forEach((size) => {
        expect(['small', 'medium', 'large']).toContain(size);
      });
    });
  });

  describe('UnionKey.LoginModule', () => {
    it('应该支持所有登录模块', () => {
      const modules: UnionKey.LoginModule[] = [
        'pwd-login',
        'code-login',
        'register',
        'reset-pwd',
        'bind-wechat',
        'sso-pwd-login',
      ];

      modules.forEach((module) => {
        expect([
          'pwd-login',
          'code-login',
          'register',
          'reset-pwd',
          'bind-wechat',
          'sso-pwd-login',
        ]).toContain(module);
      });
    });
  });
});
