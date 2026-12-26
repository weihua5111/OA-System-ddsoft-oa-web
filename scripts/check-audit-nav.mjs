#!/usr/bin/env node
/**
 * 20261226-chenweihua：内控审计侧栏导航结构门禁。
 * 校验 nav.ts 中 AUDIT_CATEGORIES 与 AUDIT_NAV 的一致性：
 *   1. 每个 nav 分组必须且只能归属一个大类；大类不得引用不存在的分组；
 *   2. path 不重复；每个菜单项 icon 必须在 AUDIT_ICONS 中定义；
 *   3. 大类 icon 必须在 AUDIT_ICONS 中定义。
 * 任何一项失败即退出码 1，供 pre-commit / CI / 验收脚本调用。
 */
import { readFileSync } from 'node:fs';
import process from 'node:process';

const NAV_FILE = new URL('../src/views/audit/nav.ts', import.meta.url);
const source = readFileSync(NAV_FILE, 'utf8');
const errors = [];

const categoriesBlock = source.match(/export const AUDIT_CATEGORIES[^=]*=\s*\[([\s\S]*?)\n\];/);
if (!categoriesBlock) {
  console.error('[audit-nav] 未找到 AUDIT_CATEGORIES 定义');
  process.exit(1);
}

const categoryGroups = [];
const categoryBlocks = categoriesBlock[1].split(/\n\s*\},\s*\n\s*\{/);
for (const block of categoryBlocks) {
  const key = block.match(/key:\s*'([^']+)'/)?.[1] ?? '';
  const groups = block.match(/groups:\s*\[([\s\S]*?)\]/)?.[1] ?? '';
  const names = [...groups.matchAll(/'([^']+)'/g)].map(m => m[1]);
  if (!key) errors.push('存在缺少 key 的大类');
  if (names.length === 0) errors.push(`大类 ${key || '(未知)'} 未配置 groups`);
  names.forEach(name => categoryGroups.push({ key, name }));
}

const categoryGroupSet = new Set();
for (const { key, name } of categoryGroups) {
  if (categoryGroupSet.has(name)) errors.push(`分组「${name}」在 AUDIT_CATEGORIES 中重复出现（大类 ${key}）`);
  categoryGroupSet.add(name);
}

const navMatches = [
  ...source.matchAll(/\{\s*group:\s*'([^']+)',\s*path:\s*'([^']+)',\s*title:\s*'([^']+)',\s*icon:\s*'([^']+)'\s*\}/g)
];
if (navMatches.length === 0) errors.push('未解析到 AUDIT_NAV 菜单项');

const navGroups = new Set();
const pathSet = new Set();
const iconNames = new Set([...source.matchAll(/\n\s+([a-z0-9-]+):\s*'M[^']*'/g)].map(m => m[1]));

for (const [, group, path, title, icon] of navMatches) {
  navGroups.add(group);
  if (pathSet.has(path)) errors.push(`菜单 path 重复：${path}（${title}）`);
  pathSet.add(path);
  if (!iconNames.has(icon)) errors.push(`菜单「${title}」图标未定义：${icon}`);
  if (!categoryGroupSet.has(group)) errors.push(`分组「${group}」未归属任何大类（菜单 ${path}）`);
}

for (const { key, name } of categoryGroups) {
  if (!navGroups.has(name)) errors.push(`大类 ${key} 引用了不存在的分组：${name}`);
}

// 大类 icon 校验
const catIconMatches = [...categoriesBlock[1].matchAll(/icon:\s*'([^']+)'/g)].map(m => m[1]);
catIconMatches.forEach(icon => {
  if (!iconNames.has(icon)) errors.push(`大类图标未定义：${icon}`);
});

if (errors.length > 0) {
  console.error(`[audit-nav] FAIL：${errors.length} 处问题`);
  errors.forEach(error => console.error(`  - ${error}`));
  process.exit(1);
}

console.log(
  `[audit-nav] PASS：${categoriesBlock[1].match(/key:/g)?.length ?? 0} 个大类 / ${navGroups.size} 个分组 / ${navMatches.length} 个菜单，分组归属唯一且 path 无重复`
);
