/**
 * AI 节点 → ComponentSchema 映射。
 * 开发日期：2026-09-24
 * 作者：chenweihua
 */

import { nextId } from '../id';
import type { ComponentSchema, ComponentType } from '../../types/schema';
import { AI_NODE_TYPE_MAP, type AiGeneratedNode } from './types';

const ID_PREFIX: Partial<Record<ComponentType, string>> = {
  rect: 'rc',
  ellipse: 'el',
  text: 'tx',
  button: 'bt',
  frame: 'fr',
  group: 'gp',
  input: 'in',
  textarea: 'ta',
  select: 'sl',
  image: 'im',
  icon: 'ic',
  card: 'cd',
  tabs: 'tb',
  nav: 'nv',
  table: 'tl'
};

function styleOf(node: AiGeneratedNode): ComponentSchema['style'] {
  const style = { ...node.style } as ComponentSchema['style'];
  return style ?? {};
}

/**
 * 将受约束 AI 节点转为可写入 document 的 ComponentSchema。
 * 重新分配本地 id，并重写 parentId，避免与现有节点冲突。
 */
export function mapAiNodesToComponents(nodes: AiGeneratedNode[]): ComponentSchema[] {
  if (nodes.length === 0) return [];
  const idMap = new Map<string, string>();
  for (const node of nodes) {
    const type = AI_NODE_TYPE_MAP[node.type];
    idMap.set(node.id, nextId(ID_PREFIX[type] ?? (type.slice(0, 2) || 'n')));
  }

  return nodes.map(node => {
    const type = AI_NODE_TYPE_MAP[node.type];
    const mapped: ComponentSchema = {
      id: idMap.get(node.id)!,
      type,
      left: node.left,
      top: node.top,
      width: node.width,
      height: node.height,
      rotate: node.rotate,
      name: node.name,
      zIndex: 0,
      locked: false,
      hidden: false,
      groupId: null,
      parentId: node.parentId ? (idMap.get(node.parentId) ?? null) : null,
      style: styleOf(node),
      radius: typeof node.props.radius === 'number' ? node.props.radius : 0,
      opacity: typeof node.props.opacity === 'number' ? node.props.opacity : 1,
      props: { ...node.props }
    };
    if (type === 'text' && typeof node.props.text === 'string') {
      mapped.props = { ...mapped.props, text: node.props.text };
    }
    if (type === 'button' && typeof node.props.label === 'string') {
      mapped.props = { ...mapped.props, label: node.props.label };
    }
    return mapped;
  });
}
