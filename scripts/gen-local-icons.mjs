/**
 * 20260822-性能优化-本地图标包生成脚本
 *
 * 背景：路由菜单图标名来自静态路由定义/后端数据，通过 @iconify/vue 在运行时
 * 逐批请求 /iconify-api（公网 Iconify API）拉取图标，实测每批 0.6~3.2 秒，
 * 是登录后界面卡顿的重要原因之一。
 *
 * 本脚本做的事：
 * 1. 扫描 src 下所有 ts/vue/js 源码，提取字符串里的 Iconify 图标名
 *    （支持 'collection:name'、'i-collection-name'、'i-collection:name'、
 *      'collection/name' 等项目中出现过的写法，统一归一化）；
 * 2. 从项目已安装的 @iconify-json/* 开发依赖中抽取这些图标的最小数据；
 * 3. 生成 src/assets/iconify/local-icon-bundle.json，应用启动时通过
 *    addCollection 预注册 → 菜单/路由图标零网络请求即时渲染；
 *    后台新配置的、包里没有的图标仍会走原有远程加载兜底。
 *
 * 用法：node scripts/gen-local-icons.mjs   （或 pnpm gen:icons）
 * 菜单/路由图标有新增时可重新执行。
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(SRC, 'assets/iconify/local-icon-bundle.json');

/**
 * 参与扫描的集合（与项目 devDependencies 中的 @iconify-json/* 对应）
 *
 * 20261030-chenweihua：新增 icon-park-outline。
 * 该集合是菜单管理里最常选的图标源之一（community 下已有 'icon-park-outline:xxx' 直接
 * 传给 SvgIcon 的写法）。之前不在清单里 → 不被扫描 → 不进离线包 → 生产环境只能等
 * Iconify 远程兜底；而生产的 /iconify-api 反代只在 vite dev server 上存在，nginx 没有，
 * 于是图标就是一片空白。加进来后与其余集合同样离线命中。
 * 注意：这里的顺序不能随意挪，normalizeIconName 按顺序做前缀匹配，
 * 出现互为前缀的集合名时要把长的放前面（当前 icon-park-outline 与 icon-park 不冲突，
 * 因为 icon-park 未加入本清单）。
 */
const COLLECTIONS = [
  'material-symbols', 'material-icon-theme', 'simple-icons', 'ant-design',
  'line-md', 'hugeicons', 'gridicons', 'carbon', 'lucide', 'tabler',
  'fluent', 'mdi', 'ion', 'uil', 'quill', 'ic', 'icon-park-outline'
];

/** 归一化：各种写法 → 'collection:name'（逻辑与 svg-icon.vue 保持一致） */
function normalizeIconName(raw) {
  let name = raw.trim();
  if (!name) return null;
  if (name.startsWith('i-')) name = name.slice(2);
  if (name.includes('/')) name = name.replace('/', ':');
  if (name.includes(':')) {
    const [prefix] = name.split(':');
    return COLLECTIONS.includes(prefix) ? name : null;
  }
  for (const c of COLLECTIONS) {
    if (name.startsWith(`${c}-`)) return `${c}:${name.slice(c.length + 1)}`;
  }
  return null;
}

/** 遍历收集源码文件 */
function collectFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'assets') continue;
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) collectFiles(full, out);
    else if (/\.(ts|vue|js|tsx|jsx)$/.test(entry)) out.push(full);
  }
  return out;
}

// ===== 1. 扫描提取 =====
const found = new Set();
// 'collection:name' 形式（引号内）
const reColon = new RegExp(`['"]((?:${COLLECTIONS.map(c => c.replace('-', '\\-')).join('|')}):[a-z0-9-]+)['"]`, 'g');
// 'i-...' UnoCSS 风格（引号内，允许内部含 ':' 与 '/'）
const reUno = /['"](i-[a-z0-9-]+(?::[a-z0-9-]+)?)['"]/g;

const files = collectFiles(SRC);
for (const f of files) {
  const text = readFileSync(f, 'utf8');
  for (const m of text.matchAll(reColon)) {
    const n = normalizeIconName(m[1]);
    if (n) found.add(n);
  }
  for (const m of text.matchAll(reUno)) {
    const n = normalizeIconName(m[1]);
    if (n) found.add(n);
  }
}

/**
 * 兜底种子清单：实测运行时出现过的图标请求（含工作台组件直接写死的图标），
 * 防止扫描遗漏；与扫描结果取并集。
 *
 * 20261030-chenweihua：追加 svg-icon.vue 里「裸名 → Iconify」兜底表用到的标准名。
 * 那张表是源码里的常量，扫描正则取不到「表值对应的运行时触发名」，一旦漏打包，
 * 生产环境（没有 /iconify-api 反代）就只能显示空白。新增兜底映射时必须同步这里。
 */
const SEED = [
  'line-md:menu-fold-left',
  'mdi:bullhorn-outline', 'mdi:chevron-left', 'mdi:chevron-right', 'mdi:star-outline',
  'material-symbols:apps', 'material-symbols:image-outline',
  'lucide:layout-template', 'lucide:shapes', 'lucide:users',
  'carbon:chat', 'carbon:document', 'carbon:user-certification',
  'fluent:book-information-24-regular', 'fluent:image-24-regular',
  'ant-design:palette-outlined', 'ant-design:smile-twotone',
  'ion:chatbubbles-outline',
  'mdi:folder-outline'
];
for (const s of SEED) found.add(s);

// ===== 2. 从 @iconify-json 抽取 =====
const byCollection = new Map();
for (const fullName of found) {
  const [prefix, name] = fullName.split(':');
  if (!byCollection.has(prefix)) byCollection.set(prefix, new Set());
  byCollection.get(prefix).add(name);
}

const bundle = [];
const missing = [];
const missingCollections = [];

for (const [prefix, names] of [...byCollection.entries()].sort()) {
  const jsonPath = path.join(ROOT, 'node_modules/@iconify-json', prefix, 'icons.json');
  if (!existsSync(jsonPath)) {
    missingCollections.push(prefix);
    names.forEach(n => missing.push(`${prefix}:${n}`));
    continue;
  }
  const source = JSON.parse(readFileSync(jsonPath, 'utf8'));
  const icons = {};
  let picked = 0;
  for (const name of [...names].sort()) {
    const data = source.icons[name];
    if (!data) {
      missing.push(`${prefix}:${name}`);
      continue;
    }
    icons[name] = data;
    picked++;
  }
  if (picked === 0) continue;
  const entry = { prefix, icons };
  if (source.width) entry.width = source.width;
  if (source.height) entry.height = source.height;
  bundle.push(entry);
}

// ===== 3. 输出 =====
mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(bundle));

const totalIcons = bundle.reduce((s, c) => s + Object.keys(c.icons).length, 0);
const sizeKB = Math.round(statSync(OUT).size / 1024);
console.log(`[gen-local-icons] 扫描源码文件: ${files.length} 个`);
console.log(`[gen-local-icons] 提取图标名(去重): ${found.size} 个`);
console.log(`[gen-local-icons] 成功打包: ${totalIcons} 个 / ${bundle.length} 个集合 → ${OUT}`);
console.log(`[gen-local-icons] 产物体积: ${sizeKB} KB`);
if (missing.length) {
  console.log(`[gen-local-icons] 未在集合中找到（保持远程兜底或为无效名）: ${missing.length} 个`);
  console.log('  ' + missing.slice(0, 40).join(', ') + (missing.length > 40 ? ' ...' : ''));
}
if (missingCollections.length) {
  console.log(`[gen-local-icons] 缺少 @iconify-json 包: ${missingCollections.join(', ')}`);
}
