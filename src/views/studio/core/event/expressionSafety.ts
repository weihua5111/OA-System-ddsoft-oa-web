/**
 * 表达式 / URL 安全基座（STUDIO-FE-08）。
 *
 * 意图：事件表达式与数据绑定表达式共用同一套硬限制与逃逸黑名单，
 * 禁止任何原型链 / 宿主全局访问；解析与求值都设置上限，失败返回而不抛出。
 * 约束：纯函数 / 常量，不碰 DOM；本模块不执行任何动态代码。
 */

/** 表达式源串长度上限（事件与数据 DSL 共用） */
export const MAX_EXPR_LEN = 500;
/** 求值嵌套深度上限 */
export const MAX_EVAL_DEPTH = 20;
/** 单次求值节点步数上限（防超宽 AST 放大） */
export const MAX_EVAL_STEPS = 100;
/** 解析递归深度上限（防深层括号 / 一元运算） */
export const MAX_PARSE_DEPTH = 24;

/**
 * 明确禁止作为标识符 / 成员名 / 根键出现的逃逸名称。
 * 只列宿主全局与原型链关键键，不误伤业务常用字段（如 name / title / status）。
 */
const DANGEROUS_IDENTIFIERS: ReadonlySet<string> = new Set([
  // 原型链
  'constructor',
  'prototype',
  '__proto__',
  'caller',
  'callee',
  'arguments',
  // 宿主 / 浏览器全局
  'window',
  'globalThis',
  'global',
  'self',
  'document',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'Worker',
  'importScripts',
  'postMessage',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'cookie',
  'alert',
  'confirm',
  'prompt',
  'setTimeout',
  'setInterval',
  'clearTimeout',
  'clearInterval',
  'queueMicrotask',
  // 代码执行 / 模块加载
  'eval',
  'Function',
  'require',
  'import',
  'process',
  'module',
  'exports'
]);

/**
 * 是否危险标识符。
 * 除黑名单外，统一拦截 `__xxx__` 形式的原型魔法键（__proto__ / __defineGetter__ 等）。
 */
export function isDangerousIdentifier(name: string): boolean {
  if (!name) return false;
  if (DANGEROUS_IDENTIFIERS.has(name)) return true;
  return name.length > 4 && name.startsWith('__') && name.endsWith('__');
}

/** 成员段是否危险（数字索引安全） */
export function isDangerousSegment(seg: string | number): boolean {
  return typeof seg === 'string' && isDangerousIdentifier(seg);
}

/**
 * 仅读取对象自有属性，且拒绝原型链危险键。
 * 用于表达式路径求值，避免 `constructor` / `__proto__` 沿原型链取到函数或原型对象。
 */
export function readOwnProperty(target: unknown, key: string): unknown {
  if (target == null || (typeof target !== 'object' && typeof target !== 'function')) return undefined;
  if (isDangerousIdentifier(key)) return undefined;
  if (!Object.hasOwn(target, key)) return undefined;
  return (target as Record<string, unknown>)[key];
}

/**
 * 动作 openUrl 的协议底线（与 utils/safeUrl 同口径，供纯动作执行器离线单测使用）。
 * 去掉控制字符 / 空白后判断，阻断 `java\nscript:` 之类混淆写法。
 */
export function isDangerousActionUrl(raw: string): boolean {
  // eslint-disable-next-line no-control-regex, unicorn/escape-case -- 需剔除控制字符，避免 java\nscript: 等混淆写法
  const normalized = raw.replace(/[\u0000-\u0020\u007f]+/g, '').toLowerCase();
  if (!normalized) return true;
  // eslint-disable-next-line no-script-url -- 黑名单需要匹配该协议字面量
  if (normalized.startsWith('javascript:')) return true;
  if (normalized.startsWith('data:') || normalized.startsWith('vbscript:') || normalized.startsWith('file:')) {
    return true;
  }
  return false;
}

/** 安全数值计时源：Node / jsdom / 浏览器均可用，缺失时回落 Date.now */
export function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
}

export { DANGEROUS_IDENTIFIERS };
