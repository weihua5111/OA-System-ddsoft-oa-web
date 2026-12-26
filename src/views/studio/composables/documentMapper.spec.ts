/**
 * documentMapper 的单测
 *
 * 20260916-chenweihua
 * 这里守的是「后端记录 ↔ 前端文档模型」的字段对错 —— 契约转换错一个字段，
 * 症状往往是画布空白或保存永远冲突，很难从界面上定位，所以逐字段断言值得。
 * 另外必须守住：坏数据（JSON 损坏、字段缺失、nodes 不是数组）一律回落默认值，
 * 不允许把异常抛进组件层。
 */

import { describe, expect, it } from 'vitest';
import type { StudioPageRecord, StudioProjectRecord } from '../repository/types';
import type { StudioPage } from '../types';
import { SERIALIZE_WORKER_THRESHOLD } from '../core/constants';
import {
  applyPageRecordContent,
  createHealStats,
  pageStubFromMeta,
  parsePageContent,
  serializePage,
  serializePageAsync,
  toDocument,
  toPageContent
} from './documentMapper';

/** 造一个字段齐全的项目记录，默认值即后端新建项目后的典型形态 */
function makeProject(overrides: Partial<StudioProjectRecord> = {}): StudioProjectRecord {
  return {
    id: 'p1',
    projectName: '演示项目',
    projectType: 'design',
    description: null,
    canvasWidth: 1440,
    canvasHeight: 900,
    coverUrl: null,
    starred: '0',
    status: '0',
    revision: 3,
    // 列表接口随行带回的页数（20261002-chenweihua）
    pageCount: 0,
    createBy: '1',
    createTime: '2026-09-16T10:00:00Z',
    updateBy: '1',
    updateTime: '2026-09-16T11:00:00Z',
    ...overrides
  };
}

/** 造一个字段齐全的页面记录。content 默认为 null（列表接口不返回该字段） */
function makePageRecord(overrides: Partial<StudioPageRecord> = {}): StudioPageRecord {
  return {
    id: 'pg1',
    projectId: 'p1',
    pageName: '页面 1',
    sortOrder: 1,
    width: 1440,
    height: 900,
    background: null,
    content: null,
    revision: 5,
    deletedAt: null,
    createBy: '1',
    createTime: '2026-09-16T10:00:00Z',
    updateBy: '1',
    updateTime: '2026-09-16T11:00:00Z',
    ...overrides
  };
}

