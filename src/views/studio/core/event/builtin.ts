/**
 * 内置变量求值（文档 34 §6.3 / E2-T6）。
 *
 * 意图：表达式里的 $pi / $mouseX 等只从本模块取值，禁止读 window 全局。
 * 20260923-chenweihua
 */

/** 运行期快照：由预览壳在 pointermove / 循环渲染时灌入 */
export interface BuiltinSnapshot {
  mouseX: number;
  mouseY: number;
  /** 循环渲染序号；非循环上下文为 -1 */
  index: number;
  /** 循环子项；非循环为 null */
  item: string | number | boolean | null;
}

/** 缺省快照：未注入时的安全零值 */
export function emptyBuiltinSnapshot(): BuiltinSnapshot {
  return { mouseX: 0, mouseY: 0, index: -1, item: null };
}

const BUILTIN_NAMES = new Set(['$pi', '$mouseX', '$mouseY', '$index', '$item']);

export function isBuiltinName(name: string): boolean {
  return BUILTIN_NAMES.has(name);
}

/**
 * 解析内置标识。未知名返回 undefined（交给表达式层判失败）。
 */
export function resolveBuiltin(
  name: string,
  snap: BuiltinSnapshot = emptyBuiltinSnapshot()
): string | number | boolean | null | undefined {
  switch (name) {
    case '$pi':
      return Math.PI;
    case '$mouseX':
      return snap.mouseX;
    case '$mouseY':
      return snap.mouseY;
    case '$index':
      return snap.index;
    case '$item':
      return snap.item;
    default:
      return undefined;
  }
}
