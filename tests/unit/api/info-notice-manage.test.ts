/**
 * 信息平台 - 公告管理 API 契约测试
 *
 * 断言的是「交给 request 的那个 config」本身：路径、方法、参数位置、空值筛选是否被丢掉。
 * 不直接用 MockAdapter(axios)：`@/service/request` 是 createFlatRequest 生成的实例，
 * 挂在原生 axios 上拦不到（同 tests/unit/api/reservation.test.ts 的说明）。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchInfoNoticePage, saveInfoNoticeRevoke } from '@/service/api/info/interaction';

interface CapturedConfig {
  url: string;
  method?: string;
  params?: Record<string, unknown>;
  data?: unknown;
}

const { calls, requestMock } = vi.hoisted(() => {
  const captured: CapturedConfig[] = [];
  const spy = vi.fn((config: CapturedConfig) => {
    captured.push(config);
    return Promise.resolve({ data: { list: [], total: '0' }, error: null });
  });
  return { calls: captured, requestMock: spy };
});

vi.mock('@/service/request', () => ({ request: requestMock }));

beforeEach(() => {
  calls.length = 0;
  requestMock.mockClear();
});

function last(): CapturedConfig {
  expect(calls.length).toBeGreaterThan(0);
  return calls[calls.length - 1];
}

describe('fetchInfoNoticePage - 公告管理分页', () => {
  it('不传条件时落到默认分页', () => {
    fetchInfoNoticePage();
    const c = last();
    expect(c.method).toBe('get');
    expect(c.url).toBe('/fe/info-c/manage/notice/page');
    expect(c.params).toEqual({ pageNo: 1, pageSize: 20 });
  });

  it('空串筛选要转成 undefined，不能以空串下发', () => {
    fetchInfoNoticePage({ pageNo: 2, pageSize: 10, keyword: '', scope: '', type: undefined });
    const { params } = last();
    expect(params).toMatchObject({ pageNo: 2, pageSize: 10 });
    // axios 会丢掉 undefined，但 config 里必须显式是 undefined 而不是 ''
    expect(params.keyword).toBeUndefined();
    expect(params.scope).toBeUndefined();
    expect(params.type).toBeUndefined();
  });

  it('有值时 keyword/scope/type 原样下发', () => {
    fetchInfoNoticePage({ keyword: '升级', scope: 'broadcast', type: 'notice' });
    expect(last().params).toMatchObject({ keyword: '升级', scope: 'broadcast', type: 'notice' });
  });
});

describe('saveInfoNoticeRevoke - 撤回公告', () => {
  it('ID 拼在路径上、用 POST，不走查询串', () => {
    saveInfoNoticeRevoke('9001');
    const c = last();
    expect(c.method).toBe('post');
    expect(c.url).toBe('/fe/info-c/manage/notice/delete/9001');
    expect(c.params).toBeUndefined();
  });
});
