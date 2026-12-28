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

  it('接受已注册的 ComponentType 规范名，且未知类型仍被拒绝', () => {
    const ok = validateAiGenerationResult(
      {
        taskType: 'UI_GENERATION',
        uiMode: 'PAGE',
        nodes: [
          {
            id: 'p',
            type: 'pageHeader',
            parentId: null,
            name: '页头',
            left: 0,
            top: 0,
            width: 320,
            height: 64,
            rotate: 0,
            style: {},
            props: { title: '标题' }
          },
          {
            id: 'g',
            type: 'pagination',
            parentId: 'p',
            name: '分页',
            left: 16,
            top: 72,
            width: 240,
            height: 32,
            rotate: 0,
            style: {},
            props: {}
          },
          {
            id: 'c',
            type: 'chart',
            parentId: null,
            name: '图表',
            left: 0,
            top: 120,
            width: 320,
            height: 200,
            rotate: 0,
            style: {},
            props: {}
          }
        ]
      },
      'UI_GENERATION'
    );
    expect(ok.nodes.map(node => node.type)).toEqual(['pageHeader', 'pagination', 'chart']);

    expect(() =>
      validateAiGenerationResult(
        {
          taskType: 'UI_GENERATION',
          uiMode: 'PAGE',
          nodes: [
            {
              id: 'bad',
              type: 'notARealComponent',
              parentId: null,
              name: '未知',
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
        copyCandidates: [{ text: '立即开始', rationale: '行动导向' }, { text: '马上体验' }]
      },
      'COPYWRITING'
    );
    expect(ok.copyCandidates).toHaveLength(2);
    expect(ok.nodes).toHaveLength(0);

    expect(() => validateAiGenerationResult({ taskType: 'COPYWRITING', copyCandidates: [] }, 'COPYWRITING')).toThrow(
      /不能为空/
    );
  });

  it('映射节点兼容 Catalog 规范小写类型（chart / pageHeader / menu / qrcode）并补齐默认值与样式', () => {
    const mapped = mapAiNodesToComponents([
      {
        id: 'p',
        type: 'pageHeader',
        parentId: null,
        name: '页头',
        left: 0,
        top: 0,
        width: 320,
        height: 64,
        rotate: 0,
        style: {},
        props: { title: '自定义标题' }
      },
      {
        id: 'c',
        type: 'chart',
        parentId: 'p',
        name: '图表',
        left: 0,
        top: 72,
        width: 480,
        height: 240,
        rotate: 0,
        style: {},
        props: { chartType: 'bar' }
      },
      {
        id: 'm',
        type: 'menu',
        parentId: null,
        name: '菜单',
        left: 400,
        top: 0,
        width: 200,
        height: 200,
        rotate: 0,
        style: { color: '#2563eb' },
        props: {}
      },
      {
        id: 'q',
        type: 'qrcode',
        parentId: null,
        name: '二维码',
        left: 0,
        top: 340,
        width: 128,
        height: 128,
        rotate: 0,
        style: {},
        props: { value: 'https://oa.example.com', size: 144 }
      }
    ]);
    expect(mapped.map(node => node.type)).toEqual(['pageHeader', 'chart', 'menu', 'qrcode']);
    expect(mapped[1].parentId).toBe(mapped[0].id);

    // B1 默认 props 补齐 + AI props 覆盖
    expect(mapped[0].props).toMatchObject({ title: '自定义标题', subtitle: '这里是页面副标题或说明文字' });
    expect(mapped[0].style).toMatchObject({ color: '#111827', fontSize: 14 });

    // chart 按 chartType 生成默认数据并保留 AI 覆盖（默认 title 取 CHART_TYPE_LABELS[chartType]）
    expect(mapped[1].props).toMatchObject({ chartType: 'bar', title: '柱状图' });
    expect(Array.isArray(mapped[1].props.categories) || Array.isArray(mapped[1].props.data)).toBe(true);
    expect(mapped[1].style).toMatchObject({ color: '#111827', fontSize: 14 });
    expect(mapped[1].style?.fill).toMatchObject({ type: 'solid', color: '#ffffff' });

    // B2 默认 props 补齐 + AI style 覆盖默认样式
    expect(mapped[2].props).toMatchObject({
      items: ['工作台', '项目管理', '系统设置'],
      value: 'menu-1',
      mode: 'vertical'
    });
    expect(mapped[2].style).toMatchObject({ color: '#2563eb', fontSize: 14 });

    expect(mapped[3].props).toMatchObject({ value: 'https://oa.example.com', size: 144, type: 'svg' });

    // validate 结果可直接交给 mapAiNodesToComponents（混合大写旧类型 + 小写 Catalog 类型）
    const validated = validateAiGenerationResult(
      {
        taskType: 'UI_GENERATION',
        uiMode: 'PAGE',
        nodes: [
          {
            id: 'root',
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
            id: 'ph',
            type: 'pageHeader',
            parentId: 'root',
            name: '页头',
            left: 0,
            top: 0,
            width: 320,
            height: 64,
            rotate: 0,
            style: {},
            props: {}
          }
        ]
      },
      'UI_GENERATION'
    );
    const mappedValidated = mapAiNodesToComponents(validated.nodes);
    expect(mappedValidated.map(node => node.type)).toEqual(['frame', 'pageHeader']);
  });

  it('Catalog 小写类型（alert / pagination / popselect 及全部 B2 13 类）与旧大写协议名可混合校验并映射', () => {
    const lowerTypes = [
      'chart',
      'alert',
      'pagination',
      'popselect',
      'scrollbar',
      'ellipsis',
      'qrcode',
      'watermark',
      'anchor',
      'backTop',
      'floatButton',
      'affix',
      'mention',
      'inputOtp',
      'menu',
      'carousel'
    ];
    const nodes = [
      ...lowerTypes.map((type, index) => ({
        id: `n${index}`,
        type,
        parentId: null,
        name: type,
        left: index * 10,
        top: 0,
        width: 200 + index,
        height: 80,
        rotate: 0,
        style: {},
        props: type === 'popselect' ? { triggerText: '状态' } : {}
      })),
      {
        id: 'legacyText',
        type: 'TEXT',
        parentId: null,
        name: '旧文本',
        left: 0,
        top: 400,
        width: 160,
        height: 24,
        rotate: 0,
        style: {},
        props: { text: '旧协议' }
      },
      {
        id: 'legacyCard',
        type: 'CARD',
        parentId: null,
        name: '旧卡片',
        left: 0,
        top: 440,
        width: 240,
        height: 120,
        rotate: 0,
        style: {},
        props: {}
      }
    ];
    const validated = validateAiGenerationResult({ taskType: 'UI_GENERATION', uiMode: 'PAGE', nodes }, 'UI_GENERATION');
    const mapped = mapAiNodesToComponents(validated.nodes);
    expect(mapped.map(node => node.type)).toEqual([...lowerTypes, 'text', 'card']);

    const byType = new Map(mapped.map(node => [node.type, node]));
    expect(byType.get('alert')!.props).toMatchObject({ type: 'info', title: '提示' });
    expect(byType.get('pagination')!.props).toMatchObject({ page: 1, pageCount: 5, size: 'medium' });
    expect(byType.get('popselect')!.props).toMatchObject({ triggerText: '状态', placement: 'bottom', disabled: false });
    expect(byType.get('chart')!.props).toMatchObject({ chartType: 'line' });
    expect(Array.isArray(byType.get('chart')!.props.data) || Array.isArray(byType.get('chart')!.props.categories)).toBe(
      true
    );
    expect(byType.get('qrcode')!.props).toMatchObject({ type: 'svg', errorCorrectionLevel: 'M' });
    for (const type of [
      'scrollbar',
      'ellipsis',
      'watermark',
      'anchor',
      'backTop',
      'floatButton',
      'affix',
      'mention',
      'inputOtp',
      'menu',
      'carousel'
    ] as const) {
      expect(Object.keys(byType.get(type)!.props).length, `${type} 未补齐默认 props`).toBeGreaterThan(0);
      expect(byType.get(type)!.type).toBe(type);
    }
    expect(byType.get('text')!.props).toEqual({ text: '旧协议' });
    expect(byType.get('card')!.type).toBe('card');

    // 未知类型仍被 validate 拒绝
    expect(() =>
      validateAiGenerationResult(
        {
          taskType: 'UI_GENERATION',
          uiMode: 'PAGE',
          nodes: [
            {
              id: 'x',
              type: 'unknownWidget',
              parentId: null,
              name: '未知',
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

  it('映射节点对未知类型保持拒绝（抛非法节点类型）', () => {
    expect(() =>
      mapAiNodesToComponents([
        {
          id: 'x',
          type: 'notARealComponent' as never,
          parentId: null,
          name: '坏',
          left: 0,
          top: 0,
          width: 10,
          height: 10,
          rotate: 0,
          style: {},
          props: {}
        }
      ])
    ).toThrow(/非法节点类型/);
  });
});
