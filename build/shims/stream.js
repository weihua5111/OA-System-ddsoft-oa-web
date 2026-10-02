/**
 * Node 内置模块 `stream` 的浏览器端空实现（Vite 专用 shim，见 vite.config.mts 的 resolve.alias）。
 *
 * 为什么需要它：jszip 的 package.json 里写了 browser 字段映射
 *   "readable-stream" -> "./lib/readable-stream-browser.js"
 * 而 readable-stream-browser.js 的内容只有一行 `module.exports = require("stream")`。
 * 它自己的注释说明了意图：打包器（browserify/webpack4）通常会为 "stream" 提供 shim，
 * 这样最终产物里只保留一份 stream 实现、体积更小。Vite 不做自动 polyfill，
 * 于是把这个 require 变成 browser-external 桩，访问任意属性都打印一条
 *   Module "stream" has been externalized for browser compatibility.
 * 的 console.warn——就是控制台里刷屏的那条。
 *
 * 为什么是「空实现」而不是装 stream-browserify / readable-stream：
 * 浏览器端真正引用 stream 的只有三处，而且都只是「能力探测」，拿不到值时的行为本来就是正确的：
 *   1) jszip/lib/support.js
 *        try { exports.nodestream = !!require("readable-stream").Readable } catch { = false }
 *      取不到 Readable 时 nodestream = false，继而 lib/stream/StreamHelper.js 里
 *      `if (support.nodestream)` 分支不会加载 NodejsStreamOutputAdapter。
 *      浏览器本来就不该支持 node stream，false 才是期望值。
 *   2) iconv-lite（@kenjiuno/msgreader 读 .msg 时用到）
 *        try { stream_module = require("stream") } catch {}
 *        if (stream_module && stream_module.Transform) { enableStreamingAPI() }
 *        else { encodeStream/decodeStream = 抛错 }
 *      同样是探测，取不到就走「不启用流式 API」分支，与现状一致。
 *   3) xz-decompress（@file-viewer 解 .xz 用）
 *        module.exports = factory(require("stream/web"))，内部探 TransformStream。
 *      同理，拿不到时走自身降级分支。
 * 若塞一份真实 polyfill（readable-stream 还要连带 buffer/events/util，会引出更多外部化告警），
 * 反而会把 jszip 的 nodestream 翻成 true、把只在 Node 有意义的适配器拉进浏览器包，属于帮倒忙。
 *
 * 依赖实际引用的是 `stream`、`stream/web`、`stream/consumers` 三个入口
 * （分别来自 jszip + iconv-lite、xz-decompress），三者在 vite.config.mts 里都以正则
 * 精确匹配指向本文件，所以这里把各入口常见的导出名一并列出（值都是 undefined）。
 *
 * 因此这里保持「所有导出都是 undefined」——运行时行为与改造前逐字一致，只是不再刷告警。
 * 若将来某个依赖真的要在浏览器里跑流式读写，别改这个文件，应该单独引入 polyfill 并只别名给那个包。
 */
// stream 主入口
export const Stream = undefined;
export const Readable = undefined;
export const Writable = undefined;
export const Duplex = undefined;
export const Transform = undefined;
export const PassThrough = undefined;
export const pipeline = undefined;
export const finished = undefined;
// stream/web 子路径（xz-decompress 探测 TransformStream）
export const ReadableStream = undefined;
export const WritableStream = undefined;
export const TransformStream = undefined;
// stream/consumers 子路径
export const arrayBuffer = undefined;
export const blob = undefined;
export const buffer = undefined;
export const json = undefined;
export const text = undefined;
