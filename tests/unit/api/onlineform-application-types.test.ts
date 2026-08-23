/**
 * 业务应用类型测试
 * @description 测试 application-types.ts 中的类型定义
 */
import { describe, it, expect } from 'vitest';
import type {
  FormApplication,
  FormApplicationQuery,
  FormApplicationGroup,
  FormApplicationGroupTreeNode,
  FormApplicationPageResult,
} from '@/service/api/onlineform/application-types';

describe('FormApplication 类型定义', () => {
  it('应包含必填属性 appName', () => {
    const app: FormApplication = {
      appName: '测试应用',
    };
    expect(app.appName).toBe('测试应用');
  });

  it('应支持所有可选属性', () => {
    const app: FormApplication = {
      id: 'app-001',
      appName: '完整应用',
      appCode: 'full-app',
      appGroup: 'group-1',
      appGroupName: '主应用分组',
      description: '这是一个完整的应用示例',
      icon: 'app-icon.png',
      appUrl: 'https://example.com/app',
      appType: '1',
      linkType: '1',
      linkUrl: '/pages/app',
      openMode: '1',
      tableFormId: 'form-123',
      busFlowId: 'flow-456',
      busFlowStepId: 'step-789',
      appShowStatus: '1',
      source: 'manual',
      recommend: '1',
      boutique: '0',
      selected: '1',
      price: 299,
      sortNo: 10,
      useCount: 500,
      badgeCount: 3,
      createBy: 'admin',
      createTime: '2024-01-01 10:00:00',
      updateBy: 'admin',
      updateTime: '2024-01-15 14:30:00',
      remark: '重要应用',
    };
    expect(app.id).toBe('app-001');
    expect(app.price).toBe(299);
    expect(app.useCount).toBe(500);
    expect(app.recommend).toBe('1');
    expect(app.boutique).toBe('0');
  });

  it('应支持最小属性集', () => {
    const app: FormApplication = { appName: '最小应用' };
    expect(app.appName).toBe('最小应用');
    expect(app.id).toBeUndefined();
    expect(app.appCode).toBeUndefined();
  });

  it('应支持工作流关联字段', () => {
    const app: FormApplication = {
      appName: '审批应用',
      tableFormId: 'form-workflow',
      busFlowId: 'flow-approval',
      busFlowStepId: 'step-approval-1',
    };
    expect(app.tableFormId).toBe('form-workflow');
    expect(app.busFlowId).toBe('flow-approval');
    expect(app.busFlowStepId).toBe('step-approval-1');
  });

  it('应支持营销标记字段', () => {
    const app: FormApplication = {
      appName: '营销应用',
      recommend: '1',
      boutique: '1',
      selected: '1',
      price: 99,
    };
    expect(app.recommend).toBe('1');
    expect(app.boutique).toBe('1');
    expect(app.selected).toBe('1');
    expect(app.price).toBe(99);
  });

  it('应支持显示状态字段', () => {
    const app: FormApplication = {
      appName: '隐藏应用',
      appShowStatus: '0',
    };
    expect(app.appShowStatus).toBe('0');
  });

  it('应支持链接相关字段', () => {
    const app: FormApplication = {
      appName: '链接应用',
      linkType: 'iframe',
      linkUrl: '/link/to/app',
      openMode: 'newWindow',
    };
    expect(app.linkType).toBe('iframe');
    expect(app.linkUrl).toBe('/link/to/app');
    expect(app.openMode).toBe('newWindow');
  });

  it('应支持审计字段', () => {
    const app: FormApplication = {
      appName: '审计应用',
      createBy: 'creator',
      createTime: '2024-02-01 09:00:00',
      updateBy: 'updater',
      updateTime: '2024-02-15 16:00:00',
      remark: '最后更新备注',
    };
    expect(app.createBy).toBe('creator');
    expect(app.updateBy).toBe('updater');
    expect(app.remark).toBe('最后更新备注');
  });
});

