/**
 * M11 插件：清单 / 限流 / 权限 / 会话 commit。不碰 iframe。
 * 20260919-chenweihua
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createPage, useDocumentStore, useHistoryStore, useSelectionStore } from '../../stores';
import type { ComponentSchema, StudioDocument, StudioPage } from '../../types';
import { createPluginApi } from './bridge';
import { parseManifest, payloadTooLarge } from './protocol';
import { type PluginApi, PluginSession } from './session';
import { buildPluginSrcdoc, stripPluginScripts } from './srcdoc';

function makeNode(id: string, name = '图层'): ComponentSchema {
  return {
    id,
    type: 'rect',
    left: 10,
    top: 20,
    width: 40,
    height: 24,
    rotate: 0,
    name,
    zIndex: 1,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: { fill: { type: 'solid', color: '#ff0000' } },
    radius: 0,
    opacity: 1,
    props: {}
  };
}

function makeDocument(pages: StudioPage[], currentPageId: string): StudioDocument {
  return {
    id: '100',
    docNo: 'ST202609190001',
    name: '测试文档',
    mode: 'design',
    width: 1440,
    height: 900,
    background: { type: 'solid', color: '#ffffff' },
    canvases: [],
    folders: [],
    componentDefs: [],
    componentSets: [],
    tokenCollections: [],
    currentCanvasId: '',
    pages,
    currentPageId,
    thumbnail: '',
    starred: false,
    ownerId: null,
    pageCount: pages.length,
    componentCount: 0,
    createdAt: 0,
    updatedAt: 0
  };
}

function stubApi(overrides: Partial<PluginApi> = {}): PluginApi {
  return {
    getSelection: () => [],
    getNodeById: () => null,
    getPageNodes: () => [],
    getDocumentMeta: () => ({ id: '', name: '', width: 0, height: 0, pageId: '' }),
    createNode: () => 'n1',
    updateNode: () => undefined,
    deleteNode: () => undefined,
    setSelection: () => undefined,
    notify: () => undefined,
    commit: () => undefined,
    ...overrides
  };
}

describe('plugin/protocol', () => {
  it('拒绝路径穿越与网络权限', () => {
    expect(
      parseManifest({
        id: 'com.studio.demo',
        name: '演示',
        version: '1.0.0',
        apiVersion: '1',
        main: '../evil.js',
        permissions: ['read'],
        network: []
      }).ok
    ).toBe(false);
    expect(
      parseManifest({
        id: 'com.studio.demo',
        name: '演示',
        version: '1.0.0',
        apiVersion: '1',
        main: 'main.js',
        permissions: ['read'],
        network: ['https://evil.test']
      }).ok
    ).toBe(false);
  });

  it('拒绝错误的 apiVersion', () => {
    const parsed = parseManifest({
      id: 'com.studio.demo',
      name: '演示',
      version: '1.0.0',
      apiVersion: '2',
      main: 'main.js',
      permissions: ['read'],
      network: []
    });
    expect(parsed.ok).toBe(false);
  });

  it('超过 4MB 的载荷判过大', () => {
    const big = 'x'.repeat(4 * 1024 * 1024 + 1);
    expect(payloadTooLarge(big)).toBe(true);
  });
});

describe('plugin/session', () => {
  it('无 write 权限时 updateNode 返回 permission denied', () => {
    const session = new PluginSession(stubApi(), ['read']);
    const res = session.accept({ kind: 'req', id: 1, method: 'updateNode', params: { id: 'a', patch: { name: 'x' } } });
    expect(res).toEqual({ kind: 'res', id: 1, ok: false, error: 'permission denied' });
  });

  it('超过调用上限后拒绝', () => {
    const session = new PluginSession(stubApi(), ['read'], { maxCalls: 2, maxBytes: 4 * 1024 * 1024 });
    expect(session.accept({ kind: 'req', id: 1, method: 'getSelection', params: null })?.ok).toBe(true);
    expect(session.accept({ kind: 'req', id: 2, method: 'getSelection', params: null })?.ok).toBe(true);
    expect(session.accept({ kind: 'req', id: 3, method: 'getSelection', params: null })).toEqual({
      kind: 'res',
      id: 3,
      ok: false,
      error: 'API 调用超过上限'
    });
  });

  it('空 commit 报错', () => {
    const session = new PluginSession(stubApi(), ['write']);
    const res = session.accept({ kind: 'req', id: 1, method: 'commit', params: null });
    expect(res).toEqual({ kind: 'res', id: 1, ok: false, error: '没有可提交的修改' });
  });

  it('crash 消息停止会话', () => {
    let crashed = '';
    const session = new PluginSession(stubApi(), ['read'], undefined, msg => {
      crashed = msg;
    });
    expect(session.accept({ kind: 'crash', message: 'boom' })).toBeNull();
    expect(crashed).toBe('boom');
    expect(session.stopped).toBe(true);
  });
});

describe('plugin/srcdoc', () => {
  it('剥掉 ui 里的 script，并转义源码里的闭合标签', () => {
    expect(stripPluginScripts('<div></div><script>alert(1)</script>')).toBe('<div></div>');
    const html = buildPluginSrcdoc('var a=1;', 'var x="</script>";', '<p>ui</p>');
    expect(html).toContain('<p>ui</p>');
    expect(html).not.toMatch(/<script>alert/);
    expect(html).toContain('<\\/script');
  });
});

describe('plugin/bridge', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('多次写收成一条插件撤销', () => {
    const page = createPage('页');
    page.components = [makeNode('a', '按钮'), makeNode('b', '输入')];
    page.components[1].zIndex = 2;
    const document = useDocumentStore();
    document.load({ document: makeDocument([page], page.id) });
    useSelectionStore().set(['a', 'b']);
    const history = useHistoryStore();
    const api = createPluginApi();
    const session = new PluginSession(api, ['read', 'write']);

    const res1 = session.accept({
      kind: 'req',
      id: 1,
      method: 'updateNode',
      params: { id: 'a', patch: { name: '按钮 1' } }
    });
    expect(res1?.ok).toBe(true);
    const res2 = session.accept({
      kind: 'req',
      id: 2,
      method: 'updateNode',
      params: { id: 'b', patch: { name: '输入 2' } }
    });
    expect(res2?.ok).toBe(true);
    expect(session.accept({ kind: 'req', id: 3, method: 'commit', params: null })).toEqual({
      kind: 'res',
      id: 3,
      ok: true,
      result: { steps: 2 }
    });
    expect(history.past).toHaveLength(1);
    expect(history.past[0].label).toBe('插件');
    expect(document.findComponent('a')?.name).toBe('按钮 1');
    expect(document.findComponent('b')?.name).toBe('输入 2');
  });

  it('只读插件拿不到写接口', () => {
    const page = createPage('页');
    page.components = [makeNode('a')];
    useDocumentStore().load({ document: makeDocument([page], page.id) });
    const session = new PluginSession(createPluginApi(), ['read']);
    const res = session.accept({
      kind: 'req',
      id: 1,
      method: 'createNode',
      params: { type: 'rect', left: 0, top: 0, width: 10, height: 10 }
    });
    expect(res?.ok).toBe(false);
    if (res && !res.ok) expect(res.error).toBe('permission denied');
  });
});
