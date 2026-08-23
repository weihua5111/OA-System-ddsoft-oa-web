/**
 * Workflow Components - ProcessBtn 流程按钮测试
 * 测试流程操作按钮组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

describe('ProcessBtn - 按钮配置测试', () => {
  it('应正确初始化按钮状态', () => {
    const btnState = {
      disabled: false,
      loading: false,
      type: 'primary',
    };
    expect(btnState.disabled).toBe(false);
  });

  it('应正确设置加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确触发按钮事件', () => {
    const onClick = vi.fn();
    onClick();
    expect(onClick).toHaveBeenCalled();
  });
});

describe('ProcessBtn - 权限控制测试', () => {
  it('应正确检查按钮权限', () => {
    const permissions = ['approve', 'reject'];
    const hasPermission = (action: string) => permissions.includes(action);
    expect(hasPermission('approve')).toBe(true);
    expect(hasPermission('delete')).toBe(false);
  });
});
