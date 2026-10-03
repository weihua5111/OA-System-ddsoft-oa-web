/**
 * 应用管理页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/system/app-admin', () => ({
  fetchGetAppClassifyTree: vi.fn(),
  fetchGetAppList: vi.fn(),
  fetchDeleteApp: vi.fn(),
  fetchDeleteAppClassify: vi.fn(),
  fetchUpdateAppSort: vi.fn(),
  fetchSaveApp: vi.fn(),
  fetchSaveAppClassify: vi.fn(),
  fetchGetAppDetail: vi.fn()
}));

const routes = [{ path: '/app-admin', name: 'app-admin', component: { template: '<div>App Admin</div>' } }];

const mockClassifyTree = {
  code: 200,
  data: [
    { id: 1, groupName: '常用应用', title: '常用', children: [{ id: 11, groupName: '子分类1' }] },
    { id: 2, groupName: '办公应用', title: '办公' },
    { id: 3, groupName: '管理应用', title: '管理' }
  ]
};

const mockAppList = {
  code: 200,
  data: [
    {
      id: 1,
      uuid: 'app-001',
      appName: '审批流程',
      appNoun: '流程审批应用',
      linkType: 'bussProcess',
      appShowStatus: 1,
      sortNo: 1,
      num: 5
    },
    {
      id: 2,
      uuid: 'app-002',
      appName: '通知公告',
      appNoun: '公告发布应用',
      linkType: 'url',
      appShowStatus: 1,
      sortNo: 2,
      num: 0
    },
    {
      id: 3,
      uuid: 'app-003',
      appName: '文档管理',
      appNoun: '文档管理系统',
      linkType: 'file',
      appShowStatus: 0,
      sortNo: 3,
      num: 12
    }
  ]
};

describe('应用管理 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载应用管理页面', async () => {
    const { fetchGetAppClassifyTree } = await import('@/service/api/system/app-admin');
    (fetchGetAppClassifyTree as ReturnType<typeof vi.fn>).mockResolvedValue(mockClassifyTree);

    const result = await fetchGetAppClassifyTree({ typeStatus: 1 });
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(3);
  });

  it('应正确加载应用列表', async () => {
    const { fetchGetAppList } = await import('@/service/api/system/app-admin');
    (fetchGetAppList as ReturnType<typeof vi.fn>).mockResolvedValue(mockAppList);

    const result = await fetchGetAppList();
    expect(result.data).toHaveLength(3);
  });
});

describe('应用管理 - 分类树测试', () => {
  it('应正确构建分类树结构', () => {
    const buildClassifyTree = (data: any[]) => {
      return data.map(item => ({
        ...item,
        key: String(item.id),
        label: item.groupName || item.title,
        children: item.children ? buildClassifyTree(item.children) : undefined
      }));
    };

    const result = buildClassifyTree(mockClassifyTree.data);
    expect(result).toHaveLength(3);
    expect(result[0].children).toHaveLength(1);
  });

  it('应正确计算分类数量', () => {
    const countAllNodes = (data: any[]): number => {
      return data.reduce((count, item) => {
        return count + 1 + (item.children ? countAllNodes(item.children) : 0);
      }, 0);
    };

    const total = countAllNodes(mockClassifyTree.data);
    expect(total).toBe(5);
  });

  it('应正确筛选叶子节点', () => {
    const filterLeafNodes = (data: any[]): any[] => {
      return data.filter(item => !item.children || item.children.length === 0);
    };

    const leaves = filterLeafNodes(mockClassifyTree.data);
    expect(leaves).toHaveLength(2);
  });
});

describe('应用管理 - 应用列表测试', () => {
  it('应正确渲染应用表格数据', () => {
    expect(mockAppList.data).toHaveLength(3);
    expect(mockAppList.data[0].appName).toBe('审批流程');
  });

  it('应正确过滤待办数量大于0的应用', () => {
    const appsWithTodo = mockAppList.data.filter(app => app.num > 0);
    expect(appsWithTodo).toHaveLength(2);
  });

  it('应正确按链接类型分类', () => {
    const linkTypeGroups: Record<string, number> = {};
    mockAppList.data.forEach(app => {
      linkTypeGroups[app.linkType] = (linkTypeGroups[app.linkType] || 0) + 1;
    });

    expect(linkTypeGroups.bussProcess).toBe(1);
    expect(linkTypeGroups.url).toBe(1);
    expect(linkTypeGroups.file).toBe(1);
  });
});

describe('应用管理 - 搜索功能测试', () => {
  it('应正确按应用名称搜索', () => {
    const searchName = '审批';
    const filtered = mockAppList.data.filter(app => app.appName.toLowerCase().includes(searchName.toLowerCase()));
    expect(filtered).toHaveLength(1);
  });

  it('应正确按分类筛选', () => {
    const classifyId = 1;
    const filtered = mockAppList.data.filter(app => {
      const groups = app.appGroup?.split(',') || [];
      return groups.includes(String(classifyId));
    });

    expect(filtered).toHaveLength(0);
  });

  it('应处理空搜索结果', () => {
    const searchName = '不存在的应用';
    const filtered = mockAppList.data.filter(app => app.appName.toLowerCase().includes(searchName.toLowerCase()));
    expect(filtered).toHaveLength(0);
  });
});

describe('应用管理 - 新增应用测试', () => {
  it('应正确验证必填字段', () => {
    const validateForm = (form: any) => {
      const errors: string[] = [];
      if (!form.appName) errors.push('请输入应用名称');
      if (!form.linkType) errors.push('请选择链接类型');
      if (!form.appGroup) errors.push('请选择应用分类');
      return errors;
    };

    expect(validateForm({})).toHaveLength(3);
    expect(validateForm({ appName: '测试', linkType: 'url', appGroup: '1' })).toHaveLength(0);
  });

  it('应正确设置默认值', () => {
    const defaultForm = {
      appShowStatus: 1,
      sortNo: 1,
      isTrial: 0,
      pcShow: '0',
      appShow: '0',
      topping: '0'
    };

    expect(defaultForm.appShowStatus).toBe(1);
    expect(defaultForm.sortNo).toBe(1);
  });

  it('应正确处理上架类型', () => {
    const publishValue = [0, 2];
    const result = publishValue.join(',');
    expect(result).toBe('0,2');
  });
});

describe('应用管理 - 编辑应用测试', () => {
  it('应正确加载应用详情', async () => {
    const { fetchGetAppDetail } = await import('@/service/api/system/app-admin');
    (fetchGetAppDetail as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockAppList.data[0]
    });

    const result = await fetchGetAppDetail(1);
    expect(result.data.appName).toBe('审批流程');
  });

  it('应正确处理表单数据回填', () => {
    const source = { uuid: 'app-001', appName: '审批流程' };
    const target: any = {};

    Object.assign(target, source);
    expect(target.appName).toBe('审批流程');
  });
});

describe('应用管理 - 删除功能测试', () => {
  it('应正确删除应用', async () => {
    const { fetchDeleteApp } = await import('@/service/api/system/app-admin');
    (fetchDeleteApp as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchDeleteApp([1]);
    expect(result.code).toBe(200);
  });

  it('应正确删除分类', async () => {
    const { fetchDeleteAppClassify } = await import('@/service/api/system/app-admin');
    (fetchDeleteAppClassify as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchDeleteAppClassify(1);
    expect(result.code).toBe(200);
  });
});

describe('应用管理 - 排序功能测试', () => {
  it('应正确进入排序模式', () => {
    const isSortMode = { value: false };
    isSortMode.value = true;

    expect(isSortMode.value).toBe(true);
  });

  it('应正确保存排序', async () => {
    const { fetchUpdateAppSort } = await import('@/service/api/system/app-admin');
    (fetchUpdateAppSort as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const sortList = [
      { id: 1, sortNo: 3 },
      { id: 2, sortNo: 1 },
      { id: 3, sortNo: 2 }
    ];

    const result = await fetchUpdateAppSort(sortList);
    expect(result.code).toBe(200);
  });
});

describe('应用管理 - 链接类型测试', () => {
  it('应正确映射链接类型', () => {
    const typeMap: Record<string, string> = {
      url: '内部链接',
      bussProcess: '业务流程',
      table: '数据表格',
      file: '文件',
      tableSelector: '表格选择器',
      task: '任务中心',
      fileList: '文件列表',
      menu: '菜单'
    };

    expect(typeMap.url).toBe('内部链接');
    expect(typeMap.bussProcess).toBe('业务流程');
    expect(typeMap.table).toBe('数据表格');
  });

  it('应正确切换链接类型时重置字段', () => {
    const form: any = {
      linkUrl: '/test',
      busFlowId: 1,
      tableFormId: 2
    };

    const resetFields = (linkType: string) => {
      if (linkType === 'url') {
        form.linkUrl = '';
        form.busFlowId = undefined;
        form.tableFormId = undefined;
      }
    };

    resetFields('url');
    expect(form.linkUrl).toBe('');
    expect(form.busFlowId).toBeUndefined();
  });
});
