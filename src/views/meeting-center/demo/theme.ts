// 20261218-chenweihua：会议中心分类色与状态标签。
// 依赖：无。被依赖：各演示页与 McChart。
// 约束：所有颜色引用 :root 系统主题变量（外壳定义 --mc-* 别名），随主题色/明暗联动；不写死十六进制。

/** Naive UI NTag type 联合，避免各处把 string 直接传给 NTag 触发 TS2322 */
export type TagType = 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error';

/** 分类数据色：用系统语义令牌做多 hue 区分（图表/徽标），深浅模式均跟随主题 */
export const palette = {
  teal: 'var(--mc-chart-1)',
  blue: 'var(--mc-chart-2)',
  green: 'var(--mc-chart-3)',
  amber: 'var(--mc-chart-4)',
  red: 'var(--mc-chart-5)',
  violet: 'var(--mc-chart-1)'
} as const;

export const meetingStatusLabel: Record<string, string> = {
  draft: '草稿',
  published: '已发布',
  ongoing: '进行中',
  completed: '已完成',
  archived: '已归档',
  cancelled: '已取消'
};

export const meetingStatusColor: Record<string, TagType> = {
  draft: 'default',
  published: 'info',
  ongoing: 'success',
  completed: 'success',
  archived: 'warning',
  cancelled: 'error'
};

export const reservationStatusLabel: Record<string, string> = {
  confirmed: '已确认',
  checked_in: '已签到',
  completed: '已完成',
  cancelled: '已取消',
  released: '已释放'
};

export const taskStatusLabel: Record<string, string> = {
  todo: '待办',
  doing: '进行中',
  done: '已完成',
  blocked: '受阻',
  cancelled: '已取消'
};

export const taskStatusColor: Record<string, TagType> = {
  todo: 'default',
  doing: 'info',
  done: 'success',
  blocked: 'error',
  cancelled: 'default'
};

export const roomStatusLabel: Record<string, string> = {
  enabled: '可用',
  disabled: '停用',
  maintenance: '维护中'
};

export const replyLabel: Record<string, string> = {
  pending: '待响应',
  accepted: '参加',
  declined: '请假'
};

export const priorityLabel: Record<string, string> = {
  high: '高',
  medium: '中',
  low: '低'
};

/** 任务中心的数字优先级（1 低 / 2 中 / 3 高）→ 会议任务优先级 */
export function meetingPriorityOf(priority: number): 'high' | 'medium' | 'low' {
  if (priority >= 3) return 'high';
  if (priority <= 1) return 'low';
  return 'medium';
}

/** 任务中心状态码 → 会议任务状态（会议台账只承载待办/进行中两态，其余归待办） */
export function meetingTaskStatusOf(status: string): 'todo' | 'doing' {
  return status === 'DOING' ? 'doing' : 'todo';
}

export const materialCategoryLabel: Record<string, string> = {
  minutes: '会议纪要',
  document: '文档资料',
  video: '会议录像',
  other: '其他材料'
};

export const materialCategoryColor: Record<string, TagType> = {
  minutes: 'success',
  document: 'info',
  video: 'warning',
  other: 'default'
};

export const materialRoleLabel: Record<string, string> = {
  publisher: '会议发布人',
  assistant: '会议助理',
  recorder: '记录人',
  participant: '参会人'
};

export const typeColor: Record<string, string> = {
  例会: palette.teal,
  评审: palette.blue,
  培训: palette.violet,
  协调: palette.amber,
  决策: palette.red
};
