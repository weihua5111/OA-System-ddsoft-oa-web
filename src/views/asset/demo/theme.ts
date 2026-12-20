// 20261219-chenweihua：资产模块演示层主题（分类数据色 + 语义名）。
// 依赖：无。被依赖：各页图表 series、徽章分类。
// 约束：UI 主色/表面/文字/圆角一律继承主项目主题变量，此处只放图表与徽章用的分类色（UI 规范 §3.5）。

export const palette = {
  teal: '#1F7A6D',
  amber: '#E0A030',
  blue: '#2F6BFF',
  green: '#2FA36B',
  red: '#D64545',
  magenta: '#B8418F',
  gold: '#C8912A',
  slate: '#5E8B86'
} as const;

/** 资产状态分类色（徽章/图表） */
export const statusColor: Record<string, string> = {
  IDLE: palette.slate,
  INUSE: palette.green,
  BORROWED: palette.amber,
  MAINT: palette.red,
  SUSPEND: palette.slate,
  SCRAPPED: palette.slate,
  DISPOSED: palette.slate,
  LOST: palette.red
};

/** 关键度分类色 */
export const criticalityColor: Record<string, string> = {
  A: palette.red,
  B: palette.amber,
  C: palette.slate
};

/** 预警级别分类色 */
export const severityColor: Record<string, string> = {
  提示: palette.blue,
  警告: palette.amber,
  紧急: palette.red,
  严重: palette.red
};
