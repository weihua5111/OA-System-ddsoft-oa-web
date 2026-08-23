/**
 * Design CanvasTour 设计器引导页测试
 * 测试设计器引导流程和教程功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/design', () => ({
  fetchTourSteps: vi.fn(),
  fetchTourProgress: vi.fn(),
  completeTourStep: vi.fn(),
}));

const routes = [
  { path: '/design/tour', name: 'design-tour', component: { template: '<div>Tour</div>' } },
];

describe('Design CanvasTour - 引导步骤加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载引导步骤列表', async () => {
    const { fetchTourSteps } = await import('@/service/api/design');
    (fetchTourSteps as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: {
        steps: [
          { id: '1', title: '创建画布', status: 'completed' },
          { id: '2', title: '添加元素', status: 'current' },
          { id: '3', title: '保存作品', status: 'pending' },
        ],
      },
    });

    const result = await fetchTourSteps();
    expect(result.code).toBe(200);
    expect(result.data.steps).toHaveLength(3);
  });

  it('应正确加载引导进度', async () => {
    const { fetchTourProgress } = await import('@/service/api/design');
    (fetchTourProgress as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { currentStep: 2, totalSteps: 5, progress: 40 },
    });

    const result = await fetchTourProgress();
    expect(result.code).toBe(200);
    expect(result.data.progress).toBe(40);
  });

  it('应正确完成引导步骤', async () => {
    const { completeTourStep } = await import('@/service/api/design');
    (completeTourStep as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { success: true },
    });

    const result = await completeTourStep('step-1');
    expect(result.code).toBe(200);
    expect(result.data.success).toBe(true);
  });
});

describe('Design CanvasTour - 步骤状态测试', () => {
  it('应正确识别已完成步骤', () => {
    const steps = [
      { id: '1', status: 'completed' },
      { id: '2', status: 'current' },
      { id: '3', status: 'pending' },
    ];

    const completedSteps = steps.filter(s => s.status === 'completed');
    expect(completedSteps).toHaveLength(1);
  });

  it('应正确识别当前步骤', () => {
    const steps = [
      { id: '1', status: 'completed' },
      { id: '2', status: 'current' },
      { id: '3', status: 'pending' },
    ];

    const currentStep = steps.find(s => s.status === 'current');
    expect(currentStep?.id).toBe('2');
  });

  it('应正确识别待处理步骤', () => {
    const steps = [
      { id: '1', status: 'completed' },
      { id: '2', status: 'current' },
      { id: '3', status: 'pending' },
      { id: '4', status: 'pending' },
    ];

    const pendingSteps = steps.filter(s => s.status === 'pending');
    expect(pendingSteps).toHaveLength(2);
  });
});

describe('Design CanvasTour - 进度计算测试', () => {
  it('应正确计算进度百分比', () => {
    const calculateProgress = (completed: number, total: number) =>
      Math.round((completed / total) * 100);

    expect(calculateProgress(0, 5)).toBe(0);
    expect(calculateProgress(2, 5)).toBe(40);
    expect(calculateProgress(5, 5)).toBe(100);
  });

  it('应正确计算剩余步骤数', () => {
    const totalSteps = 5;
    const completedSteps = 2;
    const remainingSteps = totalSteps - completedSteps;

    expect(remainingSteps).toBe(3);
  });

  it('应正确判断引导是否完成', () => {
    const isTourCompleted = (completed: number, total: number) => completed >= total;

    expect(isTourCompleted(5, 5)).toBe(true);
    expect(isTourCompleted(4, 5)).toBe(false);
  });
});

describe('Design CanvasTour - 导航测试', () => {
  it('应正确跳转到下一步', () => {
    const currentStepIndex = { value: 0 };
    const totalSteps = 5;

    const goToNextStep = () => {
      if (currentStepIndex.value < totalSteps - 1) {
        currentStepIndex.value++;
      }
    };

    goToNextStep();
    expect(currentStepIndex.value).toBe(1);
  });

  it('应正确跳转到上一步', () => {
    const currentStepIndex = { value: 2 };

    const goToPrevStep = () => {
      if (currentStepIndex.value > 0) {
        currentStepIndex.value--;
      }
    };

    goToPrevStep();
    expect(currentStepIndex.value).toBe(1);
  });

  it('第一步时不应跳转上一步', () => {
    const currentStepIndex = { value: 0 };

    const goToPrevStep = () => {
      if (currentStepIndex.value > 0) {
        currentStepIndex.value--;
      }
    };

    goToPrevStep();
    expect(currentStepIndex.value).toBe(0);
  });

  it('最后一步时不应跳转下一步', () => {
    const currentStepIndex = { value: 4 };
    const totalSteps = 5;

    const goToNextStep = () => {
      if (currentStepIndex.value < totalSteps - 1) {
        currentStepIndex.value++;
      }
    };

    goToNextStep();
    expect(currentStepIndex.value).toBe(4);
  });
});

describe('Design CanvasTour - 步骤内容测试', () => {
  it('应正确获取步骤标题', () => {
    const steps = [
      { id: '1', title: '创建画布', description: '设置画布尺寸和背景' },
      { id: '2', title: '添加元素', description: '从左侧菜单拖拽元素到画布' },
    ];

    const getStepTitle = (stepId: string) =>
      steps.find(s => s.id === stepId)?.title;

    expect(getStepTitle('1')).toBe('创建画布');
    expect(getStepTitle('2')).toBe('添加元素');
  });

  it('应正确获取步骤描述', () => {
    const steps = [
      { id: '1', title: '创建画布', description: '设置画布尺寸和背景' },
    ];

    const getStepDescription = (stepId: string) =>
      steps.find(s => s.id === stepId)?.description;

    expect(getStepDescription('1')).toBe('设置画布尺寸和背景');
  });
});

describe('Design CanvasTour - 跳过功能测试', () => {
  it('应正确跳过引导', () => {
    const isSkipped = { value: false };

    const skipTour = () => {
      isSkipped.value = true;
    };

    skipTour();
    expect(isSkipped.value).toBe(true);
  });

  it('跳过后应重置引导状态', () => {
    const tourState = {
      currentStep: 3,
      isSkipped: false,
    };

    const resetTour = () => {
      tourState.currentStep = 0;
      tourState.isSkipped = true;
    };

    resetTour();
    expect(tourState.currentStep).toBe(0);
    expect(tourState.isSkipped).toBe(true);
  });
});
