/**
 * 价格/交易 API 测试
 * @description 测试 modules/price.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetTradeList,
  fetchGetProductsTradingList,
} from '@/service/api/price';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetTradeList - 获取交易列表', () => {
  it('should return trade list with pagination', async () => {
    const mockData = {
      records: [
        {
          id: '1',
          payOrder: 'PAY20240101001',
          orderId: 'ORD20240101001',
          amountMoney: 100.0,
          createBy: 'admin',
          createById: '1',
          createDate: '2024-01-01 10:00:00',
          payType: 1,
          remark: '测试交易'
        }
      ],
      total: 10,
      pageNum: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/trade/list`).reply(200, mockData);

    const result = await fetchGetTradeList({ pageNum: 1, pageSize: 10 });
    expect(result.data.records).toHaveLength(1);
    expect(result.data.total).toBe(10);
  });

  it('should pass filter parameters', async () => {
    const mockData = { records: [], total: 0, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/trade/list`).reply(200, mockData);

    await fetchGetTradeList({
      payOrder: 'PAY20240101001',
      orderId: 'ORD20240101001',
      createBy: 'admin'
    });
    expect(mock.history.get[0].params.payOrder).toBe('PAY20240101001');
  });
});

describe('fetchGetProductsTradingList - 获取产品交易列表', () => {
  it('should return products trading list', async () => {
    const mockData = {
      records: [
        {
          id: '1',
          productName: '产品1',
          versionName: 'v1.0',
          specificationsContent: '规格内容',
          createBy: 'admin',
          createById: '1',
          orderId: 'ORD20240101001',
          title: '标题',
          content: '内容',
          files: [{ name: 'file.pdf', url: 'https://example.com/file.pdf' }],
          createDate: '2024-01-01 10:00:00'
        }
      ],
      total: 5,
      pageNum: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/products/trading/list`).reply(200, mockData);

    const result = await fetchGetProductsTradingList({ pageNum: 1, pageSize: 10 });
    expect(result.data.records).toHaveLength(1);
    expect(result.data.records[0].productName).toBe('产品1');
  });

  it('should filter by product name and version', async () => {
    const mockData = { records: [], total: 0, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/products/trading/list`).reply(200, mockData);

    await fetchGetProductsTradingList({
      productName: '产品1',
      versionName: 'v1.0'
    });
    expect(mock.history.get[0].params.productName).toBe('产品1');
    expect(mock.history.get[0].params.versionName).toBe('v1.0');
  });
});