describe('FormApplicationQuery 类型定义', () => {
  it('应支持所有查询参数', () => {
    const query: FormApplicationQuery = {
      appName: '搜索关键词',
      appGroup: 'group-1',
      appType: '2',
      appShowStatus: '1',
      source: 'market',
      recommend: '1',
      boutique: '1',
      pageNum: 2,
      pageSize: 20,
      orderByColumn: 'createTime',
      isAsc: 'desc',
    };
    expect(query.appName).toBe('搜索关键词');
    expect(query.pageNum).toBe(2);
    expect(query.pageSize).toBe(20);
    expect(query.orderByColumn).toBe('createTime');
    expect(query.isAsc).toBe('desc');
  });

  it('应支持空查询', () => {
    const query: FormApplicationQuery = {};
    expect(query.appName).toBeUndefined();
    expect(query.pageNum).toBeUndefined();
    expect(query.pageSize).toBeUndefined();
  });

  it('应支持默认分页参数', () => {
    const query: FormApplicationQuery = {
      pageNum: 1,
      pageSize: 10,
    };
    expect(query.pageNum).toBe(1);
    expect(query.pageSize).toBe(10);
  });

  it('应支持排序参数', () => {
    const query: FormApplicationQuery = {
      orderByColumn: 'sortNo',
      isAsc: 'asc',
    };
    expect(query.orderByColumn).toBe('sortNo');
    expect(query.isAsc).toBe('asc');
  });

  it('应支持分类筛选', () => {
    const query: FormApplicationQuery = {
      appGroup: 'group-finance',
      appType: '1',
      source: 'manual',
    };
    expect(query.appGroup).toBe('group-finance');
    expect(query.appType).toBe('1');
    expect(query.source).toBe('manual');
  });

  it('应支持推荐和精品筛选', () => {
    const query: FormApplicationQuery = {
      recommend: '1',
      boutique: '1',
    };
    expect(query.recommend).toBe('1');
    expect(query.boutique).toBe('1');
  });
});

describe('FormApplicationPageResult 类型定义', () => {
  it('应包含分页信息和列表', () => {
    const result: FormApplicationPageResult = {
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
    };
    expect(result.pageNo).toBe(1);
    expect(result.pageSize).toBe(10);
    expect(result.list).toEqual([]);
    expect(result.total).toBe(0);
  });

  it('应包含应用列表数据', () => {
    const result: FormApplicationPageResult = {
      list: [
        { id: '1', appName: '应用1' },
        { id: '2', appName: '应用2' },
        { id: '3', appName: '应用3' },
      ],
      total: 50,
      pageNo: 1,
      pageSize: 10,
    };
    expect(result.list).toHaveLength(3);
    expect(result.total).toBe(50);
  });

  it('应支持多页分页结果', () => {
    const result: FormApplicationPageResult = {
      list: [
        { id: '11', appName: '应用11' },
        { id: '12', appName: '应用12' },
      ],
      total: 100,
      pageNo: 2,
      pageSize: 10,
    };
    expect(result.pageNo).toBe(2);
    expect(result.list).toHaveLength(2);
  });

  it('应支持空列表', () => {
    const result: FormApplicationPageResult = {
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 20,
    };
    expect(result.list).toHaveLength(0);
    expect(result.total).toBe(0);
  });
});

describe('FormApplicationGroup 类型定义', () => {
  it('应包含必填属性 groupName', () => {
    const group: FormApplicationGroup = {
      groupName: '测试分组',
    };
    expect(group.groupName).toBe('测试分组');
  });

  it('应支持所有可选属性', () => {
    const group: FormApplicationGroup = {
      id: 'grp-001',
      groupName: '完整分组',
      parentId: 'parent-grp',
      groupCode: 'full-group-code',
      icon: 'group-icon.png',
      description: '分组详细描述',
      sortNo: 5,
      source: 'system',
      typeStatus: '1',
      pcShow: '1',
      appShow: '0',
      badgeCount: 10,
      createBy: 'admin',
      createTime: '2024-01-01 08:00:00',
      updateBy: 'admin',
      updateTime: '2024-01-10 12:00:00',
      remark: '分组备注',
    };
    expect(group.id).toBe('grp-001');
    expect(group.parentId).toBe('parent-grp');
    expect(group.sortNo).toBe(5);
    expect(group.badgeCount).toBe(10);
    expect(group.typeStatus).toBe('1');
  });

  it('应支持最小属性集', () => {
    const group: FormApplicationGroup = { groupName: '最小分组' };
    expect(group.groupName).toBe('最小分组');
    expect(group.id).toBeUndefined();
  });

  it('应支持子分组嵌套', () => {
    const group: FormApplicationGroup = {
      groupName: '父分组',
      children: [
        { groupName: '子分组1' },
        { groupName: '子分组2' },
      ],
    };
    expect(group.children).toHaveLength(2);
    expect(group.children![0].groupName).toBe('子分组1');
  });

  it('应支持多级嵌套', () => {
    const group: FormApplicationGroup = {
      groupName: '一级分组',
      children: [
        {
          groupName: '二级分组',
          children: [
            { groupName: '三级分组' },
          ],
        },
        { groupName: '二级分组2' },
      ],
    };
    expect(group.children).toHaveLength(2);
    expect(group.children![0].children).toHaveLength(1);
    expect(group.children![0].children![0].groupName).toBe('三级分组');
  });

  it('应支持显示控制字段', () => {
    const group: FormApplicationGroup = {
      groupName: '显示控制分组',
      pcShow: '1',
      appShow: '1',
    };
    expect(group.pcShow).toBe('1');
    expect(group.appShow).toBe('1');
  });

  it('应支持审计字段', () => {
    const group: FormApplicationGroup = {
      groupName: '审计分组',
      createBy: 'creator',
      createTime: '2024-03-01 10:00:00',
      updateBy: 'updater',
      updateTime: '2024-03-10 15:00:00',
      remark: '分组更新日志',
    };
    expect(group.createBy).toBe('creator');
    expect(group.updateBy).toBe('updater');
  });
});

