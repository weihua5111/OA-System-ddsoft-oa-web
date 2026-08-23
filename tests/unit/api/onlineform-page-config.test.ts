/**
 * 页面配置 API 测试
 * @description 测试 onlineform/page-config.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchPageConfigList,
  fetchPageConfigDetail,
  fetchPageConfigPage,
  fetchPageConfigByCode,
  createPageConfig,
  updatePageConfig,
  deletePageConfig,
  deletePageConfigBatch,
  savePageComponents,
  copyPageConfig,
  fetchComponentTemplateList,
  fetchComponentTemplateDetail,
  fetchComponentTemplateByCode,
  fetchComponentTemplatesByCategory,
  fetchComponentTree,
  createComponentTemplate,
  updateComponentTemplate,
  deleteComponentTemplate,
  deleteComponentTemplateBatch,
  updateComponentTemplateSortNo,
} from '@/service/api/onlineform/page-config';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchPageConfigList - 查询页面配置列表', () => {
  it('should return page config list', async () => {
    const mockData = [
      { id: 'page-1', pageName: '首页', pageCode: 'home' },
      { id: 'page-2', pageName: '列表页', pageCode: 'list' },
    ];
    mock.onGet(`${BASE_URL}/fe/pageConfig/list`).reply(200, mockData);

    const result = await fetchPageConfigList({ pageNo: 1, pageSize: 10 });
    expect(result.data).toHaveLength(2);
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/fe/pageConfig/list`).reply(200, []);

    const result = await fetchPageConfigList();
    expect(result.data).toHaveLength(0);
  });

  it('should pass filter parameters', async () => {
    const params = { pageCode: 'home', pageNo: 1, pageSize: 20 };
    mock.onGet(`${BASE_URL}/fe/pageConfig/list`, { params }).reply(200, []);

    await fetchPageConfigList(params);
    expect(mock.history.get[0].params.pageCode).toBe('home');
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/fe/pageConfig/list`).reply(500, 'Server error');

    await expect(fetchPageConfigList()).rejects.toThrow();
  });
});

describe('fetchPageConfigDetail - 获取页面配置详情', () => {
  it('should return page config detail', async () => {
    const mockData = {
      id: 'page-1',
      pageName: '首页',
      pageCode: 'home',
      configData: '{"components":[]}',
    };
    mock.onGet(`${BASE_URL}/fe/pageConfig/page-1`).reply(200, mockData);

    const result = await fetchPageConfigDetail('page-1');
    expect(result.data.pageName).toBe('首页');
  });

  it('should handle 404 error', async () => {
    mock.onGet(`${BASE_URL}/fe/pageConfig/999`).reply(404, 'Not found');

    await expect(fetchPageConfigDetail('999')).rejects.toThrow();
  });
});

describe('fetchPageConfigPage - 分页查询页面配置', () => {
  it('should return paged config', async () => {
    const mockData = {
      records: [{ id: 'page-1', pageName: '首页' }],
      total: 1,
      pageNo: 1,
      pageSize: 10,
    };
    mock.onPost(`${BASE_URL}/fe/pageConfig/page`).reply(200, mockData);

    const result = await fetchPageConfigPage({ pageNo: 1, pageSize: 10 });
    expect(result.data.records).toHaveLength(1);
  });
});

describe('fetchPageConfigByCode - 根据页面编码获取配置', () => {
  it('should return config by code', async () => {
    const mockData = {
      id: 'page-1',
      pageName: '首页',
      pageCode: 'home',
    };
    mock.onGet(`${BASE_URL}/fe/pageConfig/page/home`).reply(200, mockData);

    const result = await fetchPageConfigByCode('home');
    expect(result.data.pageCode).toBe('home');
  });

  it('should handle not found', async () => {
    mock.onGet(`${BASE_URL}/fe/pageConfig/page/notexist`).reply(404, 'Not found');

    await expect(fetchPageConfigByCode('notexist')).rejects.toThrow();
  });
});

describe('createPageConfig - 创建页面配置', () => {
  it('should create config successfully', async () => {
    const mockData = { id: 'page-new' };
    mock.onPost(`${BASE_URL}/fe/pageConfig`).reply(200, mockData);

    const result = await createPageConfig({
      pageName: '新页面',
      pageCode: 'new',
    });
    expect(result.data.id).toBe('page-new');
  });

  it('should handle validation error', async () => {
    mock.onPost(`${BASE_URL}/fe/pageConfig`).reply(400, 'Validation failed');

    await expect(createPageConfig({ pageName: '' })).rejects.toThrow();
  });
});

describe('updatePageConfig - 更新页面配置', () => {
  it('should update config successfully', async () => {
    mock.onPut(`${BASE_URL}/fe/pageConfig/page-1`).reply(200, {});

    await expect(updatePageConfig({ id: 'page-1', pageName: '更新后' })).resolves.toBeDefined();
  });

  it('should handle update error', async () => {
    mock.onPut(`${BASE_URL}/fe/pageConfig/page-1`).reply(400, 'Update failed');

    await expect(updatePageConfig({ id: 'page-1', pageName: 'test' })).rejects.toThrow();
  });
});

describe('deletePageConfig - 删除页面配置', () => {
  it('should delete config successfully', async () => {
    mock.onDelete(`${BASE_URL}/fe/pageConfig/page-1`).reply(200);

    await expect(deletePageConfig('page-1')).resolves.toBeDefined();
  });

  it('should handle delete error', async () => {
    mock.onDelete(`${BASE_URL}/fe/pageConfig/page-1`).reply(400, 'Cannot delete');

    await expect(deletePageConfig('page-1')).rejects.toThrow();
  });
});

describe('deletePageConfigBatch - 批量删除页面配置', () => {
  it('should batch delete successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/pageConfig/batchDelete`).reply(200);

    await expect(deletePageConfigBatch(['page-1', 'page-2'])).resolves.toBeDefined();
  });
});

describe('savePageComponents - 保存页面组件配置', () => {
  it('should save components successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/pageConfig/page/home`).reply(200, {});

    await expect(savePageComponents('home', { components: [] })).resolves.toBeDefined();
  });
});

describe('copyPageConfig - 复制页面配置', () => {
  it('should copy config successfully', async () => {
    const mockData = { id: 'page-copy' };
    mock.onPost(`${BASE_URL}/fe/pageConfig/copy/page-1`).reply(200, mockData);

    const result = await copyPageConfig('page-1', 'home-copy', '首页副本');
    expect(result.data.id).toBe('page-copy');
  });
});

describe('fetchComponentTemplateList - 查询组件模板列表', () => {
  it('should return template list', async () => {
    const mockData = [
      { id: 'tpl-1', templateName: '按钮模板', category: 'form' },
      { id: 'tpl-2', templateName: '输入框模板', category: 'form' },
    ];
    mock.onGet(`${BASE_URL}/fe/pageComponentTemplate/list`).reply(200, mockData);

    const result = await fetchComponentTemplateList({ category: 'form' });
    expect(result.data).toHaveLength(2);
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/fe/pageComponentTemplate/list`).reply(200, []);

    const result = await fetchComponentTemplateList();
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchComponentTemplateDetail - 获取组件模板详情', () => {
  it('should return template detail', async () => {
    const mockData = {
      id: 'tpl-1',
      templateName: '按钮模板',
      props: { type: 'primary' },
    };
    mock.onGet(`${BASE_URL}/fe/pageComponentTemplate/tpl-1`).reply(200, mockData);

    const result = await fetchComponentTemplateDetail('tpl-1');
    expect(result.data.templateName).toBe('按钮模板');
  });
});

describe('fetchComponentTemplateByCode - 根据组件编码获取模板', () => {
  it('should return template by code', async () => {
    const mockData = { id: 'tpl-1', componentCode: 'Button', templateName: '按钮' };
    mock.onGet(`${BASE_URL}/fe/pageComponentTemplate/code/Button`).reply(200, mockData);

    const result = await fetchComponentTemplateByCode('Button');
    expect(result.data.componentCode).toBe('Button');
  });
});

describe('fetchComponentTemplatesByCategory - 根据分类获取组件列表', () => {
  it('should return templates by category', async () => {
    const mockData = [
      { id: 'tpl-1', templateName: '表格', category: 'table' },
    ];
    mock.onGet(`${BASE_URL}/fe/pageComponentTemplate/category/table`).reply(200, mockData);

    const result = await fetchComponentTemplatesByCategory('table');
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchComponentTree - 获取组件树形结构', () => {
  it('should return component tree', async () => {
    const mockData = {
      form: [{ id: 'tpl-1', templateName: '输入框' }],
      table: [{ id: 'tpl-2', templateName: '表格' }],
    };
    mock.onGet(`${BASE_URL}/fe/pageComponentTemplate/tree`).reply(200, mockData);

    const result = await fetchComponentTree();
    expect(result.data.form).toBeDefined();
    expect(result.data.table).toBeDefined();
  });
});

describe('createComponentTemplate - 创建组件模板', () => {
  it('should create template successfully', async () => {
    const mockData = { id: 'tpl-new' };
    mock.onPost(`${BASE_URL}/fe/pageComponentTemplate`).reply(200, mockData);

    const result = await createComponentTemplate({
      templateName: '新模板',
      category: 'form',
    });
    expect(result.data.id).toBe('tpl-new');
  });

  it('should handle validation error', async () => {
    mock.onPost(`${BASE_URL}/fe/pageComponentTemplate`).reply(400, 'Validation failed');

    await expect(createComponentTemplate({ templateName: '' })).rejects.toThrow();
  });
});

describe('updateComponentTemplate - 更新组件模板', () => {
  it('should update template successfully', async () => {
    mock.onPut(`${BASE_URL}/fe/pageComponentTemplate/tpl-1`).reply(200, {});

    await expect(updateComponentTemplate({ id: 'tpl-1', templateName: '更新后' })).resolves.toBeDefined();
  });
});

describe('deleteComponentTemplate - 删除组件模板', () => {
  it('should delete template successfully', async () => {
    mock.onDelete(`${BASE_URL}/fe/pageComponentTemplate/tpl-1`).reply(200);

    await expect(deleteComponentTemplate('tpl-1')).resolves.toBeDefined();
  });

  it('should handle delete error', async () => {
    mock.onDelete(`${BASE_URL}/fe/pageComponentTemplate/tpl-1`).reply(400, 'In use');

    await expect(deleteComponentTemplate('tpl-1')).rejects.toThrow();
  });
});

describe('deleteComponentTemplateBatch - 批量删除组件模板', () => {
  it('should batch delete successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/pageComponentTemplate/batchDelete`).reply(200);

    await expect(deleteComponentTemplateBatch(['tpl-1', 'tpl-2'])).resolves.toBeDefined();
  });
});

describe('updateComponentTemplateSortNo - 更新组件排序', () => {
  it('should update sort successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/pageComponentTemplate/updateSortNo`).reply(200);

    await expect(updateComponentTemplateSortNo({
      ids: ['tpl-1', 'tpl-2'],
      sortNos: [2, 1],
    })).resolves.toBeDefined();
  });

  it('should pass correct parameters', async () => {
    mock.onPost(`${BASE_URL}/fe/pageComponentTemplate/updateSortNo`).reply(200);

    await updateComponentTemplateSortNo({
      ids: ['a', 'b'],
      sortNos: [1, 2],
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});
