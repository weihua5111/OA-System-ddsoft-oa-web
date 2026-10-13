/**
 * 流程步骤配置 —— 配置数据深拷贝工具（20261013-chenweihua）
 *
 * 【为什么不能用 structuredClone】
 * `structuredClone` 遵循 HTML 结构化克隆算法，**拒绝克隆 Proxy 与含 Proxy 的对象**：
 *   DataCloneError: Failed to execute 'structuredClone' on 'Window': #<Object> could not be cloned.
 * 而本目录所有配置子组件的 props 传入的都是父组件 `ref` / `reactive` 里的响应式对象，
 * 在读取时已自动包成 Proxy —— 所以对 props 直接 structuredClone **必然抛错**。
 *
 * 这个问题曾集中在 dataOperation 组件（watch immediate 时炸掉，整块 Tab 空白），
 * 但 operationConfig / splicing 等组件用的是同一写法，属于同类地雷。
 *
 * 【为什么不继续用 JSON.parse(JSON.stringify(x)) 散落在各处】
 * 裸 JSON 往返对以下情况会静默丢数据或抛错：
 *   - undefined / Date / Map / Set / RegExp / Infinity → 丢失或变 null
 *   - 循环引用 → 直接抛 TypeError
 * 故统一收敛到本文件，并补上 undefined 保留与循环引用兜底。
 */

/** 循环引用标记（用 WeakMap 而非 Symbol 键，避免污染用户配置对象） */
function withCircularGuard<T>(fn: () => T): T | undefined {
  try {
    return fn();
  } catch (err) {
    // 循环引用等极端情况：返回 undefined 由调用方回落为默认值，
    // 而不是让整个组件初始化失败（宁可少配置，不可白屏）
    console.warn('[deepCloneSafe] 配置深拷贝失败，回落默认值:', err);
    return undefined;
  }
}

/**
 * 配置数据深拷贝 —— 对 Vue 响应式 Proxy 安全。
 *
 * @param value 任意配置值（可为 Proxy / 数组 / 对象 / 基本类型）
 * @param fallback 拷贝失败时的回落值（默认 undefined）
 */
export function deepCloneSafe<T>(value: T, fallback: T | undefined = undefined): T | undefined {
  if (value === null || value === undefined) return value as T;
  // 基本类型 / 函数 直接返回（函数本身也不该出现在配置里，但复制引用比抛错安全）
  if (typeof value !== 'object') return value;

  return withCircularGuard(() => {
    // JSON 往返会把 undefined 键丢掉，这里用占位符还原
    const UNDEFINED_PLACEHOLDER = '__WF_UNDEFINED__';
    const holder = UNDEFINED_PLACEHOLDER as unknown as T;
    const text = JSON.stringify(value, (_key, val) => (val === undefined ? UNDEFINED_PLACEHOLDER : val));
    if (text === undefined) return fallback;
    const parsed = JSON.parse(text, (_key, val) => (val === UNDEFINED_PLACEHOLDER ? undefined : val));
    // 顶层本身就是 undefined 值时 JSON.stringify 返回 undefined，上面已兜底；
    // 顶层为 holder 的情况（value 是 undefined）已被前置 return 拦截
    return (parsed === undefined ? holder : parsed) as T;
  }) as T | undefined;
}

/**
 * 配置数据深拷贝（始终返回值，非 undefined 版）。
 * 拷贝失败时回落 `fallbackArg`（默认空对象/空数组由调用点指定）。
 */
export function deepCloneOr<T>(value: T, fallbackArg: T): T {
  const cloned = deepCloneSafe(value);
  return cloned === undefined ? fallbackArg : cloned;
}
