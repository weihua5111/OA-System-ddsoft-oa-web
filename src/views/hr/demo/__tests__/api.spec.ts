// src/views/hr/demo/__tests__/api.spec.ts
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';

const requestMock = vi.fn();
vi.mock('@/service/request', () => ({ request: (...args: any[]) => requestMock(...args) }));

describe('hr api', () => {
  beforeEach(() => requestMock.mockReset());
  it('hrList 解包 rows 并带分页参数', async () => {
    requestMock.mockResolvedValue({ data: { rows: [{ id: '1' }] } });
    const rows = await hrList('employee');
    expect(requestMock).toHaveBeenCalledWith({
      url: '/hr/employee/list',
      method: 'get',
      params: { pageNum: 1, pageSize: 500 }
    });
    expect(rows).toEqual([{ id: '1' }]);
  });
  it('hrList 兼容 records 与裸数组', async () => {
    requestMock.mockResolvedValue({ data: { records: [{ id: '2' }] } });
    expect(await hrList('contract')).toEqual([{ id: '2' }]);
    requestMock.mockResolvedValue({ data: [{ id: '3' }] });
    expect(await hrList('contract')).toEqual([{ id: '3' }]);
  });
  it('写操作走 post/put/delete', async () => {
    requestMock.mockResolvedValue({ data: { id: '9' } });
    await hrCreate('employee', { name: '张三' });
    expect(requestMock).toHaveBeenCalledWith({ url: '/hr/employee', method: 'post', data: { name: '张三' } });
    await hrUpdate('employee', { id: '9' });
    expect(requestMock).toHaveBeenCalledWith({ url: '/hr/employee', method: 'put', data: { id: '9' } });
    await hrRemove('employee', ['9', '10']);
    expect(requestMock).toHaveBeenCalledWith({ url: '/hr/employee/9,10', method: 'delete' });
  });
  // 20261115-chenweihua：T1 遗留补测——错误必须原样冒出，source 层才能据此显示空态而非假数据。
  // 用 Once 而非持久 mockRejectedValue：vitest 5 下持久拒绝配合本文件包装式 mock 会让 .rejects 误报未处理拒绝，单次调用语义等价。
  it('hrList 请求失败时错误原样冒出', async () => {
    requestMock.mockRejectedValueOnce(new Error('boom'));
    await expect(hrList('employee')).rejects.toThrow('boom');
  });
  it('hrList data 为 null 或缺 rows/records 时返回空数组', async () => {
    requestMock.mockResolvedValue({ data: null });
    expect(await hrList('employee')).toEqual([]);
    requestMock.mockResolvedValue({ data: {} });
    expect(await hrList('employee')).toEqual([]);
    requestMock.mockResolvedValue({});
    expect(await hrList('employee')).toEqual([]);
  });
  // 20261115-chenweihua：R14——统一请求层对网络/超时/HTTP 错误 flat-resolve {data:null,error}（不抛错），
  // hr 函数必须在 unwrap 前检测并原样抛出，否则传输类失败被吞成空数据、调用方误判成功。
  it('hrList flat-resolve 传输错误原样冒出（R14）', async () => {
    const err = new Error('network down');
    requestMock.mockResolvedValueOnce({ data: null, error: err });
    await expect(hrList('employee')).rejects.toBe(err);
  });
  it('hrCreate flat-resolve 传输错误原样冒出（R14）', async () => {
    const err = new Error('network down');
    requestMock.mockResolvedValueOnce({ data: null, error: err });
    await expect(hrCreate('employee', { name: '张三' })).rejects.toBe(err);
  });
});
