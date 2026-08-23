/**
 * 用 @vitejs/plugin-vue 的真实 transform 逻辑逐个处理 src 下全部 .vue，
 * 精确定位 vite build 图内会真实失败的 SFC（与扫描脚本不同，完全等同 vite 编译路径）。
 */
const fs = require('fs');
const path = require('path');
const { createServer } = require('vite');

const root = process.cwd();
const vueFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walk(p);
    } else if (entry.name.endsWith('.vue')) {
      vueFiles.push(p);
    }
  }
}
walk(path.join(root, 'src'));

(async () => {
  const server = await createServer({
    root,
    logLevel: 'error',
    server: { middlewareMode: true },
    optimizeDeps: { noDiscovery: true }
  });
  const fails = [];
  for (const file of vueFiles) {
    const id = file.split(path.sep).join('/');
    try {
      await server.transformRequest('/@fs/' + id.replace(/^([A-Za-z]):/, '/$1'));
    } catch (e) {
      const msg = String((e && e.message) || e).split('\n')[0];
      fails.push({ file: id.replace(root.split(path.sep).join('/') + '/', ''), msg });
    }
  }
  await server.close();
  console.log(`TOTAL: ${vueFiles.length}, REAL FAILS: ${fails.length}`);
  for (const f of fails) console.log(`--- ${f.file}\n    ${f.msg}`);
})().catch(e => {
  console.error('FATAL', e);
  process.exit(1);
});