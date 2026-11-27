// 20261127-chenweihua：问答子系统侧栏导航唯一来源（侧栏只读这份，不在组件里再抄菜单）。
// 顺序即动线：先逛广场 → 再提问 → 看自己的问答 → 最后管理端。
// 详情 /answer/question/detail/:id 不单独占导航位，由「问答广场」承接高亮。
import type { Component } from 'vue';
import { ChatbubblesOutline, CreateOutline, PersonCircleOutline, SettingsOutline } from '@vicons/ionicons5';

export interface AnswerNavItem {
  /** 完整路径，与 routes/index.ts 的 answer 子路由对齐 */
  path: string;
  title: string;
  icon: Component;
  /** 有值则按该权限码决定是否展示（与路由 meta.perms 同码） */
  perm?: string;
}

export interface AnswerNavGroup {
  title: string;
  items: AnswerNavItem[];
}

export const ANSWER_NAV: AnswerNavGroup[] = [
  {
    title: '知识交流',
    items: [
      { path: '/answer', title: '问答广场', icon: ChatbubblesOutline },
      { path: '/answer/ask', title: '我要提问', icon: CreateOutline }
    ]
  },
  {
    title: '我的',
    items: [{ path: '/answer/my', title: '我的问答', icon: PersonCircleOutline }]
  },
  {
    title: '管理',
    items: [{ path: '/answer/admin', title: '问答管理', icon: SettingsOutline, perm: 'answer:admin:list' }]
  }
];

/**
 * 只在子段边界上前缀匹配；详情页归「问答广场」高亮，避免广场在详情页失去选中态。
 */
export function isAnswerNavActive(item: AnswerNavItem, path: string): boolean {
  if (item.path === '/answer') return path === '/answer' || path.startsWith('/answer/question/');
  return path === item.path || path.startsWith(`${item.path}/`);
}
