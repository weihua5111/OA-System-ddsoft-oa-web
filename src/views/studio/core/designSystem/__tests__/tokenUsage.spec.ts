/**
 * STUDIO-AI-06-WP1 单测：evaluateTokenReferenceRate 正/负/例外样本与聚合。
 * 20261227-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { TOKEN_REFERENCE_RATE_TARGET, type TokenReferenceDocument, evaluateTokenReferenceRate } from '../index';

const tokenNode = {
  id: 'n-token',
  type: 'card',
  style: {
    fill: { type: 'solid', color: '#ffffff', opacity: 1 },
    stroke: { color: '#9ca3af', width: 1 },
    color: '#111827',
    fontSize: 14
  },
  tokenBindings: {
    fillTokenId: 'tok_bg_default',
    strokeTokenId: 'tok_text_secondary',
    textTokenId: 'tok_text_primary',
    radiusTokenId: 'tok_radius_md',
    spacingTokenId: 'tok_spacing_base'
  },
  props: { radius: 6, spacing: 8 }
};

const literalNode = {
  id: 'n-literal',
  type: 'rect',
  style: {
    fill: { type: 'solid', color: '#123456', opacity: 1 },
    stroke: { color: '#222222', width: 1 },
    color: '#333333'
  },
  props: { radius: 4, padding: 12 }
};

describe('evaluateTokenReferenceRate', () => {
  it('全量 token 绑定：率 100%，无问题，字面量回退不重复计数', () => {
    const doc: TokenReferenceDocument = { id: 'doc-positive', name: '正向样本', nodes: [tokenNode] };
    const result = evaluateTokenReferenceRate([doc]);
    expect(result.target).toBe(TOKEN_REFERENCE_RATE_TARGET);
    expect(result.target).toBe(0.9);
    expect(result.totalDeclarations).toBe(5);
    expect(result.tokenReferenced).toBe(5);
    expect(result.literalDeclarations).toBe(0);
    expect(result.exceptions).toBe(0);
    expect(result.evaluatedDeclarations).toBe(5);
    expect(result.rate).toBe(1);
    expect(result.meetsTarget).toBe(true);
    expect(result.docs[0]!.issues).toEqual([]);
    expect(result.docs[0]!.declarations.every(item => item.tokenId && !item.exception)).toBe(true);
  });

  it('全量字面量：率 0%，逐条问题被记录（含颜色与圆角/间距）', () => {
    const result = evaluateTokenReferenceRate([{ id: 'doc-negative', name: '负向样本', nodes: [literalNode] }]);
    expect(result.totalDeclarations).toBe(5);
    expect(result.tokenReferenced).toBe(0);
    expect(result.literalDeclarations).toBe(5);
    expect(result.exceptions).toBe(0);
    expect(result.rate).toBe(0);
    expect(result.meetsTarget).toBe(false);
    const issues = result.docs[0]!.issues;
    expect(issues).toHaveLength(5);
    expect(issues.map(issue => issue.property).sort()).toEqual(['fill', 'radius', 'spacing', 'stroke', 'text']);
    expect(issues.find(issue => issue.property === 'fill')?.literal).toBe('#123456');
  });

  it('混合样本：token 引用 / 总声明 = 0.6，未达 0.9 目标', () => {
    const mixed: TokenReferenceDocument = {
      id: 'doc-mixed',
      nodes: [
        {
          id: 'm1',
          type: 'card',
          style: { fill: { type: 'solid', color: '#ffffff' }, color: '#111827' },
          tokenBindings: { fillTokenId: 'tok_bg_surface', textTokenId: 'tok_text_primary' }
        },
        {
          id: 'm2',
          type: 'rect',
          style: { fill: { type: 'solid', color: '#ff0000' } },
          tokenBindings: { radiusTokenId: 'tok_radius_sm' }
        },
        {
          id: 'm3',
          type: 'text',
          style: { color: '#000000' }
        }
      ]
    };
    const result = evaluateTokenReferenceRate([mixed]);
    // m1: 2 token; m2: 1 literal(fill) + 1 token(radius); m3: 1 literal(text)
    expect(result.tokenReferenced).toBe(3);
    expect(result.literalDeclarations).toBe(2);
    expect(result.evaluatedDeclarations).toBe(5);
    expect(result.rate).toBeCloseTo(0.6, 6);
    expect(result.meetsTarget).toBe(false);
    expect(result.docs[0]!.issues.map(issue => issue.nodeId)).toEqual(['m2', 'm3']);
  });

  it('例外标记：props.tokenException 与 meta.tokenExceptions（按节点 / 按属性）从分母剔除', () => {
    const doc: TokenReferenceDocument = {
      id: 'doc-exceptions',
      meta: {
        tokenExceptions: [{ nodeId: 'e3', property: 'stroke', reason: '用户指定描边保持品牌灰' }, 'e4']
      },
      nodes: [
        {
          id: 'e1',
          type: 'card',
          tokenBindings: { fillTokenId: 'tok_bg_surface', textTokenId: 'tok_text_primary' }
        },
        {
          id: 'e2',
          type: 'rect',
          style: { fill: { type: 'solid', color: '#f24822' } },
          tokenBindings: { textTokenId: 'tok_text_primary' },
          props: {
            tokenException: true,
            tokenExceptionReason: '用户明确要求写死品牌红 #f24822'
          }
        },
        {
          id: 'e3',
          type: 'rect',
          style: { stroke: { color: '#9ca3af', width: 1 }, color: '#111827' },
          tokenBindings: { textTokenId: 'tok_text_primary' }
        },
        {
          id: 'e4',
          type: 'rect',
          style: { fill: { type: 'solid', color: '#eeeeee' } },
          props: { radius: 4 }
        }
      ]
    };
    const result = evaluateTokenReferenceRate([doc]);
    // e1: 2 token; e2: 1 exception(fill) + 1 token(text) ; e3: 1 exception(stroke) + 1 token(text) ; e4: 2 exceptions(fill,radius)
    expect(result.tokenReferenced).toBe(4);
    expect(result.exceptions).toBe(4);
    expect(result.literalDeclarations).toBe(0);
    expect(result.totalDeclarations).toBe(8);
    expect(result.evaluatedDeclarations).toBe(4);
    expect(result.rate).toBe(1);
    expect(result.meetsTarget).toBe(true);
    const declarations = result.docs[0]!.declarations;
    const fillException = declarations.find(item => item.nodeId === 'e2' && item.property === 'fill')!;
    expect(fillException.exception).toBe(true);
    expect(fillException.reason).toBe('用户明确要求写死品牌红 #f24822');
    const strokeException = declarations.find(item => item.nodeId === 'e3' && item.property === 'stroke')!;
    expect(strokeException.exception).toBe(true);
    expect(strokeException.reason).toBe('用户指定描边保持品牌灰');
    expect(declarations.filter(item => item.nodeId === 'e4' && item.exception)).toHaveLength(2);
  });

  it('按属性限定的例外不会豁免同节点其他字面量；meta.tokenException 整份文档豁免', () => {
    const partial: TokenReferenceDocument = {
      id: 'partial',
      meta: { tokenExceptions: { p1: ['fill'] } },
      nodes: [
        {
          id: 'p1',
          type: 'rect',
          style: { fill: { type: 'solid', color: '#abcdef' }, stroke: { color: '#000000', width: 1 } },
          tokenBindings: { textTokenId: 'tok_text_primary' }
        }
      ]
    };
    const partialResult = evaluateTokenReferenceRate([partial]);
    expect(partialResult.tokenReferenced).toBe(1);
    expect(partialResult.exceptions).toBe(1);
    expect(partialResult.literalDeclarations).toBe(1);
    expect(partialResult.evaluatedDeclarations).toBe(2);
    expect(partialResult.rate).toBe(0.5);
    expect(partialResult.docs[0]!.issues[0]).toMatchObject({ nodeId: 'p1', property: 'stroke', literal: '#000000' });

    const wholeDoc: TokenReferenceDocument = {
      id: 'whole-doc',
      meta: { tokenException: true },
      nodes: [literalNode]
    };
    const wholeResult = evaluateTokenReferenceRate([wholeDoc]);
    expect(wholeResult.exceptions).toBe(5);
    expect(wholeResult.evaluatedDeclarations).toBe(0);
    expect(wholeResult.rate).toBe(1);
    expect(wholeResult.meetsTarget).toBe(true);
  });

  it('节点 props.tokenExceptionProperties 可限定豁免属性；嵌套 children 递归统计', () => {
    const doc: TokenReferenceDocument = {
      nodes: [
        {
          id: 'parent',
          type: 'frame',
          props: {
            tokenException: true,
            tokenExceptionProperties: ['fill'],
            tokenExceptionReason: '用户指定背景色'
          },
          style: { fill: { type: 'solid', color: '#010203' }, color: '#040506' },
          children: [
            {
              id: 'child',
              type: 'text',
              style: { color: '#070809' },
              tokenBindings: { textTokenId: 'tok_text_primary' }
            }
          ]
        }
      ]
    };
    const result = evaluateTokenReferenceRate([doc]);
    expect(result.tokenReferenced).toBe(1);
    expect(result.exceptions).toBe(1);
    expect(result.literalDeclarations).toBe(1);
    expect(result.docs[0]!.issues[0]).toMatchObject({ nodeId: 'parent', property: 'text', literal: '#040506' });
    expect(result.docs[0]!.declarations.some(item => item.nodeId === 'child')).toBe(true);
  });

  it('无声明文档/空列表按 100% 处理；node.radius=0 不计声明，node.radius>0 计字面声明', () => {
    const empty = evaluateTokenReferenceRate([{ id: 'empty', nodes: [] }]);
    expect(empty.totalDeclarations).toBe(0);
    expect(empty.rate).toBe(1);
    expect(empty.meetsTarget).toBe(true);
    expect(evaluateTokenReferenceRate([]).rate).toBe(1);

    const zeroRadius = evaluateTokenReferenceRate([
      { nodes: [{ id: 'z', type: 'rect', style: {}, radius: 0, props: {} }] }
    ]);
    expect(zeroRadius.totalDeclarations).toBe(0);

    const radiusLiteral = evaluateTokenReferenceRate([
      { nodes: [{ id: 'r', type: 'rect', style: {}, radius: 8, props: {} }] }
    ]);
    expect(radiusLiteral.literalDeclarations).toBe(1);
    expect(radiusLiteral.docs[0]!.issues[0]).toMatchObject({ property: 'radius', literal: 8 });
  });

  it('多文档聚合按声明总数加权，不按文档平均', () => {
    const positive: TokenReferenceDocument = { id: 'pos', nodes: [tokenNode] };
    const negativeSmall: TokenReferenceDocument = {
      id: 'neg',
      nodes: [{ id: 'n', type: 'rect', style: { fill: { type: 'solid', color: '#000000' } }, props: {} }]
    };
    const result = evaluateTokenReferenceRate([positive, negativeSmall]);
    expect(result.docs).toHaveLength(2);
    expect(result.tokenReferenced).toBe(5);
    expect(result.literalDeclarations).toBe(1);
    expect(result.evaluatedDeclarations).toBe(6);
    expect(result.rate).toBeCloseTo(5 / 6, 6);
    expect(result.meetsTarget).toBe(false);
  });
});
