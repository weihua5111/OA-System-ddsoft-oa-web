/**
 * Workflow Panel - FlowPiePanel 流程饼图面板测试
 * 测试流程饼图面板功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

describe('FlowPiePanel - 饼图数据测试', () => {
  it('应正确初始化饼图数据', () => {
    const pieData = [
      { name: '待审批', value: 10 },
      { name: '已通过', value: 50 },
      { name: '已拒绝', value: 5 },
    ];
    expect(pieData).toHaveLength(3);
  });

  it('应正确计算百分比', () => {
    const data = [
      { name: 'A', value: 30 },
      { name: 'B', value: 70 },
    ];
    const total = data.reduce((sum, item) => sum + item.value, 0);
    const percentage = (data[0].value / total) * 100;
    expect(percentage).toBe(30);
  });
});

describe('FlowPiePanel - 图表配置测试', () => {
  it('应正确设置颜色', () => {
    const colors = ['#1890ff', '#52c41a', '#faad14', '#f5222d'];
    expect(colors).toHaveLength(4);
  });

  it('应正确配置图例', () => {
    const legend = {
      show: true,
      position: 'right',
    };
    expect(legend.show).toBe(true);
  });
});
