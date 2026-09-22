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
 * 依赖：core/spacing.ts、types/schema.ts
 * 被依赖：CanvasDom、useSnapEngine、editor nudge、stores/document（换页/载入清缓存）
 * 约束：带线程全局状态但至多驻留两份快照；池内容一变指纹必变，不做失效广播；
 *       换文档/换页/换画布必须 resetSpacingIndexCache，避免跨页指纹碰巧撞车。
 */

import type { NodeBox } from '../types/schema';
import type { SpacingIndex } from './spacing';
import { buildSpacingIndex } from './spacing';

/** 选中态与拖动/缩放会把不同的 own 集排掉，交替用到两份池；留两个槽足够避免抖动 */
const SLOTS = 2;

/** 亚像素差异也当内容变化，避免 0.001px 级位移被误判成同一份池 */
const FINGERPRINT_SCALE = 1000;

const cache = new Map<string, SpacingIndex>();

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

/** 池内容指纹：长度 + 几何摘要 + 身份摘要 */
function fingerprint(pool: NodeBox[]): string {
  let geometry = 2166136261;
  let identity = 2166136261;
  for (const node of pool) {
    geometry = mixNumber(geometry, node.left);
    geometry = mixNumber(geometry, node.top);
    geometry = mixNumber(geometry, node.width);
    geometry = mixNumber(geometry, node.height);
    identity = mixText(identity, node.id);
    // 编组变了会改变「同组相邻不标缝」的判定，必须进摘要
    if (node.groupId) identity = mixText(identity, node.groupId);
  }
  return `${pool.length}|${geometry}|${identity}`;
}

function trim(): void {
  for (const key of cache.keys()) {
    if (cache.size <= SLOTS) break;
    cache.delete(key);
  }
}

/** 取候选池对应的索引：池内容没变就退上次那份 */
export function spacingIndexOf(pool: NodeBox[]): SpacingIndex {
  const key = fingerprint(pool);
  const hit = cache.get(key);
  if (hit) {
    // 命中也要挪到队尾，去掉最久没用的那份
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const index = buildSpacingIndex(pool);
  cache.set(key, index);
  trim();
  return index;
}

/** 切文档/换页后旧快照再也不会被用到，外部可主动清掉省内存 */
export function resetSpacingIndexCache(): void {
  cache.clear();
}
