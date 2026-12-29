// 20261229-chenweihua：费控模块路由表（自包含子系统的外壳父路由 + 10 个子页面）。
// 手法同 partnerShell / indicatorShell：父路由挂 view.expenseControlShell 常驻外壳，
// 子页面全部 hideInMenu，主菜单只暴露父级「费控管理」；视图 key 在 extended-views.ts 一一登记，
// 缺失任一 key 会被 transform.ts 的 getViewName() 丢弃整条路由导致 404。
import type { RouteMeta } from 'vue-router';

export interface ExpenseControlRouteMeta extends RouteMeta {
  title: string;
  icon?: string;
  order?: number;
  constant?: boolean;
  hideInMenu?: boolean;
  keepAlive?: boolean;
}

export interface ExpenseControlRoute {
  name: string;
  path: string;
  component: string;
  redirect?: string;
  meta: ExpenseControlRouteMeta;
  children?: ExpenseControlRoute[];
}

const childMeta = (title: string, icon: string, order: number): ExpenseControlRouteMeta => ({
  title,
  icon,
  order,
  hideInMenu: true
});

export const EXPENSE_CONTROL_ROUTES: ExpenseControlRoute[] = [
  {
    name: 'expense-control',
    path: '/expense-control',
    component: 'view.expenseControlShell',
    redirect: '/expense-control/workspace',
    meta: {
      title: '费控管理',
      icon: 'mdi:cash-multiple',
      order: 63,
      constant: true,
      keepAlive: false
    },
    children: [
      {
        name: 'expense_control_workspace',
        path: 'workspace',
        component: 'view.expense-control-workspace',
        meta: { ...childMeta('AI 智能工作台', 'mdi:robot-outline', 1), keepAlive: false }
      },
      {
        name: 'expense_control_dashboard',
        path: 'dashboard',
        component: 'view.expense-control-dashboard',
        meta: childMeta('费控驾驶舱', 'mdi:view-dashboard-outline', 2)
      },
      {
        name: 'expense_control_subject',
        path: 'subject',
        component: 'view.expense-control-subject',
        meta: childMeta('费用科目', 'mdi:shape-outline', 3)
      },
      {
        name: 'expense_control_period',
        path: 'period',
        component: 'view.expense-control-period',
        meta: childMeta('预算期间', 'mdi:calendar-range-outline', 4)
      },
      {
        name: 'expense_control_budget',
        path: 'budget',
        component: 'view.expense-control-budget',
        meta: childMeta('预算编制', 'mdi:clipboard-edit-outline', 5)
      },
      {
        name: 'expense_control_adjust',
        path: 'adjust',
        component: 'view.expense-control-adjust',
        meta: childMeta('预算调整', 'mdi:tune-variant', 6)
      },
      {
        name: 'expense_control_ledger',
        path: 'ledger',
        component: 'view.expense-control-ledger',
        meta: childMeta('预算执行一览表', 'mdi:table-large-outline', 7)
      },
      {
        name: 'expense_control_usage',
        path: 'usage',
        component: 'view.expense-control-usage',
        meta: childMeta('费用使用台账', 'mdi:receipt-text-outline', 8)
      },
      {
        name: 'expense_control_rule',
        path: 'rule',
        component: 'view.expense-control-rule',
        meta: childMeta('控制规则', 'mdi:shield-check-outline', 9)
      },
      {
        name: 'expense_control_report',
        path: 'report',
        component: 'view.expense-control-report',
        meta: childMeta('报表中心', 'mdi:file-chart-outline', 10)
      }
    ]
  }
];
