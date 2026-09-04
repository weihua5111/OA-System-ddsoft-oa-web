/**
 * 校验 uno.config.ts safelist 中的图标类名是否真实存在于对应图标集。
 * 构建期 unocss 只会为「加载失败」的图标打一条警告，不会列出全部失效项，
 * 因此用脚本一次性枚举，避免逐个 build 试错。
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const config = fs.readFileSync(path.join(root, 'uno.config.ts'), 'utf8');

// 只取 safelist 区间，避免把 collections / rules 里的字符串也算进来
const start = config.indexOf('safelist: [');
const end = config.indexOf('\n  ],', start);
const safelistBlock = config.slice(start, end);
const entries = [...safelistBlock.matchAll(/'([^']+)'/g)].map(m => m[1]);

const collections = {
  carbon: '@iconify-json/carbon',
  'material-symbols': '@iconify-json/material-symbols',
  'material-icon-theme': '@iconify-json/material-icon-theme',
  'ant-design': '@iconify-json/ant-design',
  ic: '@iconify-json/ic',
  mdi: '@iconify-json/mdi',
  uil: '@iconify-json/uil',
  quill: '@iconify-json/quill',
  hugeicons: '@iconify-json/hugeicons',
  gridicons: '@iconify-json/gridicons',
  'simple-icons': '@iconify-json/simple-icons',
  lucide: '@iconify-json/lucide',
  fluent: '@iconify-json/fluent',
  tabler: '@iconify-json/tabler'
};

const cache = {};
function loadIconset(prefix) {
  if (cache[prefix]) return cache[prefix];
  const pkg = collections[prefix];
  const file = path.join(root, 'node_modules', pkg, 'icons.json');
  if (!fs.existsSync(file)) return (cache[prefix] = null);
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  return (cache[prefix] = new Set([...Object.keys(json.icons || {}), ...Object.keys(json.aliases || {})]));
}

// 本地集合由目录中的 SVG 文件名决定
function loadLocal() {
  const dir = path.join(root, 'src/assets/svg-icon');
  if (!fs.existsSync(dir)) return new Set();
  return new Set(fs.readdirSync(dir).filter(f => f.endsWith('.svg')).map(f => f.replace(/\.svg$/, '')));
}

// presetIcons 同时接受 `i-<集合>-<图标>` 与 `i-<集合>:<图标>` 两种分隔符
const prefixNames = [...Object.keys(collections), 'local'].sort((a, b) => b.length - a.length);
const local = loadLocal();

const checked = [];
const skipped = [];
const invalid = [];

for (const entry of entries) {
  // presetIcons 的图标类名形如 i-<collection>-<icon> 或 i-<collection>:<icon>
  const m = /^i-(.+)$/.exec(entry);
  if (!m) {
    skipped.push(entry);
    continue;
  }
  const rest = m[1];
  const hit = prefixNames.find(p => rest.startsWith(`${p}-`) || rest.startsWith(`${p}:`));
  if (!hit) {
    skipped.push(entry);
    continue;
  }
  const iconName = rest.slice(hit.length + 1);
  if (hit === 'local') {
    checked.push(entry);
    if (!local.has(iconName)) invalid.push({ entry, collection: hit, icon: iconName });
    continue;
  }
  const set = loadIconset(hit);
  if (!set) {
    skipped.push(entry);
    continue;
  }
  checked.push(entry);
  if (!set.has(iconName)) invalid.push({ entry, collection: hit, icon: iconName });
}

console.log(`safelist 条目总数: ${entries.length}`);
console.log(`按图标类名校验: ${checked.length}，未按图标形式识别: ${skipped.length}`);
if (skipped.length) console.log(`  未识别: ${skipped.join(', ')}`);
console.log(`\n❌ 无效图标: ${invalid.length}`);
for (const it of invalid) {
  const set = it.collection === 'local' ? local : loadIconset(it.collection);
  const near = [...set].filter(n => n.includes(it.icon.split('-')[0])).slice(0, 6);
  console.log(`  ${it.entry}  (集: ${it.collection}, 名: ${it.icon})`);
  if (near.length) console.log(`      同名族候选: ${near.join(', ')}`);
}
