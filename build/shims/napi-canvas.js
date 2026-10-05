/**
 * `@napi-rs/canvas` 的浏览器端空实现（Vite 专用 shim，见 vite.config.mts 的 resolve.alias）。
 *
 * 为什么需要它：@open-file-viewer/core 的懒加载预览链路会经 emf-converter 处理 EMF/WMF，
 * emf-converter 在 Node 环境下动态 `await import('@napi-rs/canvas')` 以开启 Node Canvas 渲染。
 * 但该包是纯 Node 原生模块（含 .node 二进制、内部 require('https')），Rollup 在构建期
 * 静态追踪这个动态 import 时，commonjs-resolver 报
 *   "Failed to resolve entry for package https" 直接中断整站构建。
 *
 * 为什么浏览器根本不需要它：emf-converter 的 createCanvas 降级链是
 *   OffscreenCanvas -> document.createElement('canvas') -> @napi-rs/canvas -> 报错返回 null。
 * 浏览器环境必然存在 OffscreenCanvas / document，loadNodeCanvas() 在
 *   `typeof OffscreenCanvas !== "undefined" || typeof document !== "undefined"`
 * 时直接返回 null，永远不会执行到 import('@napi-rs/canvas')。
 * 也就是说：这个 shim 纯粹为了骗过 Rollup 的静态解析，浏览器运行期不会被真实引用。
 *
 * 这里不导出 createCanvas（保持 undefined）：万一某条未来链路真的执行到这里，
 * emf-converter 调用 nodeCanvasModule.createCanvas 会抛 TypeError，被它外层 catch
 * 捕获后返回 null，行为等于「不支持 Canvas」，与浏览器降级预期一致。
 */
export {};