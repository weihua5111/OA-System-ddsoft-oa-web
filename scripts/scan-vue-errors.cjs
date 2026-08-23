/**
 * 全量扫描 src/ 下所有 .vue 文件，模拟 vite @vitejs/plugin-vue 的真实编译路径
 * （compileTemplate + compileScript 均传入 fs/id 等参数），
 * 输出真实构建失败的文件清单，用于一次性定位项目预存断链。
 */
const fs = require('fs');
const path = require('path');
const { parse, compileTemplate, compileScript } = require('@vue/compiler-sfc');

const root = path.resolve('src');
const fails = [];
let total = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules') continue;
      walk(p);
    } else if (entry.name.endsWith('.vue')) {
      total++;
      const src = fs.readFileSync(p, 'utf-8');
      const id = p.replace(/\\/g, '/').replace(/^src/, '/src');
      try {
        const { descriptor, errors } = parse(src, { filename: p });
        if (errors && errors.length) {
          fails.push({ file: p, phase: 'parse', msg: errors.map(e => e.message || e).slice(0, 2).join('; ') });
          continue;
        }
        if (descriptor.template) {
          const r = compileTemplate({
            source: descriptor.template.content,
            filename: p,
            id,
            scoped: !!descriptor.styles.length,
            isProd: true,
            compilerOptions: { bindingMetadata: undefined }
          });
          if (r.errors && r.errors.length) {
            fails.push({ file: p, phase: 'template', msg: r.errors.map(e => e.message || e).slice(0, 2).join('; ') });
            continue;
          }
        }
        if (descriptor.script || descriptor.scriptSetup) {
          try {
            compileScript(descriptor, { id, fs: { fileExists: f => fs.existsSync(f), readFile: f => fs.readFileSync(f, 'utf-8') } });
          } catch (e) {
            fails.push({ file: p, phase: 'script', msg: String(e.message || e).split('\n')[0] });
          }
        }
      } catch (e) {
        fails.push({ file: p, phase: 'parse-fatal', msg: String(e.message || e).split('\n')[0] });
      }
    }
  }
}

walk(root);

console.log(`TOTAL .vue files: ${total}`);
console.log(`FAILED: ${fails.length}`);
for (const f of fails) {
  console.log(`--- [${f.phase}] ${f.file}`);
  console.log(`    ${f.msg}`);
}