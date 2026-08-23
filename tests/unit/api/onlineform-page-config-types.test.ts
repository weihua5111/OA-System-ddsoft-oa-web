/**
 * 页面配置类型测试
 * @description 测试 onlineform/page-config-types.ts 中的类型定义
 */
import { describe, it, expect } from 'vitest';
import type {
  PageConfig,
  PageConfigQuery,
  PageConfigPageResult,
  PageComponentTemplate,
  ComponentTree,
  ComponentPosition,
  ComponentItem,
  PageLayoutConfig,
} from '@/service/api/onlineform/page-config-types';

describe('PageConfig 类型定义', () => {
  it('应该包含必要属性', () => {
    const config: PageConfig = {
      pageCode: 'page-001',
      pageName: '测试页面',
      configType: 'layout',
      configData: '{}',
      configDesc: '页面配置描述',
    };
    expect(config.pageCode).toBe('page-001');
    expect(config.pageName).toBe('测试页面');
  });

  it('应该支持所有可选属性', () => {
    const config: PageConfig = {
      id: 'config-1',
      pageCode: 'code',
      pageName: '名称',
      configType: 'component',
      configData: '{"key": "value"}',
      configDesc: '描述',
      createBy: 'admin',
      createTime: '2024-01-01 00:00:00',
      updateBy: 'admin',
      updateTime: '2024-01-01 00:00:00',
      remark: '备注',
    };
    expect(config.id).toBe('config-1');
    expect(config.createBy).toBe('admin');
  });
});

describe('PageConfigQuery 类型定义', () => {
  it('应该支持查询参数', () => {
    const query: PageConfigQuery = {
      pageCode: 'search-code',
      pageName: '搜索名称',
      configType: 'layout',
      configDesc: '搜索描述',
      pageNum: 1,
      pageSize: 20,
      orderByColumn: 'createTime',
      isAsc: 'desc',
    };
    expect(query.pageCode).toBe('search-code');
    expect(query.pageNum).toBe(1);
  });

  it('应该支持空查询', () => {
    const query: PageConfigQuery = {};
    expect(query.pageCode).toBeUndefined();
  });
});

describe('PageConfigPageResult 类型定义', () => {
  it('应该包含分页信息', () => {
    const result: PageConfigPageResult = {
      records: [],
      total: 0,
      pageNum: 1,
      pageSize: 10,
    };
    expect(result.pageNum).toBe(1);
    expect(result.pageSize).toBe(10);
  });
});

describe('PageComponentTemplate 类型定义', () => {
  it('应该包含组件模板必要属性', () => {
    const template: PageComponentTemplate = {
      componentCode: 'button',
      componentName: '按钮组件',
      componentType: 'action',
      defaultConfig: '{}',
      propsSchema: '{}',
      category: 'func',
      icon: 'icon-url',
      sortNo: 1,
    };
    expect(template.componentCode).toBe('button');
    expect(template.componentName).toBe('按钮组件');
    expect(template.category).toBe('func');
  });

  it('应该支持分类类型', () => {
    const categories: PageComponentTemplate['category'][] = ['layout', 'content', 'chart', 'func', 'other'];
    categories.forEach((cat) => {
      const template: PageComponentTemplate = {
        componentCode: 'test',
        componentName: '测试',
        category: cat,
      };
      expect(template.category).toBe(cat);
    });
  });
});

describe('ComponentTree 类型定义', () => {
  it('应该包含树形结构信息', () => {
    const tree: ComponentTree = {
      key: 'layout',
      label: '布局组件',
      children: [],
    };
    expect(tree.key).toBe('layout');
    expect(tree.label).toBe('布局组件');
  });

  it('应该包含子组件列表', () => {
    const tree: ComponentTree = {
      key: 'content',
      label: '内容组件',
      children: [
        { componentCode: 'text', componentName: '文本', category: 'content' },
        { componentCode: 'image', componentName: '图片', category: 'content' },
      ],
    };
    expect(tree.children).toHaveLength(2);
  });
});

describe('ComponentPosition 类型定义', () => {
  it('应该包含位置信息', () => {
    const position: ComponentPosition = {
      row: 0,
      col: 1,
      rowSpan: 2,
      colSpan: 1,
    };
    expect(position.row).toBe(0);
    expect(position.col).toBe(1);
    expect(position.rowSpan).toBe(2);
  });

  it('应该支持默认跨度', () => {
    const position: ComponentPosition = {
      row: 0,
      col: 0,
    };
    expect(position.rowSpan).toBeUndefined();
  });
});

describe('ComponentItem 类型定义', () => {
  it('应该包含组件项完整信息', () => {
    const item: ComponentItem = {
      id: 'item-1',
      type: 'button',
      position: { row: 0, col: 0 },
      config: { label: '提交', type: 'primary' },
    };
    expect(item.id).toBe('item-1');
    expect(item.type).toBe('button');
    expect(item.position.row).toBe(0);
    expect(item.config.label).toBe('提交');
  });
});

describe('PageLayoutConfig 类型定义', () => {
  it('应该包含布局配置', () => {
    const layout: PageLayoutConfig = {
      layout: 'grid',
      columns: 3,
      gap: 10,
      components: [],
    };
    expect(layout.layout).toBe('grid');
    expect(layout.columns).toBe(3);
    expect(layout.gap).toBe(10);
  });

  it('应该支持不同的布局类型', () => {
    const layouts: PageLayoutConfig['layout'][] = ['grid', 'flex', 'stack'];
    layouts.forEach((layoutType) => {
      const layout: PageLayoutConfig = {
        layout: layoutType,
        components: [],
      };
      expect(layout.layout).toBe(layoutType);
    });
  });

  it('应该包含组件列表', () => {
    const layout: PageLayoutConfig = {
      layout: 'flex',
      components: [
        { id: '1', type: 'button', position: { row: 0, col: 0 }, config: {} },
        { id: '2', type: 'input', position: { row: 0, col: 1 }, config: {} },
      ],
    };
    expect(layout.components).toHaveLength(2);
  });
});
