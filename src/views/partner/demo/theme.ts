// 20261113-chenweihua：伙伴模块仅保留「分类数据色」（角色/等级/状态/图表），用于徽章与图表的多 hue 区分。
// 依赖：无。被依赖：各演示页与 PvBadge/PvChart。
// 约束：UI 主色/表面/文字/圆角一律继承主项目主题（:root 的 --primary-color / --container-bg-color /
//   --base-text-color / --app-radius 等，见 partner-shell.vue 的 --pv-* 别名），不在此处另设外来配色，
//   也不导出 Naive themeOverrides —— Naive 组件由 App.vue 根部 themeStore.naiveTheme 统一注入。
//   下列固定 hue 仅作分类数据可视化区分，深浅模式下均保持可读。

export const palette = {
  ink: '#0C2E2E',
  ink2: '#103B3B',
  petrol: '#14524F',
  teal: '#1F7A6D',
  tealSoft: '#E3F0EC',
  amber: '#E0A030',
  amberSoft: '#FBF0DA',
  blue: '#2F6BFF',
  blueSoft: '#E7EDFF',
  green: '#2FA36B',
  greenSoft: '#E4F3EA',
  red: '#D64545',
  redSoft: '#FBE7E7',
  magenta: '#B8418F',
  magentaSoft: '#F7E6F1',
  paper: '#F5F2EC',
  surface: '#FFFFFF',
  overlay: '#FBFAF7',
  line: '#E7E1D6',
  lineSoft: '#F0EBE1',
  text: '#1E2A2A',
  muted: '#6B7A78',
  scrim: 'rgba(12, 46, 46, 0.45)'
} as const;

// 角色线色：供应商=青蓝 / 经销商=琥珀 / 服务商=绿 / 代理=蓝 / ISV=品红 / 外包=灰青 / 战略=金
export const roleColor: Record<string, string> = {
  supplier: palette.teal,
  dealer: palette.amber,
  service: palette.green,
  agent: palette.blue,
  isv: palette.magenta,
  outsourcer: '#5E8B86',
  strategic: '#C8912A'
};

export const roleLabel: Record<string, string> = {
  supplier: '供应商',
  dealer: '经销商',
  service: '服务商',
  agent: '代理商',
  isv: 'ISV',
  outsourcer: '外包商',
  strategic: '战略伙伴'
};

export const gradeLabel: Record<string, string> = {
  A: 'A 战略',
  B: 'B 优选',
  C: 'C 合格',
  D: 'D 观察',
  E: 'E 淘汰预警'
};

export const gradeColor: Record<string, string> = {
  A: '#C8912A',
  B: palette.teal,
  C: palette.blue,
  D: palette.amber,
  E: palette.red
};

export const statusLabel: Record<string, string> = {
  potential: '潜在',
  registered: '已注册',
  auditing: '审核中',
  qualified: '合格',
  frozen: '冻结',
  blacklisted: '黑名单',
  exited: '已退出'
};

export const statusColor: Record<string, string> = {
  potential: palette.muted,
  registered: palette.blue,
  auditing: palette.amber,
  qualified: palette.green,
  frozen: '#5E8B86',
  blacklisted: palette.red,
  exited: '#9AA6A4'
};

// 图表六色（亮度/色相双分离，色盲可辨）
export const chartColors = [
  palette.teal,
  palette.amber,
  palette.blue,
  palette.magenta,
  palette.green,
  '#5E8B86',
  '#C8912A',
  palette.red
];

/*
  20261113-chenweihua：PvStatCard 的语义色名与指标项类型。
  tone 只认这几个语义名，具体色值由 PvStatCard 内的 --sc 派生，页面不写内联颜色。
  这里集中导出类型，是为了让各页的指标数组能一行 computed<PvStatItem[]> 拿到收窄的
  tone 字面量类型，不必在每个数组里重复写内联泛型（重复且长，容易被 prettier 拆行）。
*/
export type PvStatTone = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

export type PvStatItem = {
  /** 点卡片筛选时对应的筛选值（null＝全部）；纯展示卡可省略 */
  key?: string | null;
  label: string;
  value: string | number;
  /** mdi 图标名，如 mdi:certificate-outline；留空则不渲染图标块 */
  icon?: string;
  tone?: PvStatTone;
};
