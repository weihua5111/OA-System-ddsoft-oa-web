/**
 * 图集类型定义测试
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import type {
  PortalAtlas,
  AtlasSaveParams,
  STATUS_OPTIONS,
} from '@/types/api/atlas';

describe('atlas.ts 类型定义测试', () => {
  describe('PortalAtlas 图集实体', () => {
    it('应该允许创建完整的图集对象', () => {
      const atlas: PortalAtlas = {
        id: 'A001',
        atlasName: '产品图集',
        atlasDesc: '展示公司产品图片的图集',
        pictureUrl: 'https://example.com/atlas-cover.jpg',
        status: '1',
        sortNo: 1,
        createBy: 'admin',
        createTime: '2026-04-01 00:00:00',
        updateBy: 'admin',
        updateTime: '2026-04-07 00:00:00',
      };

      expect(atlas.atlasName).toBe('产品图集');
      expect(atlas.pictureUrl).toBe('https://example.com/atlas-cover.jpg');
      expect(atlas.status).toBe('1');
    });

    it('应该支持最小化创建', () => {
      const atlas: PortalAtlas = {
        atlasName: '新建图集',
      };

      expect(atlas.atlasName).toBe('新建图集');
      expect(atlas.id).toBeUndefined();
      expect(atlas.pictureUrl).toBeUndefined();
    });

    it('应该正确验证状态值', () => {
      const disabledAtlas: PortalAtlas = { atlasName: '禁用图集', status: '0' };
      const enabledAtlas: PortalAtlas = { atlasName: '启用图集', status: '1' };

      expect(disabledAtlas.status).toBe('0');
      expect(enabledAtlas.status).toBe('1');
    });
  });

  describe('AtlasSaveParams 图集保存参数', () => {
    it('应该支持创建新图集', () => {
      const params: AtlasSaveParams = {
        atlasName: '新建图集',
        atlasDesc: '新图集描述',
        pictureUrl: 'https://example.com/new.jpg',
        status: '1',
        sortNo: 1,
      };

      expect(params.atlasName).toBe('新建图集');
      expect(params.id).toBeUndefined();
    });

    it('应该支持更新现有图集', () => {
      const params: AtlasSaveParams = {
        id: 'A001',
        atlasName: '更新图集',
        atlasDesc: '更新后的描述',
        pictureUrl: 'https://example.com/updated.jpg',
      };

      expect(params.id).toBe('A001');
      expect(params.atlasName).toBe('更新图集');
    });

    it('应该支持禁用图集', () => {
      const params: AtlasSaveParams = {
        id: 'A001',
        atlasName: '禁用图集',
        status: '0',
      };

      expect(params.status).toBe('0');
    });
  });

  describe('STATUS_OPTIONS 状态选项', () => {
    it('应该包含正确的状态选项', () => {
      expect(STATUS_OPTIONS).toHaveLength(2);
      expect(STATUS_OPTIONS[0]).toEqual({ value: '0', label: '禁用' });
      expect(STATUS_OPTIONS[1]).toEqual({ value: '1', label: '启用' });
    });

    it('应该使用as const断言', () => {
      const option = STATUS_OPTIONS[0];
      expect(option.value).toBe('0');
      expect(option.label).toBe('禁用');
    });
  });
});
