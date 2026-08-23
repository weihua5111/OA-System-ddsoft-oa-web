const fs = require('fs');
const path = require('path');
const bad = JSON.parse(fs.readFileSync('/tmp/bad-vue.json', 'utf8'));
const allFiles = [];
function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    const st = fs.statSync(p);
    if (st.isDirectory()) {
      if (!p.includes('node_modules') && !p.includes('.git') && !p.includes('dist')) walk(p);
    } else if (/\.(vue|ts|tsx|js|jsx)$/.test(p) && !p.includes('node_modules')) allFiles.push(p);
  }
}
walk('src');
const contents = new Map();
for (const f of allFiles) {
  try { contents.set(f, fs.readFileSync(f, 'utf8')); } catch { /* ignore */ }
}
const safeDelete = [];
const used = [];
for (const b of bad) {
  const file = b.f;
  let size = 0;
  try { size = fs.statSync(file).size; } catch { /* missing */ }
  const base = path.basename(file).replace(/\.vue$/, '');
  const kebab = base.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  const refs = [];
  const normFile = file.replace(/\\/g, '/');
  for (const [f, content] of contents) {
    if (f.replace(/\\/g, '/') === normFile) continue;
    const patterns = [
      new RegExp(`from\\s+['"][^'"]*${base}['"]`),
      new RegExp(`import\\s*\\(\\s*['"][^'"]*${base}['"]`),
      new RegExp(`import\\s+${base}\\s+from`),
      new RegExp(`components:\\s*{[^}]*${base}[^}]*}`),
      // 模板组件标签（PascalCase 或 kebab-case）
      new RegExp(`<${base}[\\s/>]`),
      new RegExp(`<${kebab}[\\s/>]`),
      new RegExp(`['"]${base}['"]`), // 路由/注册字符串（如 extended-views key）
      new RegExp(`${base}\\b`) // 宽松兜底：出现即视为被引用（宁可保守）
    ];
    if (patterns.some(p => p.test(content))) refs.push(path.relative('src', f));
  }
  if (refs.length === 0) safeDelete.push({ file, size });
  else used.push({ file, refs: refs.slice(0, 4) });
}
console.log('========== SAFE TO DELETE (no references at all) ==========');
safeDelete.forEach(x => console.log(`${x.size}B\t${x.file}`));
console.log(`\ncount: ${safeDelete.length}`);
fs.writeFileSync('/tmp/safe-delete.json', JSON.stringify(safeDelete.map(x => x.file), null, 1));
console.log('\n========== USED (need fix) ==========');
used.forEach(x => console.log(`${x.file}\t<- ${x.refs.join(', ')}`));
console.log(`\ncount: ${used.length}`);