describe('FormApplicationGroupTreeNode 类型定义', () => {
  it('应包含树节点必填属性', () => {
    const node: FormApplicationGroupTreeNode = {
      id: 'node-1',
      groupName: '根节点',
      parentId: '0',
    };
    expect(node.id).toBe('node-1');
    expect(node.groupName).toBe('根节点');
    expect(node.parentId).toBe('0');
  });

  it('应支持所有可选属性', () => {
    const node: FormApplicationGroupTreeNode = {
      id: 'node-full',
      groupName: '完整树节点',
      parentId: 'parent-0',
      groupCode: 'full-node-code',
      icon: 'node-icon.png',
      sortNo: 3,
      source: 'custom',
      typeStatus: '1',
      badgeCount: 5,
      children: [],
    };
    expect(node.id).toBe('node-full');
    expect(node.sortNo).toBe(3);
    expect(node.badgeCount).toBe(5);
    expect(node.typeStatus).toBe('1');
  });

  it('应支持最小属性集', () => {
    const node: FormApplicationGroupTreeNode = {
      id: 'node-min',
      groupName: '最小节点',
      parentId: 'root',
    };
    expect(node.id).toBe('node-min');
    expect(node.groupName).toBe('最小节点');
    expect(node.parentId).toBe('root');
    expect(node.children).toBeUndefined();
  });

  it('应支持子节点数组', () => {
    const node: FormApplicationGroupTreeNode = {
      id: 'root',
      groupName: '根节点',
      parentId: '0',
      children: [
        { id: 'child-1', groupName: '子节点1', parentId: 'root' },
        { id: 'child-2', groupName: '子节点2', parentId: 'root' },
      ],
    };
    expect(node.children).toHaveLength(2);
    expect(node.children![0].id).toBe('child-1');
    expect(node.children![1].id).toBe('child-2');
  });

  it('应支持嵌套子节点', () => {
    const node: FormApplicationGroupTreeNode = {
      id: 'level-1',
      groupName: '一级节点',
      parentId: '0',
      children: [
        {
          id: 'level-2',
          groupName: '二级节点',
          parentId: 'level-1',
          children: [
            {
              id: 'level-3',
              groupName: '三级节点',
              parentId: 'level-2',
              children: [],
            },
          ],
        },
      ],
    };
    expect(node.children).toHaveLength(1);
    expect(node.children![0].children).toHaveLength(1);
    expect(node.children![0].children![0].id).toBe('level-3');
  });

  it('应支持空子节点数组', () => {
    const node: FormApplicationGroupTreeNode = {
      id: 'leaf',
      groupName: '叶子节点',
      parentId: 'parent',
      children: [],
    };
    expect(node.children).toHaveLength(0);
  });
});

describe('类型间关联关系', () => {
  it('FormApplicationPageResult 应包含 FormApplication 列表', () => {
    const result: FormApplicationPageResult = {
      list: [
        { id: '1', appName: '应用1', appGroup: 'grp-1' },
        { id: '2', appName: '应用2', appGroup: 'grp-1' },
      ],
      total: 100,
      pageNo: 1,
      pageSize: 10,
    };
    expect(result.list[0].appGroup).toBe('grp-1');
    expect(result.list[1].appGroup).toBe('grp-1');
  });

  it('FormApplicationGroup.children 应为 FormApplicationGroup 类型', () => {
    const group: FormApplicationGroup = {
      id: 'parent',
      groupName: '父分组',
      children: [
        { id: 'child', groupName: '子分组', parentId: 'parent' },
      ],
    };
    expect(group.children![0].groupName).toBe('子分组');
    expect((group.children![0] as FormApplicationGroup).parentId).toBe('parent');
  });

  it('FormApplicationGroupTreeNode.children 应为 FormApplicationGroupTreeNode 类型', () => {
    const node: FormApplicationGroupTreeNode = {
      id: 'parent-node',
      groupName: '父树节点',
      parentId: '0',
      children: [
        { id: 'child-node', groupName: '子树节点', parentId: 'parent-node' },
      ],
    };
    expect(node.children![0].groupName).toBe('子树节点');
    expect((node.children![0] as FormApplicationGroupTreeNode).parentId).toBe('parent-node');
  });
});
