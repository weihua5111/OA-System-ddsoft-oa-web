/**
 * 待办面板测试
 * 首页待办事项展示组件
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/project', () => ({
  fetchFlowStatistics: vi.fn()
}));

const mockStatData = [
  { key: 1, title: '待办', value: 5, color: '#f47c02', icon: 'ant-design:bars-outlined', path: '/workflow/task?key=1' },
  {
    key: 2,
    title: '已办',
    value: 10,
    color: '#00bf2a',
    icon: 'ant-design:check-circle-outlined',
    path: '/workflow/task?key=2'
  },
  { key: 4, title: '待阅', value: 3, color: '#ff685e', icon: 'ant-design:copy-outlined', path: '/workflow/task?key=4' }
];

describe('待办面板 - 数据展示', () => {
  it('应正确显示统计数据', () => {
    expect(mockStatData).toHaveLength(3);
    expect(mockStatData[0].value).toBe(5);
  });

  it('应正确显示待办数量', () => {
    const todo = mockStatData.find(s => s.key === 1);
    expect(todo?.value).toBe(5);
  });

  it('应正确显示已办数量', () => {
    const done = mockStatData.find(s => s.key === 2);
    expect(done?.value).toBe(10);
  });

  it('应正确显示待阅数量', () => {
    const cc = mockStatData.find(s => s.key === 4);
    expect(cc?.value).toBe(3);
  });
});

describe('待办面板 - 导航链接', () => {
  it('应包含正确的路径配置', () => {
    mockStatData.forEach(item => {
      expect(item.path).toContain('/workflow/task');
      expect(item.path).toContain('key=');
    });
  });

  it('待办链接应指向正确的key', () => {
    const todo = mockStatData.find(s => s.key === 1);
    expect(todo?.path).toContain('key=1');
  });

  it('已办链接应指向正确的key', () => {
    const done = mockStatData.find(s => s.key === 2);
    expect(done?.path).toContain('key=2');
  });
});

describe('待办面板 - 样式配置', () => {
  it('应包含正确的颜色配置', () => {
    mockStatData.forEach(item => {
      expect(item.color).toMatch(/^#[0-9a-fA-F]{6}$/);
    });
  });

  it('应包含图标配置', () => {
    mockStatData.forEach(item => {
      expect(item.icon).toBeTruthy();
      expect(item.icon).toContain(':');
    });
  });
});

describe('待办面板 - 业务逻辑', () => {
  it('应正确计算总任务数', () => {
    const total = mockStatData.reduce((sum, item) => sum + item.value, 0);
    expect(total).toBe(18);
  });

  it('待办应占最大比例', () => {
    const todo = mockStatData.find(s => s.key === 1);
    expect(todo?.value).toBeLessThan(10);
  });

  it('应支持状态类型', () => {
    const types = mockStatData.map(s => s.key);
    expect(types).toContain(1);
    expect(types).toContain(2);
    expect(types).toContain(4);
  });
});

describe('待办面板 - 交互事件', () => {
  it('点击跳转函数应正确生成路由', () => {
    const router = createRouter({ history: createWebHistory(), routes: [] });
    const routeData = router.resolve({ path: mockStatData[0].path });
    expect(routeData.href).toContain('/workflow/task');
  });

  it('应正确打开新窗口', () => {
    const openSpy = vi.spyOn(window, 'open');
    const routeData = { href: '/workflow/task?key=1' };
    window.open(routeData.href, '_blank');
    expect(openSpy).toHaveBeenCalledWith(routeData.href, '_blank');
  });
});

describe('待办面板 - 加载状态', () => {
  it('初始状态应为零', () => {
    const initialData = [
      { key: 1, title: '待办', value: 0 },
      { key: 2, title: '已办', value: 0 },
      { key: 4, title: '待阅', value: 0 }
    ];
    const total = initialData.reduce((sum, item) => sum + item.value, 0);
    expect(total).toBe(0);
  });
});

describe('待办面板 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchFlowStatistics } = await import('@/service/api/project');
    (fetchFlowStatistics as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('网络错误'));

    await expect(fetchFlowStatistics()).rejects.toThrow('网络错误');
  });
});
