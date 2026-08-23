/**
 * 路由 API 测试
 * @description 测试 modules/route.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import { fetchGetRoutes } from '@/service/api/route';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetRoutes - 获取路由', () => {
  it('should return route list', async () => {
    const mockData = [
      {
        name: 'home',
        path: '/home',
        children: []
      },
      {
        name: 'about',
        path: '/about',
        children: []
      }
    ];
    mock.onGet(`${BASE_URL}/system/menu/getRouters`).reply(200, mockData);

    const result = await fetchGetRoutes();
    expect(result.data).toHaveLength(2);
  });

  it('should handle nested routes', async () => {
    const mockData = [
      {
        name: 'parent',
        path: '/parent',
        children: [
          {
            name: 'child',
            path: '/parent/child',
            children: []
          }
        ]
      }
    ];
    mock.onGet(`${BASE_URL}/system/menu/getRouters`).reply(200, mockData);

    const result = await fetchGetRoutes();
    expect(result.data[0].children).toHaveLength(1);
    expect(result.data[0].children[0].name).toBe('child');
  });
});
