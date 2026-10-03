/**
 * 文件库管理 API 测试
 * @description 测试 file-library.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchBatchDeleteMissingFiles,
  fetchBatchGenerateCovers,
  fetchCheckFileIntegrity,
  fetchDeleteFileLibrary,
  fetchForceRebuildHistoricalData,
  fetchGetFileChildLevelFileInfo,
  fetchGetFileChildLevelInfo,
  fetchGetFileLibraryDetail,
  fetchGetFileLibraryFullInfo,
  fetchGetFileLibraryList,
  fetchRebuildHistoricalData,
  fetchRegenerateFile,
  fetchSaveFileLibrary,
  fetchSearchFileLibrary
} from '@/service/api/file-library';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

describe('fetchGetFileLibraryList - 获取文件库列表', () => {
  it('应正确返回文件库列表', async () => {
    const mockData = { rows: [{ id: 1, libraryName: '文件库A' }], total: 1 };
    mock.onGet(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/list`).reply(200, mockData);
    const result = await fetchGetFileLibraryList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(1);
    expect(result.data.total).toBe(1);
  });

  it('应支持筛选参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/list`).reply(200, { rows: [], total: 0 });
    await fetchGetFileLibraryList({ libraryName: '测试库' });
    expect(mock.history.get[0].params.libraryName).toBe('测试库');
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/list`).reply(200, { rows: [], total: 0 });
    const result = await fetchGetFileLibraryList({});
    expect(result.data.rows).toHaveLength(0);
  });
});

describe('fetchGetFileLibraryDetail - 获取文件库详情', () => {
  it('应正确返回文件库详情', async () => {
    const mockData = { id: 1, libraryName: '文件库详情' };
    mock.onGet(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/queryByhaoFileManagerId`).reply(200, mockData);
    const result = await fetchGetFileLibraryDetail(1);
    expect(result.data.libraryName).toBe('文件库详情');
  });

  it('应传递文件库ID', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/queryByhaoFileManagerId`).reply(200, {});
    await fetchGetFileLibraryDetail('lib-abc');
    expect(mock.history.get[0].params.haoFileManagerId).toBe('lib-abc');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/queryByhaoFileManagerId`).reply(404);
    await expect(fetchGetFileLibraryDetail(999)).rejects.toThrow();
  });
});

describe('fetchGetFileLibraryFullInfo - 获取文件库聚合详情', () => {
  it('应正确返回文件库聚合详情', async () => {
    const mockData = {
      library: { id: 1, libraryName: '完整信息库' },
      dirs: [],
      tabFiles: {}
    };
    mock.onPost(`${BASE_URL}/admin/file_manager/getLibraryFullInfo`).reply(200, mockData);
    const result = await fetchGetFileLibraryFullInfo({ haoFileManagerId: 1, tabPageSize: 20 });
    expect(result.data.library.libraryName).toBe('完整信息库');
  });

  it('应传递完整参数', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/getLibraryFullInfo`).reply(200, {});
    await fetchGetFileLibraryFullInfo({ haoFileManagerId: 2, tabPageSize: 50, needCovers: true });
    expect(mock.history.post[0].params.haoFileManagerId).toBe(2);
    expect(mock.history.post[0].params.tabPageSize).toBe(50);
    expect(mock.history.post[0].params.needCovers).toBe(true);
  });
});

describe('fetchSaveFileLibrary - 创建/更新文件库', () => {
  it('应正确保存文件库', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/add`).reply(200, true);
    const result = await fetchSaveFileLibrary({ haoFileManagerId: 1, libraryName: '新文件库' });
    expect(result.data).toBe(true);
  });

  it('应发送完整的文件库数据', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/add`).reply(200, true);
    await fetchSaveFileLibrary({ haoFileManagerId: 2, libraryName: '测试库', description: '描述' });
    expect(mock.history.post[0].data.libraryName).toBe('测试库');
  });

  it('应处理保存失败', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/add`).reply(500);
    await expect(fetchSaveFileLibrary({ haoFileManagerId: 1 })).rejects.toThrow();
  });
});

describe('fetchDeleteFileLibrary - 删除文件库', () => {
  it('应正确删除文件库', async () => {
    mock.onDelete(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/1`).reply(200, true);
    const result = await fetchDeleteFileLibrary(1);
    expect(result.data).toBe(true);
  });

  it('应传递正确的文件库ID', async () => {
    mock.onDelete(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/lib-123`).reply(200, true);
    await fetchDeleteFileLibrary('lib-123');
    expect(mock.history.delete[0].url).toContain('lib-123');
  });
});

describe('fetchGetFileChildLevelInfo - 获取子文件夹列表', () => {
  it('应正确返回子文件夹列表', async () => {
    const mockData = [{ id: 1, fileShowName: '子文件夹1' }];
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileChildLevelInfoById`).reply(200, mockData);
    const result = await fetchGetFileChildLevelInfo(1);
    expect(result.data).toHaveLength(1);
  });

  it('应传递文件ID', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileChildLevelInfoById`).reply(200, []);
    await fetchGetFileChildLevelInfo('file-456');
    expect(mock.history.get[0].params.fileId).toBe('file-456');
  });
});

describe('fetchGetFileChildLevelFileInfo - 获取子文件夹内文件列表', () => {
  it('应正确返回文件列表', async () => {
    const mockData = { data: [{ id: 1, fileShowName: '文件1.pdf' }], pageNo: 1, totalCount: 1 };
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileChildLevelFileInfoById`).reply(200, mockData);
    const result = await fetchGetFileChildLevelFileInfo({ fileId: 1, pageNo: 1, pageSize: 20 });
    expect(result.data.data).toHaveLength(1);
  });

  it('应支持分页参数', async () => {
    mock
      .onGet(`${BASE_URL}/admin/file_manager/getFileChildLevelFileInfoById`)
      .reply(200, { data: [], pageNo: 2, totalCount: 0 });
    await fetchGetFileChildLevelFileInfo({ fileId: 1, pageNo: 2, pageSize: 50 });
    expect(mock.history.get[0].params.pageNo).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(50);
  });
});

describe('fetchSearchFileLibrary - 文件库内搜索', () => {
  it('应正确返回搜索结果', async () => {
    const mockData = [{ id: 1, fileShowName: '搜索结果文件.docx' }];
    mock.onGet(`${BASE_URL}/admin/file_manager/seleteFileChildLevelFileInfoByIdAndName`).reply(200, mockData);
    const result = await fetchSearchFileLibrary({ haoFileManagerId: 1, fileName: '测试文件' });
    expect(result.data).toHaveLength(1);
  });

  it('应发送搜索参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/seleteFileChildLevelFileInfoByIdAndName`).reply(200, []);
    await fetchSearchFileLibrary({ haoFileManagerId: 2, fileName: '关键词' });
    expect(mock.history.get[0].params.haoFileManagerId).toBe(2);
    expect(mock.history.get[0].params.fileName).toBe('关键词');
  });
});

describe('fetchCheckFileIntegrity - 检查文件完整性', () => {
  it('应正确返回完整性检查结果', async () => {
    const mockData = {
      totalCount: 100,
      existingCount: 95,
      missingCount: 5,
      checkPath: '/uploads',
      existingFiles: [],
      missingFiles: []
    };
    mock.onPost(`${BASE_URL}/admin/file_integrity/check`).reply(200, mockData);
    const result = await fetchCheckFileIntegrity({ parentPath: '/uploads' });
    expect(result.data.totalCount).toBe(100);
    expect(result.data.missingCount).toBe(5);
  });

  it('应发送检查路径参数', async () => {
    mock.onPost(`${BASE_URL}/admin/file_integrity/check`).reply(200, {});
    await fetchCheckFileIntegrity({ parentPath: '/data/files' });
    expect(mock.history.post[0].data.parentPath).toBe('/data/files');
  });
});

describe('fetchBatchDeleteMissingFiles - 批量删除缺失文件记录', () => {
  it('应正确批量删除', async () => {
    mock.onPost(`${BASE_URL}/admin/file_integrity/batchDelete`).reply(200, { successCount: 3 });
    const result = await fetchBatchDeleteMissingFiles([1, 2, 3]);
    expect(result.data.successCount).toBe(3);
  });

  it('应发送文件ID列表', async () => {
    mock.onPost(`${BASE_URL}/admin/file_integrity/batchDelete`).reply(200, { successCount: 2 });
    await fetchBatchDeleteMissingFiles(['f1', 'f2']);
    expect(mock.history.post[0].data).toContain('f1');
  });
});

describe('fetchRegenerateFile - 重新生成文件', () => {
  it('应正确重新生成文件', async () => {
    mock.onPost(`${BASE_URL}/admin/file_integrity/regenerate`).reply(200, true);
    const result = await fetchRegenerateFile(1);
    expect(result.data).toBe(true);
  });

  it('应传递文件ID参数', async () => {
    mock.onPost(`${BASE_URL}/admin/file_integrity/regenerate`).reply(200, true);
    await fetchRegenerateFile('file-abc');
    expect(mock.history.post[0].params.fileId).toBe('file-abc');
  });
});

describe('fetchRebuildHistoricalData - 重建历史数据', () => {
  it('应正确重建历史数据', async () => {
    mock.onPost(`${BASE_URL}/admin/file_integrity/rebuildHistorical`).reply(200, { successCount: 10 });
    const result = await fetchRebuildHistoricalData(1);
    expect(result.data.successCount).toBe(10);
  });

  it('应传递文件ID', async () => {
    mock.onPost(`${BASE_URL}/admin/file_integrity/rebuildHistorical`).reply(200, { successCount: 1 });
    await fetchRebuildHistoricalData('file-123');
    expect(mock.history.post[0].params.fileId).toBe('file-123');
  });
});

describe('fetchForceRebuildHistoricalData - 强制重建历史数据', () => {
  it('应正确强制重建', async () => {
    mock.onPost(`${BASE_URL}/admin/file_integrity/forceRebuildHistorical`).reply(200, { successCount: 5 });
    const result = await fetchForceRebuildHistoricalData({ fileId: 1, origUrl: '/original/file.pdf' });
    expect(result.data.successCount).toBe(5);
  });

  it('应发送完整参数', async () => {
    mock.onPost(`${BASE_URL}/admin/file_integrity/forceRebuildHistorical`).reply(200, { successCount: 1 });
    await fetchForceRebuildHistoricalData({ fileId: 'f-1', origUrl: '/path/to/original' });
    expect(mock.history.post[0].data.fileId).toBe('f-1');
    expect(mock.history.post[0].data.origUrl).toBe('/path/to/original');
  });
});

describe('fetchBatchGenerateCovers - 批量生成封面图', () => {
  it('应正确批量生成封面', async () => {
    const mockData = { 'file1.pdf': '/covers/file1.png', 'file2.pdf': '/covers/file2.png' };
    mock.onGet(`${BASE_URL}/admin/file_manager/batchGeneratePdfCover`).reply(200, mockData);
    const result = await fetchBatchGenerateCovers('file1.pdf,file2.pdf');
    expect(result.data['file1.pdf']).toBe('/covers/file1.png');
  });

  it('应发送文件ID列表', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/batchGeneratePdfCover`).reply(200, {});
    await fetchBatchGenerateCovers('id1,id2,id3');
    expect(mock.history.get[0].params.fileIds).toBe('id1,id2,id3');
  });
});
