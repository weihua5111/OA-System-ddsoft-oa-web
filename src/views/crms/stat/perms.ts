/**
 * 统计域按钮权限点
 *
 * 20261026-chenweihua：统计页全是只读聚合，契约 §4.6 只给了一个 crm:stat:view，
 * 所以这一域只有一个权限点 —— 页面里没有按钮可门控，
 * 权限在进入页面时就由路由守卫的菜单权限挡住了。
 */
export const STAT_PERMS = {
  view: { code: 'crm:stat:view', name: '统计查看' }
} as const;

/**
 * 报告统计 / 报告详情用的是工作报告域的接口，权限点也就沿用办公域那一份。
 *
 * 20261028-chenweihua：在这里转出一次而不是让统计域的页面跨目录 import ——
 * 权限点的归属从页面目录就能看出来，扫描脚本扫 stat 目录时也能扫到。
 * 代码本身不复制，避免同一个 code 在两个文件里各写一遍后改一处漏一处。
 */
export { WORK_REPORT_PERMS } from '@/views/crms/office/perms';
