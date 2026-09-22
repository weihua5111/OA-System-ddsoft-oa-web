/**
 * 20260922-chenweihua
 * 间距索引的进程级缓存。
 *
 * 背景（实测 500 节点网格页）：`buildSpacingIndex` 约 60–90ms，而拿到索引后的
 * `composeAssistMarks` 只要 0.2ms。真正花钱的全在建索引上，且它在每次改选区、
 * 每次松手、每次方向键都要来一遍；一串微移里 editor 建一次、CanvasDom 的 version
 * watch 再建一次，单个按键就是两次全量建索引，远超「选区刷新 ≤2ms」的约束。
 * 微移与松手期间候选池内容并不变（动的都是被排除在池外的那些），因此按池内容
 * 指纹缓存即可安全复用；指纹是一次线性遍历，比建索引便宜三个数量级。
 *
 * 索引是按「整页候选」建的，选中/被拖的那些也在里面，查询时按 id 排除。于是池内容与
 * 选区无关，改选区只换排除集、不重建索引。
 *
 * 两种键：
 *   1. 精确键 = 整池指纹，改选区时命中；
 *   2. 宽松键 = 只算没被排除的那部分，微移一串按键里动的都是被排除的，靠它命中。
 * 宽松键成立的前提是查询结果只由「没被排除的节点」决定——被排除的节点既不出现在
 * 配对里，也不当邻居、不挡夹缝，所以它们的几何进了索引也不影响输出。
 * 推论：宽松键命中的那份索引里，被排除那几位的坐标可能已经过期，故它只能挂宽松键，
 * 不能冒充精确键——精确键承诺的是「整池几何与建索引时逐位一致」。
 *
 * 依赖：core/spacing.ts、types/schema.ts
 * 被依赖：CanvasDom、useSnapEngine、editor nudge、stores/document（换页/载入清缓存）
 * 约束：带进程级全局状态但至多驻留若干份快照；池内容一变指纹必变，不做失效广播；
 *       换文档/换页/换画布必须 resetSpacingIndexCache，避免跨页指纹碰巧撞车。
 */

import type { NodeBox } from '../types/schema';
import type { SpacingIndex } from './spacing';
import { buildSpacingIndex } from './spacing';

/** 每个索引同时挂精确键与宽松键，留八个键足够几份快照交替用而不抖动 */
const MAX_KEYS = 8;

/** 亚像素差异也当内容变化，避免 0.001px 级位移被误判成同一份池 */
const FINGERPRINT_SCALE = 1000;

const cache = new Map<string, SpacingIndex>();

/** 上一次真的建索引花了多久；0 表示还没建过。调用方据此判断要不要把下一次刷新推后 */
let lastBuildMs = 0;

export function lastSpacingBuildMs(): number {
  return lastBuildMs;
}

/** 32 位内的最大素数：够散，且乘积不会越过双精度安全整数 */
const HASH_MOD = 4294967291;

/** 哈希单轮：imul 保证 32 位截断，不用位运算（lint 禁 no-bitwise） */
function mix(seed: number, value: number): number {
  return (Math.imul(seed, 33) + value) % HASH_MOD;
}

function mixNumber(seed: number, value: number): number {
  return mix(seed, Math.round(value * FINGERPRINT_SCALE));
}

function mixText(seed: number, text: string): number {
  let next = seed;
  for (let i = 0; i < text.length; i += 1) next = mix(next, text.charCodeAt(i));
  return next;
}

/**
 * 池内容指纹：几何摘要只算没被排除的节点，身份摘要算全部——排除集本身也是查询结果的一部分，
 * 换选区必须换键。20260922-chenweihua
 */
function fingerprint(pool: NodeBox[], exclude: ReadonlySet<string> | null): string {
  let geometry = 2166136261;
  let identity = 2166136261;
  let kept = 0;
  for (const node of pool) {
    identity = mixText(identity, node.id);
    // 编组变了会改变「同组相邻不标缝」的判定，必须进摘要
    if (node.groupId) identity = mixText(identity, node.groupId);
    if (exclude !== null && exclude.has(node.id)) {
      // 被排除的坐标会被查询丢掉，所以几何摘要跳过；但 id 必须计入——
      // 否则「排除 A」与「排除 B」在 A、B 几何相同时会撞成同一个键，
      // 而这两次查询要保留的邻居并不一样。20260922-chenweihua
      geometry = mixText(geometry, node.id);
    } else {
      kept += 1;
      geometry = mixNumber(geometry, node.left);
      geometry = mixNumber(geometry, node.top);
      geometry = mixNumber(geometry, node.width);
      geometry = mixNumber(geometry, node.height);
    }
  }
  return `${kept}|${geometry}|${identity}`;
}

/** 没排除项就不必再挂宽松键：精确键已经把整池算进去了 */
function looseKey(pool: NodeBox[], exclude?: ReadonlySet<string> | null): string | null {
  return exclude && exclude.size > 0 ? fingerprint(pool, exclude) : null;
}

/** 命中也要挪到队尾；alias 非空时把宽松键补挂到这份索引上，下次微移就不用重建 */
function keep(key: string, alias: string | null, index: SpacingIndex): SpacingIndex {
  cache.delete(key);
  cache.set(key, index);
  if (alias !== null) {
    cache.delete(alias);
    cache.set(alias, index);
  }
  trim();
  return index;
}

function trim(): void {
  for (const key of cache.keys()) {
    if (cache.size <= MAX_KEYS) break;
    cache.delete(key);
  }
}

/** 取整页候选池对应的索引；exclude 只影响查询结果，不影响索引内容 */
export function spacingIndexOf(pool: NodeBox[], exclude?: ReadonlySet<string> | null): SpacingIndex {
  const exact = fingerprint(pool, null);
  const alias = looseKey(pool, exclude);
  const hit = cache.get(exact);
  if (hit) return keep(exact, alias, hit);
  // 微移里被排除的节点动了，精确键必然不中；它们的几何不进宽松键（只留 id），这里还能复用。
  // 但这份索引里被排除那几位的坐标是旧的，只对「同样排除它们」的查询成立，
  // 所以只能挂宽松键：一旦挂到精确键上，后续不排除它们的查询就会读到过期坐标。
  // 20260922-chenweihua
  if (alias !== null) {
    const looseHit = cache.get(alias);
    if (looseHit) {
      cache.delete(alias);
      cache.set(alias, looseHit);
      return looseHit;
    }
  }
  const start = performance.now();
  const index = buildSpacingIndex(pool);
  lastBuildMs = performance.now() - start;
  cache.set(exact, index);
  if (alias !== null) cache.set(alias, index);
  trim();
  return index;
}

/** 切文档/换页后旧快照再也不会被用到，外部可主动清掉省内存 */
export function resetSpacingIndexCache(): void {
  cache.clear();
}
