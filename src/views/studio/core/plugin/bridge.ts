/**
 * 把插件调用接到文档 / 选中。快照是纯对象，插件改不回画布。
 * 20260919-chenweihua
 */

import { nextId } from '../id';
import { useDocumentStore, useSelectionStore } from '../../stores';
import type { ComponentSchema, ComponentType } from '../../types/schema';
import { PLUGIN_MAX_PAGE_NODES } from './protocol';
import type { PluginApi } from './session';
import { pluginNotice } from './notice';

const FIELD_KEYS = ['name', 'left', 'top', 'width', 'height', 'rotate', 'opacity', 'radius'] as const;

/** 与 ComponentType 对齐。不在表里的类型不允许插件创建。 */
const NODE_TYPES = new Set<ComponentType>([
  'rect',
  'ellipse',
  'line',
  'polygon',
  'star',
  'text',
  'button',
  'input',
  'textarea',
  'select',
  'checkbox',
  'radio',
  'switch',
  'image',
  'icon',
  'divider',
  'avatar',
  'badge',
  'tag',
  'progress',
  'table',
  'frame',
  'group',
  'scroll',
  'modal',
  'tabs',
  'nav',
  'card',
  'vector',
  'sticky',
  'pen',
  'connector',
  'comment',
  'shapeRect',
  'shapeRound',
  'shapeEllipse',
  'shapeTriangle',
  'shapeDiamond',
  'shapeHexagon',
  'shapePentagon',
  'shapeStar',
  'shapeCross',
  'shapeArrow',
  'shapeTerminator',
  'shapeParallelogram',
  'shapeDocument',
  'shapeDatabase',
  'shapeCallout',
  'shapeCloud',
  'frameBoard',
  'textBoard'
]);

function num(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function snap(node: ComponentSchema) {
  return {
    id: node.id,
    type: node.type,
    name: node.name,
    left: node.left,
    top: node.top,
    width: node.width,
    height: node.height,
    rotate: node.rotate,
    hidden: node.hidden,
    locked: node.locked,
    opacity: node.opacity,
    parentId: node.parentId,
    style: node.style ?? {},
    props: node.props ?? {}
  };
}

export function createPluginApi(): PluginApi {
  const document = useDocumentStore();
  const selection = useSelectionStore();

  function nodeById(id: string): ComponentSchema | undefined {
    return document.orderedComponents.find(node => node.id === id);
  }

  return {
    getSelection() {
      return document.orderedComponents.filter(node => selection.isSelected(node.id)).map(snap);
    },
    getNodeById(id: string) {
      const node = nodeById(id);
      return node ? snap(node) : null;
    },
    getPageNodes() {
      const nodes = document.orderedComponents;
      if (nodes.length > PLUGIN_MAX_PAGE_NODES) {
        throw new Error(`当前页超过 ${PLUGIN_MAX_PAGE_NODES} 个节点`);
      }
      return nodes.map(snap);
    },
    getDocumentMeta() {
      const doc = document.doc;
      return {
        id: doc?.id ?? '',
        name: doc?.name ?? '',
        width: doc?.width ?? 0,
        height: doc?.height ?? 0,
        pageId: document.currentPage?.id ?? ''
      };
    },
    createNode(input: unknown) {
      if (!input || typeof input !== 'object') throw new Error('参数无效');
      const raw = input as Record<string, unknown>;
      const type = typeof raw.type === 'string' ? raw.type.trim() : '';
      if (!NODE_TYPES.has(type as ComponentType)) throw new Error('节点类型无效');
      const id = nextId(type.slice(0, 3) || 'n');
      const node: ComponentSchema = {
        id,
        type: type as ComponentType,
        left: num(raw.left, 0),
        top: num(raw.top, 0),
        width: Math.max(1, num(raw.width, 100)),
        height: Math.max(1, num(raw.height, 100)),
        rotate: num(raw.rotate, 0),
        name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 80) : type,
        zIndex: 0,
        locked: false,
        hidden: false,
        groupId: null,
        parentId: null,
        style: raw.style && typeof raw.style === 'object' ? { ...(raw.style as object) } : {},
        radius: 0,
        opacity: 1,
        props: raw.props && typeof raw.props === 'object' ? { ...(raw.props as object) } : {}
      };
      let added = false;
      document.runPluginMutate(() => {
        added = document.addComponent(node);
      });
      if (!added) throw new Error('当前页面素材组件已达上限，无法新增节点');
      return id;
    },
    updateNode(id: string, patch: unknown) {
      const node = nodeById(id);
      if (!node) throw new Error('节点不存在');
      if (!patch || typeof patch !== 'object') throw new Error('参数无效');
      const raw = patch as Record<string, unknown>;
      const fields: Record<string, unknown> = {};
      for (const key of FIELD_KEYS) {
        if (raw[key] === undefined) continue;
        if (key === 'name') fields.name = String(raw[key]).slice(0, 80);
        else {
          const n = typeof raw[key] === 'number' ? raw[key] : Number(raw[key]);
          if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error(`${key} 不是数字`);
          fields[key] = n;
        }
      }
      const hasStyle = Boolean(raw.style && typeof raw.style === 'object');
      const hasProps = Boolean(raw.props && typeof raw.props === 'object');
      const hasHidden = typeof raw.hidden === 'boolean';
      const hasLocked = typeof raw.locked === 'boolean';
      if (Object.keys(fields).length === 0 && !hasStyle && !hasProps && !hasHidden && !hasLocked) {
        throw new Error('没有可写字段');
      }
      document.runPluginMutate(() => {
        if (Object.keys(fields).length > 0) document.setNodeField([id], fields as never);
        if (hasHidden) document.setHidden([id], raw.hidden as boolean);
        if (hasLocked) document.setLocked([id], raw.locked as boolean);
        if (hasStyle) document.setNodeStyle([id], raw.style as ComponentSchema['style']);
        if (hasProps) document.setNodeProps([id], raw.props as Record<string, unknown>);
      });
    },
    deleteNode(id: string) {
      if (!nodeById(id)) throw new Error('节点不存在');
      document.runPluginMutate(() => {
        document.removeComponents([id]);
      });
    },
    setSelection(ids: string[]) {
      const valid = ids.filter(id => nodeById(id));
      selection.set(valid);
    },
    notify(message: string) {
      pluginNotice.value = message;
    },
    commit() {
      document.commitPluginEdits();
    }
  };
}
