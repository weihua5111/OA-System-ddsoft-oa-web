// 20261127-chenweihua：PM 子系统侧栏导航的唯一来源（侧栏只读这份，不在组件里再抄一份菜单）。
// 顺序即业务动线：先看自己的活 → 再看项目池 → 再看分析 → 最后是配置。
// 详情页 /pm/projects/detail/:id 不单独占导航位，由「项目列表」承接高亮。
import type { Component } from 'vue';
import {
  AlbumsOutline,
  BarChartOutline,
  CheckmarkDoneOutline,
  GridOutline,
  ListOutline,
  NotificationsOutline,
  PeopleOutline,
  SettingsOutline,
  TrashOutline
} from '@vicons/ionicons5';

export interface PmNavItem {
  /** 相对 /pm 的子路径，与 routes/index.ts 的 pm 子路由 path 对齐 */
  path: string;
  title: string;
  icon: Component;
}

export interface PmNavGroup {
  title: string;
  items: PmNavItem[];
}

export const PM_NAV: PmNavGroup[] = [
  {
    title: '工作台',
    items: [
      { path: 'index', title: '项目总览', icon: GridOutline },
      { path: 'my', title: '我的工作', icon: CheckmarkDoneOutline },
      { path: 'notifications', title: '通知中心', icon: NotificationsOutline }
    ]
  },
  {
    title: '项目',
    items: [
      { path: 'programs', title: '项目组合', icon: AlbumsOutline },
      { path: 'projects', title: '项目列表', icon: ListOutline }
    ]
  },
  {
    title: '分析',
    items: [
      { path: 'reports', title: '报表中心', icon: BarChartOutline },
      { path: 'resources', title: '资源负载', icon: PeopleOutline }
    ]
  },
  {
    title: '配置',
    items: [
      { path: 'types', title: '类型配置', icon: SettingsOutline },
      { path: 'recycle', title: '回收站', icon: TrashOutline }
    ]
  }
];
