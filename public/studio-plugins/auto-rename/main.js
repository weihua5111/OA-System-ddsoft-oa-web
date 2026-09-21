/**
 * 示例：读选中图层，按「名称 序号」写回，再提交成一条撤销。
 * 20260919-chenweihua
 */
(async function () {
  var nodes = await studio.getSelection();
  if (!nodes.length) {
    await studio.notify('请先选中图层');
    return;
  }
  for (var i = 0; i < nodes.length; i += 1) {
    var node = nodes[i];
    var base = String(node.name || node.type || '图层').replace(/ \d+$/, '');
    await studio.updateNode(node.id, { name: base + ' ' + (i + 1) });
  }
  await studio.commit();
  await studio.notify('已重命名 ' + nodes.length + ' 个图层');
})();
