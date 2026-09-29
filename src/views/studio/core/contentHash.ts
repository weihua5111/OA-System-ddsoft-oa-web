/**
 * 页面 content 的内容指纹（P2 性能优化）
 *
 * 用途：整页保存是「整体覆盖写」——只要序列化后的 content 与上次成功落库的那份一致，
 * 这次 PUT 就是纯浪费：MB 级上行 + 服务端整页 update + revision 自增。
 * 拿一个便宜指纹比对，就能把这类空写直接砍掉（改回原样、只动了不参与序列化的瞬时状态、
 * 事件已被独立表写走等场景都会命中）。省下的是网络与服务端写库，不是本地 stringify。
 *
 * 为什么不用 crypto.subtle.digest：它是异步的，而调用点在一次保存流程中间，
 * 引入 await 只会把保存时序搞复杂；其最小开销也远高于这里的一次线性扫描。
 * 为什么是双通道 FNV-1a：单通道 32 位碰撞概率约 2⁻³²，对本场景已经很低，
 * 但一次误判 = 少写一次 = 丢改动，代价不可逆，不能只靠概率心安。
 * 同一循环里多维护一个状态几乎不花钱，双通道把碰撞压到 2⁻⁶⁴ 量级；
 * 再把长度拼进结果，让「长度不同却撞哈希」也不可能成立。
 *
 * 20260929-chenweihua
 */

/* eslint-disable no-bitwise -- 32 位滚动哈希只能靠 Math.imul/>>> 保持精确：
   用浮点乘会超出 2^53 丢精度，雪崩性消失，碰撞率失控。 */

/** FNV-1a 32 位质数（第一通道乘法常量） */
const PRIME_A = 16777619;
/** 第二通道乘法常量：与第一通道取值不同，避免两通道同构退化 */
const PRIME_B = 16777633;
/** FNV-1a 标准 32 位初始偏移基数 */
const OFFSET_A = 0x811c9dc5;
/** 第二通道初值：取 32 位非零常量，与第一通道错开 */
const OFFSET_B = 0x9e3779b9;

/**
 * 计算内容指纹
 *
 * @param content 已序列化的页面 content 字符串
 * @returns `${长度}-${通道A}-${通道B}`，全部 36 进制，短且可直接用作 Map key
 */
export function contentHash(content: string): string {
  let a = OFFSET_A >>> 0;
  let b = OFFSET_B >>> 0;
  for (let i = 0; i < content.length; i += 1) {
    const code = content.charCodeAt(i);
    // 必须用 Math.imul：直接相乘会超出 2^53 丢精度，FNV 的雪崩性随之消失
    a = Math.imul(a ^ code, PRIME_A) >>> 0;
    b = Math.imul(b ^ code, PRIME_B) >>> 0;
  }
  // 长度置于最前，长度不同必然指纹不同，不依赖哈希本身
  return `${content.length.toString(36)}-${a.toString(36)}-${b.toString(36)}`;
}
