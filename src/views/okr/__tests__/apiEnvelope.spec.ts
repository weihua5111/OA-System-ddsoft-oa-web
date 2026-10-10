/**
 * 20261010-chenweihua:`fromReal` 的形态适配单测 —— 切真实接口前的唯一防线。
 *
 * 为什么这个文件必须存在：
 * `request` 是 createFlatRequest，其 transform 会把后端 R 外壳剥掉，且**四种形态并存**
 * （见 service/request/index.ts:123-149）。页面统一按 ApiResult 取 `res.data`，
 * 一旦 fromReal 按固定形状解包，切真实接口那天所有页面同时空白、且不会报任何错——
 * 这是最难在联调现场定位的一类故障，故在此把四种形态逐一钉死。
 */
import type { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fromReal } from '@/service/api/okr';

const requestMock = vi.hoisted(() => vi.fn());

vi.mock('@/service/request', () => ({ request: requestMock }));

/** 构造一个 AxiosError 形状的对象（只需 message，fromReal 只读这个字段） */
function axiosError(message: string): AxiosError {
  return Object.assign(new Error(message), { isAxiosError: true }) as AxiosError;
}

describe('fromReal · transform 四种返回形态', () => {
  beforeEach(() => {
    requestMock.mockReset();
  });

  it('形态1 普通 R<T>：transform 已剥壳，须把 T 重新包成 ApiResult', async () => {
    const rows = [{ keyResultId: 'kr1', title: '新用户数' }];
    // 后端 R.ok(rows) → transform 第 145 行返回 rows 本身
    requestMock.mockResolvedValue({ data: rows, error: null });

    const res = await fromReal<typeof rows>({ url: '/okr/score/sheet', method: 'GET' });

    expect(res.code).toBe(200);
    expect(res.data).toEqual(rows);
    // 🔴 关键断言：页面取 res.data 必须拿到业务数据，而不是 undefined
    expect(res.data[0].title).toBe('新用户数');
  });

  it('形态2 RuoYi 分页：transform 返回 {total,list}，须整体作为 data', async () => {
    const page = { total: 42, list: [{ id: 'kr1' }] };
    requestMock.mockResolvedValue({ data: page, error: null });

    const res = await fromReal<typeof page>({ url: '/okr/key-result/page', method: 'GET' });

    expect(res.data.total).toBe(42);
    expect(res.data.list).toHaveLength(1);
  });

  it('形态3 data 为 null：transform 原样返回 R 外壳，不得二次解包', async () => {
    const envelope = { code: 200, msg: '操作成功', data: null };
    requestMock.mockResolvedValue({ data: envelope, error: null });

    const res = await fromReal<null>({ url: '/okr/key-result', method: 'POST' });

    // 外壳的 code 要保留：页面/拦截器据此判断成功
    expect(res.code).toBe(200);
    expect(res.data).toBeNull();
  });

  it('形态4 无 code 的裸响应：裸对象即业务数据，须包上 ApiResult', async () => {
    const bare = { dimensions: [], series: [] };
    requestMock.mockResolvedValue({ data: bare, error: null });

    const res = await fromReal<typeof bare>({ url: '/okr/stat/radar', method: 'GET' });

    expect(res.code).toBe(200);
    expect(res.data.series).toEqual([]);
  });

  it('🔴 rows 分页外壳：外壳无 data 字段，须取 rows 作载荷而非得到 undefined', async () => {
    const rows = [{ id: 'kr1' }];
    const envelope = { code: 200, msg: '查询成功', rows, total: 1 };
    requestMock.mockResolvedValue({ data: envelope, error: null });

    const res = await fromReal<typeof rows>({ url: '/okr/key-result/list', method: 'GET' });

    expect(res.code).toBe(200);
    // 🔴 关键断言：若把整个外壳原样当 ApiResult，res.data 会是 undefined，页面直接空白
    expect(res.data).toEqual(rows);
  });

  it('query 参数必须透传给 request（否则 cycleId 永远发不出去）', async () => {
    requestMock.mockResolvedValue({ data: [], error: null });

    await fromReal({ url: '/okr/score/sheet', method: 'GET', params: { cycleId: 'c2' } });

    expect(requestMock).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/okr/score/sheet', params: { cycleId: 'c2' } })
    );
  });
});

describe('fromReal · 错误路径（v3.1 §5.4 不给假数据）', () => {
  beforeEach(() => {
    requestMock.mockReset();
  });

  it('HTTP/网络错误走 {error} 分支：必须抛出且带接口路径', async () => {
    requestMock.mockResolvedValue({ data: null, error: axiosError('Network Error') });

    await expect(fromReal({ url: '/okr/score/sheet', method: 'GET' })).rejects.toThrow(
      /\[OKR\] \/okr\/score\/sheet 请求失败：Network Error/
    );
  });

  it('🔴 业务码失败由 createFlatRequest re-throw，此处只需不吞异常', async () => {
    // code∉{0,200} 时 createFlatRequest 直接 throw，压根走不到 {error} 分支。
    // 若 fromReal 用 try/catch 兜住返回空对象，就会把「后端明确失败」伪装成「查无数据」。
    requestMock.mockRejectedValue(axiosError('the backend request error'));

    await expect(fromReal({ url: '/okr/score/sheet', method: 'GET' })).rejects.toThrow();
  });

  it('错误时不得 resolve 出任何伪造的空业务数据', async () => {
    requestMock.mockResolvedValue({ data: null, error: axiosError('timeout') });

    const settled = await fromReal({ url: '/okr/score/sheet', method: 'GET' }).then(
      () => 'resolved',
      () => 'rejected'
    );
    expect(settled).toBe('rejected');
  });
});
