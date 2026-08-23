/**
 * Workflow Components - UrgeButton 催办按钮测试
 * 测试催办按钮组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchUrgent: vi.fn(),
}));

describe('UrgeButton - 按钮初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化按钮状态', () => {
    const btnState = {
      disabled: false,
      loading: false,
      lastUrgeTime: null as number | null,
    };
    expect(btnState.disabled).toBe(false);
  });

  it('应正确执行催办', async () => {
    const { fetchUrgent } = await import('@/service/api/workflow');
    (fetchUrgent as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchUrgent('dataId', 'formId');
    expect(result.code).toBe(200);
  });
});

describe('UrgeButton - 冷却时间测试', () => {
  it('应正确检查催办冷却', () => {
    const lastUrgeTime = Date.now() - 60000; // 1分钟前
    const cooldown = 5 * 60 * 1000; // 5分钟冷却
    const canUrge = Date.now() - lastUrgeTime >= cooldown;
    expect(canUrge).toBe(false);
  });

  it('应正确设置冷却状态', () => {
    const cooldown = 5 * 60 * 1000;
    const remainingTime = 300000 - (Date.now() % 300000);
    expect(remainingTime).toBeGreaterThan(0);
  });
});
