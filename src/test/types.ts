/**
 * 全局测试/第三方模块类型声明。
 *
 * 说明：
 * - 本文件必须保持为「无顶层 import/export」的脚本文件：一旦成为模块，
 *   `declare module 'simple-mind-map'` 会被当作模块增强，TS2666 禁止在增强中
 *   使用 export default（并连带 TS2300 重复标识符）。
 * - `*.vue` 模块声明统一由 src/typings/shims-vue.d.ts 提供，此处不再重复声明
 *   （带顶层 import 的文件里写 `declare module '*.vue'` 会被当作模块增强，
 *   触发 TS2667/TS2666，且与全局 shim 重复）。
 * - 旧的 `declare module '@vue/test-utils'` VueWrapper 增强与 @vue/test-utils 2.x
 *   自带的 class 泛型签名冲突（TS2428/TS2430），且全仓无引用，已移除；
 *   旧的 `declare global { namespace Vi }` 增强同样无任何引用（vitest 自带类型），
 *   且在脚本文件中会触发 no-namespace，一并移除。
 */

/**
 * simple-mind-map@0.14.0-fix.3 的 package.json 指向缺失的 types/index.d.ts
 * （TS7016）。仅为 TaskSubtaskPanel 的动态 import 边界提供宽松模块类型，
 * 运行时仍加载真实产物。
 */
// simple-mind-map 的 ambient 模块声明统一由 src/typings/third-party.d.ts 提供（避免 TS2300 重复标识符）。
