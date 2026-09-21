/**
 * 实例惰性展开 + 版本缓存（文档 07 §3.2 / M10）。
 *
 * 依赖：core/component/model、historySnapshot
 * 被依赖：stores/document、CanvasDom 显示列表
 * 约束：结果不写回 schema；路径失效的 override 丢弃。
 * 20260919-chenweihua
 */

import type { ComponentDef, ComponentLibrary } from '../../types/component';
import type { ComponentSchema } from '../../types/schema';
import { cloneValue } from '../historySnapshot';
import { cloneNodePlain, collectSubtree, findDef, overridesHash, sortedChildrenOf, virtualNodeId } from './model';
import { applyInstanceProps } from './props';
import { resolveVariantDef } from './variant';

/** 允许写入 override 的字段（文档 07 §3.2） */
const OVERRIDE_KEYS = new Set([
  'width',
  'height',
  'radius',
  'opacity',
  'hidden',
  'name',
  'style',
  'props',
  'componentId'
]);

export interface ExpandResult {
  /** 含实例根（已叠主外观）+ 虚拟子孙，扁平；坐标已平移到实例位置 */
  nodes: ComponentSchema[];
  /** 因路径失效丢弃的 override 路径 */
  droppedOverridePaths: string[];
}

interface CacheEntry {
  ver: string;
  result: ExpandResult;
}

/** 展开结果 LRU；拖实例会换 key，必须封顶。20260919-chenweihua */
const EXPAND_CACHE_MAX = 512;
/** 嵌套实例层数上限。再深视为环或异常，只留壳，避免爆栈。 */
const NEST_MAX = 8;

type MainPageResolver = (def: ComponentDef) => readonly ComponentSchema[];
const expandCache = new Map<string, CacheEntry>();

/** 测试 / 文档变更后清缓存 */
export function clearExpandCache(): void {
  expandCache.clear();
}

function expandCacheGet(key: string): ExpandResult | undefined {
  const hit = expandCache.get(key);
  if (!hit || hit.ver !== key) return undefined;
  expandCache.delete(key);
  expandCache.set(key, hit);
  return hit.result;
}

function expandCacheSet(key: string, result: ExpandResult): void {
  if (expandCache.has(key)) expandCache.delete(key);
  expandCache.set(key, { ver: key, result });
  while (expandCache.size > EXPAND_CACHE_MAX) {
    const oldest = expandCache.keys().next().value;
    if (oldest === undefined) break;
    expandCache.delete(oldest);
  }
}

function cacheKey(instanceId: string, structureVersion: number, rest: string): string {
  return `${instanceId}|${structureVersion}|${rest}`;
}

/** 主树签名：几何 + 外观；style/props 变了也要失效缓存 */
function mainTreeSignature(components: readonly ComponentSchema[], rootId: string): string {
  const nodes = collectSubtree(components, rootId);
  nodes.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  let out = '';
  for (const n of nodes) {
    out += `${n.id},${n.parentId ?? ''},${n.left},${n.top},${n.width},${n.height},${n.hidden ? 1 : 0},`;
    out += `${n.opacity},${JSON.stringify(n.radius)},${n.name},`;
    out += `${n.componentId ?? ''},${JSON.stringify(n.variantValues ?? null)},`;
    out += `${JSON.stringify(n.propValues ?? null)},${JSON.stringify(n.overrides ?? null)},`;
    out += `${JSON.stringify(n.style ?? {})},${JSON.stringify(n.props ?? {})};`;
  }
  return out || 'missing';
}

/**
 * 把 override 字段打到节点上（只认白名单）。
 * style / props 做浅合并。
 */
function applyOverrideFields(node: ComponentSchema, fields: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(fields)) {
    if (!OVERRIDE_KEYS.has(key)) continue;
    if (key === 'style' && value && typeof value === 'object') {
      node.style = { ...node.style, ...(value as Record<string, unknown>) };
      continue;
    }
    if (key === 'props' && value && typeof value === 'object') {
      node.props = { ...node.props, ...(value as Record<string, unknown>) };
      continue;
    }
    (node as unknown as Record<string, unknown>)[key] = value;
  }
}

