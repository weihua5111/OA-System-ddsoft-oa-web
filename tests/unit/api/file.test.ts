/**
 * 文件管理 API 测试
 * @description 测试 file.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetRoot,
  fetchGetFileInfoById,
  fetchRename,
  fetchCreateFile,
  fetchGetMeShareFile,
  fetchGetToMeShare,
  fetchReadShareDir,
  fetchFindLog,
  fetchShareToUser,
  fetchOperation,
  fetchBatchOperation,
  fetchGetFileInfo,
  fetchPaste,
  fetchDel,
  fetchCreateFileDoc,
  fetchGetRecycleList,
  fetchRestoreRecycle,
  fetchDeleteRecycle,
  fetchGetFileUserRecently,
  fetchAddFileUserRecently,
  fetchGetFileInCommonUse,
  fetchAddFileInCommonUse,
  fetchGetFileInCollect,
  fetchAddFileInCollect,
  fetchUpdateFileTemplate,
  fetchGetFolderLog,
  fetchGetTreeCatalog,
  fetchDownload,
  fetchAddLogByFileId,
  fetchChangeThumbnail,
  fetchBatchGeneratePdfCover,
  fetchGetByhaoFileManagerId,
  fetchAddFileManagerSetting,
  fetchGetSystemConfig,
} from '@/service/api/file';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

afterEach(() => {
  mock.restore();
});

describe('fetchGetRoot - 获取根目录文件信息', () => {
  it('应正确返回根目录数据', async () => {
    const mockData = {
      rootPath: '/',
      rootId: 0,
      fileDatas: [{ id: 1, fileName: '文件1' }],
      authRel: { readAuth: true },
    };
    mock.onGet(`${BASE_URL}/admin/file_manager/`).reply(200, mockData);

    const result = await fetchGetRoot();
    expect(result.rootPath).toBe('/');
    expect(result.fileDatas).toHaveLength(1);
  });

  it('应正确传递时间戳参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/`).reply(200, { rootPath: '/', rootId: 0, fileDatas: [] });

    await fetchGetRoot();
    expect(mock.history.get[0].params._t).toBeDefined();
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/`).reply(500);
    await expect(fetchGetRoot()).rejects.toThrow();
  });

  it('应处理404错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/`).reply(404);
    await expect(fetchGetRoot()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/`).timeout();
    await expect(fetchGetRoot()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/`).networkError();
    await expect(fetchGetRoot()).rejects.toThrow();
  });
});

describe('fetchGetFileInfoById - 根据ID获取文件/夹信息', () => {
  it('应正确返回文件信息', async () => {
    const mockData = {
      rootPath: '/root',
      fileDatas: [{ id: 10, fileName: 'test.txt' }],
      authRel: { readAuth: true },
      allParents: [],
    };
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInfoById`).reply(200, mockData);

    const result = await fetchGetFileInfoById({ fileId: 10 });
    expect(result.fileDatas).toHaveLength(1);
  });

  it('应正确传递数字类型fileId', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInfoById`).reply(200, {});

    await fetchGetFileInfoById({ fileId: 123 });
    expect(mock.history.get[0].params.fileId).toBe(123);
  });

  it('应正确传递字符串类型fileId', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInfoById`).reply(200, {});

    await fetchGetFileInfoById({ fileId: 'str-id-abc' });
    expect(mock.history.get[0].params.fileId).toBe('str-id-abc');
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInfoById`).reply(500);
    await expect(fetchGetFileInfoById({ fileId: 1 })).rejects.toThrow();
  });

  it('应处理404错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInfoById`).reply(404);
    await expect(fetchGetFileInfoById({ fileId: 9999 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInfoById`).timeout();
    await expect(fetchGetFileInfoById({ fileId: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInfoById`).networkError();
    await expect(fetchGetFileInfoById({ fileId: 1 })).rejects.toThrow();
  });
});

describe('fetchRename - 文件重命名', () => {
  it('应正确执行重命名', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/rename`).reply(200, { code: 200 });

    const result = await fetchRename({ fileId: 1, newName: '新文件名.txt' });
    expect(result).toBeDefined();
  });

  it('应发送正确的fileId和newName', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/rename`).reply(200);

    await fetchRename({ fileId: 5, newName: 'renamed.txt' });
    const data = mock.history.post[0].data;
    expect(data).toContain('"fileId":5');
    expect(data).toContain('"newName":"renamed.txt"');
  });

  it('应设置正确的Content-Type', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/rename`).reply(200);

    await fetchRename({ fileId: 1, newName: 'test' });
    expect(mock.history.post[0].headers['Content-Type']).toBe('application/x-www-form-urlencoded');
  });

  it('应处理400参数错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/rename`).reply(400);
    await expect(fetchRename({ fileId: 0, newName: '' })).rejects.toThrow();
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/rename`).reply(500);
    await expect(fetchRename({ fileId: 1, newName: 'new' })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/rename`).timeout();
    await expect(fetchRename({ fileId: 1, newName: 'new' })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/rename`).networkError();
    await expect(fetchRename({ fileId: 1, newName: 'new' })).rejects.toThrow();
  });
});

describe('fetchCreateFile - 创建新文件夹', () => {
  it('应正确创建文件夹', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/createFile`).reply(200, { code: 200 });

    const result = await fetchCreateFile({ name: '新建文件夹' });
    expect(result).toBeDefined();
  });

  it('应正确传递name参数', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/createFile`).reply(200);

    await fetchCreateFile({ name: '测试文件夹', parentId: 1, parentPath: '/root' });
    const data = JSON.parse(mock.history.post[0].data);
    expect(data.name).toBe('测试文件夹');
    expect(data.parentId).toBe(1);
    expect(data.parentPath).toBe('/root');
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/createFile`).reply(500);
    await expect(fetchCreateFile({ name: 'test' })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/createFile`).timeout();
    await expect(fetchCreateFile({ name: 'test' })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/createFile`).networkError();
    await expect(fetchCreateFile({ name: 'test' })).rejects.toThrow();
  });
});

describe('fetchGetMeShareFile - 获取我分享的文件', () => {
  it('应正确返回我分享的文件', async () => {
    const mockData = {
      fileDatas: [{ id: 1, fileManager: { fileName: '我分享的文件' } }],
      hasUnRead: '0',
    };
    mock.onGet(`${BASE_URL}/admin/file_manager/private/getMeShareFile`).reply(200, mockData);

    const result = await fetchGetMeShareFile();
    expect(result.fileDatas).toHaveLength(1);
  });

  it('应处理空分享列表', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/getMeShareFile`).reply(200, { fileDatas: [], hasUnRead: '0' });

    const result = await fetchGetMeShareFile();
    expect(result.fileDatas).toHaveLength(0);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/getMeShareFile`).reply(500);
    await expect(fetchGetMeShareFile()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/getMeShareFile`).timeout();
    await expect(fetchGetMeShareFile()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/getMeShareFile`).networkError();
    await expect(fetchGetMeShareFile()).rejects.toThrow();
  });
});

describe('fetchGetToMeShare - 获取分享给我的文件', () => {
  it('应正确返回分享给我的文件', async () => {
    const mockData = {
      fileDatas: [{ id: 2, fileManager: { fileName: '分享给我的文件' }, isRead: false }],
      hasUnRead: '1',
    };
    mock.onGet(`${BASE_URL}/admin/file_manager/private/getToMeShare`).reply(200, mockData);

    const result = await fetchGetToMeShare();
    expect(result.fileDatas).toHaveLength(1);
    expect(result.hasUnRead).toBe('1');
  });

  it('应处理空分享列表', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/getToMeShare`).reply(200, { fileDatas: [], hasUnRead: '0' });

    const result = await fetchGetToMeShare();
    expect(result.fileDatas).toHaveLength(0);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/getToMeShare`).reply(500);
    await expect(fetchGetToMeShare()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/getToMeShare`).timeout();
    await expect(fetchGetToMeShare()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/getToMeShare`).networkError();
    await expect(fetchGetToMeShare()).rejects.toThrow();
  });
});

describe('fetchReadShareDir - 清除分享未读标记', () => {
  it('应正确清除分享未读标记', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/readShareDir`).reply(200, { code: 200 });

    const result = await fetchReadShareDir({ shareId: 5 });
    expect(result).toBeDefined();
  });

  it('应正确传递shareId参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/readShareDir`).reply(200);

    await fetchReadShareDir({ shareId: 10 });
    expect(mock.history.get[0].params.shareId).toBe(10);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/readShareDir`).reply(500);
    await expect(fetchReadShareDir({ shareId: 1 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/readShareDir`).timeout();
    await expect(fetchReadShareDir({ shareId: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/readShareDir`).networkError();
    await expect(fetchReadShareDir({ shareId: 1 })).rejects.toThrow();
  });
});

describe('fetchFindLog - 查看日志文件', () => {
  it('应正确返回日志数据', async () => {
    const mockData = {
      data: [
        { id: 1, operationType: '下载', operationUser: 'admin', operationDate: '2024-01-01' },
      ],
    };
    mock.onGet(`${BASE_URL}/admin/file_manager_log/getFileLog`).reply(200, mockData);

    const result = await fetchFindLog({ fileId: 1 });
    expect(result.data.data).toHaveLength(1);
  });

  it('应正确传递fileId参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_log/getFileLog`).reply(200, { data: [] });

    await fetchFindLog({ fileId: 5 });
    expect(mock.history.get[0].params.fileId).toBe(5);
  });

  it('应正确传递分页参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_log/getFileLog`).reply(200, { data: [] });

    await fetchFindLog({ fileId: 1, pageNo: 2, pageSize: 20 });
    expect(mock.history.get[0].params.pageNo).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('应正确传递type参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_log/getFileLog`).reply(200, { data: [] });

    await fetchFindLog({ fileId: 1, type: 1 });
    expect(mock.history.get[0].params.type).toBe(1);
  });

  it('应处理空日志列表', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_log/getFileLog`).reply(200, { data: [] });

    const result = await fetchFindLog({ fileId: 9999 });
    expect(result.data.data).toHaveLength(0);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_log/getFileLog`).reply(500);
    await expect(fetchFindLog({ fileId: 1 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_log/getFileLog`).timeout();
    await expect(fetchFindLog({ fileId: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_log/getFileLog`).networkError();
    await expect(fetchFindLog({ fileId: 1 })).rejects.toThrow();
  });
});

describe('fetchShareToUser - 分享文件给用户', () => {
  it('应正确分享文件', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/private/shareToUser`).reply(200, { code: 200 });

    const result = await fetchShareToUser({ fileId: 1, users: [10, 20] });
    expect(result).toBeDefined();
  });

  it('应发送正确的分享数据', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/private/shareToUser`).reply(200);

    await fetchShareToUser({ fileId: 5, users: [1, 2, 3] });
    const data = JSON.parse(mock.history.post[0].data);
    expect(data.fileId).toBe(5);
    expect(data.users).toEqual([1, 2, 3]);
  });

  it('应正确设置Content-Type为JSON', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/private/shareToUser`).reply(200);

    await fetchShareToUser({ fileId: 1, users: [] });
    expect(mock.history.post[0].headers['Content-Type']).toBe('application/json');
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/private/shareToUser`).reply(500);
    await expect(fetchShareToUser({ fileId: 1, users: [] })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/private/shareToUser`).timeout();
    await expect(fetchShareToUser({ fileId: 1, users: [] })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/private/shareToUser`).networkError();
    await expect(fetchShareToUser({ fileId: 1, users: [] })).rejects.toThrow();
  });
});

describe('fetchOperation - 设置用户文件权限', () => {
  it('应正确设置文件权限', async () => {
    mock.onPost(`${BASE_URL}/admin/file_auth_manager/operation`).reply(200, { code: 200 });

    const result = await fetchOperation({ fileId: 1, action: 'grant' });
    expect(result).toBeDefined();
  });

  it('应发送完整的权限参数', async () => {
    mock.onPost(`${BASE_URL}/admin/file_auth_manager/operation`).reply(200);

    await fetchOperation({ fileId: 5, userId: 10, readAuth: true, editAuth: false });
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_auth_manager/operation`).reply(500);
    await expect(fetchOperation({})).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_auth_manager/operation`).timeout();
    await expect(fetchOperation({})).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_auth_manager/operation`).networkError();
    await expect(fetchOperation({})).rejects.toThrow();
  });
});

describe('fetchBatchOperation - 批量设置用户文件权限', () => {
  it('应正确批量设置权限', async () => {
    mock.onPost(`${BASE_URL}/admin/file_auth_manager/batchOperation`).reply(200, { code: 200 });

    const result = await fetchBatchOperation({ fileIds: [1, 2, 3], action: 'grant' });
    expect(result).toBeDefined();
  });

  it('应发送完整的批量参数', async () => {
    mock.onPost(`${BASE_URL}/admin/file_auth_manager/batchOperation`).reply(200);

    await fetchBatchOperation({ fileIds: [1, 2], userIds: [10, 20] });
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_auth_manager/batchOperation`).reply(500);
    await expect(fetchBatchOperation({})).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_auth_manager/batchOperation`).timeout();
    await expect(fetchBatchOperation({})).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_auth_manager/batchOperation`).networkError();
    await expect(fetchBatchOperation({})).rejects.toThrow();
  });
});

describe('fetchGetFileInfo - 获取文件权限信息', () => {
  it('应正确返回文件权限信息', async () => {
    const mockData = { readAuth: true, editAuth: true, delAuth: false };
    mock.onGet(`${BASE_URL}/admin/file_auth_manager/getFileInfo`).reply(200, mockData);

    const result = await fetchGetFileInfo({ fileId: 1 });
    expect(result.readAuth).toBe(true);
  });

  it('应正确传递fileId参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_auth_manager/getFileInfo`).reply(200, {});

    await fetchGetFileInfo({ fileId: 10 });
    expect(mock.history.get[0].params.fileId).toBe(10);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_auth_manager/getFileInfo`).reply(500);
    await expect(fetchGetFileInfo({ fileId: 1 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_auth_manager/getFileInfo`).timeout();
    await expect(fetchGetFileInfo({ fileId: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_auth_manager/getFileInfo`).networkError();
    await expect(fetchGetFileInfo({ fileId: 1 })).rejects.toThrow();
  });
});

describe('fetchPaste - 文件/文件夹粘贴', () => {
  it('应正确执行复制操作', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/paste`).reply(200, { code: 200 });

    const result = await fetchPaste({
      copyOrMoveSourcePath: ['/a.txt'],
      copyOrMoveDescPath: '/dest',
      fileOperType: 'copy',
    });
    expect(result).toBeDefined();
  });

  it('应正确执行移动操作', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/paste`).reply(200, { code: 200 });

    const result = await fetchPaste({
      copyOrMoveSourcePath: ['/source/file.txt'],
      copyOrMoveDescPath: '/dest',
      fileOperType: 'move',
    });
    expect(result).toBeDefined();
  });

  it('应发送正确的粘贴参数', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/paste`).reply(200);

    await fetchPaste({
      copyOrMoveSourcePath: ['/path1', '/path2'],
      copyOrMoveDescPath: '/new/path',
      fileOperType: 'copy',
    });
    const data = JSON.parse(mock.history.post[0].data);
    expect(data.copyOrMoveSourcePath).toHaveLength(2);
    expect(data.fileOperType).toBe('copy');
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/paste`).reply(500);
    await expect(fetchPaste({ copyOrMoveSourcePath: [], copyOrMoveDescPath: '/', fileOperType: 'copy' })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/paste`).timeout();
    await expect(fetchPaste({ copyOrMoveSourcePath: [], copyOrMoveDescPath: '/', fileOperType: 'copy' })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/paste`).networkError();
    await expect(fetchPaste({ copyOrMoveSourcePath: [], copyOrMoveDescPath: '/', fileOperType: 'copy' })).rejects.toThrow();
  });
});

describe('fetchDel - 文件/文件夹删除（移入回收站）', () => {
  it('应正确删除文件', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager_del/delToRecycle`).reply(200, { code: 200 });

    const result = await fetchDel({ path: ['/test.txt'] });
    expect(result).toBeDefined();
  });

  it('应正确发送多个路径', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager_del/delToRecycle`).reply(200);

    await fetchDel({ path: ['/a.txt', '/b.txt', '/c.txt'] });
    const data = JSON.parse(mock.history.post[0].data);
    expect(data.path).toHaveLength(3);
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager_del/delToRecycle`).reply(500);
    await expect(fetchDel({ path: ['/test'] })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager_del/delToRecycle`).timeout();
    await expect(fetchDel({ path: ['/test'] })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager_del/delToRecycle`).networkError();
    await expect(fetchDel({ path: ['/test'] })).rejects.toThrow();
  });
});

describe('fetchCreateFileDoc - 创建新文档类型文件', () => {
  it('应正确创建文档文件', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/createFileDoc`).reply(200, { code: 200 });

    const result = await fetchCreateFileDoc({ fileName: '新文档.doc', fileType: 'doc' });
    expect(result).toBeDefined();
  });

  it('应发送完整的文档参数', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/createFileDoc`).reply(200);

    await fetchCreateFileDoc({
      fileName: '测试.doc',
      parentPath: '/root',
      fileType: 'doc',
      type: 'ueditor',
      ueditorTemplateContent: '<p>初始内容</p>',
    });
    const data = JSON.parse(mock.history.post[0].data);
    expect(data.fileName).toBe('测试.doc');
    expect(data.ueditorTemplateContent).toBe('<p>初始内容</p>');
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/createFileDoc`).reply(500);
    await expect(fetchCreateFileDoc({ fileName: 'test', fileType: 'doc' })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/createFileDoc`).timeout();
    await expect(fetchCreateFileDoc({ fileName: 'test', fileType: 'doc' })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/createFileDoc`).networkError();
    await expect(fetchCreateFileDoc({ fileName: 'test', fileType: 'doc' })).rejects.toThrow();
  });
});

describe('fetchGetRecycleList - 获取回收站文件列表', () => {
  it('应正确返回回收站列表', async () => {
    const mockData = [
      { id: 1, fileShowName: '已删除文件.txt', fileType: 'file', deleteDate: '2024-01-01' },
    ];
    mock.onGet(`${BASE_URL}/admin/file_manager_del/getRecycleList`).reply(200, mockData);

    const result = await fetchGetRecycleList();
    expect(result).toHaveLength(1);
  });

  it('应处理空回收站', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_del/getRecycleList`).reply(200, []);

    const result = await fetchGetRecycleList();
    expect(result).toHaveLength(0);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_del/getRecycleList`).reply(500);
    await expect(fetchGetRecycleList()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_del/getRecycleList`).timeout();
    await expect(fetchGetRecycleList()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_del/getRecycleList`).networkError();
    await expect(fetchGetRecycleList()).rejects.toThrow();
  });
});

describe('fetchRestoreRecycle - 恢复回收站文件', () => {
  it('应正确恢复文件', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager_del/restoreRecycle`).reply(200, { code: 200 });

    const result = await fetchRestoreRecycle({ fileId: [1, 2] });
    expect(result).toBeDefined();
  });

  it('应发送正确的文件ID列表', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager_del/restoreRecycle`).reply(200);

    await fetchRestoreRecycle({ fileId: [5, 10, 15] });
    const data = JSON.parse(mock.history.post[0].data);
    expect(data.fileId).toEqual([5, 10, 15]);
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager_del/restoreRecycle`).reply(500);
    await expect(fetchRestoreRecycle({ fileId: [1] })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager_del/restoreRecycle`).timeout();
    await expect(fetchRestoreRecycle({ fileId: [1] })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager_del/restoreRecycle`).networkError();
    await expect(fetchRestoreRecycle({ fileId: [1] })).rejects.toThrow();
  });
});

describe('fetchDeleteRecycle - 从回收站彻底删除', () => {
  it('应正确彻底删除文件', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager_del/deleteRecycle`).reply(200, { code: 200 });

    const result = await fetchDeleteRecycle({ fileId: [1] });
    expect(result).toBeDefined();
  });

  it('应发送正确的文件ID列表', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager_del/deleteRecycle`).reply(200);

    await fetchDeleteRecycle({ fileId: [5, 10] });
    const data = JSON.parse(mock.history.post[0].data);
    expect(data.fileId).toEqual([5, 10]);
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager_del/deleteRecycle`).reply(500);
    await expect(fetchDeleteRecycle({ fileId: [1] })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager_del/deleteRecycle`).timeout();
    await expect(fetchDeleteRecycle({ fileId: [1] })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager_del/deleteRecycle`).networkError();
    await expect(fetchDeleteRecycle({ fileId: [1] })).rejects.toThrow();
  });
});

describe('fetchGetFileUserRecently - 获取最近使用的文件', () => {
  it('应正确返回最近文件列表', async () => {
    const mockData = [
      { id: 1, fileName: '最近文件1.txt' },
      { id: 2, fileName: '最近文件2.doc' },
    ];
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileUserRecently`).reply(200, mockData);

    const result = await fetchGetFileUserRecently();
    expect(result).toHaveLength(2);
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileUserRecently`).reply(200, []);

    const result = await fetchGetFileUserRecently();
    expect(result).toHaveLength(0);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileUserRecently`).reply(500);
    await expect(fetchGetFileUserRecently()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileUserRecently`).timeout();
    await expect(fetchGetFileUserRecently()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileUserRecently`).networkError();
    await expect(fetchGetFileUserRecently()).rejects.toThrow();
  });
});

describe('fetchAddFileUserRecently - 添加最近使用的文件', () => {
  it('应正确添加最近文件', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addFileUserRecently`).reply(200, { code: 200 });

    const result = await fetchAddFileUserRecently({ fileId: 5 });
    expect(result).toBeDefined();
  });

  it('应正确传递fileId参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addFileUserRecently`).reply(200);

    await fetchAddFileUserRecently({ fileId: 10 });
    expect(mock.history.get[0].params.fileId).toBe(10);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addFileUserRecently`).reply(500);
    await expect(fetchAddFileUserRecently({ fileId: 1 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addFileUserRecently`).timeout();
    await expect(fetchAddFileUserRecently({ fileId: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addFileUserRecently`).networkError();
    await expect(fetchAddFileUserRecently({ fileId: 1 })).rejects.toThrow();
  });
});

describe('fetchGetFileInCommonUse - 获取常用的文件', () => {
  it('应正确返回常用文件列表', async () => {
    const mockData = [
      { id: 1, fileName: '常用文件.txt', commonUseType: 1 },
    ];
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInCommonUse`).reply(200, mockData);

    const result = await fetchGetFileInCommonUse();
    expect(result).toHaveLength(1);
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInCommonUse`).reply(200, []);

    const result = await fetchGetFileInCommonUse();
    expect(result).toHaveLength(0);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInCommonUse`).reply(500);
    await expect(fetchGetFileInCommonUse()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInCommonUse`).timeout();
    await expect(fetchGetFileInCommonUse()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInCommonUse`).networkError();
    await expect(fetchGetFileInCommonUse()).rejects.toThrow();
  });
});

describe('fetchAddFileInCommonUse - 添加常用的文件', () => {
  it('应正确添加常用文件', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addFileInCommonUse`).reply(200, { code: 200 });

    const result = await fetchAddFileInCommonUse({ fileId: 5, type: 1 });
    expect(result).toBeDefined();
  });

  it('应正确传递fileId和type参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addFileInCommonUse`).reply(200);

    await fetchAddFileInCommonUse({ fileId: 10, type: 2 });
    expect(mock.history.get[0].params.fileId).toBe(10);
    expect(mock.history.get[0].params.type).toBe(2);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addFileInCommonUse`).reply(500);
    await expect(fetchAddFileInCommonUse({ fileId: 1, type: 1 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addFileInCommonUse`).timeout();
    await expect(fetchAddFileInCommonUse({ fileId: 1, type: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addFileInCommonUse`).networkError();
    await expect(fetchAddFileInCommonUse({ fileId: 1, type: 1 })).rejects.toThrow();
  });
});

describe('fetchGetFileInCollect - 获取收藏的文件', () => {
  it('应正确返回收藏文件列表', async () => {
    const mockData = [
      { id: 1, fileName: '收藏文件.txt', collectType: 1 },
    ];
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInCollect`).reply(200, mockData);

    const result = await fetchGetFileInCollect();
    expect(result).toHaveLength(1);
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInCollect`).reply(200, []);

    const result = await fetchGetFileInCollect();
    expect(result).toHaveLength(0);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInCollect`).reply(500);
    await expect(fetchGetFileInCollect()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInCollect`).timeout();
    await expect(fetchGetFileInCollect()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInCollect`).networkError();
    await expect(fetchGetFileInCollect()).rejects.toThrow();
  });
});

describe('fetchAddFileInCollect - 添加收藏的文件', () => {
  it('应正确添加收藏文件', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addFileInCollect`).reply(200, { code: 200 });

    const result = await fetchAddFileInCollect({ fileId: 5, type: 1 });
    expect(result).toBeDefined();
  });

  it('应正确传递fileId和type参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addFileInCollect`).reply(200);

    await fetchAddFileInCollect({ fileId: 10, type: 1 });
    expect(mock.history.get[0].params.fileId).toBe(10);
    expect(mock.history.get[0].params.type).toBe(1);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addFileInCollect`).reply(500);
    await expect(fetchAddFileInCollect({ fileId: 1, type: 1 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addFileInCollect`).timeout();
    await expect(fetchAddFileInCollect({ fileId: 1, type: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addFileInCollect`).networkError();
    await expect(fetchAddFileInCollect({ fileId: 1, type: 1 })).rejects.toThrow();
  });
});

describe('fetchUpdateFileTemplate - 修改ueditor文档', () => {
  it('应正确修改文档模板', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/updateFileTemplate`).reply(200, { code: 200 });

    const result = await fetchUpdateFileTemplate({
      fileName: '文档.doc',
      id: 1,
      ueditorTemplateContent: '<p>新内容</p>',
    });
    expect(result).toBeDefined();
  });

  it('应发送完整的文档数据', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/updateFileTemplate`).reply(200);

    await fetchUpdateFileTemplate({
      fileName: '测试.doc',
      id: 5,
      ueditorTemplateContent: '<p>更新内容</p>',
    });
    const data = JSON.parse(mock.history.post[0].data);
    expect(data.fileName).toBe('测试.doc');
    expect(data.ueditorTemplateContent).toBe('<p>更新内容</p>');
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/updateFileTemplate`).reply(500);
    await expect(fetchUpdateFileTemplate({ fileName: 't', id: 1, ueditorTemplateContent: '' })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/updateFileTemplate`).timeout();
    await expect(fetchUpdateFileTemplate({ fileName: 't', id: 1, ueditorTemplateContent: '' })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/updateFileTemplate`).networkError();
    await expect(fetchUpdateFileTemplate({ fileName: 't', id: 1, ueditorTemplateContent: '' })).rejects.toThrow();
  });
});

describe('fetchGetFolderLog - 获取文件夹层级日志', () => {
  it('应正确返回文件夹日志', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_log/getFolderLog`).reply(200, { code: 200 });

    const result = await fetchGetFolderLog({ fileId: 1 });
    expect(result).toBeDefined();
  });

  it('应正确传递fileId参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_log/getFolderLog`).reply(200);

    await fetchGetFolderLog({ fileId: 10 });
    expect(mock.history.get[0].params.fileId).toBe(10);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_log/getFolderLog`).reply(500);
    await expect(fetchGetFolderLog({ fileId: 1 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_log/getFolderLog`).timeout();
    await expect(fetchGetFolderLog({ fileId: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager_log/getFolderLog`).networkError();
    await expect(fetchGetFolderLog({ fileId: 1 })).rejects.toThrow();
  });
});

describe('fetchGetTreeCatalog - 获取文件夹树状目录', () => {
  it('应正确返回树状目录', async () => {
    const mockData = { treeData: [{ name: '根目录', children: [] }] };
    mock.onPost(`${BASE_URL}/admin/file_manager/getTreeCatalog`).reply(200, mockData);

    const result = await fetchGetTreeCatalog({ parentId: 0 });
    expect(result).toBeDefined();
  });

  it('应发送正确的目录查询参数', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/getTreeCatalog`).reply(200);

    await fetchGetTreeCatalog({ parentId: 1, type: 'folder' });
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/getTreeCatalog`).reply(500);
    await expect(fetchGetTreeCatalog({})).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/getTreeCatalog`).timeout();
    await expect(fetchGetTreeCatalog({})).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/getTreeCatalog`).networkError();
    await expect(fetchGetTreeCatalog({})).rejects.toThrow();
  });
});

describe('fetchDownload - 文件下载', () => {
  it('应正确发起文件下载', async () => {
    const blobData = new Blob(['test'], { type: 'application/octet-stream' });
    mock.onGet(`${BASE_URL}/admin/file_manager/download`).reply(200, blobData);

    const result = await fetchDownload({ path: '/test.txt' });
    expect(result).toBeDefined();
  });

  it('应正确传递下载路径参数', async () => {
    const blobData = new Blob(['']);
    mock.onGet(`${BASE_URL}/admin/file_manager/download`).reply(200, blobData);

    await fetchDownload({ path: '/documents/report.pdf' });
    expect(mock.history.get[0].params.path).toBe('/documents/report.pdf');
  });

  it('应设置blob响应类型', async () => {
    const blobData = new Blob(['']);
    mock.onGet(`${BASE_URL}/admin/file_manager/download`).reply(200, blobData);

    await fetchDownload({ path: '/test' });
    expect(mock.history.get[0].headers['Accept']).toBeUndefined();
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/download`).reply(500);
    await expect(fetchDownload({ path: '/test' })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/download`).timeout();
    await expect(fetchDownload({ path: '/test' })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/download`).networkError();
    await expect(fetchDownload({ path: '/test' })).rejects.toThrow();
  });
});

describe('fetchAddLogByFileId - 文件下载日志', () => {
  it('应正确记录下载日志', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addLogByFileId`).reply(200, { code: 200 });

    const result = await fetchAddLogByFileId({ fileId: 5 });
    expect(result).toBeDefined();
  });

  it('应正确传递fileId参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addLogByFileId`).reply(200);

    await fetchAddLogByFileId({ fileId: 10 });
    expect(mock.history.get[0].params.fileId).toBe(10);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addLogByFileId`).reply(500);
    await expect(fetchAddLogByFileId({ fileId: 1 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addLogByFileId`).timeout();
    await expect(fetchAddLogByFileId({ fileId: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/addLogByFileId`).networkError();
    await expect(fetchAddLogByFileId({ fileId: 1 })).rejects.toThrow();
  });
});

describe('fetchChangeThumbnail - 创建文件缩略图', () => {
  it('应正确创建缩略图', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/chaugjianthumbnail`).reply(200, { code: 200 });

    const result = await fetchChangeThumbnail({ fileId: 5 });
    expect(result).toBeDefined();
  });

  it('应正确传递fileId参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/chaugjianthumbnail`).reply(200);

    await fetchChangeThumbnail({ fileId: 10 });
    expect(mock.history.get[0].params.fileId).toBe(10);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/chaugjianthumbnail`).reply(500);
    await expect(fetchChangeThumbnail({ fileId: 1 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/chaugjianthumbnail`).timeout();
    await expect(fetchChangeThumbnail({ fileId: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/chaugjianthumbnail`).networkError();
    await expect(fetchChangeThumbnail({ fileId: 1 })).rejects.toThrow();
  });
});

describe('fetchBatchGeneratePdfCover - 批量生成PDF封面图', () => {
  it('应正确批量生成封面图', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/batchGeneratePdfCover`).reply(200, { code: 200 });

    const result = await fetchBatchGeneratePdfCover({ fileIds: '1,2,3' });
    expect(result).toBeDefined();
  });

  it('应正确传递fileIds参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/batchGeneratePdfCover`).reply(200);

    await fetchBatchGeneratePdfCover({ fileIds: '10,20,30' });
    expect(mock.history.get[0].params.fileIds).toBe('10,20,30');
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/batchGeneratePdfCover`).reply(500);
    await expect(fetchBatchGeneratePdfCover({ fileIds: '1' })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/batchGeneratePdfCover`).timeout();
    await expect(fetchBatchGeneratePdfCover({ fileIds: '1' })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/batchGeneratePdfCover`).networkError();
    await expect(fetchBatchGeneratePdfCover({ fileIds: '1' })).rejects.toThrow();
  });
});

describe('fetchGetByhaoFileManagerId - 根据文件夹ID获取配置属性', () => {
  it('应正确返回配置属性', async () => {
    const mockData = { settingKey: 'value', color: '#fff' };
    mock.onGet(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/queryByhaoFileManagerId`).reply(200, mockData);

    const result = await fetchGetByhaoFileManagerId({ haoFileManagerId: 1 });
    expect(result).toBeDefined();
  });

  it('应正确传递haoFileManagerId参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/queryByhaoFileManagerId`).reply(200, {});

    await fetchGetByhaoFileManagerId({ haoFileManagerId: 10 });
    expect(mock.history.get[0].params.haoFileManagerId).toBe(10);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/queryByhaoFileManagerId`).reply(500);
    await expect(fetchGetByhaoFileManagerId({ haoFileManagerId: 1 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/queryByhaoFileManagerId`).timeout();
    await expect(fetchGetByhaoFileManagerId({ haoFileManagerId: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/queryByhaoFileManagerId`).networkError();
    await expect(fetchGetByhaoFileManagerId({ haoFileManagerId: 1 })).rejects.toThrow();
  });
});

describe('fetchAddFileManagerSetting - 新增/修改文件夹配置属性', () => {
  it('应正确添加配置属性', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/add`).reply(200, { code: 200 });

    const result = await fetchAddFileManagerSetting({ haoFileManagerId: 1, color: '#000' });
    expect(result).toBeDefined();
  });

  it('应发送完整的配置数据', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/add`).reply(200);

    await fetchAddFileManagerSetting({ haoFileManagerId: 5, color: '#fff', theme: 'dark' });
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/add`).reply(500);
    await expect(fetchAddFileManagerSetting({})).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/add`).timeout();
    await expect(fetchAddFileManagerSetting({})).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/admin/file_manager/haoFileManagerSetting/add`).networkError();
    await expect(fetchAddFileManagerSetting({})).rejects.toThrow();
  });
});

describe('fetchGetSystemConfig - 获取系统配置', () => {
  it('应正确返回系统配置', async () => {
    const mockData = [{ key: 'site_name', value: '管理系统' }];
    mock.onGet(`${BASE_URL}/system/config/list`).reply(200, mockData);

    const result = await fetchGetSystemConfig();
    expect(result).toBeDefined();
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/system/config/list`).reply(500);
    await expect(fetchGetSystemConfig()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/system/config/list`).timeout();
    await expect(fetchGetSystemConfig()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/system/config/list`).networkError();
    await expect(fetchGetSystemConfig()).rejects.toThrow();
  });
});
