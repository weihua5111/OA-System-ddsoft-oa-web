/**
 * 企业百科（/wiki）—— 页面共享常量与小工具
 *
 * 20261127-chenweihua：权限码逐字来自后端 @SaCheckPermission 与 V20261127_11 迁移，
 * 前端只用于「按钮显隐」，真正的拦截仍在后端，不在本文件做任何授权判断。
 */
import type { WikiArticleStatus, WikiCategoryNode } from '@/types/api/wiki';

/** 写文档（默认发给全部启用角色，可在角色管理收回） */
export const WIKI_ARTICLE_EDIT = 'wiki:article:edit';

/** 空间 / 目录维护（默认仅超级管理员） */
export const WIKI_CATEGORY_EDIT = 'wiki:category:edit';

/** 内容治理：归档 / 置顶 / 精华（默认仅超级管理员） */
export const WIKI_ADMIN_EDIT = 'wiki:admin:edit';

/** 状态中文名 */
export const WIKI_STATUS_TEXT: Record<WikiArticleStatus, string> = {
  draft: '草稿',
  published: '已发布',
  archived: '已归档'
};

/** 状态标签配色（NTag 的 type） */
export const WIKI_STATUS_TYPE: Record<
  WikiArticleStatus,
  'default' | 'success' | 'warning' | 'info' | 'error' | 'primary'
> = {
  draft: 'warning',
  published: 'success',
  archived: 'default'
};

/** 目录下拉选项（层级用全角空格缩进，NSelect 不支持树形时仍能看出从属） */
export interface WikiCategoryOption {
  label: string;
  value: string;
  depth: number;
}

/** 目录树 → 扁平选项（深度优先，保持后端排序） */
export function flattenCategories(nodes: WikiCategoryNode[], depth = 0): WikiCategoryOption[] {
  const out: WikiCategoryOption[] = [];
  for (const node of nodes) {
    out.push({ label: `${'　'.repeat(depth)}${node.name}`, value: node.id, depth });
    if (node.children.length) {
      out.push(...flattenCategories(node.children, depth + 1));
    }
  }
  return out;
}

/** 相对时间：3 天内显示「x 小时前 / x 天前」，更早直接展示后端格式化后的日期 */
export function relativeTime(text: string | null): string {
  if (!text) return '';
  const parsed = new Date(text.replace(/-/g, '/'));
  if (Number.isNaN(parsed.getTime())) return text;
  const diff = Date.now() - parsed.getTime();
  if (diff < 0) return text;
  const hour = 60 * 60 * 1000;
  if (diff < hour) return '刚刚';
  if (diff < 24 * hour) return `${Math.floor(diff / hour)} 小时前`;
  if (diff < 72 * hour) return `${Math.floor(diff / (24 * hour))} 天前`;
  return text.slice(0, 10);
}
