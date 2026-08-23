const fs = require('fs');
const { parse } = require('@vue/compiler-sfc');
const bad = JSON.parse(fs.readFileSync('/tmp/bad-vue.json', 'utf8'));
for (const b of bad) {
  const f = b.f;
  if (!fs.existsSync(f)) { console.log(`## ${f}\n   [已删除]`); continue; }
  const src = fs.readFileSync(f, 'utf8');
  const lines = src.split('\n');
  const { errors } = parse(src, { filename: f });
  console.log(`## ${f}`);
  console.log(`   parse-err: ${errors.length} | scan-type: ${b.type} | ${b.msg}`);
  for (const e of errors) {
    if (!e.loc) continue;
    const ln = e.loc.start.line;
    console.log(`   >> L${ln}:${e.loc.start.column} ${(lines[ln - 1] || '').trim().slice(0, 130)}`);
    if (ln - 1 >= 0 && lines[ln - 2]) console.log(`      L${ln - 1}: ${lines[ln - 2].trim().slice(0, 110)}`);
  }
  if (!errors.length) {
    // parse 通过但 compile 失败（COMPILE/TPL 类）
    console.log(`   [parse ok, need compile check: ${b.type}]`);
  }
}