describe('toPageContent', () => {
  it('content 为 null / undefined 时给空页与默认视图', () => {
    for (const raw of [null, undefined]) {
      const content = toPageContent(raw);
      expect(content.nodes).toEqual([]);
      expect(content.comments).toEqual([]);
      expect(content.view).toEqual({ x: 0, y: 0, zoom: 1 });
      expect(content.background).toBeNull();
    }
  });

  it('合法 JSON 的四个字段原样保留', () => {
    const node = { id: 'rc_1', type: 'rect' };
    const raw = JSON.stringify({
      nodes: [node],
      comments: [{ id: 'cm_1' }],
      view: { x: 12, y: 34, zoom: 1.5 },
      background: { type: 'solid', color: '#ffffff' }
    });
    const content = toPageContent(raw);
    expect(content.nodes).toEqual([node]);
    expect(content.comments).toEqual([{ id: 'cm_1' }]);
    expect(content.view).toEqual({ x: 12, y: 34, zoom: 1.5 });
    expect(content.background).toEqual({ type: 'solid', color: '#ffffff' });
  });

  it('字段缺失逐项回落默认值，而不是整体作废', () => {
    const content = toPageContent(JSON.stringify({ nodes: [{ id: 'rc_1', type: 'rect' }] }));
    expect(content.nodes).toEqual([{ id: 'rc_1', type: 'rect' }]);
    expect(content.comments).toEqual([]);
    expect(content.view).toEqual({ x: 0, y: 0, zoom: 1 });
    expect(content.background).toBeNull();
  });

  it('坏 view 字段自愈为默认视口', () => {
    const healed = toPageContent(JSON.stringify({ nodes: [], view: { x: '坏', zoom: -1 } }));
    expect(healed.view).toEqual({ x: 0, y: 0, zoom: 1 });
  });

  it('nodes 不是数组（脏数据）时按空数组处理', () => {
    const content = toPageContent(JSON.stringify({ nodes: { id: 'rc_1' } }));
    expect(content.nodes).toEqual([]);
  });

  it('缺 type 的节点丢弃；JSON 损坏标 corrupt（T21-04）', () => {
    const parsed = parsePageContent(
      JSON.stringify({
        nodes: [{ id: 'ok', type: 'rect' }, { id: 'bad' }, null, { type: 'text' }]
      })
    );
    expect(parsed.content.nodes).toEqual([{ id: 'ok', type: 'rect' }]);
    expect(parsed.droppedNodes).toBe(3);
    expect(parsed.corrupt).toBe(false);

    const broken = parsePageContent('{not-json');
    expect(broken.corrupt).toBe(true);
    expect(broken.content.nodes).toEqual([]);
  });

  it('toDocument 把自愈统计写入 heal（T21-04）', () => {
    const heal = createHealStats();
    toDocument(makeProject(), {
      pageRecords: [
        makePageRecord({
          id: 'a',
          content: JSON.stringify({ nodes: [{ id: 'n1', type: 'rect' }, { id: 'x' }] })
        }),
        makePageRecord({ id: 'b', content: '{坏' })
      ],
      heal
    });
    expect(heal.droppedNodes).toBe(1);
    expect(heal.corruptPages).toBe(1);
  });

  it('JSON 损坏时给空页且不抛异常', () => {
    const content = toPageContent('{"nodes": [');
    expect(content.nodes).toEqual([]);
    expect(content.view).toEqual({ x: 0, y: 0, zoom: 1 });
  });

  it('workspaceBackground 有则保留，空串不挂字段', () => {
    const withColor = toPageContent(JSON.stringify({ nodes: [], workspaceBackground: ' #abcabc ' }));
    expect(withColor.workspaceBackground).toBe('#abcabc');
    const empty = toPageContent(JSON.stringify({ nodes: [], workspaceBackground: '  ' }));
    expect(empty.workspaceBackground).toBeUndefined();
  });
});

