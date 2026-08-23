/* eslint-disable no-console */
/**
 * 将项目中残留的 `moment` 导入替换为项目已安装的 `dayjs`。
 * 沿用项目既有修复模式（见 src/views/FormCreate/savePreview.vue: `import moment from 'dayjs'`），
 * 保留局部变量名 `moment` 以实现零改动调用点。
 * 对使用 `isSameOrBefore` / `isSameOrAfter` 的文件补齐 dayjs 插件注册。
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

const FILES = [
  'src/views/FormCreate/component/FcOpinion.vue',
  'src/views/formDesign/TargetChartNew.vue',
  'src/views/_business/meeting/meeting/meeting-add/index.vue',
  'src/views/_business/project/project/panels/CheckIn2Panel.vue',
  'src/views/_business/project/project/panels/CheckIn3Panel.vue',
  'src/views/_business/project/project/panels/CheckIn4Panel.vue',
  'src/views/_business/project/project/projectManagement/GanttChart.vue'
];

const PLUGIN_MAP = [
  ['isSameOrBefore', "import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';"],
  ['isSameOrAfter', "import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';"]
];

let changed = 0;

for (const rel of FILES) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) {
    console.log(`SKIP (missing): ${rel}`);
    continue;
  }

  let src = fs.readFileSync(abs, 'utf8');
  const before = src;

  // 1. moment -> dayjs
  src = src.replace(/import\s+moment\s+from\s+['"]moment['"];?/g, "import moment from 'dayjs';");

  // 2. 补齐所需插件的 import + extend
  const needed = PLUGIN_MAP.filter(([name]) => new RegExp(`\\.${name}\\s*\\(`).test(src));

  if (needed.length > 0) {
    const importLines = [];
    const extendLines = [];

    for (const [name, importStmt] of needed) {
      if (!src.includes(`dayjs/plugin/${name}`)) importLines.push(importStmt);
      if (!new RegExp(`moment\\.extend\\(${name}\\)`).test(src)) extendLines.push(`moment.extend(${name});`);
    }

    if (importLines.length > 0 || extendLines.length > 0) {
      const anchor = "import moment from 'dayjs';";
      const block = [anchor, ...importLines, '', ...extendLines].filter(l => l !== undefined).join('\n');
      src = src.replace(anchor, block);
    }
  }

  if (src !== before) {
    fs.writeFileSync(abs, src, 'utf8');
    console.log(`FIXED: ${rel}${needed.length ? ` (+plugins: ${needed.map(n => n[0]).join(', ')})` : ''}`);
    changed += 1;
  } else {
    console.log(`NOCHANGE: ${rel}`);
  }
}

console.log(`\nTotal changed: ${changed}`);
