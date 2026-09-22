/**
 * 文字溢出扫描单测（P1-T27-07）。无 Canvas 走 wrapCached 估算，结果确定。
 * 20260923-chenweihua
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { clearWrapCache } from './text/wrapCached';
import { checkTextOverflowNode, scanTextOverflow } from './textOverflowLint';

describe('textOverflowLint', () => {
  beforeEach(() => clearWrapCache());

  it('自动宽度跳过', () => {
    expect(
      checkTextOverflowNode(
        {
          id: 't1',
          type: 'text',
          width: 10,
          height: 10,
          left: 0,
          top: 0,
          sizeH: 'hug',
          sizeV: 'hug',
          style: { fontSize: 14, textOverflow: 'ellipsis' },
          props: { text: '很长很长很长的标题文字' }
        },
        { id: 'p', name: '页' }
      )
    ).toBeNull();
  });

  it('定宽单行省略：过长 → truncate-x', () => {
    const issue = checkTextOverflowNode(
      {
        id: 't2',
        type: 'text',
        width: 20,
        height: 40,
        left: 0,
        top: 0,
        sizeH: 'fixed',
        sizeV: 'fixed',
        style: { fontSize: 16, textOverflow: 'ellipsis' },
        props: { text: 'ABCDEFGHIJKLMNOP' }
      },
      { id: 'p', name: '页' }
    );
    expect(issue?.reason).toBe('truncate-x');
    expect(issue?.contentWidth).toBeGreaterThan(20);
  });

  it('折行定高不足 → clip-y', () => {
    const issue = checkTextOverflowNode(
      {
        id: 't3',
        type: 'text',
        width: 40,
        height: 20,
        left: 0,
        top: 0,
        sizeH: 'fixed',
        sizeV: 'fixed',
        style: { fontSize: 20, lineHeight: 1.5, textOverflow: 'wrap' },
        props: { text: '一二三四五六七八九十' }
      },
      { id: 'p', name: '页' }
    );
    expect(issue?.reason).toBe('clip-y');
  });

  it('溢出可见越界 → overflow-visible', () => {
    const issue = checkTextOverflowNode(
      {
        id: 't4',
        type: 'button',
        width: 10,
        height: 40,
        left: 1,
        top: 2,
        sizeH: 'fixed',
        sizeV: 'fixed',
        style: { fontSize: 16, textOverflow: 'visible' },
        props: { text: 'BUTTONLABEL' }
      },
      { id: 'p', name: '首页' }
    );
    expect(issue?.reason).toBe('overflow-visible');
    expect(issue?.pageName).toBe('首页');
  });

  it('scanTextOverflow 聚合', () => {
    const list = scanTextOverflow([
      {
        id: 'p1',
        name: 'A',
        components: [
          {
            id: 'ok',
            type: 'text',
            width: 400,
            height: 40,
            left: 0,
            top: 0,
            sizeH: 'fixed',
            sizeV: 'fixed',
            style: { fontSize: 12, textOverflow: 'ellipsis' },
            props: { text: '短' }
          },
          {
            id: 'bad',
            type: 'text',
            width: 12,
            height: 40,
            left: 0,
            top: 0,
            sizeH: 'fixed',
            sizeV: 'fixed',
            style: { fontSize: 16, textOverflow: 'cut' },
            props: { text: 'OVERFLOW' }
          }
        ]
      }
    ]);
    expect(list.map(i => i.nodeId)).toEqual(['bad']);
  });
});
