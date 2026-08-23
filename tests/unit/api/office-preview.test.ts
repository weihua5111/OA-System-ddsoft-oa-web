/**
 * Office 文档预览 API 测试
 * @description 测试 office/preview.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  getOfficePreviewConfig,
  convertOfficeDocument,
  queryConversionStatus,
  getConvertedPdfPreview,
  getOfficeFileInfo,
  getOfficeDownloadUrl,
  batchConvertOffice,
  cancelConversion,
} from '@/service/api/office/preview';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('getOfficePreviewConfig - 获取嵌入预览配置', () => {
  it('should return preview config', async () => {
    const mockData = {
      documentType: 'word',
      document: { title: 'test.docx', url: '/files/test.docx', fileType: 'docx' },
      editorConfig: { mode: 'view' },
    };
    mock.onGet(`${BASE_URL}/fe/file/office/embed/config`).reply(200, mockData);

    const result = await getOfficePreviewConfig({ fileId: 'file-123', mode: 'view' });
    expect(result).toBeDefined();
  });

  it('should handle view mode', async () => {
    mock.onGet(`${BASE_URL}/fe/file/office/embed/config`).reply(200, null);

    const result = await getOfficePreviewConfig({ fileId: 'file-123', mode: 'view' });
    expect(mock.history.get[0].params.mode).toBe('view');
  });

  it('should handle edit mode', async () => {
    mock.onGet(`${BASE_URL}/fe/file/office/embed/config`).reply(200, null);

    await getOfficePreviewConfig({ fileId: 'file-123', mode: 'edit' });
    expect(mock.history.get[0].params.mode).toBe('edit');
  });

  it('should return null on error', async () => {
    mock.onGet(`${BASE_URL}/fe/file/office/embed/config`).reply(500, 'Server error');

    const result = await getOfficePreviewConfig({ fileId: 'file-123' });
    expect(result).toBeNull();
  });
});

describe('convertOfficeDocument - 转换 Office 文档', () => {
  it('should convert document successfully', async () => {
    const mockData = { taskId: 'task-123', status: 'completed', resultUrl: '/preview/file.pdf' };
    mock.onPost(`${BASE_URL}/fe/file/office/convert`).reply(200, mockData);

    const result = await convertOfficeDocument({ fileId: 'file-123', targetFormat: 'pdf' });
    expect(result).toBeDefined();
  });

  it('should pass target format', async () => {
    mock.onPost(`${BASE_URL}/fe/file/office/convert`).reply(200, null);

    await convertOfficeDocument({ fileId: 'file-123', targetFormat: 'png' });
    expect(mock.history.post[0].data.targetFormat).toBe('png');
  });

  it('should return null on error', async () => {
    mock.onPost(`${BASE_URL}/fe/file/office/convert`).reply(500, 'Error');

    const result = await convertOfficeDocument({ fileId: 'file-123' });
    expect(result).toBeNull();
  });
});

describe('queryConversionStatus - 查询转换状态', () => {
  it('should return conversion status', async () => {
    const mockData = { taskId: 'task-123', status: 'processing', progress: 50 };
    mock.onGet(`${BASE_URL}/fe/file/office/convert/status`).reply(200, mockData);

    const result = await queryConversionStatus({ taskId: 'task-123' });
    expect(result?.status).toBe('processing');
  });

  it('should return null on error', async () => {
    mock.onGet(`${BASE_URL}/fe/file/office/convert/status`).reply(500, 'Error');

    const result = await queryConversionStatus({ taskId: 'task-123' });
    expect(result).toBeNull();
  });
});

describe('getConvertedPdfPreview - 获取 PDF 预览', () => {
  it('should return pdf preview url', async () => {
    const mockData = { url: '/preview/converted.pdf' };
    mock.onGet(`${BASE_URL}/fe/file/office/pdf/preview`).reply(200, mockData);

    const result = await getConvertedPdfPreview({ taskId: 'task-123' });
    expect(result).toBe('/preview/converted.pdf');
  });

  it('should return null on error', async () => {
    mock.onGet(`${BASE_URL}/fe/file/office/pdf/preview`).reply(500, 'Error');

    const result = await getConvertedPdfPreview({ taskId: 'task-123' });
    expect(result).toBeNull();
  });
});

describe('getOfficeFileInfo - 获取文档信息', () => {
  it('should return file info', async () => {
    const mockData = { fileId: 'file-123', fileName: 'test.docx', fileType: 'docx', previewSupported: true };
    mock.onGet(`${BASE_URL}/fe/file/office/info`).reply(200, mockData);

    const result = await getOfficeFileInfo({ fileId: 'file-123' });
    expect(result?.previewSupported).toBe(true);
  });

  it('should return null on error', async () => {
    mock.onGet(`${BASE_URL}/fe/file/office/info`).reply(500, 'Error');

    const result = await getOfficeFileInfo({ fileId: 'file-123' });
    expect(result).toBeNull();
  });
});

describe('getOfficeDownloadUrl - 获取下载链接', () => {
  it('should return download url', async () => {
    const mockData = { url: '/downloads/test.docx' };
    mock.onGet(`${BASE_URL}/fe/file/office/download`).reply(200, mockData);

    const result = await getOfficeDownloadUrl({ fileId: 'file-123' });
    expect(result).toBe('/downloads/test.docx');
  });

  it('should return null on error', async () => {
    mock.onGet(`${BASE_URL}/fe/file/office/download`).reply(500, 'Error');

    const result = await getOfficeDownloadUrl({ fileId: 'file-123' });
    expect(result).toBeNull();
  });
});

describe('batchConvertOffice - 批量转换', () => {
  it('should batch convert documents', async () => {
    const mockData = [{ taskId: 'task-1' }, { taskId: 'task-2' }];
    mock.onPost(`${BASE_URL}/fe/file/office/convert/batch`).reply(200, mockData);

    const result = await batchConvertOffice({ fileIds: ['file-1', 'file-2'] });
    expect(result).toHaveLength(2);
  });

  it('should pass target format', async () => {
    mock.onPost(`${BASE_URL}/fe/file/office/convert/batch`).reply(200, []);

    await batchConvertOffice({ fileIds: ['file-1'], targetFormat: 'jpg' });
    expect(mock.history.post[0].data.targetFormat).toBe('jpg');
  });

  it('should return empty array on error', async () => {
    mock.onPost(`${BASE_URL}/fe/file/office/convert/batch`).reply(500, 'Error');

    const result = await batchConvertOffice({ fileIds: ['file-1'] });
    expect(result).toEqual([]);
  });
});

describe('cancelConversion - 取消转换', () => {
  it('should cancel conversion successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/file/office/convert/cancel`).reply(200);

    const result = await cancelConversion({ taskId: 'task-123' });
    expect(result).toBe(true);
  });

  it('should return false on error', async () => {
    mock.onPost(`${BASE_URL}/fe/file/office/convert/cancel`).reply(500, 'Error');

    const result = await cancelConversion({ taskId: 'task-123' });
    expect(result).toBe(false);
  });
});
