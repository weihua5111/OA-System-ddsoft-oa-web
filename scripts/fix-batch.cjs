const fs = require('fs');

// A. 前置 JSDoc 移入 script（文件头注释被当模板解析）
const filesA = [
  'src/components/office/EmbedPreview.vue',
  'src/components/office/OfficePdfPreview.vue',
  'src/components/office/OfficePreview.vue',
  'src/components/PdfViewer/examples.vue',
  'src/views/_business/workflow/workflow/components/ProcessCcTask.vue',
  'src/views/_business/workflow/workflow/components/ProcessMyApply.vue'
];
for (const f of filesA) {
  if (!fs.existsSync(f)) continue;
  let s = fs.readFileSync(f, 'utf8');
  s = s.replace(/^\uFEFF/, '');
  const m = s.match(/<(script|template|style)[\s>]/);
  if (!m) { console.log('A skip (no block tag):', f); continue; }
  const prefix = s.slice(0, m.index).trim();
  if (!prefix) { console.log('A skip (no prefix):', f); continue; }
  if (m[1] === 'script') {
    const rest = s.slice(m.index);
    const nl = rest.indexOf('\n');
    const newS = rest.slice(0, nl + 1) + prefix + '\n' + rest.slice(nl + 1);
    fs.writeFileSync(f, newS, 'utf8');
    console.log('A moved JSDoc into script:', f);
  } else {
    console.log('A skip (first block is ' + m[1] + '):', f);
  }
}

// B. taskMini configure 数组缺 ]
const b = 'src/views/_business/workflow/workflow/taskMini/configure.vue';
let t = fs.readFileSync(b, 'utf8');
t = t.replace(/['"]mode-label['"],\s*\{\s*active:\s*uiType === '3'\s*\}\">/g, `['mode-label', { active: uiType === '3' }]">`);
t = t.replace(/['"]mode-label['"],\s*\{\s*active:\s*uiType === '2'\s*\}\">/g, `['mode-label', { active: uiType === '2' }]">`);
fs.writeFileSync(b, t, 'utf8');
console.log('B fixed taskMini arrays');

// C. ContextMenuSearch 引号未闭合
const c = 'src/views/_common/system/system_temp_migrate/context-menu/modules/ContextMenuSearch.vue';
let u = fs.readFileSync(c, 'utf8');
u = u.replace(/label="状态 path="status"/, 'label="状态" path="status"');
fs.writeFileSync(c, u, 'utf8');
console.log('C fixed ContextMenuSearch quote');

// D. ApplyForm 第二个 script 合并到第一个
const d = 'src/views/_business/workflow/workflow/external/ApplyForm.vue';
let v = fs.readFileSync(d, 'utf8');
const firstClose = v.indexOf('</script>');
const idx2 = v.indexOf('<script setup lang="ts">', firstClose);
if (idx2 > 0) {
  const close = v.indexOf('</script>', idx2);
  const second = v.slice(idx2, close).replace(/<script setup lang="ts">/, '');
  v = v.slice(0, idx2) + v.slice(close + '</script>'.length);
  const c1 = v.lastIndexOf('</script>');
  v = v.slice(0, c1) + second + '\n' + v.slice(c1);
  fs.writeFileSync(d, v, 'utf8');
  console.log('D merged ApplyForm second script');
} else {
  console.log('D skip ApplyForm');
}
