/**
 * toolPlace 落点纯函数单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { createNodeFromRect, createPlacedNode, materialKeyForTool } from './toolPlace';

describe('toolPlace', () => {
  it('materialKeyForTool 映射创建类 / 非创建类', () => {
    expect(materialKeyForTool('sticky', 'rect')).toBe('whiteboard.sticky');
    expect(materialKeyForTool('shape', 'ellipse')).toBe('whiteboard.shapeEllipse');
    expect(materialKeyForTool('select', 'rect')).toBeNull();
    expect(materialKeyForTool('pen', 'rect')).toBeNull();
  });

  it('createPlacedNode center 以落点为中心并钳制', () => {
    const node = createPlacedNode('whiteboard.sticky', { x: 10, y: 10 }, { width: 800, height: 600 }, 'center');
    expect(node).toBeTruthy();
    expect(node!.left).toBeGreaterThanOrEqual(0);
    expect(node!.top).toBeGreaterThanOrEqual(0);
    expect(node!.left + node!.width).toBeLessThanOrEqual(800);
  });

  it('createNodeFromRect 覆盖宽高', () => {
    const node = createNodeFromRect(
      'whiteboard.shapeRect',
      { left: 20, top: 30, width: 120, height: 80 },
      { width: 800, height: 600 }
    );
    expect(node).toBeTruthy();
    expect(node!.left).toBe(20);
    expect(node!.top).toBe(30);
    expect(node!.width).toBe(120);
    expect(node!.height).toBe(80);
  });
});
