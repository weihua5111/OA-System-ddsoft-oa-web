/**
 * 文件管理 API 测试
 * @description 测试 filemanager/index.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fileList,
  fileRoot,
  fileChildren,
  fileDetail,
  createFolder,
  fileUpload,
  moveToRecycle,
  restoreFromRecycle,
  permanentDelete,
  recycleList,
  moveFile,
  renameFile,
  fileFolders,
  fileAuth,
  fileAuthCheck,
  fileAuthGrant,
  fileShareCreate,
  fileShareGet,
  fileShareMy,
  fileShareToMe,
  fileShareDelete,
  fileRecently,
  fileAccessRecord,
  fileRecentlyIds,
  fileCommonUse,
  fileCommonUseAdd,
  fileCommonUseRemove,
  fileCommonUseCheck,
  fileFavorite,
  fileFavoriteAdd,
  fileFavoriteRemove,
  fileFavoriteCheck,
  fileFavoriteIds,
  asyncDelete,
  asyncProgress,
  asyncCancel,
  asyncTaskList,
  filePreviewGenerate,
  fileMimeType,
} from '@/service/api/filemanager';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fileList - 文件列表查询', () => {
  it('should return file list', async () => {
    const mockData = [{ id: 1, fileName: 'test.txt' }];
    mock.onPost(`${BASE_URL}/fe/file/list`).reply(200, mockData);

    const result = await fileList({});
    expect(result.data).toHaveLength(1);
  });
});

describe('fileRoot - 查询根目录文件', () => {
  it('should return root files', async () => {
    const mockData = [{ id: 1, fileName: 'root.txt' }];
    mock.onGet(`${BASE_URL}/fe/file/root`).reply(200, mockData);

    const result = await fileRoot();
    expect(result.data).toHaveLength(1);
  });

  it('should pass recycleFlag param', async () => {
    mock.onGet(`${BASE_URL}/fe/file/root`).reply(200, []);

    await fileRoot('1');
    expect(mock.history.get[0].params.recycleFlag).toBe('1');
  });
});

describe('fileChildren - 查询子目录文件', () => {
  it('should return child files', async () => {
    const mockData = [{ id: 2, fileName: 'child.txt' }];
    mock.onGet(`${BASE_URL}/fe/file/children`).reply(200, mockData);

    const result = await fileChildren(1);
    expect(result.data).toHaveLength(1);
    expect(mock.history.get[0].params.parentId).toBe(1);
  });
});

describe('fileDetail - 文件详情', () => {
  it('should return file detail', async () => {
    const mockData = { id: 5, fileName: 'detail.txt' };
    mock.onGet(`${BASE_URL}/fe/file/detail`).reply(200, mockData);

    const result = await fileDetail(5);
    expect(result.data.fileName).toBe('detail.txt');
  });
});

describe('createFolder - 创建文件夹', () => {
  it('should create folder successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/file/folder/create`).reply(200);

    await expect(createFolder('新文件夹')).resolves.toBeDefined();
  });
});

describe('fileUpload - 上传文件', () => {
  it('should upload file successfully', async () => {
    const mockData = { fileId: 10, url: '/files/test.pdf' };
    mock.onPost(`${BASE_URL}/fe/file/upload`).reply(200, mockData);

    const formData = new FormData();
    formData.append('file', new Blob(['test']));
    const result = await fileUpload(formData);
    expect(result.data).toBeDefined();
  });
});

describe('moveToRecycle - 移动到回收站', () => {
  it('should move files to recycle successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/file/recycle`).reply(200);

    await expect(moveToRecycle([1, 2, 3])).resolves.toBeDefined();
  });
});

describe('restoreFromRecycle - 还原文件', () => {
  it('should restore files successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/file/restore`).reply(200);

    await expect(restoreFromRecycle([1, 2])).resolves.toBeDefined();
  });
});

describe('permanentDelete - 彻底删除', () => {
  it('should permanently delete files', async () => {
    mock.onPost(`${BASE_URL}/fe/file/delete`).reply(200);

    await expect(permanentDelete([1])).resolves.toBeDefined();
  });
});

describe('recycleList - 查询回收站列表', () => {
  it('should return recycle list', async () => {
    const mockData = [{ id: 1, fileName: 'deleted.txt' }];
    mock.onGet(`${BASE_URL}/fe/file/recycle/list`).reply(200, mockData);

    const result = await recycleList(1, 20);
    expect(result.data).toHaveLength(1);
  });
});

describe('moveFile - 移动文件', () => {
  it('should move file successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/file/move`).reply(200);

    await expect(moveFile(1, 5)).resolves.toBeDefined();
  });
});

describe('renameFile - 重命名文件', () => {
  it('should rename file successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/file/rename`).reply(200);

    await expect(renameFile(1, 'new-name.txt')).resolves.toBeDefined();
  });
});

describe('fileFolders - 查询所有文件夹', () => {
  it('should return all folders', async () => {
    const mockData = [{ id: 1, fileName: 'folder1' }];
    mock.onGet(`${BASE_URL}/fe/file/folders`).reply(200, mockData);

    const result = await fileFolders();
    expect(result.data).toHaveLength(1);
  });
});

describe('fileAuth - 查询文件权限', () => {
  it('should return file auth info', async () => {
    const mockData = { read: '1', edit: '1', del: '0' };
    mock.onGet(`${BASE_URL}/fe/file/auth`).reply(200, mockData);

    const result = await fileAuth(5);
    expect(result.data.read).toBe('1');
  });
});

describe('fileAuthCheck - 检查文件权限', () => {
  it('should check file permission', async () => {
    mock.onGet(`${BASE_URL}/fe/file/auth/check`).reply(200, true);

    const result = await fileAuthCheck(5);
    expect(result.data).toBe(true);
  });
});

describe('fileAuthGrant - 授权文件权限', () => {
  it('should grant file permission', async () => {
    mock.onPost(`${BASE_URL}/fe/file/auth/grant`).reply(200);

    await expect(fileAuthGrant(5, [{ type: 'user', id: '123' }])).resolves.toBeDefined();
  });
});

describe('fileShareCreate - 创建文件分享', () => {
  it('should create file share', async () => {
    const mockData = { shareCode: 'abc123' };
    mock.onPost(`${BASE_URL}/fe/file/share/create`).reply(200, mockData);

    const result = await fileShareCreate({ fileId: 1 });
    expect(result.data.shareCode).toBe('abc123');
  });
});

describe('fileShareGet - 获取分享内容', () => {
  it('should return share content', async () => {
    const mockData = { fileName: 'shared.pdf' };
    mock.onGet(`${BASE_URL}/fe/file/share/get`).reply(200, mockData);

    const result = await fileShareGet('share-code-123');
    expect(result.data.fileName).toBe('shared.pdf');
  });
});

describe('fileShareMy - 查询我的分享', () => {
  it('should return my shares', async () => {
    const mockData = [{ shareCode: 'code1' }];
    mock.onGet(`${BASE_URL}/fe/file/share/my`).reply(200, mockData);

    const result = await fileShareMy(1, 20);
    expect(result.data).toHaveLength(1);
  });
});

describe('fileShareToMe - 查询发给我的分享', () => {
  it('should return shares to me', async () => {
    const mockData = [{ shareCode: 'code2' }];
    mock.onGet(`${BASE_URL}/fe/file/share/toMe`).reply(200, mockData);

    const result = await fileShareToMe(1, 20);
    expect(result.data).toHaveLength(1);
  });
});

describe('fileShareDelete - 删除分享', () => {
  it('should delete share', async () => {
    mock.onPost(`${BASE_URL}/fe/file/share/delete`).reply(200);

    await expect(fileShareDelete('code-123')).resolves.toBeDefined();
  });
});

describe('fileRecently - 查询最近访问文件', () => {
  it('should return recently accessed files', async () => {
    const mockData = [{ id: 1, fileName: 'recent.txt' }];
    mock.onGet(`${BASE_URL}/fe/file/user-record/recently`).reply(200, mockData);

    const result = await fileRecently(1, 10);
    expect(result.data).toHaveLength(1);
  });
});

describe('fileAccessRecord - 记录文件访问', () => {
  it('should record file access', async () => {
    mock.onPost(`${BASE_URL}/fe/file/user-record/recently/access`).reply(200);

    await expect(fileAccessRecord(5)).resolves.toBeDefined();
  });
});

describe('fileRecentlyIds - 获取最近访问文件ID列表', () => {
  it('should return recent file ids', async () => {
    const mockData = [1, 2, 3];
    mock.onGet(`${BASE_URL}/fe/file/user-record/recently/ids`).reply(200, mockData);

    const result = await fileRecentlyIds(10);
    expect(result.data).toHaveLength(3);
  });
});

describe('fileCommonUse - 查询常用文件', () => {
  it('should return common use files', async () => {
    const mockData = [{ id: 1, fileName: 'common.txt' }];
    mock.onGet(`${BASE_URL}/fe/file/user-record/common-use`).reply(200, mockData);

    const result = await fileCommonUse(1, 20);
    expect(result.data).toHaveLength(1);
  });
});

describe('fileCommonUseAdd - 添加到常用文件', () => {
  it('should add to common use', async () => {
    mock.onPost(`${BASE_URL}/fe/file/user-record/common-use/add`).reply(200);

    await expect(fileCommonUseAdd(5)).resolves.toBeDefined();
  });
});

describe('fileCommonUseRemove - 从常用文件移除', () => {
  it('should remove from common use', async () => {
    mock.onPost(`${BASE_URL}/fe/file/user-record/common-use/remove`).reply(200);

    await expect(fileCommonUseRemove(5)).resolves.toBeDefined();
  });
});

describe('fileCommonUseCheck - 检查是否在常用列表', () => {
  it('should return check result', async () => {
    mock.onGet(`${BASE_URL}/fe/file/user-record/common-use/check`).reply(200, true);

    const result = await fileCommonUseCheck(5);
    expect(result.data).toBe(true);
  });
});

describe('fileFavorite - 查询收藏文件', () => {
  it('should return favorite files', async () => {
    const mockData = [{ id: 1, fileName: 'favorite.txt' }];
    mock.onGet(`${BASE_URL}/fe/file/user-record/favorite`).reply(200, mockData);

    const result = await fileFavorite(1, 20);
    expect(result.data).toHaveLength(1);
  });
});

describe('fileFavoriteAdd - 添加到收藏', () => {
  it('should add to favorite', async () => {
    mock.onPost(`${BASE_URL}/fe/file/user-record/favorite/add`).reply(200);

    await expect(fileFavoriteAdd(5)).resolves.toBeDefined();
  });
});

describe('fileFavoriteRemove - 从收藏移除', () => {
  it('should remove from favorite', async () => {
    mock.onPost(`${BASE_URL}/fe/file/user-record/favorite/remove`).reply(200);

    await expect(fileFavoriteRemove(5)).resolves.toBeDefined();
  });
});

describe('fileFavoriteCheck - 检查是否已收藏', () => {
  it('should return favorite check result', async () => {
    mock.onGet(`${BASE_URL}/fe/file/user-record/favorite/check`).reply(200, false);

    const result = await fileFavoriteCheck(5);
    expect(result.data).toBe(false);
  });
});

describe('fileFavoriteIds - 获取收藏文件ID列表', () => {
  it('should return favorite ids', async () => {
    const mockData = [10, 20, 30];
    mock.onGet(`${BASE_URL}/fe/file/user-record/favorite/ids`).reply(200, mockData);

    const result = await fileFavoriteIds();
    expect(result.data).toHaveLength(3);
  });
});

describe('asyncDelete - 异步删除', () => {
  it('should delete asynchronously', async () => {
    mock.onPost(`${BASE_URL}/fe/file/async/delete`).reply(200);

    await expect(asyncDelete([1, 2])).resolves.toBeDefined();
  });
});

describe('asyncProgress - 查询删除进度', () => {
  it('should return progress info', async () => {
    const mockData = { taskId: 'task-123', progress: 50 };
    mock.onGet(`${BASE_URL}/fe/file/async/progress`).reply(200, mockData);

    const result = await asyncProgress('task-123');
    expect(result.data.progress).toBe(50);
  });
});

describe('asyncCancel - 取消删除任务', () => {
  it('should cancel async task', async () => {
    mock.onPost(`${BASE_URL}/fe/file/async/cancel`).reply(200);

    await expect(asyncCancel('task-123')).resolves.toBeDefined();
  });
});

describe('asyncTaskList - 查询任务列表', () => {
  it('should return task list', async () => {
    const mockData = [{ taskId: 'task-1' }, { taskId: 'task-2' }];
    mock.onGet(`${BASE_URL}/fe/file/async/list`).reply(200, mockData);

    const result = await asyncTaskList();
    expect(result.data).toHaveLength(2);
  });
});

describe('filePreviewGenerate - 生成预览', () => {
  it('should generate preview', async () => {
    const mockData = { previewUrl: '/preview/123' };
    mock.onGet(`${BASE_URL}/fe/file/preview/generate`).reply(200, mockData);

    const result = await filePreviewGenerate('/path/to/file.pdf', 'pdf', 'pdf');
    expect(result.data.previewUrl).toBe('/preview/123');
  });
});

describe('fileMimeType - 获取MIME类型', () => {
  it('should return mime type', async () => {
    mock.onGet(`${BASE_URL}/fe/file/preview/mime-type`).reply(200, 'application/pdf');

    const result = await fileMimeType('pdf');
    expect(result.data).toBe('application/pdf');
  });
});
