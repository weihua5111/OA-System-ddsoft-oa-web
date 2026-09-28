/**
 * AI 结果校验单测。
 * 开发日期：2026-09-24
 * 作者：chenweihua
 */
import { describe, expect, it } from 'vitest';
import { validateAiGenerationResult } from './validate';
import { mapAiNodesToComponents } from './mapNodes';

describe('validateAiGenerationResult', () => {
  it('接受合法 UI 节点并拒绝非法类型', () => {
    const ok = validateAiGenerationResult(
      {
        taskType: 'UI_GENERATION',
        uiMode: 'PAGE',
        nodes: [
          {
            id: 'a',
            type: 'FRAME',
            parentId: null,
            name: '页面',
            left: 0,
            top: 0,
            width: 375,
            height: 812,
            rotate: 0,
            style: {},
            props: {}
          },
          {
            id: 'b',
            type: 'TEXT',
            parentId: 'a',
            name: '标题',
            left: 16,
            top: 24,
            width: 200,
            height: 32,
            rotate: 0,
            style: { color: '#111' },
            props: { text: 'Hello' }
          }
        ]
      },
      'UI_GENERATION'
    );
    expect(ok.nodes).toHaveLength(2);

    expect(() =>
      validateAiGenerationResult(
        {
          taskType: 'UI_GENERATION',
          uiMode: 'PAGE',
          nodes: [
            {
              id: 'x',
              type: 'MALWARE',
              parentId: null,
              name: '坏',
              left: 0,
              top: 0,
              width: 10,
              height: 10,
              rotate: 0
            }
          ]
        },
        'UI_GENERATION'
      )
    ).toThrow(/非法节点类型/);
  });

  it('接受合法文案候选并校验数量上限', () => {
    const ok = validateAiGenerationResult(
      {
        taskType: 'COPYWRITING',
        copyCandidates: [
          { text: '立即开始', rationale: '行动导向' },
          { text: '马上体验' }
        ]
      },
      'COPYWRITING'
    );
    expect(ok.copyCandidates).toHaveLength(2);
    expect(ok.nodes).toHaveLength(0);

    expect(() =>
      validateAiGenerationResult({ taskType: 'COPYWRITING', copyCandidates: [] }, 'COPYWRITING')
    ).toThrow(/不能为空/);
  });

  it('映射节点时重写本地 id 并保留父子关系', () => {
    const mapped = mapAiNodesToComponents([
      {
        id: 'root',
        type: 'FRAME',
        parentId: null,
        name: '根',
        left: 0,
        top: 0,
        width: 100,
        height: 100,
        rotate: 0,
        style: {},
        props: {}
      },
      {
        id: 'child',
        type: 'BUTTON',
        parentId: 'root',
        name: '按钮',
        left: 10,
        top: 10,
        width: 80,
        height: 32,
        rotate: 0,
        style: {},
        props: { label: 'OK' }
      }
    ]);
    expect(mapped).toHaveLength(2);
    expect(mapped[0].id).not.toBe('root');
    expect(mapped[1].parentId).toBe(mapped[0].id);
    expect(mapped[1].type).toBe('button');
  });
});
