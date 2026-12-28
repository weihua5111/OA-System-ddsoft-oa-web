/**
 * 右键菜单项拼装单测（灰显规则 + P1-T26-21 扩充项）。
 * 20260918-chenweihua
 * 20260922-chenweihua：空白视图开关 / 节点变换·粘贴到此处·重命名
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentSchema, StudioDocument, StudioPage } from '../types';
import { useClipboardStore } from '../stores/clipboard';
import { useDocumentStore } from '../stores/document';
import { usePrefsStore } from '../stores/prefs';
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

/** 递归查找菜单项（含子菜单 children） */
function findDeep(
  items: ReturnType<typeof buildContextMenuItems>,
  id: string
): ReturnType<typeof buildContextMenuItems>[number] | undefined {
  for (const item of items) {
    if (item.id === id) return item;
    const hit = item.children ? findDeep(item.children, id) : undefined;
    if (hit) return hit;
  }
  return undefined;
}

/** 叶子命令数（含子菜单 children），父级带子菜单只计叶子 */
function countLeaves(items: ReturnType<typeof buildContextMenuItems>): number {
  let n = 0;
  for (const item of items) {
    if (item.children?.length) n += item.children.length;
    else n += 1;
  }
  return n;
}

describe('useContextMenu buildContextMenuItems', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('空白菜单：无剪贴板时粘贴灰显；含视图开关', () => {
    const items = buildContextMenuItems('empty', null);
    const paste = items.find(i => i.id === 'paste');
    expect(paste?.disabled).toBe(true);
    expect(items.find(i => i.id === 'toggle-ruler')).toBeTruthy();
    expect(items.find(i => i.id === 'toggle-guides')).toBeTruthy();
    expect(items.find(i => i.id === 'toggle-grid')).toBeTruthy();
    expect(items.find(i => i.id === 'zoom-reset')).toBeTruthy();
    expect(items.length).toBeGreaterThanOrEqual(8);
  });

  it('空白菜单：标尺文案随 prefs 切换', () => {
    const prefs = usePrefsStore();
    prefs.updatePrefs({ rulerVisible: true });
    expect(buildContextMenuItems('empty', null).find(i => i.id === 'toggle-ruler')?.label).toBe('隐藏标尺');
    prefs.updatePrefs({ rulerVisible: false });
    expect(buildContextMenuItems('empty', null).find(i => i.id === 'toggle-ruler')?.label).toBe('显示标尺');
  });

  it('单选节点：打散灰显、复制可用；含粘贴到此处与变换', () => {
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
    expect(items.find(i => i.id === 'paste-here')?.disabled).toBe(true);
    expect(findDeep(items, 'rename-layer')?.disabled).toBe(false);
    const transform = items.find(i => i.id === 'transform-menu');
    expect(transform?.disabled).toBe(false);
    expect(transform?.children?.some(c => c.id === 'flip-h')).toBe(true);
    expect(countLeaves(items)).toBeGreaterThanOrEqual(30);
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
    expect(findDeep(items, 'convert-vector')?.disabled).toBe(false);
    expect(findDeep(items, 'use-as-mask')?.disabled).toBe(false);
    expect(findDeep(items, 'release-mask')?.disabled).toBe(true);
    expect(items.find(i => i.id === 'paste')?.disabled).toBe(false);
    expect(items.find(i => i.id === 'paste-here')?.disabled).toBe(false);
  });

  it('isMask 节点：释放可用、用作灰显', () => {
    const page: StudioPage = {
      id: 'pg1',
      name: 'p',
      canvasId: 'cv1',
      sortOrder: 0,
      background: null,
      components: [makeNode('a', { isMask: true })],
      comments: [],
      view: { x: 0, y: 0, zoom: 1 },
      guides: []
    };
    useDocumentStore().load({ document: makeDocument([page]) });
    useSelectionStore().set(['a']);
    const items = buildContextMenuItems('node', null);
    expect(findDeep(items, 'use-as-mask')?.disabled).toBe(true);
    expect(findDeep(items, 'release-mask')?.disabled).toBe(false);
  });

  it('节点菜单：提供用 AI 修改，无选区时禁用、选中后可用', () => {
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
    const selection = useSelectionStore();
    selection.clear();
    expect(buildContextMenuItems('node', null).find(i => i.id === 'ai-modify-selection')?.disabled).toBe(true);
    selection.set(['a']);
    const item = buildContextMenuItems('node', null).find(i => i.id === 'ai-modify-selection');
    expect(item?.disabled).toBe(false);
    expect(item?.label).toBe('用 AI 修改');
  });

  it('单选便签：露出添加子级', () => {
    const page: StudioPage = {
      id: 'pg1',
      name: 'p',
      canvasId: 'cv1',
      sortOrder: 0,
      background: null,
      components: [makeNode('s1', { type: 'sticky' })],
      comments: [],
      view: { x: 0, y: 0, zoom: 1 },
      guides: []
    };
    useDocumentStore().load({ document: makeDocument([page]) });
    useSelectionStore().set(['s1']);
    const items = buildContextMenuItems('node', null);
    expect(items.find(i => i.id === 'mindmap-child')).toBeTruthy();
    expect(items.find(i => i.id === 'mindmap-sibling')).toBeTruthy();
  });

  it('mapNodeRotate：多选各角独立翻转', () => {
    const page: StudioPage = {
      id: 'pg1',
      name: 'p',
      canvasId: 'cv1',
      sortOrder: 0,
      background: null,
      components: [makeNode('a', { rotate: 30 }), makeNode('b', { rotate: 10, left: 20 })],
      comments: [],
      view: { x: 0, y: 0, zoom: 1 },
      guides: []
    };
    const doc = useDocumentStore();
    doc.load({ document: makeDocument([page]) });
    doc.mapNodeRotate(['a', 'b'], r => -r);
    expect(doc.getComponentsByIds(['a'])[0]?.rotate).toBe(-30);
    expect(doc.getComponentsByIds(['b'])[0]?.rotate).toBe(-10);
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
