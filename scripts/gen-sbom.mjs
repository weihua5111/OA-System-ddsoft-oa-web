/**
 * 生成 CycloneDX SBOM（20261114 开源前独立安全审计 L4）。
 *
 * 为什么需要：本仓库依赖了若干冷门 / 非官方 scope 的包
 * （`@umoteam/editor`、`@file-viewer/*`、`@open-file-viewer/*` 等），
 * 开源后下游需要能核对「某个产物到底打包了哪些组件、来自哪个版本、完整性如何」。
 * 没有 SBOM 时，只能靠人肉翻 pnpm-lock。
 *
 * 实现取舍：
 *  - 不引入新依赖：直接解析 `pnpm-lock.yaml` 的 `packages:` 段（格式稳定，
 *    每项以 `  'name@version':` 开头，紧随 `resolution: {integrity: ...}`）；
 *  - 不联网：`purl` / `bom-ref` 由 lockfile 内的 name+version 拼出；
 *  - 20261115（审计 B6）：lockfile 不含 license 字段，因此额外从已安装的
 *    `node_modules/.pnpm/<pkg>/node_modules/<pkg>/package.json` 回填许可声明；
 *    未安装依赖时静默跳过（离线解析 lockfile 仍可用，只是无 license 字段）；
 *  - 输出 CycloneDX 1.5 JSON，可直接喂给 Dependency-Track / grype 等工具。
 *
 * 用法：
 *   pnpm sbom                      # 写到 sbom/oa-web-sbom.cdx.json
 *   node scripts/gen-sbom.mjs out.json
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const lockPath = resolve(root, 'pnpm-lock.yaml');
const outPath = resolve(root, process.argv[2] || 'sbom/oa-web-sbom.cdx.json');

const lines = readFileSync(lockPath, 'utf8').split('\n');

const start = lines.findIndex(line => line === 'packages:');
if (start < 0) {
  console.error('[sbom] 未找到 packages: 段，lockfile 结构可能已变更');
  process.exit(1);
}
const end = lines.findIndex((line, i) => i > start && /^[a-z]/.test(line));

/** `'@scope/pkg@1.2.3':` → { name, version }；同名多版本靠 version 区分 */
function parseSpec(spec) {
  const at = spec.lastIndexOf('@');
  if (at <= 0) return null;
  return { name: spec.slice(0, at), version: spec.slice(at + 1) };
}

const components = [];
let current = null;

for (let i = start + 1; i < (end < 0 ? lines.length : end); i += 1) {
  const line = lines[i];
  const header = line.match(/^ {2}'?([^':]+@[^']+)'?:\s*$/);
  if (header) {
    current = parseSpec(header[1]);
  } else if (current) {
    const integrity = line.match(/resolution: \{integrity: (sha\d+-[A-Za-z0-9+/=]+)\}/);
    if (integrity) {
      const purlName = current.name.replace(/^@/, '%40');
      const purl = `pkg:npm/${purlName}@${current.version}`;
      const [algorithm, digest] = integrity[1].split('-');

      components.push({
        type: 'library',
        'bom-ref': purl,
        name: current.name,
        version: current.version,
        purl,
        hashes: [{ alg: algorithm.toUpperCase().replace('SHA', 'SHA-'), content: digest }]
      });
      current = null;
    }
  }
}

components.sort((a, b) => a.purl.localeCompare(b.purl));

/**
 * 从 pnpm store 里收集 `name@version → license`。只做本地读取，不联网。
 * 包目录形如 `node_modules/.pnpm/<pkg>@<ver>_<peerhash>/node_modules/<pkg>/package.json`，
 * scope 包多一层 `@scope/`；以包内 package.json 为准，不受目录名里的 peer hash 影响。
 */
function packageJsonPaths(nm, name) {
  if (!name.startsWith('@')) return [resolve(nm, name, 'package.json')];
  try {
    return readdirSync(resolve(nm, name)).map(sub => resolve(nm, name, sub, 'package.json'));
  } catch {
    return [];
  }
}

/** 读单个包的许可声明；缺失/损坏时返回 null，不影响整体 SBOM */
function readLicenseFromPkg(pkgPath) {
  try {
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
    if (!pkg.name || !pkg.version) return null;
    let value = pkg.license;
    if (!value && Array.isArray(pkg.licenses)) {
      value = pkg.licenses
        .map(item => item?.type || item?.name)
        .filter(Boolean)
        .join(' OR ');
    }
    if (!value && typeof pkg.licenses === 'string') value = pkg.licenses;
    if (value && typeof value === 'object' && value.type) value = value.type;
    if (typeof value !== 'string' || !value.trim()) return null;
    return { key: `${pkg.name}@${pkg.version}`, value: value.trim() };
  } catch {
    return null;
  }
}

function collectInstalledLicenses() {
  const store = resolve(root, 'node_modules/.pnpm');
  if (!existsSync(store)) return new Map();
  const licenses = new Map();
  const entries = readdirSync(store, { withFileTypes: true }).filter(
    entry => entry.isDirectory() && entry.name !== 'node_modules'
  );
  for (const entry of entries) {
    const nm = resolve(store, entry.name, 'node_modules');
    let names = [];
    try {
      names = readdirSync(nm);
    } catch {
      names = []; // 该 store 条目没有 node_modules 子目录
    }
    const paths = names.filter(name => !name.startsWith('.')).flatMap(name => packageJsonPaths(nm, name));
    for (const pkgPath of paths) {
      const found = readLicenseFromPkg(pkgPath);
      if (found) licenses.set(found.key, found.value);
    }
  }
  return licenses;
}

const SPDX_ID_RE = /^[A-Za-z0-9.+-]+$/;
function toCycloneDxLicense(expression) {
  // 复合 SPDX 表达式保留原文；单个 id 用 license.id；
  // 其余（如 "UNLICENSED"、"See LICENSE"）用 license.name，避免生成非法 CycloneDX。
  if (/\s(OR|AND|WITH)\s|[()]/u.test(expression)) return [{ expression }];
  return SPDX_ID_RE.test(expression) ? [{ license: { id: expression } }] : [{ license: { name: expression } }];
}

const installedLicenses = collectInstalledLicenses();
let licensed = 0;
for (const component of components) {
  const found = installedLicenses.get(`${component.name}@${component.version}`);
  if (found) {
    component.licenses = toCycloneDxLicense(found);
    licensed += 1;
  }
}

const lockHash = createHash('sha256').update(readFileSync(lockPath)).digest('hex');

const bom = {
  bomFormat: 'CycloneDX',
  specVersion: '1.5',
  serialNumber: `urn:uuid:${createHash('sha256')
    .update(lockHash)
    .digest('hex')
    .slice(0, 32)
    .replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5')}`,
  version: 1,
  metadata: {
    timestamp: new Date().toISOString(),
    component: {
      type: 'application',
      name: 'oa-web',
      'bom-ref': 'oa-web'
    },
    properties: [
      { name: 'oa-web:lockfile-sha256', value: lockHash },
      { name: 'oa-web:generator', value: 'scripts/gen-sbom.mjs' },
      { name: 'oa-web:license-coverage', value: `${licensed}/${components.length}` }
    ]
  },
  components
};

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${JSON.stringify(bom, null, 2)}\n`);

console.log(`[sbom] 已写出 ${components.length} 个组件（其中 ${licensed} 个带许可声明）→ ${outPath}`);
if (installedLicenses.size === 0) {
  console.log('[sbom] 提示：未检测到已安装依赖，许可字段为空；pnpm install 后重跑可补齐');
}
