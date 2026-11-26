/**
 * 日历铺排纯函数（20261127-chenweihua）
 * 任务按 planned_start..planned_end 区间切成逐周连续条；
 * 周内做贪心泳道分配避免重叠，跨周条两端标记延续。
 */
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import type { PmTask } from '@/types/api/pm';

export interface CalendarDay {
  date: string;
  dayNum: number;
  inMonth: boolean;
  isToday: boolean;
  isWeekend: boolean;
}

export interface CalendarSegment {
  task: PmTask;
  startCol: number;
  span: number;
  lane: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
}

export interface CalendarWeek {
  key: string;
  days: CalendarDay[];
  segments: CalendarSegment[];
  laneCount: number;
}

export interface TaskRange {
  start: Dayjs;
  end: Dayjs;
}

/** 单边缺省用另一边补齐；起止倒挂时交换，保证铺排不崩 */
export function taskRange(task: PmTask): TaskRange | null {
  const s = task.plannedStart || task.plannedEnd;
  const e = task.plannedEnd || task.plannedStart;
  if (!s || !e) return null;
  let start = dayjs(s);
  let end = dayjs(e);
  if (end.isBefore(start, 'day')) [start, end] = [end, start];
  return { start, end };
}

/** 周一为一周起点 */
export function startOfWeek(d: Dayjs): Dayjs {
  return d.subtract((d.day() + 6) % 7, 'day').startOf('day');
}

export function buildWeeks(opts: { tasks: PmTask[]; gridStart: Dayjs; gridEnd: Dayjs; month: number }): CalendarWeek[] {
  const { tasks, gridStart, gridEnd, month } = opts;
  const today = dayjs().startOf('day');
  const ranged = tasks
    .map(task => ({ task, range: taskRange(task) }))
    .filter((x): x is { task: PmTask; range: TaskRange } => x.range !== null);

  const weeks: CalendarWeek[] = [];
  for (let ws = gridStart.startOf('day'); !ws.isAfter(gridEnd, 'day'); ws = ws.add(7, 'day')) {
    const we = ws.add(6, 'day');
    const days: CalendarDay[] = [];
    for (let i = 0; i < 7; i += 1) {
      const d = ws.add(i, 'day');
      days.push({
        date: d.format('YYYY-MM-DD'),
        dayNum: d.date(),
        inMonth: d.month() === month,
        isToday: d.isSame(today, 'day'),
        isWeekend: d.day() === 0 || d.day() === 6
      });
    }

    const segments: CalendarSegment[] = [];
    const laneEnds: number[] = [];
    const hits = ranged
      .filter(x => !x.range.start.isAfter(we, 'day') && !x.range.end.isBefore(ws, 'day'))
      .map(x => {
        const startCol = x.range.start.isBefore(ws, 'day') ? 0 : x.range.start.diff(ws, 'day');
        const endCol = x.range.end.isAfter(we, 'day') ? 6 : x.range.end.diff(ws, 'day');
        return { ...x, startCol, endCol };
      })
      .sort(
        (a, b) => a.startCol - b.startCol || b.endCol - a.endCol || String(a.task.id).localeCompare(String(b.task.id))
      );

    for (const hit of hits) {
      let lane = laneEnds.findIndex(end => end < hit.startCol);
      if (lane < 0) {
        lane = laneEnds.length;
        laneEnds.push(hit.endCol);
      } else {
        laneEnds[lane] = hit.endCol;
      }
      segments.push({
        task: hit.task,
        startCol: hit.startCol,
        span: hit.endCol - hit.startCol + 1,
        lane,
        continuesBefore: hit.range.start.isBefore(ws, 'day'),
        continuesAfter: hit.range.end.isAfter(we, 'day')
      });
    }
    weeks.push({ key: ws.format('YYYY-MM-DD'), days, segments, laneCount: laneEnds.length });
  }
  return weeks;
}

/** 拖拽改期：按抓取的可见段首日与落点日的差值整体平移区间 */
export function shiftRange(opts: {
  task: PmTask;
  anchorDate: string;
  dropDate: string;
}): { newStart: string; newEnd: string } | null {
  const range = taskRange(opts.task);
  if (!range) return null;
  const diff = dayjs(opts.dropDate).diff(dayjs(opts.anchorDate), 'day');
  if (diff === 0) return null;
  return {
    newStart: range.start.add(diff, 'day').format('YYYY-MM-DD'),
    newEnd: range.end.add(diff, 'day').format('YYYY-MM-DD')
  };
}
