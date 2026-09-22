/**
 * 右键菜单项拼装单测（灰显规则）。
 * 20260918-chenweihua
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentSchema, StudioDocument, StudioPage } from '../types';
import { useClipboardStore } from '../stores/clipboard';
import { useDocumentStore } from '../stores/document';
import { useSelectionStore } from '../stores/selection';
import { serializeSelection } from '../core/clipboard';
import { buildContextMenuItems, useContextMenu } from './useContextMenu';

function makeNode(id: string, extra: Partial<ComponentSchema> = {}): ComponentSchema {
  return {
    id,
    type: 'rect',
    left: 0,
    top: 0,
    width: 10,
    height: 10,
    rotate: 0,
    name: id,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {},
    ...extra
  };
}

function makeDocument(pages: StudioPage[]): StudioDocument {
  return {
    id: '1',
    docNo: 'ST',
    name: 't',
    mode: 'design',
    width: 1440,
    height: 900,
    background: { type: 'solid', color: '#fff' },
    canvases: [],
    folders: [],
    componentDefs: [],
    componentSets: [],
    tokenCollections: [],
    currentCanvasId: '',
    pages,
    currentPageId: pages[0]?.id ?? '',
    thumbnail: '',
    starred: false,
    ownerId: null,
    pageCount: pages.length,
    componentCount: 0,
    createdAt: 0,
    updatedAt: 0
  };
}

describe('useContextMenu buildContextMenuItems', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('空白菜单：无剪贴板时粘贴灰显', () => {
    const items = buildContextMenuItems('empty', null);
    const paste = items.find(i => i.id === 'paste');
    expect(paste?.disabled).toBe(true);
  });

  it('单选节点：打散灰显、复制可用', () => {
    const page: StudioPage = {
      id: 'pg1',
      name: 'p',
      canvasId: 'cv1',
      sortOrder: 0,
      background: null,
      components: [makeNode('a')],
      comments: [],
      view: { x: 0, y: 0, zoom: 1 },
      guides: []
    };
    useDocumentStore().load({ document: makeDocument([page]) });
    useSelectionStore().set(['a']);
    const items = buildContextMenuItems('node', null);
    expect(items.find(i => i.id === 'ungroup')?.disabled).toBe(true);
    expect(items.find(i => i.id === 'copy')?.disabled).toBe(false);
    expect(items.find(i => i.id === 'group')?.disabled).toBe(true);
    expect(items.find(i => i.id === 'copy-attributes')?.disabled).toBe(false);
    expect(items.find(i => i.id === 'paste-attributes')?.disabled).toBe(true);
  });

  it('两节点：组合与对齐可用', () => {
    const page: StudioPage = {
      id: 'pg1',
      name: 'p',
      canvasId: 'cv1',
      sortOrder: 0,
      background: null,
      components: [makeNode('a'), makeNode('b', { left: 20 })],
      comments: [],
      view: { x: 0, y: 0, zoom: 1 },
      guides: []
    };
    useDocumentStore().load({ document: makeDocument([page]) });
    useSelectionStore().set(['a', 'b']);
    useClipboardStore().setPayload(serializeSelection([makeNode('a')]));
    const items = buildContextMenuItems('node', null);
    expect(items.find(i => i.id === 'group')?.disabled).toBe(false);
    expect(items.find(i => i.id === 'align-menu')?.disabled).toBe(false);
    expect(items.find(i => i.id === 'bool-menu')?.disabled).toBe(false);
    expect(items.find(i => i.id === 'convert-vector')?.disabled).toBe(false);
    expect(items.find(i => i.id === 'paste')?.disabled).toBe(false);
  });
});

describe('useContextMenu 粘贴锚点单例', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    // 清掉上一用例可能残留的打开态 / 锚点
    const menu = useContextMenu();
    menu.close();
    menu.takePasteAnchor('here');
  });

  it('CanvasDom openAt 与 editor takePasteAnchor 共用同一锚点', () => {
    const opener = useContextMenu();
    const consumer = useContextMenu();
    opener.openAt({
      kind: 'empty',
      screenX: 10,
      screenY: 20,
      worldX: 100,
      worldY: 200
    });
    opener.close({ keepEmptyAnchor: true });
    expect(consumer.takePasteAnchor('here')).toEqual({ x: 100, y: 200 });
    expect(consumer.takePasteAnchor('here')).toBeNull();
  });

  it('空白菜单 default 粘贴消费锚点；节点菜单 default 不消费', () => {
    const menu = useContextMenu();
    menu.openAt({
      kind: 'empty',
      screenX: 0,
      screenY: 0,
      worldX: 50,
      worldY: 60
    });
    menu.close({ keepEmptyAnchor: true });
    expect(menu.takePasteAnchor('default')).toEqual({ x: 50, y: 60 });

    menu.openAt({
      kind: 'node',
      screenX: 0,
      screenY: 0,
      worldX: 70,
      worldY: 80
    });
    expect(menu.takePasteAnchor('default')).toBeNull();
  });
});
