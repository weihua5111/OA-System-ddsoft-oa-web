/**
 * 表单版本管理 API 测试
 * @description 测试 onlineform/formVersion.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  getVersionHistory,
  getVersionDetail,
  compareVersions,
  getDiffHistory,
  previewVersionDiff,
  restoreVersion,
  batchDeleteVersions,
  lockVersion,
  unlockVersion,
  getLockInfo,
  addVersionTag,
  removeVersionTag,
  updateVersionTag,
  getVersionTags,
  getAllVersionTags,
} from '@/service/api/onlineform/formVersion';

const BASE_URL = '/api';
let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

// ============================================================
// 版本历史
// ============================================================

describe('getVersionHistory - 获取版本历史列表', () => {
  it('应返回版本历史列表', async () => {
    const mockData = {
      records: [
        { id: 'v1', formId: 'form-1', versionNo: 1, createTime: '2024-01-01', isCurrent: true },
        { id: 'v2', formId: 'form-1', versionNo: 2, createTime: '2024-01-02', isCurrent: false },
      ],
      total: 2,
      pageNo: 1,
      pageSize: 10,
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/history`).reply(200, mockData);

    const result = await getVersionHistory('form-1');

    expect(result.data.records).toHaveLength(2);
    expect(result.data.total).toBe(2);
  });

  it('应传递分页参数', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/history`).reply(200, { records: [], total: 0 });

    await getVersionHistory('form-1', 2, 20);

    expect(mock.history.get[0].params.pageNo).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('应使用默认分页参数', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/history`).reply(200, { records: [], total: 0 });

    await getVersionHistory('form-1');

    expect(mock.history.get[0].params.pageNo).toBe(1);
    expect(mock.history.get[0].params.pageSize).toBe(10);
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/history`).reply(200, { records: [], total: 0 });

    const result = await getVersionHistory('form-1');

    expect(result.data.records).toHaveLength(0);
    expect(result.data.total).toBe(0);
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/history`).reply(500);
    await expect(getVersionHistory('form-1')).rejects.toThrow();
  });
});

describe('getVersionDetail - 获取版本详情', () => {
  it('应返回版本详情', async () => {
    const mockData = {
      id: 'v1',
      formId: 'form-1',
      versionNo: 1,
      formContent: '{"fields":[]}',
      versionNote: '初始版本',
      isLocked: false,
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/detail`).reply(200, mockData);

    const result = await getVersionDetail('form-1', 1);

    expect(result.data.versionNo).toBe(1);
    expect(result.data.formContent).toBe('{"fields":[]}');
  });

  it('应传递正确的版本号', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/detail`).reply(200, {});

    await getVersionDetail('form-1', 5);

    expect(mock.history.get[0].params.versionNo).toBe(5);
  });

  it('应包含锁定信息', async () => {
    const mockData = {
      id: 'v1',
      formId: 'form-1',
      versionNo: 2,
      isLocked: true,
      lockedBy: 'admin',
      lockedByName: '管理员',
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/detail`).reply(200, mockData);

    const result = await getVersionDetail('form-1', 2);

    expect(result.data.isLocked).toBe(true);
    expect(result.data.lockedBy).toBe('admin');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/detail`).reply(404);
    await expect(getVersionDetail('form-1', 999)).rejects.toThrow();
  });
});

// ============================================================
// 版本对比
// ============================================================

describe('compareVersions - 对比两个版本', () => {
  it('应返回版本对比结果', async () => {
    const mockData = {
      formId: 'form-1',
      versionFrom: 1,
      versionTo: 2,
      addedFields: [{ fieldId: 'f1', diffType: 'ADD' }],
      removedFields: [],
      modifiedFields: [{ fieldId: 'f2', diffType: 'MODIFY' }],
      unchangedFields: [],
      statistics: { addedCount: 1, removedCount: 0, modifiedCount: 1, unchangedCount: 0, totalChange: 2 },
    };
    mock.onPost(`${BASE_URL}/formVersion/diff`).reply(200, mockData);

    const result = await compareVersions({ formId: 'form-1', versionFrom: 1, versionTo: 2 });

    expect(result.data.addedFields).toHaveLength(1);
    expect(result.data.statistics.totalChange).toBe(2);
  });

  it('应发送正确的请求体', async () => {
    mock.onPost(`${BASE_URL}/formVersion/diff`).reply(200, {});
    await compareVersions({ formId: 'form-1', versionFrom: 1, versionTo: 3, saveHistory: true });
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('应处理无差异情况', async () => {
    const mockData = {
      addedFields: [],
      removedFields: [],
      modifiedFields: [],
      unchangedFields: [{ fieldId: 'f1', diffType: 'UNCHANGED' }],
      statistics: { addedCount: 0, removedCount: 0, modifiedCount: 0, unchangedCount: 1, totalChange: 0 },
    };
    mock.onPost(`${BASE_URL}/formVersion/diff`).reply(200, mockData);

    const result = await compareVersions({ formId: 'form-1', versionFrom: 1, versionTo: 2 });

    expect(result.data.statistics.totalChange).toBe(0);
  });

  it('应处理服务器错误', async () => {
    mock.onPost(`${BASE_URL}/formVersion/diff`).reply(500);
    await expect(compareVersions({ formId: 'form-1', versionFrom: 1, versionTo: 2 })).rejects.toThrow();
  });
});

describe('getDiffHistory - 获取对比历史', () => {
  it('应返回对比历史列表', async () => {
    const mockData = {
      records: [
        { id: 1, formId: 'form-1', versionFrom: 1, versionTo: 2, summary: '添加1个字段' },
        { id: 2, formId: 'form-1', versionFrom: 2, versionTo: 3, summary: '修改2个字段' },
      ],
      total: 2,
      pageNo: 1,
      pageSize: 10,
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/diffHistory`).reply(200, mockData);

    const result = await getDiffHistory('form-1');

    expect(result.data.records).toHaveLength(2);
    expect(result.data.total).toBe(2);
  });

  it('应传递分页参数', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/diffHistory`).reply(200, { records: [], total: 0 });

    await getDiffHistory('form-1', 2, 20);

    expect(mock.history.get[0].params.pageNo).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('应使用默认分页参数', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/diffHistory`).reply(200, { records: [], total: 0 });

    await getDiffHistory('form-1');

    expect(mock.history.get[0].params.pageNo).toBe(1);
    expect(mock.history.get[0].params.pageSize).toBe(10);
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/diffHistory`).reply(200, { records: [], total: 0 });

    const result = await getDiffHistory('form-1');

    expect(result.data.records).toHaveLength(0);
  });
});

describe('previewVersionDiff - 预览版本差异高亮', () => {
  it('应返回预览结果', async () => {
    const mockData = { html: '<div class="diff-add">新增</div><div class="diff-remove">删除</div>' };
    mock.onGet(`${BASE_URL}/formVersion/form-1/previewDiff`).reply(200, mockData);

    const result = await previewVersionDiff('form-1', 2, 1);

    expect(result.data.html).toContain('diff-add');
  });

  it('应传递版本号参数', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/previewDiff`).reply(200, {});

    await previewVersionDiff('form-1', 3, 1);

    expect(mock.history.get[0].params.versionNo).toBe(3);
    expect(mock.history.get[0].params.compareVersion).toBe(1);
  });

  it('应支持不传对比版本号', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/previewDiff`).reply(200, {});

    await previewVersionDiff('form-1', 2);

    expect(mock.history.get[0].params.versionNo).toBe(2);
    expect(mock.history.get[0].params.compareVersion).toBeUndefined();
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/previewDiff`).reply(404);
    await expect(previewVersionDiff('form-1', 999)).rejects.toThrow();
  });
});

// ============================================================
// 版本恢复与删除
// ============================================================

describe('restoreVersion - 恢复版本', () => {
  it('应正确恢复版本', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/restore`).reply(200, { code: 200 });

    const result = await restoreVersion('form-1', 1);

    expect(result.data).toBeDefined();
  });

  it('应传递版本号参数', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/restore`).reply(200, {});

    await restoreVersion('form-1', 5);

    expect(mock.history.post[0].params.versionNo).toBe(5);
  });

  it('应处理恢复失败', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/restore`).reply(500);
    await expect(restoreVersion('form-1', 1)).rejects.toThrow();
  });
});

describe('batchDeleteVersions - 批量删除版本', () => {
  it('应正确批量删除版本', async () => {
    mock.onDelete(`${BASE_URL}/formVersion/form-1/batch`).reply(200, { code: 200 });

    const result = await batchDeleteVersions('form-1', [1, 2, 3]);

    expect(result.data).toBeDefined();
  });

  it('应发送版本号数组', async () => {
    mock.onDelete(`${BASE_URL}/formVersion/form-1/batch`).reply(200, {});

    await batchDeleteVersions('form-1', [1, 2, 3]);

    expect(mock.history.delete[0].data).toContain('1');
    expect(mock.history.delete[0].data).toContain('2');
    expect(mock.history.delete[0].data).toContain('3');
  });

  it('应支持单个版本删除', async () => {
    mock.onDelete(`${BASE_URL}/formVersion/form-1/batch`).reply(200, {});

    await batchDeleteVersions('form-1', [1]);

    expect(mock.history.delete[0].data).toContain('1');
  });

  it('应处理删除失败', async () => {
    mock.onDelete(`${BASE_URL}/formVersion/form-1/batch`).reply(500);
    await expect(batchDeleteVersions('form-1', [1])).rejects.toThrow();
  });
});

// ============================================================
// 版本锁定
// ============================================================

describe('lockVersion - 锁定版本', () => {
  it('应正确锁定版本', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/lock`).reply(200, { code: 200 });

    const result = await lockVersion('form-1', 2);

    expect(result).toBeDefined();
  });

  it('应传递版本号和原因', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/lock`).reply(200, {});

    await lockVersion('form-1', 2, '防止误修改');

    expect(mock.history.post[0].params.versionNo).toBe(2);
    expect(mock.history.post[0].params.reason).toBe('防止误修改');
  });

  it('应支持不传原因', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/lock`).reply(200, {});

    await lockVersion('form-1', 2);

    expect(mock.history.post[0].params.versionNo).toBe(2);
    expect(mock.history.post[0].params.reason).toBeUndefined();
  });

  it('应处理锁定失败', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/lock`).reply(500);
    await expect(lockVersion('form-1', 2)).rejects.toThrow();
  });
});

describe('unlockVersion - 解锁版本', () => {
  it('应正确解锁版本', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/unlock`).reply(200, { code: 200 });

    const result = await unlockVersion('form-1', 2);

    expect(result).toBeDefined();
  });

  it('应传递版本号参数', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/unlock`).reply(200, {});

    await unlockVersion('form-1', 3);

    expect(mock.history.post[0].params.versionNo).toBe(3);
  });

  it('应处理解锁失败', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/unlock`).reply(500);
    await expect(unlockVersion('form-1', 2)).rejects.toThrow();
  });
});

describe('getLockInfo - 获取版本锁定信息', () => {
  it('应返回锁定信息', async () => {
    const mockData = {
      formId: 'form-1',
      versionNo: 2,
      locked: true,
      lockedBy: 'admin',
      lockedByName: '管理员',
      lockedTime: '2024-01-01 10:00:00',
      lockExpireTime: '2024-01-02 10:00:00',
      canUnlock: true,
      lockReason: '防止误修改',
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/lockInfo`).reply(200, mockData);

    const result = await getLockInfo('form-1', 2);

    expect(result.data.locked).toBe(true);
    expect(result.data.lockedBy).toBe('admin');
    expect(result.data.canUnlock).toBe(true);
  });

  it('应传递正确的版本号', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/lockInfo`).reply(200, {});

    await getLockInfo('form-1', 5);

    expect(mock.history.get[0].params.versionNo).toBe(5);
  });

  it('应处理未锁定状态', async () => {
    const mockData = {
      formId: 'form-1',
      versionNo: 1,
      locked: false,
      canUnlock: false,
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/lockInfo`).reply(200, mockData);

    const result = await getLockInfo('form-1', 1);

    expect(result.data.locked).toBe(false);
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/lockInfo`).reply(404);
    await expect(getLockInfo('form-1', 999)).rejects.toThrow();
  });
});

// ============================================================
// 版本标签
// ============================================================

describe('addVersionTag - 添加版本标签', () => {
  it('应正确添加标签', async () => {
    mock.onPost(`${BASE_URL}/formVersion/tag`).reply(200, { code: 200 });

    const result = await addVersionTag({ formId: 'form-1', versionNo: 1, tagName: '稳定版', tagColor: '#1890ff' });

    expect(result.data).toBeDefined();
  });

  it('应发送正确的请求体', async () => {
    mock.onPost(`${BASE_URL}/formVersion/tag`).reply(200, {});

    await addVersionTag({ formId: 'form-1', versionNo: 1, tagName: '测试版', description: '测试用标签' });

    expect(mock.history.post[0].data.formId).toBe('form-1');
    expect(mock.history.post[0].data.tagName).toBe('测试版');
  });

  it('应处理添加失败', async () => {
    mock.onPost(`${BASE_URL}/formVersion/tag`).reply(500);
    await expect(addVersionTag({ formId: 'form-1', versionNo: 1, tagName: '失败' })).rejects.toThrow();
  });
});

describe('removeVersionTag - 删除版本标签', () => {
  it('应正确删除标签', async () => {
    mock.onDelete(`${BASE_URL}/formVersion/tag/123`).reply(200, { code: 200 });

    const result = await removeVersionTag(123);

    expect(result).toBeDefined();
  });

  it('应包含标签ID在URL中', async () => {
    mock.onDelete(`${BASE_URL}/formVersion/tag/tag-456`).reply(200, {});

    await removeVersionTag(456 as any);

    expect(mock.history.delete[0].url).toContain('tag-456');
  });

  it('应处理删除失败', async () => {
    mock.onDelete(`${BASE_URL}/formVersion/tag/123`).reply(500);
    await expect(removeVersionTag(123)).rejects.toThrow();
  });
});

describe('updateVersionTag - 更新版本标签', () => {
  it('应正确更新标签', async () => {
    mock.onPut(`${BASE_URL}/formVersion/tag`).reply(200, { code: 200 });

    const result = await updateVersionTag({ id: 1, formId: 'form-1', versionNo: 1, tagName: '已更新' });

    expect(result).toBeDefined();
  });

  it('应发送更新后的数据', async () => {
    mock.onPut(`${BASE_URL}/formVersion/tag`).reply(200, {});

    await updateVersionTag({ id: 5, formId: 'form-1', versionNo: 2, tagName: '新版标签', tagColor: '#ff4d4f' });

    expect(mock.history.put[0].data.tagName).toBe('新版标签');
    expect(mock.history.put[0].data.tagColor).toBe('#ff4d4f');
  });

  it('应处理更新失败', async () => {
    mock.onPut(`${BASE_URL}/formVersion/tag`).reply(500);
    await expect(updateVersionTag({ id: 1, formId: 'form-1', versionNo: 1, tagName: '失败' })).rejects.toThrow();
  });
});

describe('getVersionTags - 获取版本的所有标签', () => {
  it('应返回版本标签列表', async () => {
    const mockData = [
      { id: 1, formId: 'form-1', versionNo: 1, tagName: '稳定版', tagColor: '#52c41a' },
      { id: 2, formId: 'form-1', versionNo: 1, tagName: '测试版', tagColor: '#faad14' },
    ];
    mock.onGet(`${BASE_URL}/formVersion/form-1/tags`).reply(200, mockData);

    const result = await getVersionTags('form-1', 1);

    expect(result.data).toHaveLength(2);
    expect(result.data[0].tagName).toBe('稳定版');
  });

  it('应传递版本号参数', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/tags`).reply(200, []);

    await getVersionTags('form-1', 3);

    expect(mock.history.get[0].params.versionNo).toBe(3);
  });

  it('应处理空标签', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/tags`).reply(200, []);

    const result = await getVersionTags('form-1', 1);

    expect(result.data).toHaveLength(0);
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/tags`).reply(404);
    await expect(getVersionTags('form-1', 999)).rejects.toThrow();
  });
});

describe('getAllVersionTags - 获取表单的所有标签', () => {
  it('应返回所有版本标签', async () => {
    const mockData = [
      { id: 1, formId: 'form-1', versionNo: 1, tagName: 'v1.0稳定版' },
      { id: 2, formId: 'form-1', versionNo: 2, tagName: 'v2.0稳定版' },
      { id: 3, formId: 'form-1', versionNo: 3, tagName: 'v3.0测试版' },
    ];
    mock.onGet(`${BASE_URL}/formVersion/form-1/allTags`).reply(200, mockData);

    const result = await getAllVersionTags('form-1');

    expect(result.data).toHaveLength(3);
  });

  it('应处理空标签', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/allTags`).reply(200, []);

    const result = await getAllVersionTags('form-1');

    expect(result.data).toHaveLength(0);
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/allTags`).reply(404);
    await expect(getAllVersionTags('form-1')).rejects.toThrow();
  });
});