function libraryStamp(library: ComponentLibrary): string {
  let out = '';
  for (const def of library.defs) out += `${def.id}:${def.structureVersion},`;
  return out;
}

/**
 * 嵌套主树签名。环用 seen 打断。
 * 外层缓存键必须带上内层外观，否则内层改色外层仍命中旧树。
 */
function nestedStamp(
  components: readonly ComponentSchema[],
  rootId: string,
  library: ComponentLibrary,
  resolveMainPage: MainPageResolver,
  seen: Set<string>
): string {
  let out = '';
  for (const node of collectSubtree(components, rootId)) {
    if (!node.componentId) continue;
    const def = findDef(library, node.componentId);
    if (!def) continue;
    const resolved = resolveVariantDef(library, def, node.variantValues);
    if (seen.has(resolved.id)) continue;
    seen.add(resolved.id);
    const host = resolveMainPage(resolved);
    out += mainTreeSignature(host, resolved.mainNodeId);
    out += nestedStamp(host, resolved.mainNodeId, library, resolveMainPage, seen);
  }
  return out;
}

/**
 * 主树里的实例子在拷贝时要留住 componentId，否则嵌套层无法再展开。
 * cloneNodePlain 会剥掉这些字段（建壳时不能把主节点误当成实例）。
 */
function keepNestedInstanceFields(copy: ComponentSchema, source: ComponentSchema): void {
  if (!source.componentId) return;
  copy.componentId = source.componentId;
  if (source.variantValues) copy.variantValues = { ...source.variantValues };
  if (source.propValues) copy.propValues = { ...source.propValues };
  if (source.overrides) copy.overrides = { ...source.overrides };
}

/**
 * 展开实例：主树深拷贝 → 平移 → 叠 overrides → 嵌套实例再展开。
 * mainComponents = 主节点所在页的 components（可与实例不同页）。
 * 20260919-chenweihua
 */
export function expandInstance(
  instance: ComponentSchema,
  library: ComponentLibrary,
  mainComponents: readonly ComponentSchema[],
  resolveMainPage?: MainPageResolver
): ExpandResult {
  return expandInner(instance, library, mainComponents, resolveMainPage ?? (() => mainComponents), new Set(), 0);
}

