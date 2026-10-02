/**
 * Studio HTTP 仓储：单条读取的「不存在」契约。
 *
 * 锁的是 20261002 那次线上事故的根因：后端 `getInfo` 对查不到 / 已逻辑删除的记录返回
 * `R.ok(null)`，一旦把空值交给 normalize*，`{ ...null }` 就会造出一条字段全空的假记录，
 * 界面上表现为「项目存在，只是叫未命名项目 / 画布 / 页面 1」。
 * 这里要求四类单条读取都必须抛错，绝不返回壳。
 *
 * request 由 vi.mock 替换，不产生真实网络请求。
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from '@/service/request';
import { studioRepository } from '../index';

vi.mock('@/service/request', () => ({
  request: vi.fn()
}));

const mockRequest = vi.mocked(request);

function setup(data: unknown, error: unknown = null): void {
  mockRequest.mockResolvedValueOnce({ data, error } as never);
}

describe('单条读取遇到空记录必须抛错，不许造壳', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('getProject：data 为 null 时抛「项目不存在或已被删除」', async () => {
    setup(null);
    await expect(studioRepository.getProject('2100402580249108482')).rejects.toThrow('项目不存在或已被删除');
  });

  it('getProject：data 为 undefined 时同样抛错', async () => {
    setup(undefined);
    await expect(studioRepository.getProject('2100402580249108482')).rejects.toThrow('项目不存在');
  });

  it('getPage / getCanvas / getFolder 同口径', async () => {
    setup(null);
    await expect(studioRepository.getPage('pg_x')).rejects.toThrow('页面不存在或已被删除');
    setup(null);
    await expect(studioRepository.getCanvas('cv_x')).rejects.toThrow('画布不存在或已被删除');
    setup(null);
    await expect(studioRepository.getFolder('fd_x')).rejects.toThrow('文件夹不存在或已被删除');
  });

  it('id 为空串的记录也按不存在处理（后端序列化异常时会给出这种形状）', async () => {
    setup({ projectName: '未命名项目', id: '' });
    await expect(studioRepository.getProject('2100402580249108482')).rejects.toThrow('项目不存在或已被删除');
  });

  it('真有记录时正常返回，且数字字段被还原成 number', async () => {
    setup({
      id: '2100402580249108482',
      projectName: '未命名项目 2026/9/17',
      projectType: 'design',
      canvasWidth: '1440',
      canvasHeight: '900',
      revision: '3',
      starred: '1',
      coverUrl: '',
      updateTime: '2026-10-02 19:35:05'
    });

    const record = await studioRepository.getProject('2100402580249108482');

    expect(record.projectName).toBe('未命名项目 2026/9/17');
    expect(record.canvasWidth).toBe(1440);
    expect(record.revision).toBe(3);
  });

  it('请求失败时把错误原样抛出，不做任何兜底', async () => {
    setup(null, new Error('网络异常'));
    await expect(studioRepository.getProject('2100402580249108482')).rejects.toThrow('网络异常');
  });
});
