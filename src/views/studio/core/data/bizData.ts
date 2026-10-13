/**
 * 业务组件统一取数层。
 *
 * 20261013-chenweihua
 *
 * 为什么要它（真实状况，不是设计洁癖）：
 *   biz/ 下 74 个 *Viewer.vue 各自在文件里写一份 defaultXxx 常量当兜底，
 *   再用 `props.config?.x || defaultXxx` 取值。这套写法有个隐蔽且高频的坑：
 *   `||` 会把 0 / false / '' 一并当成「没给」，于是「配置里明确写了 0 条」
 *   也会静默显示成 mock 的 8 条 —— 用户看到的永远不是自己配的东西。
 *   而且 74 份各写各的，改一次口径要动 74 个文件，没有一处能测。
 *
 * 这里给出唯一口径（行业里所谓 data source resolver）：
 *   运行时快照(预览真实取数) > config 静态值 > 组件自带 mock > 空
 * 目标就是用户那句话：「不管是真数据还是假数据，有数据就先显示」。
 *
 * 刻意不重写取数能力：真实 HTTP 走已有的 fetchDataSource（含 isSafeHttpUrl
 * 白名单），本文件只解决「优先级与类型守卫」这一层。
 */

/** 空值判定：只有 null / undefined 算「没给」。
 *  绝不能用 !v 或 v ?? fallback 的思路把 0/false/'' 当空 —— 那正是旧写法的 bug。 */
function isAbsent(v: unknown): boolean {
  return v === null || v === undefined;
}

/**
 * config 的入参类型。
 *
 * 20261013-chenweihua：原先写的是 `Record<string, unknown>`，但 74 个组件的
 * props.config 都是**具体的 interface**（如 QuickEntryConfig），
 * 而 interface 没有隐式索引签名 ⇒ 传进来直接 TS2345：
 *   "Index signature for type 'string' is missing in type 'QuickEntryConfig'."
 * type 而非 interface 可以隐式满足 Record，但 config 字段全是 interface，
 * 所以参数只约束到 `object`，取值改由下面的 readField 走安全索引。
 */
export type BizConfigLike = object | null | undefined;

/** 安全读一个字段。
 *  用 Object.hasOwn 而非 `config[key]`：
 *  沿原型链读到 toString/constructor 之类会返回函数，Array.isArray 虽能挡住
 *  数组误判，但标量场景会把函数当成合法值透传出去。
 *  （本项目 tsconfig target/lib 均为 ESNext，Object.hasOwn 是 ES2022 特性，可用；
 *   若将来降级到 ES2020 需换回 Object.prototype.hasOwnProperty.call） */
function readField(config: BizConfigLike, key: string): unknown {
  if (config === null || config === undefined) return undefined;
  if (!Object.hasOwn(config, key)) return undefined;
  return (config as Record<string, unknown>)[key];
}

/** 兜底取值上下文。
 *  用对象而不是第四个位置参数：mock 与 snapshot 都是数组，位置传参极易
 *  把两者写反，且这种错误 TS 查不出来（都是同类型），运行时表现是
 *  「接口数据永远不生效、却没有任何报错」。 */
export interface BizFallback<T> {
  /** 组件自带的兜底数据 */
  mock?: readonly T[];
  /** 预览态运行时真实取到的数据；非空时优先于 config */
  snapshot?: readonly T[] | null;
}

/**
 * 取数组型数据。
 *
 * @param config 组件拿到的 config（可能整个是 undefined）
 * @param key    数据字段名，如 'contacts'
 * @param fb     兜底：{ mock, snapshot }
 * @returns 一定是数组 —— 组件里可以直接 v-for，不用再判空
 */
export function resolveBizList<T>(config: BizConfigLike, key: string, fb?: BizFallback<T>): T[] {
  const mock = fb?.mock;
  const snapshot = fb?.snapshot;

  // 1) 运行时真实数据优先：预览页已经拉到最新就用它
  if (snapshot && snapshot.length > 0) return snapshot as T[];

  // 2) config 静态值。注意只拒 null/undefined：空数组是「明确要空」，必须尊重
  const raw = readField(config, key);
  if (!isAbsent(raw) && Array.isArray(raw)) return raw as T[];
  // 类型不符（配置面板写坏了）时落回 mock，而不是把对象丢给 v-for 让页面报错

  // 3) 组件自带 mock
  if (mock) return mock as T[];

  // 4) 都没有 → 空数组，组件渲染空态，不崩
  return [];
}

/**
 * 取标量数据（标题、数量、文案等）。
 * 与 resolveBizList 同样的优先级；0 / false / '' 都是有效值，会原样透传。
 */
export function resolveBizValue<T>(
  config: BizConfigLike,
  key: string,
  fb?: { mock?: T; snapshot?: T | null }
): T | null | undefined {
  const snapshot = fb?.snapshot;
  if (!isAbsent(snapshot)) return snapshot as T;
  const raw = readField(config, key);
  if (!isAbsent(raw)) return raw as T;
  return fb?.mock;
}