describe('toDocument', () => {
  it('列表壳无 content → contentReady=false 页壳（D19.14）', () => {
    const meta = makePageRecord({ id: 'pg-shell', pageName: '壳页', content: undefined });
    const doc = toDocument(makeProject(), { pageRecords: [meta] });
    expect(doc.pages[0].contentReady).toBe(false);
    expect(doc.pages[0].components).toEqual([]);
    expect(doc.pages[0].name).toBe('壳页');
  });

  it('pageStubFromMeta + applyPageRecordContent 水合后 contentReady=true', () => {
    const stub = pageStubFromMeta(makePageRecord({ id: 'pg1', pageName: 'A', content: undefined }));
    expect(stub.contentReady).toBe(false);
    const detail = makePageRecord({
      id: 'pg1',
      pageName: 'A-详情',
      content: JSON.stringify({
        nodes: [
          {
            id: 'n1',
            type: 'rect',
            left: 0,
            top: 0,
            width: 10,
            height: 10,
            rotate: 0,
            zIndex: 0,
            locked: false,
            hidden: false,
            opacity: 1
          }
        ],
        comments: [],
        view: { x: 1, y: 2, zoom: 1 },
        background: null
      })
    });
    applyPageRecordContent(stub, detail);
    expect(stub.contentReady).toBe(true);
    expect(stub.name).toBe('A-详情');
    expect(stub.components).toHaveLength(1);
    expect(stub.view).toEqual({ x: 1, y: 2, zoom: 1 });
  });

  it('项目与页面字段逐项映射正确', () => {
    const page = makePageRecord({
      id: 'pg9',
      pageName: '第二页',
      content: JSON.stringify({ nodes: [], comments: [], view: { x: 5, y: 6, zoom: 2 }, background: null })
    });
    const doc = toDocument(makeProject({ id: 'p7', projectName: '项目甲' }), { pageRecords: [page] });

    expect(doc.id).toBe('p7');
    expect(doc.name).toBe('项目甲');
    expect(doc.width).toBe(1440);
    expect(doc.height).toBe(900);
    expect(doc.pages).toHaveLength(1);
    expect(doc.pages[0]).toMatchObject({ id: 'pg9', name: '第二页', view: { x: 5, y: 6, zoom: 2 } });
    expect(doc.currentPageId).toBe('pg9');
    expect(doc.canvases).toHaveLength(1);
    expect(doc.currentCanvasId).toBe(doc.canvases[0].id);
    expect(doc.pages[0].canvasId).toBe(doc.canvases[0].id);
  });

  it('libraryJson 灌回项目级与画布级非画布底色', () => {
    const page = makePageRecord({
      id: 'pg1',
      canvasId: 'cv1',
      content: JSON.stringify({ nodes: [], workspaceBackground: '#page' })
    });
    const canvases = [
      {
        id: 'cv1',
        projectId: 'p1',
        canvasName: '画布',
        sortOrder: 0,
        folderId: null,
        width: 1280,
        height: 720,
        background: null,
        deletedAt: null,
        revision: 1,
        createBy: '1',
        createTime: '2026-09-18T10:00:00Z',
        updateBy: '1',
        updateTime: '2026-09-18T10:00:00Z'
      }
    ];
    const doc = toDocument(
      makeProject({
        libraryJson: JSON.stringify({
          defs: [],
          sets: [],
          tokens: [],
          workspaceBackground: '#project',
          canvasWorkspaceBackground: { cv1: '#canvas' }
        })
      }),
      { pageRecords: [page], canvasRecords: canvases }
    );
    expect(doc.workspaceBackground).toBe('#project');
    expect(doc.canvases[0].workspaceBackground).toBe('#canvas');
    expect(doc.pages[0].workspaceBackground).toBe('#page');
  });

  it('传入画布记录时按 canvasId 挂页，不另造本地 id', () => {
    const canvases = [
      {
        id: 'cv1',
        projectId: 'p1',
        canvasName: '首页画布',
        sortOrder: 0,
        folderId: null,
        width: 1280,
        height: 720,
        background: null,
        deletedAt: null,
        revision: 2,
        createBy: '1',
        createTime: '2026-09-18T10:00:00Z',
        updateBy: '1',
        updateTime: '2026-09-18T10:00:00Z'
      }
    ];
    const page = makePageRecord({
      id: 'pg9',
      canvasId: 'cv1',
      pageName: '第二页',
      content: JSON.stringify({ nodes: [], comments: [], view: { x: 0, y: 0, zoom: 1 }, background: null })
    });
    const doc = toDocument(makeProject({ id: 'p7' }), { pageRecords: [page], canvasRecords: canvases });
    expect(doc.canvases).toHaveLength(1);
    expect(doc.canvases[0].id).toBe('cv1');
    expect(doc.canvases[0].name).toBe('首页画布');
    expect(doc.canvases[0].width).toBe(1280);
    expect(doc.width).toBe(1280);
    expect(doc.height).toBe(720);
    expect(doc.currentCanvasId).toBe('cv1');
    expect(doc.pages[0].canvasId).toBe('cv1');
  });

  it('页指向未加载画布（如回收站）时不并入活跃画布', () => {
    const canvases = [
      {
        id: 'cv-live',
        projectId: 'p1',
        canvasName: '活跃',
        sortOrder: 0,
        folderId: null,
        width: 1440,
        height: 900,
        background: null,
        deletedAt: null,
        revision: 0,
        createBy: '1',
        createTime: '2026-09-18T10:00:00Z',
        updateBy: '1',
        updateTime: '2026-09-18T10:00:00Z'
      }
    ];
    const livePage = makePageRecord({ id: 'pg-live', canvasId: 'cv-live', pageName: '活页' });
    const trashPage = makePageRecord({ id: 'pg-trash', canvasId: 'cv-trash', pageName: '回收站页' });
    const doc = toDocument(makeProject({ id: 'p1' }), { pageRecords: [livePage, trashPage], canvasRecords: canvases });
    expect(doc.pages.map(p => p.id)).toEqual(['pg-live']);
    expect(doc.canvases[0].pages.map(p => p.id)).toEqual(['pg-live']);
  });

  it('projectType 为 proto 时落到 design 模式（原型是设计下的页签，不是独立模式）', () => {
    expect(toDocument(makeProject({ projectType: 'proto' }), { pageRecords: [] }).mode).toBe('design');
    expect(toDocument(makeProject({ projectType: 'design' }), { pageRecords: [] }).mode).toBe('design');
    expect(toDocument(makeProject({ projectType: 'whiteboard' }), { pageRecords: [] }).mode).toBe('whiteboard');
  });

  it('starred 字符 0/1 转成布尔', () => {
    expect(toDocument(makeProject({ starred: '1' }), { pageRecords: [] }).starred).toBe(true);
    expect(toDocument(makeProject({ starred: '0' }), { pageRecords: [] }).starred).toBe(false);
  });

  it('统计数与缩略图、归属字段按记录计算', () => {
    const pages = [
      makePageRecord({
        id: 'a',
        content: JSON.stringify({
          nodes: [
            { id: '1', type: 'rect' },
            { id: '2', type: 'rect' },
            { id: '3', type: 'rect' }
          ],
          comments: [],
          view: { x: 0, y: 0, zoom: 1 },
          background: null
        })
      }),
      makePageRecord({
        id: 'b',
        content: JSON.stringify({
          nodes: [{ id: '4', type: 'text' }],
          comments: [],
          view: { x: 0, y: 0, zoom: 1 },
          background: null
        })
      })
    ];
    const doc = toDocument(makeProject({ coverUrl: 'https://cdn/a.png', createBy: '42' }), { pageRecords: pages });
    expect(doc.pageCount).toBe(2);
    expect(doc.componentCount).toBe(4);
    expect(doc.thumbnail).toBe('https://cdn/a.png');
    expect(doc.ownerId).toBe('42');
  });

  it('后端没有的字段给显式兜底值（docNo、项目级背景）', () => {
    const doc = toDocument(makeProject(), { pageRecords: [] });
    expect(doc.docNo).toBe('');
    expect(doc.background).toEqual({ type: 'none' });
  });

  it('页面为空时 currentPageId 为空串，由 store.load() 兜底补页', () => {
    const doc = toDocument(makeProject(), { pageRecords: [] });
    expect(doc.pages).toHaveLength(0);
    expect(doc.currentPageId).toBe('');
  });

  it('时间字符串转毫秒；后端「空格分隔」格式与 ISO 均可解析，垃圾值给 0', () => {
    // 后端实际下发的是 "YYYY-MM-DD HH:mm:ss"，这里锁住「V8 能解析」这一前提
    const normal = toDocument(makeProject({ createTime: '2026-09-16 10:00:00' }), { pageRecords: [] });
    expect(normal.createdAt).toBe(Date.parse('2026-09-16 10:00:00'));

    const iso = toDocument(makeProject({ createTime: '2026-09-16T10:00:00Z' }), { pageRecords: [] });
    expect(iso.createdAt).toBe(Date.parse('2026-09-16T10:00:00Z'));

    const broken = toDocument(makeProject({ createTime: '不是时间' }), { pageRecords: [] });
    expect(broken.createdAt).toBe(0);
  });
});

