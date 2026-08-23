/**
 * 对象存储 API 测试
 * @description 测试 system/oss.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetOssList,
  fetchBatchDeleteOss,
  fetchGetOssListByIds,
  fetchUploadFile,
} from '@/service/api/system/oss';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetOssList - 获取文件管理列表', () => {
  it('should return oss list with pagination', async () => {
    const mockData = {
      rows: [
        { ossId: 1, fileName: '图片1.jpg', fileUrl: '/uploads/1.jpg' },
        { ossId: 2, fileName: '文档1.pdf', fileUrl: '/uploads/1.pdf' },
      ],
      total: 2,
      pageNo: 1,
      pageSize: 10,
    };
    mock.onGet(`${BASE_URL}/resource/oss/list`).reply(200, mockData);

    const result = await fetchGetOssList({ pageNo: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/resource/oss/list`).reply(200, { rows: [], total: 0 });

    await fetchGetOssList({ fileName: '图片', service: 'local' });
    expect(mock.history.get[0].params.fileName).toBe('图片');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/resource/oss/list`).reply(200, { rows: [], total: 0 });

    const result = await fetchGetOssList();
    expect(result.data.rows).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/resource/oss/list`).reply(500, 'Server error');

    await expect(fetchGetOssList()).rejects.toThrow();
  });
});

describe('fetchBatchDeleteOss - 批量删除文件', () => {
  it('should batch delete successfully', async () => {
    mock.onDelete(`${BASE_URL}/resource/oss/1,2,3`).reply(200, true);

    await expect(fetchBatchDeleteOss([1, 2, 3])).resolves.toBeDefined();
  });

  it('should send comma-separated ids', async () => {
    mock.onDelete(`${BASE_URL}/resource/oss/1,2`).reply(200, true);

    await fetchBatchDeleteOss(['1', '2']);
    expect(mock.history.delete[0].url).toContain('1,2');
  });
});

describe('fetchGetOssListByIds - 根据ID串查询OSS对象', () => {
  it('should return oss list by ids', async () => {
    const mockData = [
      { ossId: 1, fileName: '指定图片.jpg', fileUrl: '/uploads/1.jpg' },
      { ossId: 2, fileName: '指定文档.pdf', fileUrl: '/uploads/2.pdf' },
    ];
    mock.onGet(`${BASE_URL}/resource/oss/listByIds/1,2`).reply(200, mockData);

    const result = await fetchGetOssListByIds([1, 2]);
    expect(result.data).toHaveLength(2);
  });

  it('should handle empty ids', async () => {
    mock.onGet(`${BASE_URL}/resource/oss/listByIds/`).reply(200, []);

    await fetchGetOssListByIds([]);
    expect(mock.history.get[0].url).toBeDefined();
  });
});

describe('fetchUploadFile - 上传文件', () => {
  it('should upload file successfully', async () => {
    const mockData = {
      ossId: 1,
      fileName: '上传文件.jpg',
      fileUrl: '/uploads/new.jpg',
      fileSize: 102400,
    };
    mock.onPost(`${BASE_URL}/resource/oss/upload`).reply(200, mockData);

    const file = new File(['image content'], 'test.jpg', { type: 'image/jpeg' });
    const result = await fetchUploadFile(file);
    expect(result.data.fileName).toBe('上传文件.jpg');
  });

  it('should set correct headers', async () => {
    mock.onPost(`${BASE_URL}/resource/oss/upload`).reply(200, {});

    const file = new File(['content'], 'test.jpg', { type: 'image/jpeg' });
    await fetchUploadFile(file);
    expect(mock.history.post[0].headers['Content-Type']).toContain('multipart/form-data');
  });

  it('should append file to formData', async () => {
    mock.onPost(`${BASE_URL}/resource/oss/upload`).reply(200, {});

    const file = new File(['content'], 'test.png', { type: 'image/png' });
    await fetchUploadFile(file);
    expect(mock.history.post[0].data).toBeInstanceOf(FormData);
  });

  it('should handle upload error', async () => {
    mock.onPost(`${BASE_URL}/resource/oss/upload`).reply(400, 'File too large');

    const file = new File(['large content'], 'large.jpg', { type: 'image/jpeg' });
    await expect(fetchUploadFile(file)).rejects.toThrow();
  });
});
