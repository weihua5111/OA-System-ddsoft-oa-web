const fs = require('fs');

// ProcessCcTask / ProcessMyApply：纯 script 组件（render 函数），完全缺 script 标签
for (const f of [
  'src/views/_business/workflow/workflow/components/ProcessCcTask.vue',
  'src/views/_business/workflow/workflow/components/ProcessMyApply.vue'
]) {
  let s = fs.readFileSync(f, 'utf8');
  s = s.replace(/^\uFEFF/, '');
  s = '<script lang="ts">\n' + s;
  if (!s.trimEnd().endsWith('</script>')) s = s.trimEnd() + '\n</script>\n';
  fs.writeFileSync(f, s, 'utf8');
  console.log('wrapped with script tags:', f);
}

// examples.vue：JSDoc 在 template 前 → 移到 template 之后、style/script 前
const g = 'src/components/PdfViewer/examples.vue';
let t = fs.readFileSync(g, 'utf8');
t = t.replace(/^\uFEFF/, '');
const tplIdx = t.indexOf('<template>');
if (tplIdx > 0) {
  const prefix = t.slice(0, tplIdx).trim();
  const rest = t.slice(tplIdx);
  t = rest + '\n' + prefix + '\n';
  fs.writeFileSync(g, t, 'utf8');
  console.log('examples.vue: moved JSDoc after template');
}
