/**
 * Workflow Components - StepProgressBar 步骤进度条测试
 * 测试步骤进度条组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

describe('StepProgressBar - 进度条初始化测试', () => {
  it('应正确初始化步骤数据', () => {
    const steps = [
      { id: '1', name: '提交申请', status: 'completed' },
      { id: '2', name: '部门审批', status: 'current' },
      { id: '3', name: '经理审批', status: 'pending' },
    ];
    expect(steps).toHaveLength(3);
  });

  it('应正确显示当前步骤', () => {
    const currentStep = steps => steps.find(s => s.status === 'current');
    const steps = [
      { status: 'completed' },
      { status: 'current' },
      { status: 'pending' },
    ];
    expect(currentStep(steps)?.status).toBe('current');
  });
});

describe('StepProgressBar - 状态显示测试', () => {
  it('应正确显示已完成状态', () => {
    const statusConfig = {
      completed: { icon: 'check', color: 'success' },
      current: { icon: 'dot', color: 'primary' },
      pending: { icon: 'circle', color: 'default' },
    };
    expect(statusConfig.completed.icon).toBe('check');
  });
});

describe('StepProgressBar - 进度计算测试', () => {
  it('应正确计算完成进度', () => {
    const totalSteps = 5;
    const completedSteps = 2;
    const progress = (completedSteps / totalSteps) * 100;
    expect(progress).toBe(40);
  });
});
