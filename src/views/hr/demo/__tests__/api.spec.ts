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
});
