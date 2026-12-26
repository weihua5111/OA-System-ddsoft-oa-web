/**
 * 全局测试类型声明。
 *
 * 说明：
 * - 本文件必须保持为「无顶层 import/export」的脚本文件：一旦成为模块，
 *   `declare module 'simple-mind-map'` 会被当作模块增强，TS2666 禁止在增强中
 *   使用 export default（并连带 TS2300 重复标识符）。vitest 类型改用内联
 *   `typeof import('vitest')` 引用，避免顶层 import。
 * - `*.vue` 模块声明统一由 src/typings/shims-vue.d.ts 提供，此处不再重复声明
 *   （带顶层 import 的文件里写 `declare module '*.vue'` 会被当作模块增强，
 *   触发 TS2667/TS2666，且与全局 shim 重复）。
 * - 旧的 `declare module '@vue/test-utils'` VueWrapper 增强与 @vue/test-utils 2.x
 *   自带的 class 泛型签名冲突（TS2428/TS2430），且全仓无引用，已移除。
 */

declare namespace Vi {
  interface Jest {
    fn: typeof import('vitest').vi.fn;
    spyOn: typeof import('vitest').vi.spyOn;
  }
}

/**
 * simple-mind-map@0.14.0-fix.3 未随包提供类型声明（TS7016）。
 * 仅为 TaskSubtaskPanel 的动态 import 边界提供宽松模块类型，运行时仍加载真实产物。
 */
declare module 'simple-mind-map' {
  const MindMap: any;
  export default MindMap;
}
