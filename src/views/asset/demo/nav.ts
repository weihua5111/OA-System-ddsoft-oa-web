// 20261219-chenweihua：资产模块外壳导航（分组 + 实时徽标）。
// 依赖：./index（db、kpi）。被依赖：components/AsSidebar.vue。
// 约束：徽标一律取 kpi 既有口径，不在组件内另建统计口径，保证与页面指标卡同源（与 partner 侧栏同一手法）。

import { computed } from 'vue';
import { kpi } from './index';

export interface AsNavItem {
  path: string;
  label: string;
  icon: string;
  /** 待办量徽标；0 或 undefined 不渲染 */
  badge?: number;
}

export interface AsNavGroup {
  title: string;
  items: AsNavItem[];
}

export const navGroups = computed<AsNavGroup[]>(() => [
  {
    title: '总览',
    items: [{ path: '/asset/dashboard', label: '资产工作台', icon: 'mdi:view-dashboard-outline' }]
  },
  {
    title: '主数据与台账',
    items: [
      { path: '/asset/ledger', label: '资产台账', icon: 'mdi:table', badge: kpi.assetTotal.value },
      { path: '/asset/category', label: '资产分类', icon: 'mdi:file-tree-outline' },
      { path: '/asset/location', label: '位置管理', icon: 'mdi:map-marker-outline' }
    ]
  },
  {
    title: '单据与财务',
    items: [
      { path: '/asset/bill', label: '单据中心', icon: 'mdi:file-swap-outline', badge: kpi.billInflight.value },
      { path: '/asset/finance', label: '财务与折旧', icon: 'mdi:calculator-variant-outline' },
      { path: '/asset/purchase', label: '购置验收', icon: 'mdi:truck-check-outline' }
    ]
  },
  {
    title: '运维与备件',
    items: [
      { path: '/asset/maintenance', label: '维保与巡检', icon: 'mdi:calendar-check-outline' },
      { path: '/asset/work-order', label: '维修工单', icon: 'mdi:wrench-outline', badge: kpi.woOpen.value },
      { path: '/asset/spare', label: '备件与库存', icon: 'mdi:package-variant-closed', badge: kpi.spareBelowRop.value }
    ]
  },
  {
    title: '盘点与风控',
    items: [
      {
        path: '/asset/inventory',
        label: '盘点与稽核',
        icon: 'mdi:clipboard-check-outline',
        badge: kpi.invDiffPending.value
      },
      { path: '/asset/compliance', label: '专项合规台账', icon: 'mdi:certificate-outline' },
      { path: '/asset/alert', label: '预警中心', icon: 'mdi:bell-alert-outline', badge: kpi.alertPending.value }
    ]
  },
  {
    title: '行业应用',
    items: [
      { path: '/asset/dcim', label: 'DCIM 设备管理', icon: 'mdi:server-network-outline' },
      { path: '/asset/mfg', label: '制造效能', icon: 'mdi:factory' },
      { path: '/asset/itsm', label: 'ITSM 服务', icon: 'mdi:headset' }
    ]
  },
  {
    title: '分析与配置',
    items: [
      { path: '/asset/report', label: '报表中心', icon: 'mdi:file-chart-outline' },
      { path: '/asset/self-service', label: '员工自助', icon: 'mdi:account-outline' },
      { path: '/asset/setting', label: '规则配置', icon: 'mdi:tune-variant' }
    ]
  }
]);
