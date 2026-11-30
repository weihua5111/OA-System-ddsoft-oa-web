/**
 * 任务中心的展示常量与判定（只做展示口径，不掺请求）。
 */
import { CT_STATUS_LABEL, type CtStatusCode, type CtTask } from '@/types/api/ct';

export interface BoardColumn {
  key: string;
  label: string;
  codes: CtStatusCode[];
  dropTo: CtStatusCode;
  color: string;
}

/** 看板列：草稿并入待办；已取消/作废不进看板，避免正常流程里混入噪声 */
export const BOARD_COLUMNS: BoardColumn[] = [
  { key: 'todo', label: '待办', codes: ['DRAFT', 'TODO'], dropTo: 'TODO', color: '#86909C' },
  { key: 'doing', label: '进行中', codes: ['DOING'], dropTo: 'DOING', color: '#165DFF' },
  { key: 'review', label: '待验收', codes: ['SUBMITTED', 'AUDITING'], dropTo: 'SUBMITTED', color: '#722ED1' },
  { key: 'done', label: '已完成', codes: ['DONE'], dropTo: 'DONE', color: '#00B42A' },
  { key: 'paused', label: '已暂停', codes: ['PAUSED'], dropTo: 'PAUSED', color: '#FF7D00' }
];

export const STATUS_ORDER: CtStatusCode[] = [
  'DRAFT',
  'TODO',
  'DOING',
  'SUBMITTED',
  'AUDITING',
  'DONE',
  'PAUSED',
  'CANCELLED',
  'VOID'
];

export const STATUS_OPTIONS = STATUS_ORDER.map(code => ({ label: CT_STATUS_LABEL[code], value: code }));

export const PRIORITY_OPTIONS = [
  { label: 'P0 紧急', value: 4 },
  { label: 'P1 高', value: 3 },
  { label: 'P2 中', value: 2 },
  { label: 'P3 低', value: 1 }
];

export function priorityMeta(priority: number): { text: string; color: string } {
  if (priority >= 4) return { text: 'P0', color: '#F53F3F' };
  if (priority === 3) return { text: 'P1', color: '#FF7D00' };
  if (priority === 2) return { text: 'P2', color: '#165DFF' };
  return { text: 'P3', color: '#86909C' };
}

/** 后端状态机（前端只做收窄提示，最终以服务端为准） */
export const TRANSITIONS: Record<CtStatusCode, CtStatusCode[]> = {
  DRAFT: ['TODO', 'CANCELLED', 'VOID'],
  TODO: ['DOING', 'CANCELLED', 'VOID'],
  DOING: ['SUBMITTED', 'PAUSED', 'CANCELLED', 'VOID'],
  SUBMITTED: ['AUDITING', 'VOID'],
  AUDITING: ['DONE', 'DOING', 'VOID'],
  DONE: ['DOING'],
  PAUSED: ['DOING', 'VOID'],
  CANCELLED: [],
  VOID: []
};

const CLOSED: CtStatusCode[] = ['DONE', 'CANCELLED', 'VOID'];

export function isOverdue(task: CtTask): boolean {
  if (!task.dueDate || CLOSED.includes(task.statusCode)) return false;
  return new Date(task.dueDate.replace(' ', 'T')).getTime() < Date.now();
}

/** 截止列：今天/逾期 N 天/月-日；无截止显示 — */
export function dueMeta(task: CtTask): { text: string; overdue: boolean; today: boolean } {
  if (!task.dueDate) return { text: '—', overdue: false, today: false };
  const due = new Date(task.dueDate.replace(' ', 'T'));
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDue = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
  const dayDiff = Math.round((startOfDue - startOfToday) / 86_400_000);
  if (dayDiff < 0 && !CLOSED.includes(task.statusCode)) {
    return { text: `逾期 ${Math.abs(dayDiff)} 天`, overdue: true, today: false };
  }
  if (dayDiff === 0) return { text: '今天', overdue: false, today: true };
  if (dayDiff === 1) return { text: '明天', overdue: false, today: false };
  const pad = (n: number) => String(n).padStart(2, '0');
  return { text: `${pad(due.getMonth() + 1)}-${pad(due.getDate())}`, overdue: false, today: false };
}

/** 进度条颜色：完成绿、逾期红、其余蓝 */
export function progressColor(task: CtTask): string {
  if (task.statusCode === 'DONE') return '#00B42A';
  if (isOverdue(task)) return '#F53F3F';
  return '#165DFF';
}

/** 看板落列：同列即无操作；待验收列按当前状态决定进入 SUBMITTED 还是 AUDITING */
export function resolveDropCode(task: CtTask, column: BoardColumn): CtStatusCode | null {
  if (column.codes.includes(task.statusCode)) return null;
  if (column.key === 'review') {
    return task.statusCode === 'SUBMITTED' ? 'AUDITING' : 'SUBMITTED';
  }
  return column.dropTo;
}