function expandInner(
  instance: ComponentSchema,
  library: ComponentLibrary,
  mainComponents: readonly ComponentSchema[],
  resolveMainPage: MainPageResolver,
  visiting: Set<string>,
  depth: number
): ExpandResult {
  const defId = instance.componentId;
  if (!defId) {
    return { nodes: [instance], droppedOverridePaths: [] };
  }
  const def = findDef(library, defId);
  if (!def) {
    return { nodes: [instance], droppedOverridePaths: [] };
  }

  const resolved = resolveVariantDef(library, def, instance.variantValues);
  // 环或过深：只留壳，不写缓存（缓存的是完整树，不能拿来当截断结果）
  if (depth >= NEST_MAX || visiting.has(resolved.id)) {
    return { nodes: [instance], droppedOverridePaths: [] };
  }

  const ovHash = overridesHash(instance.overrides);
  const geom = `${instance.left},${instance.top},${instance.width},${instance.height},${instance.rotate}`;
  const mainSig = mainTreeSignature(mainComponents, resolved.mainNodeId);
  const seen = new Set<string>([resolved.id]);
  const nest = nestedStamp(mainComponents, resolved.mainNodeId, library, resolveMainPage, seen);
  const extra = `${JSON.stringify(instance.variantValues ?? {})}|${JSON.stringify(instance.propValues ?? {})}|${libraryStamp(library)}|${nest}`;
  const key = cacheKey(instance.id, resolved.structureVersion, `${geom}|${mainSig}|${ovHash}|${extra}`);
  const cached = expandCacheGet(key);
  if (cached) return cached;

  const mainRoot = mainComponents.find(c => c.id === resolved.mainNodeId);
  if (!mainRoot) {
    const empty: ExpandResult = { nodes: [instance], droppedOverridePaths: [] };
    expandCacheSet(key, empty);
    return empty;
  }

  const dx = instance.left - mainRoot.left;
  const dy = instance.top - mainRoot.top;
  const dropped: string[] = [];
  const overrides = instance.overrides ?? {};

  /** path → 展开后节点 */
  const byPath = new Map<string, ComponentSchema>();

  function walk(source: ComponentSchema, path: string, parentVirtualId: string | null): void {
    const copy = cloneNodePlain(source);
    keepNestedInstanceFields(copy, source);
    const vid = virtualNodeId(instance.id, path);
    copy.id = vid;
    copy.parentId = parentVirtualId;
    copy.left = source.left + dx;
    copy.top = source.top + dy;

    if (path === '') {
      // 实例根：尺寸/旋转用实例自身；外观先主再 override
      copy.left = instance.left;
      copy.top = instance.top;
      copy.width = instance.width;
      copy.height = instance.height;
      copy.rotate = instance.rotate;
      copy.zIndex = instance.zIndex;
      copy.locked = instance.locked;
      copy.hidden = instance.hidden;
      copy.name = instance.name;
      copy.componentId = instance.componentId;
      copy.overrides = instance.overrides;
      copy.variantValues = instance.variantValues;
      copy.propValues = instance.propValues;
      if (instance.parentId !== undefined) copy.parentId = instance.parentId;
      if (instance.groupId !== undefined) copy.groupId = instance.groupId;
      if (instance.layoutOrder !== undefined) copy.layoutOrder = instance.layoutOrder;
      if (instance.absolute !== undefined) copy.absolute = instance.absolute;
      if (instance.sizeH !== undefined) copy.sizeH = instance.sizeH;
      if (instance.sizeV !== undefined) copy.sizeV = instance.sizeV;
      if (instance.autoLayout !== undefined) copy.autoLayout = instance.autoLayout;
      if (instance.constraints !== undefined) copy.constraints = instance.constraints;
    }

    const ov = overrides[path];
    if (ov) applyOverrideFields(copy, ov);

    byPath.set(path, copy);

    const kids = sortedChildrenOf(mainComponents, source.id);
    for (let i = 0; i < kids.length; i += 1) {
      const childPath = path === '' ? String(i) : `${path}/${i}`;
      walk(kids[i], childPath, vid);
    }
  }

  visiting.add(resolved.id);
  try {
    walk(mainRoot, '', null);
    applyInstanceProps(byPath, resolved, instance.propValues);
    const inflated = inflateNested(byPath, library, resolveMainPage, visiting, depth);
    // 嵌套根被换成展开结果，外层 override 要再盖一次；属性仍压过 override
    for (const p of Object.keys(overrides)) {
      const node = byPath.get(p);
      if (node) applyOverrideFields(node, overrides[p]);
    }
    applyInstanceProps(byPath, resolved, instance.propValues);
    dropHiddenNested(byPath, inflated);
  } finally {
    visiting.delete(resolved.id);
  }

  for (const p of Object.keys(overrides)) {
    if (!byPath.has(p)) dropped.push(p);
  }

  const nodes = Array.from(byPath.values());
  const result: ExpandResult = { nodes, droppedOverridePaths: dropped };
  expandCacheSet(key, result);
  return result;
}

/**
 * 主树里的实例子再展开一层。返回被展开的路径，供隐藏时丢掉子树。
 * 合并时拷贝，避免改到内层缓存对象。
 */
