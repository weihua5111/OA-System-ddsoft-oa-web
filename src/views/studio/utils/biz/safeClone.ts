/**
 * 2026-10-10 chenweihua
 * 设置块写回 store 前的安全深拷贝纯函数集。
 *
 * ── 为什么需要它（踩过的线上报错）──────────────────────────────
 * 报错：`DataCloneError: Failed to execute 'structuredClone' on 'Window':
 *        [object Object] could not be cloned.`
 * 阶段：mounted hook（来源组件未命名）。
 *
 * 根因：`ref([...]).value` / `reactive({...})` 取到的是 **Vue 响应式代理（Proxy）**，
 *   而 `structuredClone` 只认「结构化克隆算法」支持的原生对象，遇到 Proxy 一律抛
 *   `DataCloneError`。最小复现（已实测）：
 *     const a = ref([{ id: '1' }]);
 *     structuredClone(a.value);          // ❌ DataCloneError
 *     structuredClone([{ id: '1' }]);    // ✅ OK（同一份数据的字面量写法）
 *
 * 影响面：所有把「响应式数组」在 `onMounted` / 事件回调里写回 store 的 ConfigBlock，
 *   都是同一个坑。此前只有 ArticleListConfigBlock 在 mounted 时触发，故先在那里暴露。
 *
 * ── 用法 ─────────────────────────────────────────────────────
 *   commit({ apps: deepToRaw(apps.value) });        // 数组
 *   emit('update:modelValue', deepToRaw(local.value)); // 对象
 *
 * 优先用 deepToRaw：它对「嵌套对象 / 数组字段」同样成立，
 * 不会因为将来给数据结构加了一层就静默失效。
 * 只有在明确知道是一维扁平行、且追求最小开销时才用 toRawRows。
 *
 * 被依赖：components/panels/biz-configs/*（各 ConfigBlock 的 commit 路径）
 */

import { isProxy, isRef, toRaw } from 'vue';

/**
 * 把任意「含 Vue 响应式代理」的值深拷贝为纯 JS 值。
 *
 * 规则：
 *   - ref/computed → 先取 .value（自动解包一层）；
 *   - Proxy         → toRaw 剥壳，再递归其子属性；
 *   - 数组          → 逐项递归；
 *   - 普通对象      → 逐键递归（保持原型，不丢 Date/RegExp 之外的类实例字段）；
 *   - 其余原始值（含 Date/RegExp/Map/Set/函数）→ 原样返回。
 *
 * ⚠️ 不使用 structuredClone：它在 Proxy 上必抛，且在含函数/类实例时也会抛。
 *    本函数的目标是「能安全交给 store 并被 JSON 序列化」，不追求结构化克隆的全语义。
 *    Date 会被保留为 Date 实例；若 store 侧要求字符串，请在调用处自行转换。
 */
export function deepToRaw<T>(input: T): T {
  // ref / computed：解包一层后继续
  if (isRef(input)) return deepToRaw(input.value as T);

  // 响应式代理：剥壳后递归原始对象
  if (isProxy(input)) return deepToRaw(toRaw(input) as T);

  if (Array.isArray(input)) {
    return input.map(item => deepToRaw(item)) as unknown as T;
  }

  // 只递归「普通对象」：Date/RegExp/Map/Set/File 等有自己拷贝语义的直接返回原值，
  // 避免把一个 Date 拆成空对象 {}（这是手写深拷最容易翻车的地方）。
  if (input !== null && typeof input === 'object') {
    const proto = Object.getPrototypeOf(input);
    if (proto === Object.prototype || proto === null) {
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(input as Record<string, unknown>)) {
        out[key] = deepToRaw((input as Record<string, unknown>)[key]);
      }
      return out as unknown as T;
    }
    return input;
  }

  return input;
}

/**
 * 一维「扁平行对象」数组的轻量克隆：`toRaw(row)` 后浅拷。
 *
 * 适用：`FilterRow` / `AppItem` 这类「每行只有若干字符串/数字字段」的列表。
 * 相比 deepToRaw 每个元素少一次属性遍历，长列表（几百行）时更省。
 *
 * ⚠️ 仅限一维扁平行。行内若出现数组/对象字段，必须改用 deepToRaw，
 *    否则该字段会与 store 共享引用（后续编辑会「隔空」改到已提交的数据）。
 */
export function toRawRows<T extends object>(rows: readonly T[]): T[] {
  return rows.map(row => ({ ...toRaw(row) }));
}