describe('serializePage', () => {
  it('序列化结果包含节点并能还原回同一份页面数据', () => {
    const page: StudioPage = {
      id: 'pg1',
      canvasId: 'cv1',
      name: '页面 1',
      components: [{ id: 'rc_1', type: 'rect' } as never],
      comments: [],
      view: { x: 1, y: 2, zoom: 1 },
      background: null
    };
    const json = serializePage(page);
    const parsed = JSON.parse(json);
    expect(parsed.nodes).toHaveLength(1);
    expect(parsed.nodes[0].id).toBe('rc_1');
    expect(parsed.view).toEqual({ x: 1, y: 2, zoom: 1 });
    // 旧页无事件字段：不回写空数组
    expect(parsed).not.toHaveProperty('events');
    expect(parsed).not.toHaveProperty('variables');
  });

  it('workspaceBackground 有才落库', () => {
    const page: StudioPage = {
      id: 'pg1',
      canvasId: 'cv1',
      name: '页面 1',
      components: [],
      comments: [],
      view: { x: 0, y: 0, zoom: 1 },
      background: null,
      workspaceBackground: '#112233'
    };
    expect(JSON.parse(serializePage(page)).workspaceBackground).toBe('#112233');
    delete page.workspaceBackground;
    expect(JSON.parse(serializePage(page))).not.toHaveProperty('workspaceBackground');
  });

  it('omitRuntimeEvents 时去掉页级与节点 events/variables（E10 独立表）', () => {
    const page: StudioPage = {
      id: 'pg1',
      canvasId: 'cv1',
      name: '页面 1',
      components: [
        {
          id: 'n1',
          type: 'rect',
          events: [{ id: 'ev1', trigger: 'click', actions: [] }]
        } as never
      ],
      comments: [],
      view: { x: 0, y: 0, zoom: 1 },
      background: null,
      events: [{ id: 'ev0', trigger: 'pageLoad', actions: [] }],
      variables: [{ id: 'v1', name: 'a', type: 'text', scope: 'page', defaultValue: '' }]
    };
    const json = serializePage(page, { omitRuntimeEvents: true });
    const parsed = JSON.parse(json);
    expect(parsed).not.toHaveProperty('events');
    expect(parsed).not.toHaveProperty('variables');
    expect(parsed.nodes[0]).not.toHaveProperty('events');
    // 内存对象仍保留
    expect(page.events).toHaveLength(1);
    expect(page.components[0].events).toHaveLength(1);
  });

  it('页面事件/变量有则往返保留（文档 34 T2）', () => {
    const events = [
      {
        id: 'ev1',
        trigger: 'pageLoad' as const,
        actions: [{ type: 'navigate' as const, targetId: 'pg2' }]
      }
    ];
    const variables = [
      {
        id: 'v1',
        name: 'cnt',
        type: 'number' as const,
        scope: 'page' as const,
        defaultValue: 0
      }
    ];
    const page: StudioPage = {
      id: 'pg1',
      canvasId: 'cv1',
      name: '页面 1',
      components: [],
      comments: [],
      view: { x: 0, y: 0, zoom: 1 },
      background: null,
      events,
      variables
    };
    const json = serializePage(page);
    const content = toPageContent(json);
    expect(content.events).toEqual(events);
    expect(content.variables).toEqual(variables);

    const doc = toDocument(makeProject(), { pageRecords: [makePageRecord({ content: json, canvasId: 'cv1' })] });
    expect(doc.pages[0].events).toEqual(events);
    expect(doc.pages[0].variables).toEqual(variables);
  });

  it('超过单页内容上限时抛出带页名的错误', () => {
    const filler = '_'.repeat(1_400_001);
    const page: StudioPage = {
      id: 'pg1',
      canvasId: 'cv1',
      name: '大页面',
      components: [{ id: 'rc_1', type: 'rect', props: { filler } } as never],
      comments: [],
      view: { x: 0, y: 0, zoom: 1 },
      background: null
    };
    expect(() => serializePage(page)).toThrow(/大页面/);
  });

  it('serializePageAsync 小页与同步结果一致', async () => {
    const page: StudioPage = {
      id: 'pg1',
      canvasId: 'cv1',
      name: '页面 1',
      components: [{ id: 'rc_1', type: 'rect' } as never],
      comments: [],
      view: { x: 1, y: 2, zoom: 1 },
      background: null
    };
    await expect(serializePageAsync(page)).resolves.toBe(serializePage(page));
  });

  /**
   * 锁住 20261007 的取舍：组件数超过 SERIALIZE_WORKER_THRESHOLD 也不走 Worker。
   * 谁再把 off-thread stringify 加回来，这条会立刻红 —— 依据见方案文档 §7.8 三。
   */
  it('serializePageAsync 大页同样走主线程，与同步结果逐字一致', async () => {
    const page: StudioPage = {
      id: 'pg1',
      canvasId: 'cv1',
      name: '页面 1',
      components: Array.from({ length: 600 }, (_, index) => ({ id: `rc_${index}`, type: 'rect' }) as never),
      comments: [],
      view: { x: 1, y: 2, zoom: 1 },
      background: null
    };
    expect(page.components.length).toBeGreaterThan(SERIALIZE_WORKER_THRESHOLD);
    await expect(serializePageAsync(page)).resolves.toBe(serializePage(page));
  });
});
