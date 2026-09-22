/**
 * 命名规范扫描单测（P1-T27-06）。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  isAutoNamed,
  resetNamingLintCacheForTest,
  scanNaming,
  defaultNameSet
} from './namingLint';

describe('namingLint', () => {
  resetNamingLintCacheForTest();

  it('默认名集合含素材标签', () => {
    const set = defaultNameSet();
    expect(set.has('矩形')).toBe(true);
    expect(set.has('画框')).toBe(true);
    expect(set.has('路径')).toBe(true);
  });

  it('空 / 默认 / slug / 序号', () => {
    expect(isAutoNamed('', 'rect')).toBe('empty');
    expect(isAutoNamed('   ', 'rect')).toBe('empty');
    expect(isAutoNamed('矩形', 'rect')).toBe('default');
    expect(isAutoNamed('rect', 'rect')).toBe('type-slug');
    expect(isAutoNamed('矩形 3', 'rect')).toBe('numbered-default');
    expect(isAutoNamed('登录页', 'frame')).toBeNull();
  });

  it('设备预设名不算未命名', () => {
    expect(isAutoNamed('iPhone 16', 'frame')).toBeNull();
  });

  it('scanNaming 跨页收集', () => {
    const issues = scanNaming([
      {
        id: 'p1',
        name: '首页',
        components: [
          { id: 'a', type: 'rect', name: '矩形', left: 0, top: 0, width: 10, height: 10 },
          { id: 'b', type: 'text', name: '标题', left: 0, top: 0, width: 10, height: 10 }
        ]
      },
      {
        id: 'p2',
        name: '次页',
        components: [{ id: 'c', type: 'frame', name: '', left: 1, top: 2, width: 3, height: 4 }]
      }
    ]);
    expect(issues).toHaveLength(2);
    expect(issues[0]).toMatchObject({ nodeId: 'a', reason: 'default', pageId: 'p1' });
    expect(issues[1]).toMatchObject({ nodeId: 'c', reason: 'empty', pageId: 'p2', left: 1 });
  });
});
