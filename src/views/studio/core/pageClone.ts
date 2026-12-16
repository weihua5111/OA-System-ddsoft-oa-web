/**
 * 整页节点克隆（复制页面用）。
 *
 * 依赖：core/id、core/clipboard 的 idPrefix、core/historySnapshot 的 cloneValue
 * 被依赖：composables/usePageActions.ts（duplicatePage）
 * 约束：
 *  - 每个节点都换 id：stores/document 的 componentById、三张空间索引、选中集、
 *    协同 op 都以节点 id 定位，跨页撞 id 不会立刻报错但会让上述全部错位，
 *    所以副本一律重新发号（同 core/clipboard.remapClipboardNodes 的口径）。
 *  - 只重写「指向本批节点」的引用：targetId 一类字段仅在命中 idMap 时改写，
 *    跳转页面的 targetId 是页 id、取数的是数据源 id，天然不在映射里，故不会被误改；
 *    componentId / textStyleId / tokenBindings / 变量名是项目级引用，原样保留。
 *  - 评论（comments）不复制：属协作数据，跟着源页留在源页。
 * 20261216-chenweihua
 */

import type { ComponentSchema, StudioEvent } from '../types';
import { idPrefix } from './clipboard';
import { cloneValue } from './historySnapshot';
import { nextId } from './id';

export interface PageNodeClone {
  /** 新页节点（顺序与源页一致，zIndex/layoutOrder 原样沿用） */
  nodes: ComponentSchema[];
  /** 源节点 id → 新节点 id，供页级事件等外部引用同步改写 */
  idMap: Map<string, string>;
}

/** 连线端点：只改批内 id；自由端点（无 id）不动（同 clipboard 口径）。 */
function remapEndpoint(endpoint: ComponentSchema['from'] | ComponentSchema['to'], idMap: Map<string, string>): void {
  if (!endpoint || typeof endpoint.id !== 'string') return;
  const next = idMap.get(endpoint.id);
  if (next) {
    endpoint.id = next;
  } else {
    delete endpoint.id;
  }
}

/** 布尔来源：整页克隆时来源节点必在批内；异常残留按原值保留（与 clipboard 一致）。 */
function remapBoolFrom(node: ComponentSchema, idMap: Map<string, string>): void {
  const vector = node as ComponentSchema & { boolFrom?: { op: string; nodeIds: string[] } };
  if (!vector.boolFrom?.nodeIds?.length) return;
  vector.boolFrom = {
    ...vector.boolFrom,
    nodeIds: vector.boolFrom.nodeIds.map(id => idMap.get(id) ?? id)
  };
}

/**
 * 事件动作链里的 targetId 改写：动作可嵌在条件分支里，两层都要走。
 * 只认 idMap 命中的值 —— 页 id / 数据源 id 不在映射内，跳转与取数不受影响。
 */
export function remapEventTargets(events: StudioEvent[] | undefined, idMap: Map<string, string>): void {
  if (!events?.length) return;
  for (const event of events) {
    remapActionList(event.actions, idMap);
  }
}

function remapActionList(actions: StudioEvent['actions'] | undefined, idMap: Map<string, string>): void {
  if (!actions?.length) return;
  for (const action of actions) {
    if (action.targetId) {
      const next = idMap.get(action.targetId);
      if (next) action.targetId = next;
    }
    if (action.conditions?.length) {
      for (const branch of action.conditions) remapActionList(branch.actions, idMap);
    }
  }
}

/**
 * 克隆一页的全部节点并重映射 id / 父子 / 分组 / 连线 / 响应式组 / 事件目标。
 *
 * @param nodes 源页 components（整页，parentId 必然都在批内）
 */
export function clonePageNodes(nodes: ComponentSchema[]): PageNodeClone {
  const idMap = new Map<string, string>();
  for (const node of nodes) idMap.set(node.id, nextId(idPrefix(node.id)));

  /** 旧 groupId → 新 groupId：同组副本仍属同一新组，跨组不复用 */
  const groupMap = new Map<string, string>();
  /** 旧响应式画板组 → 新组：副本自成一组，否则新页画板会和源页同组互相同步 */
  const responsiveMap = new Map<string, string>();

  const cloned = nodes.map(raw => {
    const node = cloneValue(raw);
    node.id = idMap.get(raw.id) ?? nextId(idPrefix(raw.id));
    if (raw.parentId) node.parentId = idMap.get(raw.parentId) ?? null;
    if (raw.groupId) {
      let group = groupMap.get(raw.groupId);
      if (!group) {
        group = nextId('gp');
        groupMap.set(raw.groupId, group);
      }
      node.groupId = group;
    }
    remapEndpoint(node.from, idMap);
    remapEndpoint(node.to, idMap);
    remapBoolFrom(node, idMap);
    remapEventTargets(node.events, idMap);
    const responsive = node.responsive;
    if (responsive?.groupId) {
      let group = responsiveMap.get(responsive.groupId);
      if (!group) {
        group = nextId('rsg');
        responsiveMap.set(responsive.groupId, group);
      }
      responsive.groupId = group;
    }
    return node;
  });

  return { nodes: cloned, idMap };
}

/**
 * 页级事件克隆：换事件 id（副本要作为新行写事件表，沿用源 id 会被对端按同一条记录覆盖）
 * 并把动作目标改写到副本节点上。跳转页面的 targetId 不在 idMap 内，原样保留。
 */
export function clonePageEvents(events: StudioEvent[] | undefined, idMap: Map<string, string>): StudioEvent[] {
  if (!events?.length) return [];
  const cloned = cloneValue(events);
  for (const event of cloned) event.id = nextId('ev');
  remapEventTargets(cloned, idMap);
  return cloned;
}