function inflateNested(
  byPath: Map<string, ComponentSchema>,
  library: ComponentLibrary,
  resolveMainPage: MainPageResolver,
  visiting: Set<string>,
  depth: number
): string[] {
  const inflated: string[] = [];
  const paths = [...byPath.keys()];
  for (const path of paths) {
    if (path === '') continue;
    const node = byPath.get(path);
    if (!node?.componentId || node.hidden) continue;
    const def = findDef(library, node.componentId);
    if (!def) continue;
    const resolved = resolveVariantDef(library, def, node.variantValues);
    const host = resolveMainPage(resolved);
    const expanded = expandInner(node, library, host, resolveMainPage, visiting, depth + 1);
    const prefix = `${node.id}::`;
    for (const item of expanded.nodes) {
      const copy = cloneValue(item);
      if (item.id === node.id) {
        copy.parentId = node.parentId;
        byPath.set(path, copy);
        continue;
      }
      if (!item.id.startsWith(prefix)) continue;
      const rel = item.id.slice(prefix.length);
      byPath.set(`${path}/${rel}`, copy);
    }
    inflated.push(path);
  }
  return inflated;
}

/** 嵌套实例根被藏起来之后，不再放出它的展开子。 */
function dropHiddenNested(byPath: Map<string, ComponentSchema>, inflated: readonly string[]): void {
  for (const path of inflated) {
    const node = byPath.get(path);
    if (!node?.hidden) continue;
    const prefix = `${path}/`;
    for (const key of [...byPath.keys()]) {
      if (key.startsWith(prefix)) byPath.delete(key);
    }
  }
}

/**
 * 从页面节点列表生成显示列表：非实例原样；实例替换为展开树。
 * 主树节点仍显示（可编辑主组件）。
 */
export function buildDisplayComponents(
  pageComponents: readonly ComponentSchema[],
  library: ComponentLibrary,
  resolveMainPage: (def: ComponentDef) => readonly ComponentSchema[]
): ComponentSchema[] {
  const out: ComponentSchema[] = [];
  const skip = new Set<string>();

  // 实例展开出的虚拟子不会在 pageComponents 里；无需 skip 主树

  for (const node of pageComponents) {
    if (skip.has(node.id)) continue;
    if (!node.componentId) {
      out.push(node);
      continue;
    }
    if (node.hidden) {
      out.push(node);
      continue;
    }
    const def = findDef(library, node.componentId);
    const resolved = def ? resolveVariantDef(library, def, node.variantValues) : undefined;
    const mainPage = resolved ? resolveMainPage(resolved) : pageComponents;
    const expanded = expandInstance(node, library, mainPage, resolveMainPage);
    // 展开结果已含实例根（同 id），直接推入
    for (const n of expanded.nodes) out.push(n);
  }
  return out;
}

/** 解绑：把展开树物化为可编辑普通节点（新 id 已是虚拟式，需换成真实 id） */
export function materializeDetach(
  instance: ComponentSchema,
  library: ComponentLibrary,
  mainComponents: readonly ComponentSchema[],
  nextId: (prefix: string) => string,
  resolveMainPage?: MainPageResolver
): ComponentSchema[] {
  const expanded = expandInstance(instance, library, mainComponents, resolveMainPage);
  const idMap = new Map<string, string>();
  for (const n of expanded.nodes) {
    if (n.id === instance.id) idMap.set(n.id, instance.id);
    else idMap.set(n.id, nextId('n'));
  }
  return expanded.nodes.map(n => {
    const copy = cloneNodePlain(n);
    copy.id = idMap.get(n.id) ?? nextId('n');
    if (n.parentId) copy.parentId = idMap.get(n.parentId) ?? n.parentId;
    else if (n.id === instance.id) copy.parentId = instance.parentId;
    delete copy.componentId;
    delete copy.overrides;
    delete copy.variantValues;
    delete copy.propValues;
    return copy;
  });
}

export function bumpStructureVersion(def: ComponentDef): void {
  def.structureVersion += 1;
  def.updatedAt = Date.now();
  clearExpandCache();
}

/** 单测：当前展开缓存条数 */
export function expandCacheSizeForTest(): number {
  return expandCache.size;
}
