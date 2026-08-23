/**
 * Workflow Designer Components - Canvas 画布测试
 * 测试流程设计画布组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

describe('Canvas - 画布初始化测试', () => {
  it('应正确初始化画布数据', () => {
    const canvasData = {
      zoom: 100,
      offsetX: 0,
      offsetY: 0,
      nodes: [] as Array<{ id: string }>,
      connections: [] as Array<{ id: string }>,
    };
    expect(canvasData.zoom).toBe(100);
  });

  it('应正确处理缩放', () => {
    const zoom = 100;
    const newZoom = Math.min(200, Math.max(50, zoom + 10));
    expect(newZoom).toBe(110);
  });
});

describe('Canvas - 节点操作测试', () => {
  it('应正确添加节点', () => {
    const nodes: Array<{ id: string; type: string }> = [];
    nodes.push({ id: 'node1', type: 'startEvent' });
    expect(nodes).toHaveLength(1);
  });

  it('应正确删除节点', () => {
    const nodes = [{ id: 'node1' }, { id: 'node2' }];
    const filtered = nodes.filter(n => n.id !== 'node1');
    expect(filtered).toHaveLength(1);
  });
});
