/**
 * 表单分组类型测试
 * @description 测试 onlineform/types.ts 中的类型定义
 */
import { describe, it, expect } from 'vitest';
import type {
  FormGroup,
  FormGroupTreeNode,
  FormGroupPageResult,
} from '@/service/api/onlineform/types';

describe('FormGroup 类型定义', () => {
  it('应该包含分组必要属性', () => {
    const g: FormGroup = {
      id: 'grp-1',
      groupName: '测试分组',
    };
    expect(g.id).toBe('grp-1');
    expect(g.groupName).toBe('测试分组');
  });

  it('应该支持所有可选属性', () => {
    const g: FormGroup = {
      id: 'grp-2',
      groupName: '完整分组',
      parentId: 'parent-1',
      parentName: '父分组',
      groupCode: 'test-group-code',
      sortNo: 10,
      source: 'form',
      typeStatus: '1',
      createBy: 'admin',
      createTime: '2024-01-01 00:00:00',
      updateBy: 'admin',
      updateTime: '2024-01-01 00:00:00',
      remark: '分组备注',
    };
    expect(g.parentId).toBe('parent-1');
    expect(g.sortNo).toBe(10);
    expect(g.source).toBe('form');
  });

  it('应该支持嵌套子分组', () => {
    const g: FormGroup = {
      id: 'grp-parent',
      groupName: '父分组',
      children: [
        { id: 'grp-child1', groupName: '子分组1' },
        { id: 'grp-child2', groupName: '子分组2' },
      ],
    };
    expect(g.children).toHaveLength(2);
    expect(g.children![0].groupName).toBe('子分组1');
  });
});

describe('FormGroupTreeNode 类型定义', () => {
  it('应该包含树节点必要属性', () => {
    const node: FormGroupTreeNode = {
      id: 'node-1',
      groupName: '树节点',
      parentId: '0',
    };
    expect(node.id).toBe('node-1');
    expect(node.parentId).toBe('0');
  });

  it('应该支持完整属性', () => {
    const node: FormGroupTreeNode = {
      id: 'node-2',
      groupName: '完整节点',
      parentId: 'parent-0',
      parentName: '父节点名称',
      groupCode: 'node-code',
      sortNo: 5,
      source: 'design',
      typeStatus: '1',
      children: [],
    };
    expect(node.parentName).toBe('父节点名称');
    expect(node.sortNo).toBe(5);
    expect(node.source).toBe('design');
  });

  it('应该支持嵌套子节点', () => {
    const node: FormGroupTreeNode = {
      id: 'root',
      groupName: '根节点',
      parentId: '0',
      children: [
        {
          id: 'child',
          groupName: '子节点',
          parentId: 'root',
          children: [],
        },
      ],
    };
    expect(node.children).toHaveLength(1);
    expect(node.children![0].children).toHaveLength(0);
  });
});

describe('FormGroupPageResult 类型定义', () => {
  it('应该包含分页信息', () => {
    const result: FormGroupPageResult = {
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 20,
    };
    expect(result.pageNo).toBe(1);
    expect(result.pageSize).toBe(20);
    expect(result.total).toBe(0);
  });

  it('应该包含分组列表', () => {
    const result: FormGroupPageResult = {
      list: [
        { id: 'g1', groupName: '分组1' },
        { id: 'g2', groupName: '分组2' },
        { id: 'g3', groupName: '分组3' },
      ],
      total: 100,
      pageNo: 2,
      pageSize: 20,
    };
    expect(result.list).toHaveLength(3);
    expect(result.total).toBe(100);
  });
});
