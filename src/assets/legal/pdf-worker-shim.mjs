// 20261124-chenweihua：pdfjs 6.x worker 依赖 Map/WeakMap upsert 提案（getOrInsert/getOrInsertComputed），
// 旧版浏览器 worker 全局无此方法。先补最小 polyfill，再动态加载真实 worker，保证补丁先于 worker 代码执行
for (const C of [Map, WeakMap]) {
  if (!C.prototype.getOrInsert) {
    C.prototype.getOrInsert = function (k, v) { if (!this.has(k)) this.set(k, v); return this.get(k); };
  }
  if (!C.prototype.getOrInsertComputed) {
    C.prototype.getOrInsertComputed = function (k, fn) { if (!this.has(k)) this.set(k, fn(k)); return this.get(k); };
  }
}
import('pdfjs-dist/build/pdf.worker.min.mjs');