/**
 * 20261228-chenweihua
 * 预约子系统导航清单（左侧栏唯一数据源）。
 *
 * 约束：path 必须与 routes/index.ts 手写 reservation 父路由的子路由逐字一致；
 *       新增/删除菜单项只改本文件与路由表，不在侧栏组件里另写一份。
 */
export interface RsvNavItem {
  path: string;
  label: string;
  icon: string;
  desc: string;
}

export interface RsvNavGroup {
  key: string;
  title: string;
  icon: string;
  items: RsvNavItem[];
}

/** 24×24 线性图标路径（与 audit nav 的 AUDIT_ICONS 同口径） */
export const RSV_ICONS: Record<string, string> = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  calplus: 'M4 6h16v14H4zM8 3v4M16 3v4M4 10h16M12 13v4M10 15h4',
  // 20261228-chenweihua：会议空间专属图标（投影幕布+讲解内容），替代通用日历图标
  meeting: 'M2 3h20M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3M7 21l5-5 5 5M8 8h8M8 11h5',
  ticket: 'M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4zM10 6v12',
  repeat: 'M4 12a8 8 0 0 1 13.7-5.6L20 8M20 4v4h-4M20 12a8 8 0 0 1-13.7 5.6L4 16M4 20v-4h4',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  star: 'M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9z',
  idcard: 'M3 5h18v14H3zM7 10a2 2 0 1 0 4 0 2 2 0 0 0-4 0M5 17c.6-1.7 2.2-2.5 4-2.5s3.4.8 4 2.5M14 9h5M14 13h5',
  login: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  desktop: 'M3 4h18v12H3zM8 20h8M12 16v4',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c.8-4 4-6 8-6s7.2 2 8 6',
  play: 'M6 4l14 8-14 8z',
  zap: 'M13 2L4 14h6l-1 8 9-12h-6z',
  tv: 'M3 5h18v12H3zM8 21h8M12 17v4M8 10l3 2-3 2M13 14h4',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4',
  book: 'M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zM6 17h14',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 11v6M12 7h.01',
  ledger: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h4',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  settings:
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14 3h-4l-.6 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1c.6.5 1.3.9 2 1.2L10 21h4l.6-2.7c.7-.3 1.4-.7 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z',
  palette:
    'M12 22a10 10 0 1 1 10-10c0 2-2 3-4 3h-2a2 2 0 0 0-2 2c0 1 1 1 1 2s-1 3-3 3M7.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2M12 7.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M16.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
  text: 'M4 6h16M4 12h12M4 18h8',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  box: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2',
  tag: 'M3 12l9-9h9v9l-9 9zM16.5 7.5h.01',
  wrench: 'M14 7a4 4 0 0 0 5 5l-8 8a2.8 2.8 0 0 1-4-4l8-8a4 4 0 0 0-1-1z',
  route: 'M4 6h6a4 4 0 0 1 4 4v4a4 4 0 0 0 4 4h2M16 14l3 3-3 3M4 6l3-3M4 6l3 3',
  bolt: 'M13 2L4 14h6l-1 8 9-12h-6z',
  card: 'M3 6h18v12H3zM3 10h18M7 15h3',
  pin: 'M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20 20l-4-4',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7',
  close: 'M6 6l12 12M18 6L6 18',
  refresh: 'M4 12a8 8 0 0 1 13.7-5.6L20 8M20 4v4h-4M20 12a8 8 0 0 1-13.7 5.6L4 16M4 20v-4h4',
  download: 'M12 4v11M7 10l5 5 5-5M4 20h16',
  arrowright: 'M5 12h14M13 6l6 6-6 6',
  megaphone: 'M4 10v4h3l6 4V6l-6 4zM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11',
  wallet: 'M3 7h18v12H3zM3 10h18M16 15h3',
  warn: 'M12 3l10 18H2zM12 10v4M12 17h.01'
};

