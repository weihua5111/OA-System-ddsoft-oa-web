/**
 * 示例：遍历当前页，在插件自己的面板里列出填充 / 描边 / 文本色。
 * 20260919-chenweihua
 */
(async function () {
  var nodes = await studio.getPageNodes();
  var counts = new Map();

  function add(color) {
    if (typeof color !== 'string' || !color) return;
    counts.set(color, (counts.get(color) || 0) + 1);
  }

  function walkPaint(paint) {
    if (!paint || typeof paint !== 'object') return;
    if (paint.type === 'solid') add(paint.color);
    if (Array.isArray(paint.stops)) {
      paint.stops.forEach(function (stop) {
        add(stop && stop.color);
      });
    }
  }

  nodes.forEach(function (node) {
    var style = node.style || {};
    walkPaint(style.fill);
    add(style.stroke && style.stroke.color);
    add(style.color);
  });

  var list = document.getElementById('list');
  if (!list) return;
  var rows = Array.from(counts.entries()).sort(function (a, b) {
    return b[1] - a[1];
  });
  if (!rows.length) {
    list.textContent = '当前页没有可统计的颜色';
    return;
  }
  list.innerHTML = rows
    .map(function (row) {
      var color = String(row[0]).replace(/[&<>"']/g, function (ch) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
      });
      return '<div class="row"><i style="background:' + color + '"></i><span>' + color + '</span><b>' + row[1] + '</b></div>';
    })
    .join('');
})();
