/*
 * 首屏主题boot（20261120-chenweihua）
 *
 * 解决的问题：index.html 的 #app-loading 只在 @media (prefers-color-scheme: dark)
 * 下变暗——那是**操作系统**的深色偏好，而本系统的深色是**用户设置**
 * （themeSettings.themeScheme / themeScheme 缓存在 localStorage）。
 * 于是用户在应用里选了深色、但系统是浅色时，加载屏仍然是白底，出现
 * 「白屏闪一下再变黑」。本脚本在首帧前把 <html> 的 dark class 与 color-scheme
 * 提前定好，加载屏样式按 html.dark 分支，不再依赖系统媒体查询。
 *
 * 必须同步、无 defer/module，放在 <head> 里、早于 #app-loading 的样式生效。
 * 判定顺序：缓存里的明确设置 > 系统偏好（auto/无缓存时）。
 * script-src 'self'，同源外部脚本，不需要 'unsafe-inline'。
 */
(function () {
  function osPrefersDark() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    } catch (e) {
      return false;
    }
  }

  function cachedScheme() {
    try {
      var raw = localStorage.getItem('themeSettings');
      if (raw) {
        var settings = JSON.parse(raw);
        if (settings && typeof settings.themeScheme === 'string') return settings.themeScheme;
      }
      var single = localStorage.getItem('themeScheme');
      if (single) return JSON.parse(single);
    } catch (e) {
      /* 缓存损坏按未设置处理，回落到系统偏好 */
    }
    return null;
  }

  var scheme = cachedScheme();
  // 'dark' 明确深色；'light' 明确浅色；'auto'/未知/无缓存 → 跟随系统
  var dark = scheme === 'dark' ? true : scheme === 'light' ? false : osPrefersDark();

  if (!dark) return;

  document.documentElement.classList.add('dark');
  document.documentElement.style.colorScheme = 'dark';

  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta && !meta.getAttribute('content-booted')) {
    meta.setAttribute('content', '#1c1c1e');
    meta.setAttribute('content-booted', '1');
  }
})();
