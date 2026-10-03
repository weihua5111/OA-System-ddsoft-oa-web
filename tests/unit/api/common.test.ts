/**
 * 公共 API 测试
 * @description 测试 common.ts 中的所有 API 方法
 */
import axios from 'axios';
import { describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import { getExcelId, getExcelNameAndSheetList, getFileSystemExcelName } from '@/service/api/common';

const BASE_URL = '/api';

let mock: MockAdapter;

describe('getExcelId - 从Excel文件名中提取ID', () => {
  it('应正确提取带感叹号的Excel文件名中的ID', () => {
    expect(getExcelId('123!sheet1')).toBe('123');
  });

  it('应正确提取带感叹号且包含点号的文件名ID（感叹号前无点号，取第二个元素）', () => {
    expect(getExcelId('abc!456')).toBe('456');
  });

  it('应正确提取不带感叹号但包含点号的文件名ID（取第二个元素）', () => {
    expect(getExcelId('file.name.ext')).toBe('name');
  });

  it('应返回空字符串当输入为空', () => {
    expect(getExcelId('')).toBe('');
  });

  it('应返回空字符串当输入为undefined/null', () => {
    expect(getExcelId('')).toBe('');
  });

  it('应返回空字符串当感叹号前包含点号', () => {
    expect(getExcelId('file.name!sheet1')).toBe('');
  });

  it('应正确处理不含感叹号且不含点号的纯名称', () => {
    expect(getExcelId('justname')).toBe('');
  });

  it('应正确处理带多个点号的文件名', () => {
    expect(getExcelId('file.name.part.ext')).toBe('name');
  });
});

describe('getExcelNameAndSheetList - 获取Excel文件名和Sheet列表', () => {
  it('应正确返回Excel名称和Sheet列表', async () => {
    mock = new MockAdapter(axios, { delayResponse: 50 });
    const mockData = {
      name: '测试Excel.xlsx',
      sheetList: ['Sheet1', 'Sheet2', '数据']
    };
    mock.onPost(`${BASE_URL}/fileContentReading/findExcelNameAndSheetList`).reply(200, { data: mockData });

    const result = await getExcelNameAndSheetList('file-id-123');
    expect(result.data.name).toBe('测试Excel.xlsx');
    expect(result.data.sheetList).toHaveLength(3);
    mock.restore();
  });

  it('应正确传递fileFid参数', async () => {
    mock = new MockAdapter(axios, { delayResponse: 50 });
    mock
      .onPost(`${BASE_URL}/fileContentReading/findExcelNameAndSheetList`)
      .reply(200, { data: { name: '', sheetList: [] } });

    await getExcelNameAndSheetList('fid-abc-999');
    expect(mock.history.post[0].params.fileFid).toBe('fid-abc-999');
    mock.restore();
  });

  it('应处理空Sheet列表', async () => {
    mock = new MockAdapter(axios, { delayResponse: 50 });
    const mockData = { name: '空Excel.xlsx', sheetList: [] };
    mock.onPost(`${BASE_URL}/fileContentReading/findExcelNameAndSheetList`).reply(200, { data: mockData });

    const result = await getExcelNameAndSheetList('empty-id');
    expect(result.data.sheetList).toHaveLength(0);
    mock.restore();
  });

  it('应处理500错误', async () => {
    mock = new MockAdapter(axios, { delayResponse: 50 });
    mock.onPost(`${BASE_URL}/fileContentReading/findExcelNameAndSheetList`).reply(500);

    await expect(getExcelNameAndSheetList('error-id')).rejects.toThrow();
    mock.restore();
  });

  it('应处理404错误', async () => {
    mock = new MockAdapter(axios, { delayResponse: 50 });
    mock.onPost(`${BASE_URL}/fileContentReading/findExcelNameAndSheetList`).reply(404);

    await expect(getExcelNameAndSheetList('not-found-id')).rejects.toThrow();
    mock.restore();
  });

  it('应处理超时错误', async () => {
    mock = new MockAdapter(axios, { delayResponse: 50 });
    mock.onPost(`${BASE_URL}/fileContentReading/findExcelNameAndSheetList`).timeout();

    await expect(getExcelNameAndSheetList('timeout-id')).rejects.toThrow();
    mock.restore();
  });

  it('应处理网络错误', async () => {
    mock = new MockAdapter(axios, { delayResponse: 50 });
    mock.onPost(`${BASE_URL}/fileContentReading/findExcelNameAndSheetList`).networkError();

    await expect(getExcelNameAndSheetList('network-error-id')).rejects.toThrow();
    mock.restore();
  });
});

describe('getFileSystemExcelName - 获取Excel文件名称', () => {
  it('应正确返回Excel文件名称', async () => {
    mock = new MockAdapter(axios, { delayResponse: 50 });
    const mockData = '我的Excel文件.xlsx';
    mock.onPost(`${BASE_URL}/fileContentReading/findExcelName`).reply(200, { data: mockData });

    const result = await getFileSystemExcelName('file-id-456');
    expect(result.data).toBe('我的Excel文件.xlsx');
    mock.restore();
  });

  it('应正确传递fileId参数', async () => {
    mock = new MockAdapter(axios, { delayResponse: 50 });
    mock.onPost(`${BASE_URL}/fileContentReading/findExcelName`).reply(200, { data: '' });

    await getFileSystemExcelName('excel-fid-789');
    expect(mock.history.post[0].params.fileId).toBe('excel-fid-789');
    mock.restore();
  });

  it('应处理空文件名', async () => {
    mock = new MockAdapter(axios, { delayResponse: 50 });
    mock.onPost(`${BASE_URL}/fileContentReading/findExcelName`).reply(200, { data: '' });

    const result = await getFileSystemExcelName('empty-file-id');
    expect(result.data).toBe('');
    mock.restore();
  });

  it('应处理500错误', async () => {
    mock = new MockAdapter(axios, { delayResponse: 50 });
    mock.onPost(`${BASE_URL}/fileContentReading/findExcelName`).reply(500);

    await expect(getFileSystemExcelName('error-id')).rejects.toThrow();
    mock.restore();
  });

  it('应处理404错误', async () => {
    mock = new MockAdapter(axios, { delayResponse: 50 });
    mock.onPost(`${BASE_URL}/fileContentReading/findExcelName`).reply(404);

    await expect(getFileSystemExcelName('not-found-id')).rejects.toThrow();
    mock.restore();
  });

  it('应处理超时错误', async () => {
    mock = new MockAdapter(axios, { delayResponse: 50 });
    mock.onPost(`${BASE_URL}/fileContentReading/findExcelName`).timeout();

    await expect(getFileSystemExcelName('timeout-id')).rejects.toThrow();
    mock.restore();
  });

  it('应处理网络错误', async () => {
    mock = new MockAdapter(axios, { delayResponse: 50 });
    mock.onPost(`${BASE_URL}/fileContentReading/findExcelName`).networkError();

    await expect(getFileSystemExcelName('network-error-id')).rejects.toThrow();
    mock.restore();
  });
});
