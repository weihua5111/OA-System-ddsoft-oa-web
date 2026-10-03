/**
 * 在线表单 API 测试
 * @description 测试 onlineform/index.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  addOnlineFormComment,
  addOnlineFormViewCount,
  batchExportOnlineForms,
  batchImportOnlineFormExcel,
  collectOnlineForm,
  createOnlineForm,
  deleteExportHistory,
  deleteExportHistoryBatch,
  deleteOnlineForm,
  deleteOnlineFormBatch,
  deleteOnlineFormComment,
  deleteOnlineFormShare,
  downloadBatchExport,
  downloadOnlineFormExcel,
  exportOnlineFormExcel,
  fetchExportDataPaged,
  fetchExportHistory,
  fetchExportSetting,
  fetchOnlineFormCollectUsers,
  fetchOnlineFormCommentList,
  fetchOnlineFormContent,
  fetchOnlineFormDetail,
  fetchOnlineFormExcelSheets,
  fetchOnlineFormList,
  fetchOnlineFormPermission,
  fetchOnlineFormShareList,
  fetchOnlineFormShareUrls,
  fetchOnlineFormVersionList,
  fetchUserOnlineFormContent,
  importOnlineFormExcel,
  likeOnlineFormComment,
  saveExportSetting,
  saveOnlineFormContent,
  saveOnlineFormContentButton,
  saveOnlineFormShare,
  saveOnlineFormVersion,
  subscribeOnlineForm,
  uncollectOnlineForm,
  unsubscribeOnlineForm,
  updateOnlineForm
} from '@/service/api/onlineform';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('表单 CRUD - fetchOnlineFormList', () => {
  it('should return form list', async () => {
    const mockData = [
      { id: 'form-1', name: '表单1', createTime: '2024-01-01' },
      { id: 'form-2', name: '表单2', createTime: '2024-01-02' }
    ];
    mock.onPost(`${BASE_URL}/fe/onlineform/list`).reply(200, mockData);

    const result = await fetchOnlineFormList({ pageNo: 1 });
    expect(result.data).toHaveLength(2);
  });

  it('should pass query parameters', async () => {
    mock.onPost(`${BASE_URL}/fe/onlineform/list`).reply(200, []);

    await fetchOnlineFormList({ name: '测试', status: '1' });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchOnlineFormDetail - 获取表单详情', () => {
  it('should return form detail', async () => {
    const mockData = { id: 'form-1', name: '表单1', fields: [] };
    mock.onGet(`${BASE_URL}/fe/onlineform/form-1`).reply(200, mockData);

    const result = await fetchOnlineFormDetail('form-1');
    expect(result.data.id).toBe('form-1');
  });

  it('should handle not found', async () => {
    mock.onGet(`${BASE_URL}/fe/onlineform/not-exist`).reply(404);

    await expect(fetchOnlineFormDetail('not-exist')).rejects.toThrow();
  });
});

describe('createOnlineForm - 创建表单', () => {
  it('should create form successfully', async () => {
    const mockData = { id: 'new-form-id' };
    mock.onPost(`${BASE_URL}/fe/onlineform`).reply(200, mockData);

    const data = { name: '新表单', description: '测试' };
    const result = await createOnlineForm(data);
    expect(result.data.id).toBe('new-form-id');
  });
});

describe('updateOnlineForm - 更新表单', () => {
  it('should update form successfully', async () => {
    mock.onPut(`${BASE_URL}/fe/onlineform/form-1`).reply(200, {});

    const data = { id: 'form-1', name: '已更新' };
    await expect(updateOnlineForm(data)).resolves.toBeDefined();
  });
});

describe('deleteOnlineForm - 删除表单', () => {
  it('should delete form successfully', async () => {
    mock.onDelete(`${BASE_URL}/fe/onlineform/form-1`).reply(200);

    await expect(deleteOnlineForm('form-1')).resolves.toBeDefined();
  });
});

describe('deleteOnlineFormBatch - 批量删除表单', () => {
  it('should batch delete successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/onlineform/deleteBatch`).reply(200);

    await expect(deleteOnlineFormBatch(['form-1', 'form-2'])).resolves.toBeDefined();
  });
});

describe('addOnlineFormViewCount - 增加查看次数', () => {
  it('should add view count successfully', async () => {
    mock.onGet(`${BASE_URL}/fe/onlineform/form-1/view`).reply(200);

    await expect(addOnlineFormViewCount('form-1')).resolves.toBeDefined();
  });
});

describe('collectOnlineForm - 收藏表单', () => {
  it('should collect form successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/onlineform/form-1/collect`).reply(200);

    await expect(collectOnlineForm('form-1')).resolves.toBeDefined();
  });
});

describe('uncollectOnlineForm - 取消收藏', () => {
  it('should uncollect form successfully', async () => {
    mock.onDelete(`${BASE_URL}/fe/onlineform/form-1/collect`).reply(200);

    await expect(uncollectOnlineForm('form-1')).resolves.toBeDefined();
  });
});

describe('fetchOnlineFormCollectUsers - 获取收藏用户', () => {
  it('should return collect users', async () => {
    const mockData = [{ userId: 1, userName: '用户1' }];
    mock.onGet(`${BASE_URL}/fe/onlineform/form-1/collect/list`).reply(200, mockData);

    const result = await fetchOnlineFormCollectUsers('form-1');
    expect(result.data).toHaveLength(1);
  });
});

describe('subscribeOnlineForm - 订阅表单', () => {
  it('should subscribe successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/onlineform/form-1/subscribe`).reply(200);

    await expect(subscribeOnlineForm('form-1')).resolves.toBeDefined();
  });
});

describe('unsubscribeOnlineForm - 取消订阅', () => {
  it('should unsubscribe successfully', async () => {
    mock.onDelete(`${BASE_URL}/fe/onlineform/form-1/subscribe`).reply(200);

    await expect(unsubscribeOnlineForm('form-1')).resolves.toBeDefined();
  });
});

describe('fetchOnlineFormPermission - 获取用户权限', () => {
  it('should return permission', async () => {
    const mockData = { view: true, edit: true, delete: false };
    mock.onGet(`${BASE_URL}/fe/onlineform/form-1/permission`).reply(200, mockData);

    const result = await fetchOnlineFormPermission('form-1');
    expect(result.data.edit).toBe(true);
  });
});

describe('fetchOnlineFormContent - 获取表单内容', () => {
  it('should return form content', async () => {
    const mockData = { formId: 'form-1', content: { fields: [] } };
    mock.onGet(`${BASE_URL}/fe/onlineform/content/form-1`).reply(200, mockData);

    const result = await fetchOnlineFormContent('form-1');
    expect(result.data.formId).toBe('form-1');
  });
});

describe('fetchUserOnlineFormContent - 获取用户表单内容', () => {
  it('should return user form content', async () => {
    const mockData = { userId: 1, content: {} };
    mock.onGet(`${BASE_URL}/fe/onlineform/content/form-1/user`).reply(200, mockData);

    const result = await fetchUserOnlineFormContent('form-1', 1);
    expect(result.data.userId).toBe(1);
  });
});

describe('saveOnlineFormContent - 保存表单内容', () => {
  it('should save content successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/onlineform/content/save`).reply(200);

    await expect(saveOnlineFormContent({ formId: 'form-1', content: '{}' })).resolves.toBeDefined();
  });
});

describe('saveOnlineFormContentButton - 按钮触发保存', () => {
  it('should save content button successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/onlineform/content/save/button`).reply(200);

    await expect(saveOnlineFormContentButton({ formId: 'form-1', content: '{}' })).resolves.toBeDefined();
  });
});

describe('fetchOnlineFormVersionList - 获取版本列表', () => {
  it('should return version list', async () => {
    const mockData = [
      { version: 1, name: 'v1' },
      { version: 2, name: 'v2' }
    ];
    mock.onGet(`${BASE_URL}/fe/onlineform/version/form-1`).reply(200, mockData);

    const result = await fetchOnlineFormVersionList('form-1');
    expect(result.data).toHaveLength(2);
  });
});

describe('saveOnlineFormVersion - 保存版本', () => {
  it('should save version successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/onlineform/version/save`).reply(200);

    await expect(saveOnlineFormVersion({ formId: 'form-1', content: '{}' })).resolves.toBeDefined();
  });
});

describe('fetchOnlineFormShareUrls - 获取分享链接', () => {
  it('should return share urls', async () => {
    const mockData = { viewUrl: '/share/view/123', editUrl: '/share/edit/123' };
    mock.onGet(`${BASE_URL}/fe/onlineform/form-1/share/url`).reply(200, mockData);

    const result = await fetchOnlineFormShareUrls('form-1');
    expect(result.data.viewUrl).toBeDefined();
  });
});

describe('saveOnlineFormShare - 保存分享', () => {
  it('should save share successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/onlineform/share/save`).reply(200, { id: 'share-1' });

    await expect(saveOnlineFormShare({ formId: 'form-1', shareType: 'view' })).resolves.toBeDefined();
  });
});

describe('fetchOnlineFormShareList - 获取分享列表', () => {
  it('should return share list', async () => {
    const mockData = [{ id: 'share-1', type: 'view' }];
    mock.onGet(`${BASE_URL}/fe/onlineform/share/list/form-1`).reply(200, mockData);

    const result = await fetchOnlineFormShareList('form-1');
    expect(result.data).toHaveLength(1);
  });
});

describe('deleteOnlineFormShare - 取消分享', () => {
  it('should delete share successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/onlineform/share/delete`).reply(200);

    await expect(deleteOnlineFormShare('share-1')).resolves.toBeDefined();
  });
});

describe('fetchOnlineFormCommentList - 获取评论列表', () => {
  it('should return comment list', async () => {
    const mockData = [{ id: 'c1', content: '评论1' }];
    mock.onGet(`${BASE_URL}/fe/onlineform/comment/form-1`).reply(200, mockData);

    const result = await fetchOnlineFormCommentList('form-1');
    expect(result.data).toHaveLength(1);
  });
});

describe('addOnlineFormComment - 添加评论', () => {
  it('should add comment successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/onlineform/comment/add`).reply(200, { id: 'new-comment' });

    await expect(addOnlineFormComment({ formId: 'form-1', content: '测试评论' })).resolves.toBeDefined();
  });
});

describe('deleteOnlineFormComment - 删除评论', () => {
  it('should delete comment successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/onlineform/comment/delete`).reply(200);

    await expect(deleteOnlineFormComment('comment-1')).resolves.toBeDefined();
  });
});

describe('likeOnlineFormComment - 点赞评论', () => {
  it('should like comment successfully', async () => {
    mock.onGet(`${BASE_URL}/fe/onlineform/comment/like/comment-1`).reply(200);

    await expect(likeOnlineFormComment('comment-1')).resolves.toBeDefined();
  });
});

describe('importOnlineFormExcel - 上传导入Excel', () => {
  it('should import excel successfully', async () => {
    const mockData = { successCount: 100, failCount: 0 };
    mock.onPost(`${BASE_URL}/fe/onlineform/excel/import`).reply(200, mockData);

    const file = new File([''], 'test.xlsx');
    const result = await importOnlineFormExcel(file);
    expect(result.data.successCount).toBe(100);
  });
});

describe('fetchOnlineFormExcelSheets - 获取Excel的Sheet列表', () => {
  it('should return sheet names', async () => {
    const mockData = ['Sheet1', 'Sheet2'];
    mock.onGet(`${BASE_URL}/fe/onlineform/excel/sheets`).reply(200, mockData);

    const result = await fetchOnlineFormExcelSheets('/path/to/file.xlsx');
    expect(result.data).toHaveLength(2);
  });
});

describe('exportOnlineFormExcel - 导出Excel', () => {
  it('should export excel successfully', async () => {
    const mockData = { filePath: '/exports/test.xlsx', fileName: 'test.xlsx' };
    mock.onPost(`${BASE_URL}/fe/onlineform/excel/export`).reply(200, mockData);

    const result = await exportOnlineFormExcel({ formId: 'form-1' });
    expect(result.data.filePath).toBeDefined();
  });
});

describe('downloadOnlineFormExcel - 下载Excel', () => {
  it('should download excel successfully', async () => {
    const blobData = new Blob([''], { type: 'application/vnd.ms-excel' });
    mock.onGet(`${BASE_URL}/fe/onlineform/excel/download`).reply(200, blobData);

    const result = await downloadOnlineFormExcel('/path/to/file.xlsx', '导出.xlsx');
    expect(result).toBeDefined();
  });
});

describe('batchImportOnlineFormExcel - 批量导入', () => {
  it('should batch import successfully', async () => {
    const mockData = [{ row: 1, data: {} }];
    mock.onPost(`${BASE_URL}/fe/onlineform/excel/batch-import`).reply(200, mockData);

    const result = await batchImportOnlineFormExcel('/path/to/file.xlsx');
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchExportHistory - 查询导出历史', () => {
  it('should return export history', async () => {
    const mockData = [{ id: 'h1', fileName: 'export1.xlsx' }];
    mock.onGet(`${BASE_URL}/fe/onlineform/export/history`).reply(200, mockData);

    const result = await fetchExportHistory({});
    expect(result.data).toHaveLength(1);
  });
});

describe('deleteExportHistory - 删除导出历史', () => {
  it('should delete history successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/onlineform/export/history/delete`).reply(200);

    await expect(deleteExportHistory('h1')).resolves.toBeDefined();
  });
});

describe('deleteExportHistoryBatch - 批量删除导出历史', () => {
  it('should batch delete successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/onlineform/export/history/deleteBatch`).reply(200);

    await expect(deleteExportHistoryBatch(['h1', 'h2'])).resolves.toBeDefined();
  });
});

describe('fetchExportSetting - 获取导出配置', () => {
  it('should return export setting', async () => {
    const mockData = { formId: 'form-1', columns: ['name', 'value'] };
    mock.onGet(`${BASE_URL}/fe/onlineform/export/setting/form-1`).reply(200, mockData);

    const result = await fetchExportSetting('form-1');
    expect(result.data.columns).toHaveLength(2);
  });
});

describe('saveExportSetting - 保存导出配置', () => {
  it('should save setting successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/onlineform/export/setting/save`).reply(200);

    await expect(saveExportSetting({ formId: 'form-1', columns: ['name'] })).resolves.toBeDefined();
  });
});

describe('batchExportOnlineForms - 批量导出表单', () => {
  it('should batch export successfully', async () => {
    const mockData = { zipPath: '/exports/batch.zip', fileName: '批量导出.zip', fileCount: 5 };
    mock.onPost(`${BASE_URL}/fe/onlineform/export/batch`).reply(200, mockData);

    const result = await batchExportOnlineForms({ formIds: ['1', '2', '3'] });
    expect(result.data.fileCount).toBe(5);
  });
});

describe('downloadBatchExport - 下载批量导出', () => {
  it('should download batch export successfully', async () => {
    const blobData = new Blob([''], { type: 'application/zip' });
    mock.onGet(`${BASE_URL}/fe/onlineform/export/download-batch`).reply(200, blobData);

    const result = await downloadBatchExport('/exports/batch.zip', '批量导出.zip');
    expect(result).toBeDefined();
  });
});

describe('fetchExportDataPaged - 获取导出数据分页', () => {
  it('should return paged export data', async () => {
    const mockData = { list: [{}], total: 100, pageNo: 1, pageSize: 20 };
    mock.onGet(`${BASE_URL}/fe/onlineform/export/data/paged`).reply(200, mockData);

    const result = await fetchExportDataPaged({ formId: 'form-1', pageNo: 1, pageSize: 20 });
    expect(result.data.total).toBe(100);
  });
});
