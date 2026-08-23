/**
 * 桌面配置类型定义测试
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import type {
  ShortcutItem,
  DesktopConfig,
  DesktopConfigSaveDTO,
  CONFIG_TYPE,
  CONFIG_TYPE_OPTIONS,
  DEFAULT_SHORTCUTS,
} from '@/types/api/desktop';

describe('desktop.ts 类型定义测试', () => {
  describe('ShortcutItem 快捷方式项', () => {
    it('应该允许创建完整的快捷方式项', () => {
      const shortcut: ShortcutItem = {
        id: 1,
        name: '工作流申请',
        icon: 'i-carbon-document-signed',
        url: '/workflow/apply',
        sortOrder: 1,
      };

      expect(shortcut.name).toBe('工作流申请');
      expect(shortcut.icon).toBe('i-carbon-document-signed');
      expect(shortcut.url).toBe('/workflow/apply');
    });

    it('应该支持最小化创建', () => {
      const shortcut: ShortcutItem = {
        name: '我的申请',
        icon: 'i-carbon-task-complete',
        url: '/workflow/my-apply',
      };

      expect(shortcut.id).toBeUndefined();
      expect(shortcut.sortOrder).toBeUndefined();
    });
  });

  describe('DesktopConfig 桌面配置', () => {
    it('应该允许创建完整的桌面配置', () => {
      const config: DesktopConfig = {
        id: 1,
        userId: 'U001',
        configType: 1,
        configName: '我的桌面',
        configData: '{"theme": "dark", "widgets": []}',
        shortcuts: [
          { id: 1, name: '工作流申请', icon: 'i-carbon-document-signed', url: '/workflow/apply', sortOrder: 1 },
          { id: 2, name: '我的申请', icon: 'i-carbon-task-complete', url: '/workflow/my-apply', sortOrder: 2 },
        ],
        isDefault: 1,
        sortOrder: 1,
        status: 1,
        createBy: 'admin',
        createTime: '2026-04-01 00:00:00',
        updateBy: 'admin',
        updateTime: '2026-04-07 00:00:00',
      };

      expect(config.configName).toBe('我的桌面');
      expect(config.configType).toBe(1);
      expect(config.shortcuts).toHaveLength(2);
    });

    it('应该支持快捷方式配置类型', () => {
      const config: DesktopConfig = {
        id: 1,
        configType: CONFIG_TYPE.SHORTCUT,
        configName: '快捷方式配置',
      };

      expect(config.configType).toBe(1);
    });

    it('应该支持布局配置类型', () => {
      const config: DesktopConfig = {
        id: 2,
        configType: CONFIG_TYPE.LAYOUT,
        configName: '布局配置',
      };

      expect(config.configType).toBe(2);
    });

    it('应该支持主题配置类型', () => {
      const config: DesktopConfig = {
        id: 3,
        configType: CONFIG_TYPE.THEME,
        configName: '主题配置',
      };

      expect(config.configType).toBe(3);
    });
  });

  describe('DesktopConfigSaveDTO 桌面配置保存参数', () => {
    it('应该支持创建新配置', () => {
      const params: DesktopConfigSaveDTO = {
        configType: 1,
        configName: '新建桌面',
        configData: '{"shortcuts": []}',
        isDefault: 0,
        sortOrder: 1,
      };

      expect(params.configName).toBe('新建桌面');
      expect(params.id).toBeUndefined();
    });

    it('应该支持更新现有配置', () => {
      const params: DesktopConfigSaveDTO = {
        id: 1,
        configType: 1,
        configName: '更新桌面',
        configData: '{"shortcuts": [{"name": "新建", "url": "/new"}]}',
      };

      expect(params.id).toBe(1);
    });

    it('应该支持设置为默认配置', () => {
      const params: DesktopConfigSaveDTO = {
        id: 1,
        configType: 1,
        configName: '默认桌面',
        isDefault: 1,
      };

      expect(params.isDefault).toBe(1);
    });
  });

  describe('CONFIG_TYPE 配置类型枚举', () => {
    it('应该包含正确的配置类型', () => {
      expect(CONFIG_TYPE.SHORTCUT).toBe(1);
      expect(CONFIG_TYPE.LAYOUT).toBe(2);
      expect(CONFIG_TYPE.THEME).toBe(3);
    });

    it('应该使用as const断言', () => {
      expect(CONFIG_TYPE).toEqual({
        SHORTCUT: 1,
        LAYOUT: 2,
        THEME: 3,
      });
    });
  });

  describe('CONFIG_TYPE_OPTIONS 配置类型选项', () => {
    it('应该包含正确的选项', () => {
      expect(CONFIG_TYPE_OPTIONS).toHaveLength(3);
      expect(CONFIG_TYPE_OPTIONS[0]).toEqual({ value: 1, label: '快捷方式' });
      expect(CONFIG_TYPE_OPTIONS[1]).toEqual({ value: 2, label: '组件布局' });
      expect(CONFIG_TYPE_OPTIONS[2]).toEqual({ value: 3, label: '主题配置' });
    });
  });

  describe('DEFAULT_SHORTCUTS 默认快捷方式', () => {
    it('应该包含默认快捷方式', () => {
      expect(DEFAULT_SHORTCUTS).toBeDefined();
      expect(DEFAULT_SHORTCUTS.length).toBeGreaterThan(0);
    });

    it('应该包含工作流相关的快捷方式', () => {
      const workflowShortcuts = DEFAULT_SHORTCUTS.filter((s) => s.url.includes('workflow'));

      expect(workflowShortcuts.length).toBeGreaterThan(0);
    });

    it('每个默认快捷方式都应该有名称和URL', () => {
      DEFAULT_SHORTCUTS.forEach((shortcut) => {
        expect(shortcut.name).toBeDefined();
        expect(shortcut.url).toBeDefined();
      });
    });

    it('应该包含表单设计快捷方式', () => {
      const formDesign = DEFAULT_SHORTCUTS.find((s) => s.url.includes('form/design'));

      expect(formDesign).toBeDefined();
      expect(formDesign?.name).toBe('表单设计');
    });
  });
});
