/**
 * 20261115-chenweihua：filemanager API 层契约回归（P3-11）。
 *
 * 原 filemanager.test.ts 用 axios-mock-adapter 打裸 axios，且 import 了
 * asyncCancel/asyncDelete/fileRecentlyIds 等当前 API 层不存在的导出，
 * 在 import 阶段即失败。本文件按仓库现行 vi.mock('@/service/request') 模式重写，
 * 只锁 URL / 参数 / 返回形状，不依赖真实后端。
 *
 * 重点回归：
 * - P0-09 清空回收站必须走后端全量端点 fe/file-manager/recycle/empty；
 * - P0-10 日志分页接口参数契约（pageNo/pageSize 由调用方控制）；
 * - 雪花 ID 以字符串原样透传，禁止 Number() 丢精度。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createFolder,
  emptyRecycleAll,
  fileChildren,
  fileDetail,
  fileManagerSearchAll,
  fileRoot,
  fileUpload,
  getLogsPage,
  moveFile,
  moveToRecycle,
  permanentDelete,
  renameFile
} from '@/service/api/filemanager';

function flat<T>(data: T) {
  return { data, error: null, response: {} as never };
}

const { requestMock } = vi.hoisted(() => ({
  requestMock: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
    put: vi.fn()
  }
}));
vi.mock('@/service/request', () => ({ request: requestMock }));

beforeEach(() => {
  requestMock.get.mockReset();
  requestMock.post.mockReset();
  requestMock.delete.mockReset();
  requestMock.put.mockReset();
});

describe('回收站链路（P0-09 回归）', () => {
  it('清空回收站走后端全量端点，不由前端枚举当前页 ID', async () => {
    requestMock.delete.mockResolvedValue(flat(12));

    await emptyRecycleAll();

    expect(requestMock.delete).toHaveBeenCalledWith('fe/file-manager/recycle/empty');
  });

  it('移入回收站提交 fileIds 数组', async () => {
    requestMock.post.mockResolvedValue(flat(true));

    await moveToRecycle([1, 2, 3]);

    expect(requestMock.post).toHaveBeenCalledWith('fe/file-manager/recycle', [1, 2, 3]);
  });

  it('彻底删除提交 fileIds 数组', async () => {
    requestMock.post.mockResolvedValue(flat(true));

    await permanentDelete([9]);

    expect(requestMock.post).toHaveBeenCalledWith('fe/file-manager/delete', [9]);
  });
});

describe('目录查询契约', () => {
  it('根目录查询带分页上限参数', async () => {
    requestMock.get.mockResolvedValue(flat({ list: [], total: 0, pageNo: 1, pageSize: 20 }));

    await fileRoot();

    const [url, config] = requestMock.get.mock.calls[0];
    expect(url).toBe('fe/file-manager/root');
    expect(config.params).toMatchObject({ recycleFlag: '0', pageNo: 1, pageSize: 20 });
  });

  it('子目录查询 parentId 原样透传（雪花 ID 字符串不转 number）', async () => {
    requestMock.get.mockResolvedValue(flat({ list: [], total: 0 }));
    const snowflakeId = '2117267713747210242';

    await fileChildren(snowflakeId, '0', 2, 50);

    const [url, config] = requestMock.get.mock.calls[0];
    expect(url).toBe('fe/file-manager/children');
    expect(config.params.parentId).toBe(snowflakeId);
    expect(config.params.pageNo).toBe(2);
    expect(config.params.pageSize).toBe(50);
  });

  it('文件详情 fileId 原样透传', async () => {
    requestMock.get.mockResolvedValue(flat({ id: '2117267713747210242' }));

    await fileDetail('2117267713747210242');

    const [url, config] = requestMock.get.mock.calls[0];
    expect(url).toBe('fe/file-manager/detail');
    expect(config.params.fileId).toBe('2117267713747210242');
  });
});

describe('写操作契约', () => {
  it('新建文件夹走 params 传参', async () => {
    requestMock.post.mockResolvedValue(flat(100));

    await createFolder('新文件夹', 5);

    const [url, body, config] = requestMock.post.mock.calls[0];
    expect(url).toBe('fe/file-manager/folder/create');
    expect(body).toBeNull();
    expect(config.params).toEqual({ folderName: '新文件夹', parentId: 5 });
  });

  it('移动文件 fileId/targetParentId 原样透传', async () => {
    requestMock.post.mockResolvedValue(flat(true));

    await moveFile('2117267713747210242', '2117267713747210243');

    const [url, body, config] = requestMock.post.mock.calls[0];
    expect(url).toBe('fe/file-manager/move');
    expect(body).toBeNull();
    expect(config.params.fileId).toBe('2117267713747210242');
    expect(config.params.targetParentId).toBe('2117267713747210243');
  });

  it('重命名走 params 传参', async () => {
    requestMock.post.mockResolvedValue(flat(true));

    await renameFile(7, '新名字.txt');

    const [url, , config] = requestMock.post.mock.calls[0];
    expect(url).toBe('fe/file-manager/rename');
    expect(config.params).toEqual({ fileId: 7, newName: '新名字.txt' });
  });

  it('上传走 multipart', async () => {
    requestMock.post.mockResolvedValue(flat({ id: 1 }));
    const form = new FormData();

    await fileUpload(form);

    const [url, body, config] = requestMock.post.mock.calls[0];
    expect(url).toBe('fe/file-manager/upload');
    expect(body).toBe(form);
    expect(config.headers['Content-Type']).toBe('multipart/form-data');
  });
});

describe('搜索与日志契约（P0-10 回归）', () => {
  it('全局搜索带 keyword 与分页参数', async () => {
    requestMock.get.mockResolvedValue(flat({ list: [], total: 0 }));

    await fileManagerSearchAll('合同', 2, 30);

    const [url, config] = requestMock.get.mock.calls[0];
    expect(url).toBe('fe/file-manager/search');
    expect(config.params).toEqual({ keyword: '合同', pageNo: 2, pageSize: 30 });
  });

  it('日志分页接口透传 pageNo/pageSize（翻页由调用方驱动）', async () => {
    requestMock.get.mockResolvedValue(flat({ rows: [], total: 0 }));

    await getLogsPage({ fileId: 7, pageNo: 3, pageSize: 20 });

    const [url, config] = requestMock.get.mock.calls[0];
    expect(url).toBe('fe/file-manager/log/page');
    expect(config.params).toEqual({ fileId: 7, pageNo: 3, pageSize: 20 });
  });
});
