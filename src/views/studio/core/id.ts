/**
 * 节点 ID 生成器
 *
 * 画布上的每个节点都需要一个在**当前文档内唯一**的字符串 ID（用作渲染 key、命中测试索引、
 * 参考线候选表的键）。约束有三条：
 * 1. 生成必须便宜 —— 拖入素材、复制粘贴、批量展开组件时会在循环里连续调用上千次；
 * 2. 同一会话内绝不重复，否则 Vue 的 key 冲突会导致节点错位渲染；
 * 3. 跨会话也要不冲突 —— 两个人同时编辑同一份文档再合并时，两边的自增序号必然撞车。
 *
 * 做法是「会话前缀 + 自增序号」：前缀在模块加载时随机生成一次，
 * 比 UUID 便宜一到两个数量级，也不需要加密强度 —— 这里只要防撞，不要不可预测。
 */

/** 会话前缀：模块加载时确定，刷新页面即换新，保证跨会话不撞车 */
const SESSION_PREFIX = Math.random().toString(36).slice(2, 10);

/**
 * 自增序号
 *
 * 20260916-chenweihua: 用普通变量而非模块级计数器对象，
 * 单线程下自增是原子的；如果将来把 ID 生成移进 Worker，这里必须换成 Atomics。
 */
let sequence = 0;

/**
 * 生成一个新 ID
 *
 * @param prefix 业务前缀，便于在调试时一眼看出节点类型（如 `txt` / `rect` / `grp`）
 */
export function nextId(prefix = 'n'): string {
  sequence += 1;
  return `${prefix}_${SESSION_PREFIX}${sequence.toString(36)}`;
}
