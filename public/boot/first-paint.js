/*
 * 首帧标题同步脚本（原 index.html 内联 <script>，20261115 外置以移除 CSP unsafe-inline）。
 *
 * 必须是**同步、无 defer/module** 的外部脚本，放在 <head> 内：应用宫格打开的新窗口
 * 会把应用名放在 _title 参数上，这里要在首帧渲染前替换标签标题，避免先显示构建期
 * 标题再跳变。script-src 'self' 允许同源外部脚本，不需要 'unsafe-inline'。
 */
(function () {
  var match = /[?&]_title=([^&#]*)/.exec(window.location.search);
  if (!match) return;
  try {
    document.title = decodeURIComponent(match[1]);
  } catch (e) {
    // 编码异常时保持构建期标题
  }
})();
