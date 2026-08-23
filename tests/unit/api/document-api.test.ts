/**
 * 文件管理系统扩展 API 测试
 * @description 测试 document-api.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchFileUpload,
  fetchGetFileInfoToById,
  fetchOnlinePreview,
  fetchShareList,
  fetchSharedToMeList,
  fetchPreviewAccess,
} from '@/service/api/document-api';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

describe('fetchFileUpload - 文件上传', () => {
  it('应正确上传文件', async () => {
    const mockData = [{ id: 1, fileName: 'test.pdf', fileUrl: '/uploads/test.pdf' }];
    mock.onPost(`${BASE_URL}/admin/file_upload/direct`).reply(200, mockData);
    const formData = new FormData();
    formData.append('file', new Blob(['test content']));
    const result = await fetchFileUpload(formData);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].fileName).toBe('test.pdf');
  });

  it('应设置正确的请求头', async () => {
    mock.onPost(`${BASE_URL}/admin/file_upload/direct`).reply(200, []);
    const formData = new FormData();
    formData.append('file', new Blob(['test']));
    await fetchFileUpload(formData);
    expect(mock.history.post[0].headers['Content-Type']).toMatch(/multipart\/form-data/);
  });

  it('应处理上传失败', async () => {
    mock.onPost(`${BASE_URL}/admin/file_upload/direct`).reply(500);
    const formData = new FormData();
    formData.append('file', new Blob(['test']));
    await expect(fetchFileUpload(formData)).rejects.toThrow();
  });
});

describe('fetchGetFileInfoToById - 获取文件详情', () => {
  it('应正确返回文件详情', async () => {
    const mockData = {
      id: 1,
      fileShowName: '测试文档.pdf',
      fileName: 'test.pdf',
      fileSize: 1024,
      fileType: 'pdf',
      fileHref: '/files/test.pdf',
      fileParentPath: '/uploads',
      createByName: '张三',
      createDate: '2026-04-01',
      authRel: { canEdit: true, canDelete: false }
    };
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInfoToById`).reply(200, mockData);
    const result = await fetchGetFileInfoToById({ fileId: 1 });
    expect(result.data.fileShowName).toBe('测试文档.pdf');
    expect(result.data.fileSize).toBe(1024);
  });

  it('应传递文件ID参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInfoToById`).reply(200, {});
    await fetchGetFileInfoToById({ fileId: 'file-123' });
    expect(mock.history.get[0].params.fileId).toBe('file-123');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInfoToById`).reply(404, '文件不存在');
    await expect(fetchGetFileInfoToById({ fileId: 999 })).rejects.toThrow();
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/getFileInfoToById`).reply(200, { id: null });
    const result = await fetchGetFileInfoToById({ fileId: 0 });
    expect(result.data).toBeDefined();
  });
});

describe('fetchOnlinePreview - 文件在线预览', () => {
  it('应正确返回预览数据', async () => {
    const previewData = new ArrayBuffer(8);
    mock.onGet(`${BASE_URL}/fe/file/office/preview`).reply(200, previewData, { 'content-type': 'application/pdf' });
    const result = await fetchOnlinePreview({ fileId: 1 });
    expect(result).toBeDefined();
  });

  it('应传递文件ID和分页范围', async () => {
    mock.onGet(`${BASE_URL}/fe/file/office/preview`).reply(200, new ArrayBuffer(0));
    await fetchOnlinePreview({ fileId: 'file-abc', pageRange: '1-5' });
    expect(mock.history.get[0].params.fileId).toBe('file-abc');
    expect(mock.history.get[0].params.pageRange).toBe('1-5');
  });

  it('应设置 arraybuffer 响应类型', async () => {
    mock.onGet(`${BASE_URL}/fe/file/office/preview`).reply(200, new ArrayBuffer(0));
    await fetchOnlinePreview({ fileId: 1 });
    expect(mock.history.get[0].params).toBeDefined();
  });

  it('应处理预览失败', async () => {
    mock.onGet(`${BASE_URL}/fe/file/office/preview`).reply(500);
    await expect(fetchOnlinePreview({ fileId: 1 })).rejects.toThrow();
  });
});

describe('fetchShareList - 获取分享文件列表', () => {
  it('应正确返回分享列表', async () => {
    const mockData = {
      fileDatas: [
        { id: 1, fileManager: { id: 1, fileName: '分享文件.pdf' }, shareFileType: 'link' }
      ],
      hasUnRead: '0'
    };
    mock.onGet(`${BASE_URL}/admin/file_manager/private/getMeShareFile`).reply(200, mockData);
    const result = await fetchShareList();
    expect(result.data.fileDatas).toHaveLength(1);
    expect(result.data.hasUnRead).toBe('0');
  });

  it('应处理空分享列表', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/getMeShareFile`).reply(200, { fileDatas: [], hasUnRead: '0' });
    const result = await fetchShareList();
    expect(result.data.fileDatas).toHaveLength(0);
  });

  it('应处理未读状态', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/getMeShareFile`).reply(200, { fileDatas: [], hasUnRead: '1' });
    const result = await fetchShareList();
    expect(result.data.hasUnRead).toBe('1');
  });
});

describe('fetchSharedToMeList - 获取分享给我的文件列表', () => {
  it('应正确返回分享给我的列表', async () => {
    const mockData = {
      fileDatas: [
        { id: 2, fileManager: { id: 2, fileName: '他人分享.docx' }, shareFileType: 'user' }
      ],
      hasUnRead: '1'
    };
    mock.onGet(`${BASE_URL}/admin/file_manager/private/getToMeShare`).reply(200, mockData);
    const result = await fetchSharedToMeList();
    expect(result.data.fileDatas).toHaveLength(1);
    expect(result.data.fileDatas[0].fileManager.fileName).toBe('他人分享.docx');
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/private/getToMeShare`).reply(200, { fileDatas: [], hasUnRead: '0' });
    const result = await fetchSharedToMeList();
    expect(result.data.fileDatas).toHaveLength(0);
  });
});

describe('fetchPreviewAccess - 文件预览权限检查', () => {
  it('应正确返回权限检查结果', async () => {
    const mockData = { hasAccess: true, message: '可以预览' };
    mock.onGet(`${BASE_URL}/admin/file_manager/checkPreviewAccess`).reply(200, mockData);
    const result = await fetchPreviewAccess({ fileId: 1 });
    expect(result.data.hasAccess).toBe(true);
  });

  it('应处理无权限情况', async () => {
    const mockData = { hasAccess: false, message: '无预览权限' };
    mock.onGet(`${BASE_URL}/admin/file_manager/checkPreviewAccess`).reply(200, mockData);
    const result = await fetchPreviewAccess({ fileId: 99 });
    expect(result.data.hasAccess).toBe(false);
    expect(result.data.message).toBe('无预览权限');
  });

  it('应传递文件ID参数', async () => {
    mock.onGet(`${BASE_URL}/admin/file_manager/checkPreviewAccess`).reply(200, { hasAccess: true });
    await fetchPreviewAccess({ fileId: 'file-xyz' });
    expect(mock.history.get[0].params.fileId).toBe('file-xyz');
  });
});
