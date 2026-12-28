/**
 * AI 节点 → ComponentSchema 映射。
 * 开发日期：2026-09-24
 * 作者：chenweihua
 *
 * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）：兼容 Catalog 规范小写类型——
 *   1. 旧版大写协议名（AI_NODE_TYPE_MAP，19 种）仍按原映射表转换；
 *   2. 小写且为已注册 ComponentType（能力注册表全集）直通，按类型补齐默认样式与默认 props
 *      （chart 用 chartDefaultProps、B1 用 basicUiDefaultProps、B2 用 b2UiDefaultProps），
 *      AI 传入的同名字段覆盖默认值；
 *   3. 未知类型保持既有拒绝语义（validateAiGenerationResult 已先拒绝，这里兜底抛错）。
 */

import { capabilityTable } from '../capabilities';
import { chartDefaultProps } from '../chart/presets';
import { normalizeChartType } from '../chart/types';
import { B2_UI_MATERIAL_META, BASIC_UI_MATERIAL_META, b2UiDefaultProps, basicUiDefaultProps } from '../ui/meta';
import { isB2UiType, isBasicUiType } from '../ui/types';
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
  table: 'tl',
  chart: 'ch'
};

/** 已注册组件类型（能力注册表键全集，即 types/schema.ts ComponentType 全集） */
const REGISTERED_TYPES: ReadonlySet<string> = new Set<string>(capabilityTable().keys());

/** 新组件类型的默认样式（复用素材元信息里的 style，保证画布与素材拖入观感一致） */
const STYLE_BY_TYPE = new Map<ComponentType, ComponentSchema['style']>();
for (const meta of BASIC_UI_MATERIAL_META) {
  STYLE_BY_TYPE.set(meta.type, meta.style ?? { color: '#111827', fontSize: 14 });
}
for (const meta of B2_UI_MATERIAL_META) {
  STYLE_BY_TYPE.set(meta.type, meta.style ?? { color: '#111827', fontSize: 14 });
}
STYLE_BY_TYPE.set('chart', {
  fill: { type: 'solid', color: '#ffffff', opacity: 1 },
  stroke: { color: '#9ca3af', width: 1 },
  color: '#111827',
  fontSize: 14
});

/**
 * 解析节点类型：
 *   1. 旧版大写协议名按 AI_NODE_TYPE_MAP 映射；
 *   2. 已注册 ComponentType 规范名直通；
 *   3. 其余抛「非法节点类型」（validate 先行拒绝，此处兜底）。
 */
function resolveComponentType(rawType: AiGeneratedNode['type']): ComponentType {
  const raw = String(rawType ?? '').trim();
  if (Object.hasOwn(AI_NODE_TYPE_MAP, raw)) {
    return AI_NODE_TYPE_MAP[raw as keyof typeof AI_NODE_TYPE_MAP];
  }
  if (REGISTERED_TYPES.has(raw)) return raw as ComponentType;
  throw new Error(`非法节点类型: ${raw || '(empty)'}`);
}

/** 新类型默认 props（未识别类型返回空对象，保持旧节点 props 原样） */
function defaultPropsOf(type: ComponentType, rawProps: Record<string, unknown>): Record<string, unknown> {
  if (type === 'chart') return chartDefaultProps(normalizeChartType(rawProps.chartType));
  if (isBasicUiType(type)) return basicUiDefaultProps(type);
  if (isB2UiType(type)) return b2UiDefaultProps(type);
  return {};
}

function styleOf(node: AiGeneratedNode, type: ComponentType): ComponentSchema['style'] {
  const defaults = STYLE_BY_TYPE.get(type);
  const raw = (node.style ?? {}) as ComponentSchema['style'];
  return defaults ? ({ ...defaults, ...raw } as ComponentSchema['style']) : ({ ...raw } as ComponentSchema['style']);
}

function propsOf(node: AiGeneratedNode, type: ComponentType): Record<string, unknown> {
  const defaults = defaultPropsOf(type, node.props ?? {});
  return Object.keys(defaults).length > 0 ? { ...defaults, ...node.props } : { ...node.props };
}

/**
 * 将受约束 AI 节点转为可写入 document 的 ComponentSchema。
 * 重新分配本地 id，并重写 parentId，避免与现有节点冲突。
 */
export function mapAiNodesToComponents(nodes: AiGeneratedNode[]): ComponentSchema[] {
  if (nodes.length === 0) return [];
  const resolvedTypes = nodes.map(node => resolveComponentType(node.type));
  const idMap = new Map<string, string>();
  nodes.forEach((node, index) => {
    const type = resolvedTypes[index]!;
    idMap.set(node.id, nextId(ID_PREFIX[type] ?? (type.slice(0, 2) || 'n')));
  });

  return nodes.map((node, index) => {
    const type = resolvedTypes[index]!;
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
      style: styleOf(node, type),
      radius: typeof node.props.radius === 'number' ? node.props.radius : 0,
      opacity: typeof node.props.opacity === 'number' ? node.props.opacity : 1,
      props: propsOf(node, type)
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