export const RSV_NAV_GROUPS: RsvNavGroup[] = [
  {
    key: 'hall',
    title: '预约大厅',
    icon: 'grid',
    items: [
      { path: '/reservation', label: '服务广场', icon: 'grid', desc: '按场景浏览全部可预约服务' },
      { path: '/reservation/detail', label: '服务详情', icon: 'info', desc: '查看服务规则、时段余量与评价' },
      { path: '/reservation/book', label: '预约下单', icon: 'calplus', desc: '选时段、填表单、提交预约' },
      { path: '/reservation/registration', label: '活动报名', icon: 'ticket', desc: '活动与培训报名入口' },
      { path: '/reservation/recurring', label: '周期预约', icon: 'repeat', desc: '按周/按天批量生成预约单' },
      { path: '/reservation/my', label: '我的预约', icon: 'list', desc: '按形态查看我的全部预约单' },
      { path: '/reservation/order-detail', label: '订单详情', icon: 'file', desc: '进度步骤、凭证、支付与评价' },
      { path: '/reservation/review', label: '服务评价', icon: 'star', desc: '对已完成的服务评分' },
      { path: '/reservation/visitor-pass', label: '访客通行证', icon: 'idcard', desc: '访客凭证与二维码' },
      { path: '/reservation/external-login', label: '外部登录', icon: 'login', desc: '外部人员验证码登录查单' }
    ]
  },
  {
    key: 'delivery',
    title: '履约执行',
    icon: 'bolt',
    items: [
      { path: '/reservation/workbench', label: '调度工作台', icon: 'desktop', desc: '待受理/待派单/超时预警一屏处理' },
      { path: '/reservation/provider', label: '受约人工作台', icon: 'user', desc: '受约人接单、拒单与转派' },
      { path: '/reservation/execute', label: '服务执行', icon: 'play', desc: '签到、填报服务与结果' },
      { path: '/reservation/grab-pool', label: '抢单池', icon: 'zap', desc: '未派单任务公开抢单' },
      { path: '/reservation/queue-screen', label: '排队大屏', icon: 'tv', desc: '现场叫号与队列进度' },
      { path: '/reservation/access-verify', label: '门禁核验', icon: 'shield', desc: '凭证核验与出场核销' },
      { path: '/reservation/knowledge', label: '知识库', icon: 'book', desc: '故障处理知识检索' },
      { path: '/reservation/bi-screen', label: 'BI 大屏', icon: 'chart', desc: '预约运营实时指标大屏' }
    ]
  },
  {
    key: 'admin',
    title: '运营配置',
    icon: 'settings',
    items: [
      {
        path: '/reservation/admin/ledger',
        label: '五类台账',
        icon: 'ledger',
        desc: '预约/报名/工单/报修/上门全量单据'
      },
      { path: '/reservation/admin/stat', label: '统计报表', icon: 'chart', desc: '部门统计与导出' },
      {
        path: '/reservation/admin/bi-panel?panelId=booking_screen',
        label: 'BI 面板配置',
        icon: 'flag',
        desc: '大屏面板指标配置'
      },
      { path: '/reservation/admin/portal', label: '门户配置', icon: 'palette', desc: '门户品牌色、形态与首页布局' },
      { path: '/reservation/admin/portal-copy', label: '门户文案', icon: 'text', desc: '导航/按钮/状态文案覆盖' },
      { path: '/reservation/admin/service', label: '服务目录', icon: 'layers', desc: '服务分类、开放规则与配置' },
      { path: '/reservation/admin/resource', label: '资源管理', icon: 'box', desc: '场地、设备与受约资源' },
      { path: '/reservation/admin/slot', label: '时段排班', icon: 'clock', desc: '周模板、例外日与时段生成' },
      { path: '/reservation/admin/asset', label: '资产档案', icon: 'tag', desc: '设备资产台账与维保到期' },
      { path: '/reservation/admin/form', label: '表单配置', icon: 'file', desc: '申请/服务/结果三段表单设计' },
      { path: '/reservation/admin/scene', label: '场景管理', icon: 'grid', desc: '业务场景字典' },
      { path: '/reservation/admin/catalog', label: '目录管理', icon: 'book', desc: '场景配置包目录' },
      { path: '/reservation/admin/sla', label: 'SLA 策略', icon: 'clock', desc: '响应/到场/完工时限与超时升级' },
      { path: '/reservation/admin/fault-code', label: '故障分类', icon: 'wrench', desc: '报修/工单故障分类树' },
      { path: '/reservation/admin/part', label: '配件管理', icon: 'box', desc: '维修备件与耗材库存' },
      { path: '/reservation/admin/maint-plan', label: '保养计划', icon: 'wrench', desc: '巡检维保周期计划' },
      { path: '/reservation/admin/dispatch-rule', label: '派单规则', icon: 'route', desc: '自动派单规则与优先级' },
      { path: '/reservation/admin/prio-rule', label: '优先级规则', icon: 'flag', desc: 'VIP/SLA 风险置顶判定' },
      { path: '/reservation/admin/service-area', label: '服务区域', icon: 'pin', desc: '地理围栏与服务范围' },
      { path: '/reservation/admin/pay-channel', label: '支付渠道', icon: 'card', desc: '微信/支付宝/线下支付渠道' }
    ]
  }
];

/** 扁平索引：按 path 查导航项（面包屑 / 标题兜底） */
export const RSV_NAV_FLAT: Array<RsvNavItem & { group: string }> = RSV_NAV_GROUPS.flatMap(g =>
  g.items.map(item => ({ ...item, group: g.title }))
);
