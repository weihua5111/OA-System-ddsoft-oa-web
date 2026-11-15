/*
 * Loading 屏系统名同步脚本（原 index.html 内联 <script>，20261115 外置以移除 CSP unsafe-inline）。
 *
 * 与 GlobalLogo 的 h2 读同一份 localStorage 缓存（utils/site-settings.ts 的 CACHE_KEY）；
 * 无缓存时保留内置默认值，与 site-settings store 的 DEFAULTS.title 一致，不会出现文字跳变。
 * 必须放在 .loading-brand 元素之后同步执行；script-src 'self' 允许同源外部脚本。
 */
(function () {
  try {
    var raw = localStorage.getItem('oa-site-settings');
    var cached = raw ? JSON.parse(raw) : null;
    var title = cached && cached.title;
    var el = document.querySelector('.loading-brand');
    if (el && typeof title === 'string' && title) el.textContent = title;
  } catch (e) {
    // 缓存损坏或 localStorage 不可用：保留内置默认标题
  }
})();
