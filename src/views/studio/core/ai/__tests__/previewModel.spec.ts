/**
 * STUDIO-FE-04：沙箱预览视图模型单测。
 * 覆盖 PAGE_PATCH replace/patch、NEW_PAGE/NEW_PROJECT 多页、streaming section 预览、
 * diff/preview.changes 高亮、删除幽灵、不利逐块应用的原因说明与 readPreviewUpsertNodes。
 * 20261228-chenweihua STUDIO-FE-04
 */
import { describe, expect, it } from 'vitest';
import { buildPreviewModel, readPreviewUpsertNodes } from '../previewModel';
import type { GenerationDiffPayload, GenerationDraftPayload } from '../generationTypes';

function node(id: string, type: string, name: string, text?: string) {
  return {
    id,
    type,
    name,
    left: 10,
    top: 20,
    width: 100,
    height: 32,
    props: text ? { text } : {}
  };
}

const existingNodes = [node('n1', 'text', '标题一', '旧标题'), node('n2', 'button', '按钮', '提交')];

describe('STUDIO-FE-04 沙箱预览模型', () => {
  it('PAGE_PATCH replace：以 upserts 为页面节点，旧节点不在新集合内成为删除幽灵', () => {
    const diff: GenerationDiffPayload = {
      added: ['n3'],
      updated: ['n1'],
      removed: ['n2'],
      summary: { added: 1, updated: 1, removed: 1, nodeCount: 2, existingNodeCount: 2, mode: 'replace' }
    };
    const draft: GenerationDraftPayload = {
      draftId: 1,
      targetType: 'PAGE_PATCH',
      baseRevision: 3,
      preview: {
        pageId: 'p1',
        projectId: 'proj1',
        mode: 'replace',
        upserts: [node('n1', 'text', '标题一', '新标题'), node('n3', 'card', '卡片')],
        deletes: [],
        changes: []
      }
    };
    const model = buildPreviewModel({
      draft,
      sectionNodes: [],
      diff,
      existingNodes,
      existingPageId: 'p1',
      existingPageName: '登录页'
    });
    expect(model.source).toBe('draft');
    expect(model.hasContent).toBe(true);
    expect(model.pages).toHaveLength(1);
    const page = model.pages[0];
    expect(page.key).toBe('p1');
    expect(page.name).toBe('登录页');
    expect(page.nodes.map(item => item.id)).toEqual(['n1', 'n3']);
    expect(page.nodes.find(item => item.id === 'n1')?.diffState).toBe('updated');
    expect(page.nodes.find(item => item.id === 'n3')?.diffState).toBe('added');
    expect(page.nodes.find(item => item.id === 'n1')?.text).toBe('新标题');
    expect(page.removed.map(item => item.id)).toEqual(['n2']);
    expect(page.removed[0].diffState).toBe('removed');
    expect(model.partialSupported).toBe(true);
    expect(model.partialReason).toBe('');
    expect(model.blocks.map(block => block.id)).toEqual(['n1', 'n3']);
  });

  it('PAGE_PATCH patch：在当前只读节点上按 id 合并 upserts 并剔除 deletes', () => {
    const draft: GenerationDraftPayload = {
      draftId: 2,
      targetType: 'PAGE_PATCH',
      baseRevision: 3,
      preview: {
        pageId: 'p1',
        mode: 'patch',
        upserts: [node('n1', 'text', '标题一', '补丁标题')],
        deletes: ['n2'],
        changes: [{ nodeId: 'p1:n1', kind: 'updated' }],
        patches: [{ op: 'set', id: 'n1' }]
      }
    };
    const model = buildPreviewModel({
      draft,
      sectionNodes: [],
      diff: null,
      existingNodes,
      existingPageId: 'p1',
      existingPageName: '当前页'
    });
    const page = model.pages[0];
    expect(page.nodes.map(item => item.id)).toEqual(['n1']);
    expect(page.nodes[0].diffState).toBe('updated');
    expect(page.nodes[0].text).toBe('补丁标题');
    expect(page.removed.map(item => item.id)).toEqual(['n2']);
    expect(model.blocks.map(block => block.id)).toEqual(['n1']);
    expect(model.partialSupported).toBe(true);
  });

  it('PAGE_PATCH patch 新增节点追加在已有节点之后并标记 added', () => {
    const draft: GenerationDraftPayload = {
      draftId: 3,
      targetType: 'PAGE_PATCH',
      baseRevision: 3,
      preview: {
        pageId: 'p1',
        mode: 'patch',
        upserts: [node('n9', 'tag', '新标签', 'NEW')],
        deletes: [],
        changes: [{ nodeId: 'n9', kind: 'added' }]
      }
    };
    const model = buildPreviewModel({ draft, sectionNodes: [], diff: null, existingNodes, existingPageId: 'p1' });
    const page = model.pages[0];
    expect(page.nodes.map(item => item.id)).toEqual(['n1', 'n2', 'n9']);
    expect(page.nodes[2].diffState).toBe('added');
    expect(page.nodes[0].diffState).toBe('unchanged');
  });

  it('NEW_PROJECT 多页预览全部标记新增且不支持逐块应用', () => {
    const draft: GenerationDraftPayload = {
      draftId: 4,
      targetType: 'NEW_PROJECT',
      baseRevision: null,
      preview: {
        projectName: '客户管理',
        projectType: 'proto',
        pages: [
          { key: 'home', name: '首页', width: 1440, height: 900, nodes: [node('a1', 'text', '标题', '客户')] },
          {
            key: 'detail',
            name: '详情',
            width: 1440,
            height: 900,
            nodes: [node('b1', 'card', '卡片'), node('b2', 'button', '保存')]
          }
        ]
      }
    };
    const model = buildPreviewModel({ draft, sectionNodes: [], diff: null, existingNodes: [] });
    expect(model.source).toBe('draft');
    expect(model.hasContent).toBe(true);
    expect(model.pages.map(page => page.key)).toEqual(['home', 'detail']);
    expect(model.pages[0].nodes[0].diffState).toBe('added');
    expect(model.pages[1].nodes).toHaveLength(2);
    expect(model.blocks).toEqual([]);
    expect(model.partialSupported).toBe(false);
    expect(model.partialReason).toContain('不支持逐块应用');
  });

  it('NEW_PAGE 缺少 preview.pages 时回落 section 节点做只读预览', () => {
    const draft: GenerationDraftPayload = {
      draftId: 5,
      targetType: 'NEW_PAGE',
      baseRevision: null,
      preview: { targetType: 'NEW_PAGE', projectId: 'proj1' }
    };
    const model = buildPreviewModel({
      draft,
      sectionNodes: [node('s1', 'text', '区块文本'), node('s1', 'text', '重复忽略')],
      diff: {
        added: ['s1'],
        updated: [],
        removed: [],
        summary: { added: 1, updated: 0, removed: 0, nodeCount: 1, existingNodeCount: 0, mode: 'replace' }
      },
      existingNodes: []
    });
    expect(model.hasContent).toBe(true);
    expect(model.pages).toHaveLength(1);
    expect(model.pages[0].key).toBe('preview');
    expect(model.pages[0].nodes.map(item => item.id)).toEqual(['s1']);
    expect(model.pages[0].nodes[0].diffState).toBe('added');
    expect(model.partialSupported).toBe(false);
  });

  it('草稿未到达时用 section 节点流式预览（source=section）', () => {
    const model = buildPreviewModel({
      draft: null,
      sectionNodes: [node('s1', 'text', '流式标题', '实时'), node('s2', 'button', '按钮')],
      diff: {
        added: ['s1'],
        updated: [],
        removed: [],
        summary: { added: 1, updated: 0, removed: 0, nodeCount: 1, existingNodeCount: 0, mode: 'replace' }
      },
      existingNodes
    });
    expect(model.source).toBe('section');
    expect(model.hasContent).toBe(true);
    expect(model.pages[0].key).toBe('stream');
    expect(model.pages[0].nodes.map(item => item.id)).toEqual(['s1', 's2']);
    expect(model.pages[0].nodes[0].diffState).toBe('added');
    expect(model.pages[0].nodes[1].diffState).toBe('unchanged');
    expect(model.blocks).toEqual([]);
    expect(model.partialSupported).toBe(false);
    expect(model.partialReason).toContain('draft');
  });

  it('既无草稿也无 section 节点时返回空模型', () => {
    const model = buildPreviewModel({ draft: null, sectionNodes: [], diff: null, existingNodes });
    expect(model.hasContent).toBe(false);
    expect(model.source).toBe('none');
    expect(model.pages).toEqual([]);
    expect(model.blocks).toEqual([]);
    expect(model.partialSupported).toBe(false);
  });

  it('PAGE_PATCH replace 无 upserts 时回落 section 节点并给出可应用区块', () => {
    const draft: GenerationDraftPayload = {
      draftId: 6,
      targetType: 'PAGE_PATCH',
      baseRevision: 3,
      preview: { pageId: 'p1', mode: 'replace', upserts: [], deletes: [] }
    };
    const model = buildPreviewModel({
      draft,
      sectionNodes: [node('x1', 'text', '区块')],
      diff: null,
      existingNodes: []
    });
    expect(model.pages[0].nodes.map(item => item.id)).toEqual(['x1']);
    expect(model.blocks.map(block => block.id)).toEqual(['x1']);
    expect(model.partialSupported).toBe(true);
  });

  it('readPreviewUpsertNodes 过滤非法项并按 id 去重', () => {
    const nodes = readPreviewUpsertNodes({
      upserts: [node('a', 'text', 'A'), null, 'x', { type: 'no-id' }, node('a', 'text', 'A2'), node('b', 'card', 'B')]
    });
    expect(nodes.map(item => item.id)).toEqual(['a', 'b']);
    expect(readPreviewUpsertNodes(null)).toEqual([]);
  });
});
