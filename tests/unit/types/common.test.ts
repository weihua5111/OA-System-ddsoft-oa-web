/**
 * 通用类型定义测试 (common.d.ts)
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';

describe('common.d.ts 类型定义测试', () => {
  describe('Common.Option', () => {
    it('应该正确表示选项类型', () => {
      const option: Common.Option = { value: '1', label: '选项一' };

      expect(option.value).toBe('1');
      expect(option.label).toBe('选项一');
    });

    it('应该支持泛型类型', () => {
      const option1: Common.Option<number> = { value: 1, label: '数字' };
      const option2: Common.Option<string, string> = { value: 'key', label: '标签' };

      expect(typeof option1.value).toBe('number');
      expect(typeof option2.value).toBe('string');
    });
  });

  describe('Common.Record', () => {
    it('应该正确表示记录类型', () => {
      const record: CommonType.Record = { name: '张三', age: '25' };

      expect(record.name).toBe('张三');
      expect(record.age).toBe('25');
    });
  });

  describe('CommonType.YesOrNo', () => {
    it('应该支持Y和N选项', () => {
      const yes: CommonType.YesOrNo = 'Y';
      const no: CommonType.YesOrNo = 'N';

      expect(yes).toBe('Y');
      expect(no).toBe('N');
    });
  });

  describe('CommonType.IdType', () => {
    it('应该支持string和number类型', () => {
      const strId: CommonType.IdType = 'user-001';
      const numId: CommonType.IdType = 100;

      expect(typeof strId).toBe('string');
      expect(typeof numId).toBe('number');
    });
  });

  describe('CommonType.RecordNullable', () => {
    it('应该允许字段为null', () => {
      const record: CommonType.RecordNullable<{ name: string; age: number }> = {
        name: '张三',
        age: null,
      };

      expect(record.name).toBe('张三');
      expect(record.age).toBeNull();
    });

    it('应该允许字段为undefined', () => {
      const record: CommonType.RecordNullable<{ name: string }> = {
        name: undefined,
      };

      expect(record.name).toBeUndefined();
    });
  });

  describe('Common.EnableStatus', () => {
    it('应该支持启用和停用状态', () => {
      const enabled: Common.EnableStatus = '0';
      const disabled: Common.EnableStatus = '1';

      expect(enabled).toBe('0');
      expect(disabled).toBe('1');
    });
  });

  describe('Common.VisibleStatus', () => {
    it('应该支持显示和隐藏状态', () => {
      const visible: Common.VisibleStatus = '0';
      const hidden: Common.VisibleStatus = '1';

      expect(visible).toBe('0');
      expect(hidden).toBe('1');
    });
  });

  describe('Common.YesOrNoStatus', () => {
    it('应该支持Y和N状态', () => {
      const yes: Common.YesOrNoStatus = 'Y';
      const no: Common.YesOrNoStatus = 'N';

      expect(yes).toBe('Y');
      expect(no).toBe('N');
    });
  });

  describe('Common.CommonRecord', () => {
    it('应该包含通用审计字段', () => {
      const record: Common.CommonRecord<{ id: number }> = {
        id: 1,
        createBy: 'admin',
        createTime: '2026-04-01 00:00:00',
        updateBy: 'admin',
        updateTime: '2026-04-07 00:00:00',
      };

      expect(record.createBy).toBe('admin');
      expect(record.updateBy).toBe('admin');
    });
  });

  describe('Common.CommonTenantRecord', () => {
    it('应该包含租户ID和审计字段', () => {
      const record: Common.CommonTenantRecord<{ id: number }> = {
        id: 1,
        tenantId: 'TENANT001',
        createBy: 'admin',
        createTime: '2026-04-01 00:00:00',
        updateBy: 'admin',
        updateTime: '2026-04-07 00:00:00',
      };

      expect(record.tenantId).toBe('TENANT001');
    });
  });

  describe('Common.PaginatingCommonParams', () => {
    it('应该包含分页参数', () => {
      const params: Common.PaginatingCommonParams = {
        pageNum: 1,
        pageSize: 20,
        total: 100,
      };

      expect(params.pageNum).toBe(1);
      expect(params.pageSize).toBe(20);
      expect(params.total).toBe(100);
    });
  });

  describe('Common.PaginatingQueryRecord', () => {
    it('应该包含分页记录', () => {
      const record: Common.PaginatingQueryRecord<{ id: number; name: string }> = {
        rows: [
          { id: 1, name: '张三' },
          { id: 2, name: '李四' },
        ],
        pageNum: 1,
        pageSize: 20,
        total: 100,
      };

      expect(record.rows).toHaveLength(2);
      expect(record.total).toBe(100);
    });
  });

  describe('Common.TreeConfig', () => {
    it('应该支持树配置', () => {
      const config: CommonType.TreeConfig<{ id: number; parentId: number }> = {
        idField: 'id',
        parentIdField: 'parentId',
        childrenField: 'children',
      };

      expect(config.idField).toBe('id');
      expect(config.parentIdField).toBe('parentId');
    });
  });
});
