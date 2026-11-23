/**
 * CRM 独立子系统导航目录 + 接口接入状态（20261123-chenweihua）
 *
 * 单一事实来源：外壳侧边栏、页面标题、演示/后台提示都读这里，避免三处各写一份菜单
 * 造成「侧栏有这页、路由没有」这类对不上。路由仍在 src/router/routes/index.ts 维护，
 * 这里只负责展示顺序与接口状态。
 *
 * status:
 *   - 'demo'    演示静态数据，后台接口未接入（关闭演示后该页为空态）
 *   - 'wired'   演示/后台双源，已在 demo/backend.ts 接上 /crm/** 契约
 *   - 'native'  页面自带完整静态数据（仅演示态展示）
 */

export interface CrmNavItem {
  /** 与路由 path 对齐，如 dashboard → /crm/dashboard */
  path: string;
  title: string;
  /** 侧栏图标 key，见 CrmSidebar 的 ICONS */
  icon: string;
  group: string;
  status: 'demo' | 'wired' | 'native';
  /** 后台接入的接口前缀（写进文档与外壳提示，便于联调对照） */
  endpoint?: string;
}

export const CRM_NAV: CrmNavItem[] = [
  // 概览
  {
    path: 'dashboard',
    title: 'CRM工作台',
    icon: 'dashboard',
    group: '概览',
    status: 'demo',
    endpoint: '/crm/dashboard'
  },
  { path: 'statistics', title: '数据分析', icon: 'chart', group: '概览', status: 'demo', endpoint: '/crm/summary' },
  // 客户
  { path: 'list', title: '客户管理', icon: 'users', group: '客户', status: 'wired', endpoint: '/crm/customer' },
  { path: 'public-pool', title: '公海池', icon: 'pool', group: '客户', status: 'wired', endpoint: '/crm/customer' },
  { path: 'contact', title: '联系人管理', icon: 'contact', group: '客户', status: 'native' },
  { path: 'lead', title: '线索管理', icon: 'lead', group: '客户', status: 'wired', endpoint: '/crm/lead' },
  { path: 'followup', title: '跟进记录', icon: 'chat', group: '客户', status: 'native' },
  // 销售
  {
    path: 'opportunity',
    title: '商机看板',
    icon: 'target',
    group: '销售',
    status: 'wired',
    endpoint: '/crm/opportunity'
  },
  { path: 'quote', title: '报价管理', icon: 'quote', group: '销售', status: 'demo' },
  { path: 'order', title: '客户订单', icon: 'cart', group: '销售', status: 'native' },
  { path: 'contract', title: '合同管理', icon: 'contract', group: '销售', status: 'demo' },
  // 交付
  { path: 'project', title: '客户项目', icon: 'folder', group: '交付', status: 'native' },
  { path: 'task', title: '客户任务', icon: 'check', group: '交付', status: 'native' },
  { path: 'product', title: '客户产品', icon: 'box', group: '交付', status: 'native' },
  { path: 'service', title: '客户服务', icon: 'headset', group: '交付', status: 'native' },
  { path: 'work-order', title: '工单管理', icon: 'ticket', group: '交付', status: 'native' },
  // 财务
  { path: 'receive', title: '收款管理', icon: 'inbox', group: '财务', status: 'demo' },
  { path: 'payment', title: '付款管理', icon: 'card', group: '财务', status: 'demo' },
  { path: 'invoice', title: '开票管理', icon: 'invoice', group: '财务', status: 'demo' },
  // 增长
  { path: 'marketing', title: '客户营销', icon: 'megaphone', group: '增长', status: 'native' },
  { path: 'purchase', title: '客户采购', icon: 'truck', group: '增长', status: 'native' },
  // 平台
  { path: 'advanced', title: '高级能力', icon: 'sparkle', group: '平台', status: 'native' }
];

export const CRM_GROUPS = ['概览', '客户', '销售', '交付', '财务', '增长', '平台'];

/** 已接入后台接口的页面数 / 总页面数 —— 外壳横幅与文档共用同一口径 */
export function wiredSummary(): { wired: number; total: number } {
  return { wired: CRM_NAV.filter(i => i.status === 'wired').length, total: CRM_NAV.length };
}
