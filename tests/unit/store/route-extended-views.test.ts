/**
 * Route Extended Views 单元测试
 * 测试 src/store/modules/route/extended-views.ts 中的设计器扩展视图映射
 */
import { describe, expect, it } from 'vitest';
import { extendedViews } from '@/store/modules/route/extended-views';

describe('Route Extended Views', () => {
  describe('extendedViews 映射表', () => {
    it('应包含 design-entry 主入口', () => {
      expect(extendedViews).toHaveProperty('design-entry');
      expect(typeof extendedViews['design-entry']).toBe('function');
    });

    it('应包含 design-entry_Editor', () => {
      expect(extendedViews).toHaveProperty('design-entry_Editor');
      expect(typeof extendedViews['design-entry_Editor']).toBe('function');
    });

    it('应包含 design-entry_Preview', () => {
      expect(extendedViews).toHaveProperty('design-entry_Preview');
      expect(typeof extendedViews['design-entry_Preview']).toBe('function');
    });

    it('应包含 design-entry_Home', () => {
      expect(extendedViews).toHaveProperty('design-entry_Home');
      expect(typeof extendedViews['design-entry_Home']).toBe('function');
    });

    it('应包含 design-entry_TemplateDetail', () => {
      expect(extendedViews).toHaveProperty('design-entry_TemplateDetail');
      expect(typeof extendedViews['design-entry_TemplateDetail']).toBe('function');
    });

    it('应包含 design-entry_UserTemplateDetail', () => {
      expect(extendedViews).toHaveProperty('design-entry_UserTemplateDetail');
      expect(typeof extendedViews['design-entry_UserTemplateDetail']).toBe('function');
    });

    it('应包含 design-entry_GlobalSearch', () => {
      expect(extendedViews).toHaveProperty('design-entry_GlobalSearch');
      expect(typeof extendedViews['design-entry_GlobalSearch']).toBe('function');
    });

    it('应包含 design-entry_MyFavorites', () => {
      expect(extendedViews).toHaveProperty('design-entry_MyFavorites');
      expect(typeof extendedViews['design-entry_MyFavorites']).toBe('function');
    });

    it('应包含 design-entry_Github', () => {
      expect(extendedViews).toHaveProperty('design-entry_Github');
      expect(typeof extendedViews['design-entry_Github']).toBe('function');
    });

    it('应包含 design-entry_Error401', () => {
      expect(extendedViews).toHaveProperty('design-entry_Error401');
      expect(typeof extendedViews['design-entry_Error401']).toBe('function');
    });

    it('应包含 design-entry_Error404', () => {
      expect(extendedViews).toHaveProperty('design-entry_Error404');
      expect(typeof extendedViews['design-entry_Error404']).toBe('function');
    });

    it('应包含 tool_gen_edit-table', () => {
      expect(extendedViews).toHaveProperty('tool_gen_edit-table');
      expect(typeof extendedViews['tool_gen_edit-table']).toBe('function');
    });
  });

  describe('视图类型验证', () => {
    it('所有视图应为懒加载函数', () => {
      Object.entries(extendedViews).forEach(([key, value]) => {
        expect(typeof value).toBe('function');
        expect(value.toString()).toContain('import'); // 懒加载应包含 import
      });
    });

    it('视图数量应符合预期（至少10个）', () => {
      expect(Object.keys(extendedViews).length).toBeGreaterThanOrEqual(10);
    });
  });
});
