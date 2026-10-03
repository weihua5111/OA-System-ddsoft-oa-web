/**
 * 表单版本管理 API 测试
 * @description 测试 onlineform/formVersion.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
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
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('getVersionHistory - 获取版本历史列表', () => {
  it('should return version history', async () => {
    const mockData = {
      records: [
        { id: 'v1', formId: 'form-1', versionNo: 1, createTime: '2024-01-01' },
        { id: 'v2', formId: 'form-1', versionNo: 2, createTime: '2024-01-02' }
      ],
      total: 2,
      pageNo: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/history`).reply(200, mockData);

    const result = await getVersionHistory('form-1');
    expect(result.data.records).toHaveLength(2);
  });

  it('should pass pagination parameters', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/history`).reply(200, { records: [], total: 0 });

    await getVersionHistory('form-1', 2, 20);
    expect(mock.history.get[0].params.pageNo).toBe(2);
  });

  it('should handle empty history', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/history`).reply(200, { records: [], total: 0 });

    const result = await getVersionHistory('form-1');
    expect(result.data.records).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/history`).reply(500, 'Server error');

    await expect(getVersionHistory('form-1')).rejects.toThrow();
  });
});

describe('getVersionDetail - 获取版本详情', () => {
  it('should return version detail', async () => {
    const mockData = {
      id: 'v1',
      formId: 'form-1',
      versionNo: 1,
      formContent: '{"fields":[]}',
      isCurrent: true,
      isLocked: false
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/detail`).reply(200, mockData);

    const result = await getVersionDetail('form-1', 1);
    expect(result.data.versionNo).toBe(1);
  });

  it('should pass versionNo parameter', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/detail`).reply(200, {});

    await getVersionDetail('form-1', 3);
    expect(mock.history.get[0].params.versionNo).toBe(3);
  });
});

describe('compareVersions - 对比两个版本', () => {
  it('should return comparison result', async () => {
    const mockData = {
      formId: 'form-1',
      versionFrom: 1,
      versionTo: 2,
      addedFields: [{ fieldId: 'f1', diffType: 'ADD' }],
      removedFields: [],
      modifiedFields: [{ fieldId: 'f2', diffType: 'MODIFY' }],
      unchangedFields: [],
      statistics: {
        addedCount: 1,
        removedCount: 0,
        modifiedCount: 1,
        unchangedCount: 0,
        totalChange: 2
      }
    };
    mock.onPost(`${BASE_URL}/formVersion/diff`).reply(200, mockData);

    const result = await compareVersions({
      formId: 'form-1',
      versionFrom: 1,
      versionTo: 2
    });
    expect(result.data.addedFields).toHaveLength(1);
  });

  it('should include statistics', async () => {
    const mockData = {
      statistics: {
        addedCount: 3,
        removedCount: 1,
        modifiedCount: 5,
        unchangedCount: 10,
        totalChange: 9
      }
    };
    mock.onPost(`${BASE_URL}/formVersion/diff`).reply(200, mockData);

    const result = await compareVersions({
      formId: 'form-1',
      versionFrom: 1,
      versionTo: 2,
      saveHistory: true
    });
    expect(result.data.statistics.totalChange).toBe(9);
  });
});

describe('getDiffHistory - 获取对比历史', () => {
  it('should return diff history', async () => {
    const mockData = {
      records: [
        { id: 1, formId: 'form-1', versionFrom: 1, versionTo: 2 },
        { id: 2, formId: 'form-1', versionFrom: 2, versionTo: 3 }
      ],
      total: 2,
      pageNo: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/diffHistory`).reply(200, mockData);

    const result = await getDiffHistory('form-1');
    expect(result.data.records).toHaveLength(2);
  });
});

describe('previewVersionDiff - 预览版本差异高亮', () => {
  it('should return preview data', async () => {
    const mockData = { highlighted: true, diff: [] };
    mock.onGet(`${BASE_URL}/formVersion/form-1/previewDiff`).reply(200, mockData);

    const result = await previewVersionDiff('form-1', 2, 1);
    expect(result.data).toBeDefined();
  });

  it('should pass comparison version', async () => {
    mock.onGet(`${BASE_URL}/formVersion/form-1/previewDiff`).reply(200, {});

    await previewVersionDiff('form-1', 3, 1);
    expect(mock.history.get[0].params.compareVersion).toBe(1);
  });
});

describe('restoreVersion - 恢复版本', () => {
  it('should restore version successfully', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/restore`).reply(200, 1);

    const result = await restoreVersion('form-1', 1);
    expect(result.data).toBe(1);
  });

  it('should pass versionNo parameter', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/restore`).reply(200, 2);

    await restoreVersion('form-1', 2);
    expect(mock.history.post[0].params.versionNo).toBe(2);
  });
});

describe('batchDeleteVersions - 批量删除版本', () => {
  it('should batch delete successfully', async () => {
    mock.onDelete(`${BASE_URL}/formVersion/form-1/batch`).reply(200, 3);

    const result = await batchDeleteVersions('form-1', [1, 2, 3]);
    expect(result.data).toBe(3);
  });

  it('should send version numbers in data', async () => {
    mock.onDelete(`${BASE_URL}/formVersion/form-1/batch`).reply(200, 2);

    await batchDeleteVersions('form-1', [4, 5]);
    expect(mock.history.delete[0].data).toContain('4');
  });
});

describe('lockVersion - 锁定版本', () => {
  it('should lock version successfully', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/lock`).reply(200);

    await expect(lockVersion('form-1', 1)).resolves.toBeDefined();
  });

  it('should pass lock reason', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/lock`).reply(200);

    await lockVersion('form-1', 1, '需要审核');
    expect(mock.history.post[0].params.reason).toBe('需要审核');
  });
});

describe('unlockVersion - 解锁版本', () => {
  it('should unlock version successfully', async () => {
    mock.onPost(`${BASE_URL}/formVersion/form-1/unlock`).reply(200);

    await expect(unlockVersion('form-1', 1)).resolves.toBeDefined();
  });
});

describe('getLockInfo - 获取版本锁定信息', () => {
  it('should return lock info', async () => {
    const mockData = {
      formId: 'form-1',
      versionNo: 1,
      locked: true,
      lockedBy: 'user-1',
      lockedByName: '张三',
      lockedTime: '2024-01-01 10:00:00',
      canUnlock: true
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/lockInfo`).reply(200, mockData);

    const result = await getLockInfo('form-1', 1);
    expect(result.data.locked).toBe(true);
  });

  it('should return unlocked status', async () => {
    const mockData = {
      formId: 'form-1',
      versionNo: 2,
      locked: false
    };
    mock.onGet(`${BASE_URL}/formVersion/form-1/lockInfo`).reply(200, mockData);

    const result = await getLockInfo('form-1', 2);
    expect(result.data.locked).toBe(false);
  });
});

describe('addVersionTag - 添加版本标签', () => {
  it('should add tag successfully', async () => {
    mock.onPost(`${BASE_URL}/formVersion/tag`).reply(200, 1);

    const result = await addVersionTag({
      formId: 'form-1',
      versionNo: 1,
      tagName: 'v1.0',
      tagColor: '#FF0000'
    });
    expect(result.data).toBe(1);
  });

  it('should include description', async () => {
    mock.onPost(`${BASE_URL}/formVersion/tag`).reply(200, 2);

    await addVersionTag({
      formId: 'form-1',
      versionNo: 1,
      tagName: '正式版',
      description: '发布正式版本'
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('removeVersionTag - 删除版本标签', () => {
  it('should remove tag successfully', async () => {
    mock.onDelete(`${BASE_URL}/formVersion/tag/1`).reply(200);

    await expect(removeVersionTag(1)).resolves.toBeDefined();
  });
});

describe('updateVersionTag - 更新版本标签', () => {
  it('should update tag successfully', async () => {
    mock.onPut(`${BASE_URL}/formVersion/tag`).reply(200);

    await expect(
      updateVersionTag({
        id: 1,
        formId: 'form-1',
        versionNo: 1,
        tagName: '已更新',
        tagColor: '#00FF00'
      })
    ).resolves.toBeDefined();
  });
});

describe('getVersionTags - 获取版本的所有标签', () => {
  it('should return version tags', async () => {
    const mockData = [
      { id: 1, tagName: '测试版', tagColor: '#FF0000' },
      { id: 2, tagName: '正式版', tagColor: '#00FF00' }
    ];
    mock.onGet(`${BASE_URL}/formVersion/form-1/tags`).reply(200, mockData);

    const result = await getVersionTags('form-1', 1);
    expect(result.data).toHaveLength(2);
  });
});

describe('getAllVersionTags - 获取表单的所有标签', () => {
  it('should return all tags', async () => {
    const mockData = [
      { id: 1, versionNo: 1, tagName: 'v1.0' },
      { id: 2, versionNo: 2, tagName: 'v2.0' },
      { id: 3, versionNo: 3, tagName: 'v3.0' }
    ];
    mock.onGet(`${BASE_URL}/formVersion/form-1/allTags`).reply(200, mockData);

    const result = await getAllVersionTags('form-1');
    expect(result.data).toHaveLength(3);
  });
});

describe('TAG_COLORS - 预设标签颜色', () => {
  it('should have 8 predefined colors', () => {
    expect(TAG_COLORS).toHaveLength(8);
  });

  it('should include blue color', () => {
    const blueColor = TAG_COLORS.find(c => c.label === '蓝色');
    expect(blueColor?.value).toBe('#1890ff');
  });

  it('should include red color', () => {
    const redColor = TAG_COLORS.find(c => c.label === '红色');
    expect(redColor?.value).toBe('#ff4d4f');
  });

  it('should include green color', () => {
    const greenColor = TAG_COLORS.find(c => c.label === '绿色');
    expect(greenColor?.value).toBe('#52c41a');
  });
});
