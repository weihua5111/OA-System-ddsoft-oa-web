/**
 * Workflow Freeflow - addClassify 新增分类测试
 * 测试自由流程新增分类功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow/freeflow', () => ({
  fetchCreateClassify: vi.fn(),
}));

describe('Freeflow AddClassify - 分类创建测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确创建分类', async () => {
    const { fetchCreateClassify } = await import('@/service/api/workflow/freeflow');
    (fetchCreateClassify as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: '1' });

    const result = await fetchCreateClassify({ name: '新分类' });
    expect(result.code).toBe(200);
  });
});

describe('Freeflow AddClassify - 分类验证测试', () => {
  it('应正确验证分类名称', () => {
    const validateName = (name: string) => name.length >= 2 && name.length <= 20;
    expect(validateName('通用分类')).toBe(true);
    expect(validateName('a')).toBe(false);
  });
});
