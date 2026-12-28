#!/usr/bin/env node
/**
 * 20261226-chenweihua：内控审计侧栏导航结构门禁。
 * 20261227：适配信息架构 v2（高频 AUDIT_NAV + 低频 AUDIT_MORE_NAV + 旧路由重定向 AUDIT_LEGACY_REDIRECTS）。
 * 校验：
 *   1. 每个高频菜单分组必须且只能归属一个大类；大类不得引用不存在的分组；
 *   2. 高频 + 低频 path 不重复、icon 在 AUDIT_ICONS 中定义、分组在各自清单中合法；
 *   3. 重定向源必须是旧路由 path，且不能仍出现在高频菜单中；
 *   4. 高频菜单规模限定为 7 大类 / 20–25 分组 / 120–160 项，防止后续再无序膨胀。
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

function parseItems(exportName) {
  const block = source.match(new RegExp(`export const ${exportName}[^=]*=\\s*\\[([\\s\\S]*?)\\n\\];`));
  if (!block) return null;
  return [
    ...block[1].matchAll(
      /\{\s*group:\s*'([^']+)',\s*path:\s*'([^']+)',\s*title:\s*'([^']+)',\s*icon:\s*'([^']+)'\s*\}/g
    )
  ].map(m => ({ group: m[1], path: m[2], title: m[3], icon: m[4] }));
}

const primary = parseItems('AUDIT_NAV');
const more = parseItems('AUDIT_MORE_NAV');
if (!primary || primary.length === 0) errors.push('未解析到 AUDIT_NAV 菜单项');
if (!more) errors.push('未解析到 AUDIT_MORE_NAV 低频菜单');

const iconNames = new Set([...source.matchAll(/\n\s+([a-z0-9-]+):\s*'M[^']*'/g)].map(m => m[1]));
const pathSet = new Set();
const navGroups = new Set();

for (const item of primary ?? []) {
  navGroups.add(item.group);
  if (pathSet.has(item.path)) errors.push(`菜单 path 重复：${item.path}（${item.title}）`);
  pathSet.add(item.path);
  if (!iconNames.has(item.icon)) errors.push(`菜单「${item.title}」图标未定义：${item.icon}`);
  if (!categoryGroupSet.has(item.group)) errors.push(`分组「${item.group}」未归属任何大类（菜单 ${item.path}）`);
}

const moreGroupsBlock = source.match(/export const AUDIT_MORE_GROUPS\s*=\s*\[([\s\S]*?)\]\s*as const/);
const moreGroups = new Set([...(moreGroupsBlock?.[1] ?? '').matchAll(/'([^']+)'/g)].map(m => m[1]));
if (moreGroups.size === 0) errors.push('未找到 AUDIT_MORE_GROUPS 低频分组定义');
for (const item of more ?? []) {
  if (pathSet.has(item.path)) errors.push(`高频/低频菜单 path 重复：${item.path}（${item.title}）`);
  pathSet.add(item.path);
  if (!iconNames.has(item.icon)) errors.push(`低频菜单「${item.title}」图标未定义：${item.icon}`);
  if (!moreGroups.has(item.group))
    errors.push(`低频分组「${item.group}」未在 AUDIT_MORE_GROUPS 中定义（${item.path}）`);
}

// 角色分组映射必须覆盖全部高频/低频分组（防止新增分组漏配角色导致全员可见或全员不可见）
const rolesBlock = source.match(/export const AUDIT_GROUP_ROLES[^=]*=\s*\{([\s\S]*?)\n\};/);
const moreRolesBlock = source.match(/export const AUDIT_MORE_GROUP_ROLES[^=]*=\s*\{([\s\S]*?)\n\};/);
for (const [block, groups, label] of [
  [rolesBlock, navGroups, 'AUDIT_GROUP_ROLES'],
  [moreRolesBlock, moreGroups, 'AUDIT_MORE_GROUP_ROLES']
]) {
  if (!block) {
    errors.push(`未解析到 ${label} 定义`);
  } else {
    for (const group of groups) {
      const keyPattern = new RegExp(`(?:'${group.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'|${group}):\\s*\\[[^\\]]*\\]`);
      if (!keyPattern.test(block[1])) errors.push(`${label} 缺少分组「${group}」`);
    }
  }
}

const redirectBlock = source.match(/export const AUDIT_LEGACY_REDIRECTS[^=]*=\s*\{([\s\S]*?)\n\};/);
const redirectSources = [];
for (const m of (redirectBlock?.[1] ?? '').matchAll(
  /(?:'([^']+)'|([A-Za-z_$][\w$]*)):\s*\{\s*to:\s*'([^']+)'([^}]*)\}/g
)) {
  redirectSources.push({
    from: m[1] ?? m[2],
    to: m[3],
    external: /external:\s*true/.test(m[4])
  });
}
if (redirectSources.length === 0) errors.push('未解析到 AUDIT_LEGACY_REDIRECTS 重定向定义');
for (const { from, to, external } of redirectSources) {
  if (pathSet.has(from)) errors.push(`重定向源仍出现在菜单中：${from}`);
  if (external) {
    if (!to.startsWith('/')) errors.push(`平台重定向目标必须以 / 开头：${from} → ${to}`);
  } else if (!pathSet.has(to)) {
    errors.push(`重定向目标不在任何菜单中：${from} → ${to}`);
  }
}

for (const { key, name } of categoryGroups) {
  if (!navGroups.has(name)) errors.push(`大类 ${key} 引用了不存在的分组：${name}`);
}

const catIconMatches = [...categoriesBlock[1].matchAll(/icon:\s*'([^']+)'/g)].map(m => m[1]);
catIconMatches.forEach(icon => {
  if (!iconNames.has(icon)) errors.push(`大类图标未定义：${icon}`);
});

// 防膨胀门禁：用户确认的目标是约 7 大类 / 20–25 分组 / 120–180 高频菜单
// 20261227：专项审计 2.0 经用户要求把「专项审计」分组从 8 项扩展到 32 项（新增专项审计中心 Hub + 23 类专项），
// 高频菜单上限由 160 调整为 180（其余分组不新增入口）。
const categoryCount = categoriesBlock[1].match(/key:/g)?.length ?? 0;
if (categoryCount !== 7) errors.push(`大类数量应为 7，当前 ${categoryCount}`);
if (categoryGroups.length < 20 || categoryGroups.length > 25) {
  errors.push(`高频分组数量应在 20–25 之间，当前 ${categoryGroups.length}`);
}
if ((primary?.length ?? 0) < 120 || (primary?.length ?? 0) > 180) {
  errors.push(`高频菜单数量应在 120–180 之间，当前 ${primary?.length ?? 0}`);
}

if (errors.length > 0) {
  console.error(`[audit-nav] FAIL：${errors.length} 处问题`);
  errors.forEach(error => console.error(`  - ${error}`));
  process.exit(1);
}

console.log(
  `[audit-nav] PASS：${categoryCount} 个大类 / ${navGroups.size} 个高频分组 / ${primary.length} 个高频菜单 / ${more.length} 个低频入口 / ${redirectSources.length} 个旧路由重定向；path 全局唯一`
);
