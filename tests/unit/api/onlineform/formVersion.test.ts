/**
 * 表单版本管理 API 测试
 * @description 测试 src/service/api/onlineform/formVersion.ts 中的所有 API 方法
 */
import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  TAG_COLORS,
  addVersionTag,
  batchDeleteVersions,
  compareVersions,
  getAllVersionTags,
  getDiffHistory,
  getLockInfo,
  getVersionDetail,
  getVersionHistory,
  getVersionTags,
  lockVersion,
  previewVersionDiff,
  removeVersionTag,
  restoreVersion,
  unlockVersion,
  updateVersionTag
} from '@/service/api/onlineform/formVersion';

const BASE_URL = '/api';
let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

afterEach(() => {
  mock.restore();
});

// ============================================================
// 版本历史
// ============================================================

describe('getVersionHistory - 获取版本历史列表', () => {
  it('应返回版本历史列表', async () => {
    const mockData = {
      records: [
        { id: 'v1', formId: 'form-1', versionNo: 1, createTime: '2024-01-01', isCurrent: true },
        { id: 'v2', formId: 'form-1', versionNo: 2, createTime: '2024-01-02', isCurrent: false }
      ],
      total: 2,
      pageNo: 1,
      pageSize: 10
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

  it('应包含当前版本标记', async () => {
    const mockData = {
      records: [{ id: 'v1', formId: 'form-1', versionNo: 3, isCurrent: true }],
      total: 1,
      pageNo: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/history`).reply(200, mockData);

    const result = await getVersionHistory('form-1');

    expect(result.data.records[0].isCurrent).toBe(true);
  });

  it('应包含锁定信息', async () => {
    const mockData = {
      records: [{ id: 'v1', formId: 'form-1', versionNo: 1, isLocked: true, lockedBy: 'admin' }],
      total: 1,
      pageNo: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/history`).reply(200, mockData);

    const result = await getVersionHistory('form-1');

    expect(result.data.records[0].isLocked).toBe(true);
    expect(result.data.records[0].lockedBy).toBe('admin');
  });

  it('应包含版本标签', async () => {
    const mockData = {
      records: [
        {
          id: 'v1',
          formId: 'form-1',
          versionNo: 1,
          tags: [{ id: 1, tagName: '稳定版', tagColor: '#52c41a' }]
        }
      ],
      total: 1,
      pageNo: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/history`).reply(200, mockData);

    const result = await getVersionHistory('form-1');

    expect(result.data.records[0].tags).toHaveLength(1);
    expect(result.data.records[0].tags[0].tagName).toBe('稳定版');
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/history`).reply(500);
    await expect(getVersionHistory('form-1')).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/history`).networkError();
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
      isLocked: false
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
      lockedByName: '管理员'
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/detail`).reply(200, mockData);

    const result = await getVersionDetail('form-1', 2);

    expect(result.data.isLocked).toBe(true);
    expect(result.data.lockedBy).toBe('admin');
  });

  it('应包含版本标签信息', async () => {
    const mockData = {
      id: 'v1',
      formId: 'form-1',
      versionNo: 1,
      tags: [{ id: 1, tagName: '稳定版', tagColor: '#52c41a' }]
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/detail`).reply(200, mockData);

    const result = await getVersionDetail('form-1', 1);

    expect(result.data.tags).toHaveLength(1);
    expect(result.data.tags[0].tagName).toBe('稳定版');
  });

  it('应包含字段统计信息', async () => {
    const mockData = {
      id: 'v1',
      formId: 'form-1',
      versionNo: 1,
      contentSize: 1024,
      fieldCount: 15
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/detail`).reply(200, mockData);

    const result = await getVersionDetail('form-1', 1);

    expect(result.data.fieldCount).toBe(15);
    expect(result.data.contentSize).toBe(1024);
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/detail`).reply(404);
    await expect(getVersionDetail('form-1', 999)).rejects.toThrow();
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/detail`).reply(500);
    await expect(getVersionDetail('form-1', 1)).rejects.toThrow();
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
      statistics: { addedCount: 1, removedCount: 0, modifiedCount: 1, unchangedCount: 0, totalChange: 2 }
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
      statistics: { addedCount: 0, removedCount: 0, modifiedCount: 0, unchangedCount: 1, totalChange: 0 }
    };
    mock.onPost(`${BASE_URL}/formVersion/diff`).reply(200, mockData);

    const result = await compareVersions({ formId: 'form-1', versionFrom: 1, versionTo: 2 });

    expect(result.data.statistics.totalChange).toBe(0);
  });

  it('应返回差异统计信息', async () => {
    const mockData = {
      addedFields: [
        { fieldId: 'f1', diffType: 'ADD' },
        { fieldId: 'f2', diffType: 'ADD' }
      ],
      removedFields: [{ fieldId: 'f3', diffType: 'REMOVE' }],
      modifiedFields: [
        { fieldId: 'f4', diffType: 'MODIFY' },
        { fieldId: 'f5', diffType: 'MODIFY' }
      ],
      unchangedFields: [],
      statistics: { addedCount: 2, removedCount: 1, modifiedCount: 2, unchangedCount: 0, totalChange: 5 }
    };
    mock.onPost(`${BASE_URL}/formVersion/diff`).reply(200, mockData);

    const result = await compareVersions({ formId: 'form-1', versionFrom: 1, versionTo: 2 });

    expect(result.data.statistics.addedCount).toBe(2);
    expect(result.data.statistics.removedCount).toBe(1);
    expect(result.data.statistics.modifiedCount).toBe(2);
  });

  it('应返回新增字段的详细信息', async () => {
    const mockData = {
      addedFields: [
        {
          fieldId: 'f-new',
          fieldName: 'newField',
          fieldLabel: '新字段',
          fieldType: 'text',
          diffType: 'ADD',
          newConfig: { required: true },
          changeDescription: '新增文本字段'
        }
      ],
      removedFields: [],
      modifiedFields: [],
      unchangedFields: [],
      statistics: { addedCount: 1, removedCount: 0, modifiedCount: 0, unchangedCount: 0, totalChange: 1 }
    };
    mock.onPost(`${BASE_URL}/formVersion/diff`).reply(200, mockData);

    const result = await compareVersions({ formId: 'form-1', versionFrom: 1, versionTo: 2 });

    expect(result.data.addedFields[0].fieldName).toBe('newField');
    expect(result.data.addedFields[0].newConfig?.required).toBe(true);
  });

  it('应返回修改字段的旧配置和新配置', async () => {
    const mockData = {
      addedFields: [],
      removedFields: [],
      modifiedFields: [
        {
          fieldId: 'f-mod',
          fieldName: 'modField',
          diffType: 'MODIFY',
          oldConfig: { type: 'text', maxLength: 50 },
          newConfig: { type: 'text', maxLength: 100 },
          changeDescription: '修改最大长度'
        }
      ],
      unchangedFields: [],
      statistics: { addedCount: 0, removedCount: 0, modifiedCount: 1, unchangedCount: 0, totalChange: 1 }
    };
    mock.onPost(`${BASE_URL}/formVersion/diff`).reply(200, mockData);

    const result = await compareVersions({ formId: 'form-1', versionFrom: 1, versionTo: 2 });

    expect(result.data.modifiedFields[0].oldConfig?.maxLength).toBe(50);
    expect(result.data.modifiedFields[0].newConfig?.maxLength).toBe(100);
  });

  it('应返回删除字段的旧配置', async () => {
    const mockData = {
      addedFields: [],
      removedFields: [
        {
          fieldId: 'f-del',
          fieldName: 'deletedField',
          diffType: 'REMOVE',
          oldConfig: { type: 'select' }
        }
      ],
      modifiedFields: [],
      unchangedFields: [],
      statistics: { addedCount: 0, removedCount: 1, modifiedCount: 0, unchangedCount: 0, totalChange: 1 }
    };
    mock.onPost(`${BASE_URL}/formVersion/diff`).reply(200, mockData);

    const result = await compareVersions({ formId: 'form-1', versionFrom: 1, versionTo: 2 });

    expect(result.data.removedFields[0].fieldName).toBe('deletedField');
    expect(result.data.removedFields[0].oldConfig?.type).toBe('select');
  });

  it('应处理服务器错误', async () => {
    mock.onPost(`${BASE_URL}/formVersion/diff`).reply(500);
    await expect(compareVersions({ formId: 'form-1', versionFrom: 1, versionTo: 2 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/formVersion/diff`).networkError();
    await expect(compareVersions({ formId: 'form-1', versionFrom: 1, versionTo: 2 })).rejects.toThrow();
  });
});

describe('getDiffHistory - 获取对比历史', () => {
  it('应返回对比历史列表', async () => {
    const mockData = {
      records: [
        { id: 1, formId: 'form-1', versionFrom: 1, versionTo: 2, summary: '添加1个字段' },
        { id: 2, formId: 'form-1', versionFrom: 2, versionTo: 3, summary: '修改2个字段' }
      ],
      total: 2,
      pageNo: 1,
      pageSize: 10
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

  it('应包含创建者信息', async () => {
    const mockData = {
      records: [{ id: 1, formId: 'form-1', versionFrom: 1, versionTo: 2, createBy: 'admin', createByName: '管理员' }],
      total: 1,
      pageNo: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/diffHistory`).reply(200, mockData);

    const result = await getDiffHistory('form-1');

    expect(result.data.records[0].createByName).toBe('管理员');
  });

  it('应包含差异摘要信息', async () => {
    const mockData = {
      records: [{ id: 1, formId: 'form-1', versionFrom: 1, versionTo: 2, diffData: '{}', summary: '字段变更摘要' }],
      total: 1,
      pageNo: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/diffHistory`).reply(200, mockData);

    const result = await getDiffHistory('form-1');

    expect(result.data.records[0].summary).toBe('字段变更摘要');
    expect(result.data.records[0].diffData).toBe('{}');
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/diffHistory`).reply(500);
    await expect(getDiffHistory('form-1')).rejects.toThrow();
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

  it('应返回空结果', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/previewDiff`).reply(200, null);

    const result = await previewVersionDiff('form-1', 1);

    expect(result.data).toBeNull();
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/previewDiff`).reply(404);
    await expect(previewVersionDiff('form-1', 999)).rejects.toThrow();
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/previewDiff`).reply(500);
    await expect(previewVersionDiff('form-1', 1)).rejects.toThrow();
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

  it('应返回被替换的版本号', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/restore`).reply(200, 3);

    const result = await restoreVersion('form-1', 1);

    expect(result.data).toBe(3);
  });

  it('应处理恢复失败', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/restore`).reply(500);
    await expect(restoreVersion('form-1', 1)).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/restore`).networkError();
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

  it('应返回删除的数量', async () => {
    mock.onDelete(`${BASE_URL}/formVersion/form-1/batch`).reply(200, 3);

    const result = await batchDeleteVersions('form-1', [1, 2, 3]);

    expect(result.data).toBe(3);
  });

  it('应处理删除失败', async () => {
    mock.onDelete(`${BASE_URL}/formVersion/form-1/batch`).reply(500);
    await expect(batchDeleteVersions('form-1', [1])).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onDelete(`${BASE_URL}/formVersion/form-1/batch`).networkError();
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

  it('应处理版本已被锁定', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/lock`).reply(400, { msg: '版本已被锁定' });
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

  it('应处理无权限解锁', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/unlock`).reply(403, { msg: '无权限解锁' });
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
      lockReason: '防止误修改'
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
      canUnlock: false
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/lockInfo`).reply(200, mockData);

    const result = await getLockInfo('form-1', 1);

    expect(result.data.locked).toBe(false);
  });

  it('应包含锁定过期时间', async () => {
    const mockData = {
      formId: 'form-1',
      versionNo: 1,
      locked: true,
      lockExpireTime: '2024-01-10 10:00:00'
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/lockInfo`).reply(200, mockData);

    const result = await getLockInfo('form-1', 1);

    expect(result.data.lockExpireTime).toBe('2024-01-10 10:00:00');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/lockInfo`).reply(404);
    await expect(getLockInfo('form-1', 999)).rejects.toThrow();
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/lockInfo`).reply(500);
    await expect(getLockInfo('form-1', 1)).rejects.toThrow();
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

  it('应包含可选颜色和描述', async () => {
    mock.onPost(`${BASE_URL}/formVersion/tag`).reply(200, {});

    await addVersionTag({
      formId: 'form-1',
      versionNo: 1,
      tagName: 'v2.0',
      tagColor: '#52c41a',
      description: '正式发布版本'
    });

    expect(mock.history.post[0].data.tagColor).toBe('#52c41a');
    expect(mock.history.post[0].data.description).toBe('正式发布版本');
  });

  it('应返回新增标签的ID', async () => {
    mock.onPost(`${BASE_URL}/formVersion/tag`).reply(200, 123);

    const result = await addVersionTag({ formId: 'form-1', versionNo: 1, tagName: '新标签' });

    expect(result.data).toBe(123);
  });

  it('应处理添加失败', async () => {
    mock.onPost(`${BASE_URL}/formVersion/tag`).reply(500);
    await expect(addVersionTag({ formId: 'form-1', versionNo: 1, tagName: '失败' })).rejects.toThrow();
  });

  it('应处理标签名重复', async () => {
    mock.onPost(`${BASE_URL}/formVersion/tag`).reply(400, { msg: '标签名已存在' });
    await expect(addVersionTag({ formId: 'form-1', versionNo: 1, tagName: '重复' })).rejects.toThrow();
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

  it('应处理标签不存在', async () => {
    mock.onDelete(`${BASE_URL}/formVersion/tag/999`).reply(404, { msg: '标签不存在' });
    await expect(removeVersionTag(999)).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onDelete(`${BASE_URL}/formVersion/tag/123`).networkError();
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

  it('应包含标签ID用于标识', async () => {
    mock.onPut(`${BASE_URL}/formVersion/tag`).reply(200, {});

    await updateVersionTag({ id: 10, formId: 'form-1', versionNo: 1, tagName: '更新标签' });

    expect(mock.history.put[0].data.id).toBe(10);
  });

  it('应支持更新标签描述', async () => {
    mock.onPut(`${BASE_URL}/formVersion/tag`).reply(200, {});

    await updateVersionTag({ id: 1, formId: 'form-1', versionNo: 1, tagName: '更新标签', description: '新的描述内容' });

    expect(mock.history.put[0].data.description).toBe('新的描述内容');
  });

  it('应处理更新失败', async () => {
    mock.onPut(`${BASE_URL}/formVersion/tag`).reply(500);
    await expect(updateVersionTag({ id: 1, formId: 'form-1', versionNo: 1, tagName: '失败' })).rejects.toThrow();
  });

  it('应处理标签不存在', async () => {
    mock.onPut(`${BASE_URL}/formVersion/tag`).reply(404, { msg: '标签不存在' });
    await expect(updateVersionTag({ id: 999, formId: 'form-1', versionNo: 1, tagName: '不存在' })).rejects.toThrow();
  });
});

describe('getVersionTags - 获取版本的所有标签', () => {
  it('应返回版本标签列表', async () => {
    const mockData = [
      { id: 1, formId: 'form-1', versionNo: 1, tagName: '稳定版', tagColor: '#52c41a' },
      { id: 2, formId: 'form-1', versionNo: 1, tagName: '测试版', tagColor: '#faad14' }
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

  it('应包含标签颜色信息', async () => {
    const mockData = [
      { id: 1, tagName: '红色标签', tagColor: '#ff4d4f' },
      { id: 2, tagName: '蓝色标签', tagColor: '#1890ff' }
    ];
    mock.onGet(`${BASE_URL}/formVersion/form-1/tags`).reply(200, mockData);

    const result = await getVersionTags('form-1', 1);

    expect(result.data[0].tagColor).toBe('#ff4d4f');
    expect(result.data[1].tagColor).toBe('#1890ff');
  });

  it('应包含标签描述信息', async () => {
    const mockData = [{ id: 1, tagName: '正式版', tagColor: '#52c41a', description: '生产环境可用' }];
    mock.onGet(`${BASE_URL}/formVersion/form-1/tags`).reply(200, mockData);

    const result = await getVersionTags('form-1', 1);

    expect(result.data[0].description).toBe('生产环境可用');
  });

  it('应包含创建者信息', async () => {
    const mockData = [{ id: 1, tagName: '管理员标签', createBy: 'admin', createByName: '管理员' }];
    mock.onGet(`${BASE_URL}/formVersion/form-1/tags`).reply(200, mockData);

    const result = await getVersionTags('form-1', 1);

    expect(result.data[0].createByName).toBe('管理员');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/tags`).reply(404);
    await expect(getVersionTags('form-1', 999)).rejects.toThrow();
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/tags`).reply(500);
    await expect(getVersionTags('form-1', 1)).rejects.toThrow();
  });
});

describe('getAllVersionTags - 获取表单的所有标签', () => {
  it('应返回所有版本标签', async () => {
    const mockData = [
      { id: 1, formId: 'form-1', versionNo: 1, tagName: 'v1.0稳定版' },
      { id: 2, formId: 'form-1', versionNo: 2, tagName: 'v2.0稳定版' },
      { id: 3, formId: 'form-1', versionNo: 3, tagName: 'v3.0测试版' }
    ];
    mock.onGet(`${BASE_URL}/formVersion/form-1/allTags`).reply(200, mockData);

    const result = await getAllVersionTags('form-1');

    expect(result.data).toHaveLength(3);
  });

  it('应按版本号分组标签', async () => {
    const mockData = [
      { id: 1, versionNo: 1, tagName: '初始版' },
      { id: 2, versionNo: 1, tagName: '稳定' },
      { id: 3, versionNo: 2, tagName: '新功能' }
    ];
    mock.onGet(`${BASE_URL}/formVersion/form-1/allTags`).reply(200, mockData);

    const result = await getAllVersionTags('form-1');

    const version1Tags = result.data.filter(t => t.versionNo === 1);
    expect(version1Tags).toHaveLength(2);
  });

  it('应处理空标签', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/allTags`).reply(200, []);

    const result = await getAllVersionTags('form-1');

    expect(result.data).toHaveLength(0);
  });

  it('应包含标签颜色信息', async () => {
    const mockData = [
      { id: 1, versionNo: 1, tagName: '稳定版', tagColor: '#52c41a' },
      { id: 2, versionNo: 2, tagName: '测试版', tagColor: '#faad14' }
    ];
    mock.onGet(`${BASE_URL}/formVersion/form-1/allTags`).reply(200, mockData);

    const result = await getAllVersionTags('form-1');

    expect(result.data[0].tagColor).toBe('#52c41a');
  });

  it('应包含版本号和表单ID', async () => {
    const mockData = [{ id: 1, formId: 'form-abc', versionNo: 5, tagName: '最终版' }];
    mock.onGet(`${BASE_URL}/formVersion/form-abc/allTags`).reply(200, mockData);

    const result = await getAllVersionTags('form-abc');

    expect(result.data[0].formId).toBe('form-abc');
    expect(result.data[0].versionNo).toBe(5);
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/allTags`).reply(404);
    await expect(getAllVersionTags('form-1')).rejects.toThrow();
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/allTags`).reply(500);
    await expect(getAllVersionTags('form-1')).rejects.toThrow();
  });
});

describe('TAG_COLORS - 预设标签颜色常量', () => {
  it('应包含8种预设颜色', () => {
    expect(TAG_COLORS).toHaveLength(8);
  });

  it('应包含蓝色', () => {
    const blueColor = TAG_COLORS.find(c => c.label === '蓝色');
    expect(blueColor?.value).toBe('#1890ff');
  });

  it('应包含绿色', () => {
    const greenColor = TAG_COLORS.find(c => c.label === '绿色');
    expect(greenColor?.value).toBe('#52c41a');
  });

  it('应包含红色', () => {
    const redColor = TAG_COLORS.find(c => c.label === '红色');
    expect(redColor?.value).toBe('#ff4d4f');
  });

  it('应包含橙色', () => {
    const orangeColor = TAG_COLORS.find(c => c.label === '橙色');
    expect(orangeColor?.value).toBe('#faad14');
  });

  it('应包含紫色', () => {
    const purpleColor = TAG_COLORS.find(c => c.label === '紫色');
    expect(purpleColor?.value).toBe('#722ed1');
  });

  it('应包含粉色', () => {
    const pinkColor = TAG_COLORS.find(c => c.label === '粉色');
    expect(pinkColor?.value).toBe('#eb2f96');
  });

  it('应包含青色', () => {
    const cyanColor = TAG_COLORS.find(c => c.label === '青色');
    expect(cyanColor?.value).toBe('#13c2c2');
  });

  it('应包含灰色', () => {
    const grayColor = TAG_COLORS.find(c => c.label === '灰色');
    expect(grayColor?.value).toBe('#8c8c8c');
  });

  it('每种颜色都应有label和value', () => {
    TAG_COLORS.forEach(color => {
      expect(color.label).toBeDefined();
      expect(color.value).toBeDefined();
      expect(color.value).toMatch(/^#[0-9a-fA-F]{6}$/);
    });
  });
});
