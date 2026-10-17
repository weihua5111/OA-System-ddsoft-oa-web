/**
 * `xlsx`（SheetJS）的浏览器端空实现（Vite 专用 shim，见 vite.config.mts 的 resolve.alias）。
 *
 * 为什么需要它：xlsx 0.18.5 带原型污染（CVE-2023-30533）与 ReDoS（CVE-2024-22363），
 * 且 SheetJS 已停止 npm 发版、没有修复版，前端又要在浏览器里解析用户上传的表格，
 * 等于把漏洞入口摆在每个用户面前。自有代码已全部迁移到 exceljs，但
 * @open-file-viewer/core 的 office 预览插件仍把 xlsx 作为依赖持有，其 dist 里对
 * 风险格式走 `await import("xlsx")` 动态加载——Rollup 静态追踪到该动态 import 时
 * 会把整个 SheetJS 0.18.5（约 430KB）打进产物。
 *
 * 为什么浏览器运行期不需要它：文件预览的选路在 OpenFileViewerAdapter /
 * resolve-file-url 两道门禁处拦截（扩展名 + 响应头 Content-Type），风险格式
 * （xlsx/xls/xlsm/csv/ods/et/wps 等）根本不会送进 OFV 的渲染链路，
 * import("xlsx") 永远不执行。也就是说这个 shim 与 stream/napi-canvas 同性质：
 * 纯粹为了把不可达的漏洞代码从构建产物中剥掉，运行期不会被真实引用。
 *
 * 这里不导出任何成员（保持空 namespace）：万一某条未来链路绕过门禁执行到这里，
 * 调用方访问 XLSX.read / XLSX.CFB 会抛 TypeError，由外层 catch 收束为
 * 「该格式不支持」的降级分支，不会静默产出错误结果。
 */
export {};
