/**
 * 甘特数据模型与几何计算（20261127-chenweihua）
 * 为什么自研 SVG：@svar-ui/vue-gantt 免费核心不含基线双条/关键路径高亮（其 README 明示为 PRO 功能），
 * 按实现指引回退自研，保证依赖连线/基线对比/关键路径/里程碑菱形完整可用。
 */
import dayjs from 'dayjs';
import type { PmBaselineItem, PmMilestone, PmTask, PmTaskDep } from '@/types/api/pm';

export const ROW_H = 44;
export const TREE_W = 280;

export type GanttZoom = 'day' | 'week' | 'month';

/** 每档缩放的「每天像素宽」：日 36 / 周 12 / 月 4，格线按自然日/周/月边界绘制 */
export const PX_PER_DAY: Record<GanttZoom, number> = { day: 36, week: 12, month: 4 };

export interface GanttData {
  tasks: PmTask[];
  deps: PmTaskDep[];
  criticalPath: string[];
  totalFloat: Record<string, number>;
  projectForecast: string | null;
  baselineItems: PmBaselineItem[];
  milestones: PmMilestone[];
}

export interface GanttRow {
  key: string;
  kind: 'task' | 'milestone';
  task?: PmTask;
  milestone?: PmMilestone;
  depth: number;
  hasChildren: boolean;
  title: string;
  start: string | null;
  end: string | null;
  isSummary: boolean;
  isMilestoneTask: boolean;
  critical: boolean;
  progress: number;
  assigneeName?: string;
  statusCategory?: string;
}

function arr<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

/** 后端 GanttVO 为 Map 投影：ID 可能是 number/string，统一 String 化（雪花 ID 超安全整数） */
export function normalizeGantt(raw: Record<string, unknown> | null): GanttData {
  const tasks = arr<PmTask>(raw?.tasks).map(t => ({
    ...t,
    id: String(t.id),
    parentId: t.parentId === null || t.parentId === undefined ? null : String(t.parentId)
  }));
  const deps = arr<PmTaskDep>(raw?.deps).map(d => ({
    ...d,
    id: String(d.id),
    predId: String(d.predId),
    succId: String(d.succId),
    depType: (d.depType || 'FS').toUpperCase(),
    lagDays: Number(d.lagDays ?? 0)
  }));
  const totalFloat: Record<string, number> = {};
  const tf = raw?.totalFloat;
  if (tf && typeof tf === 'object') {
    for (const [k, v] of Object.entries(tf as Record<string, unknown>)) totalFloat[String(k)] = Number(v);
  }
  return {
    tasks,
    deps,
    criticalPath: arr<unknown>(raw?.criticalPath).map(String),
    totalFloat,
    projectForecast: typeof raw?.projectForecast === 'string' ? raw.projectForecast : null,
    baselineItems: arr<PmBaselineItem>(raw?.baselineItems).map(b => ({
      ...b,
      id: String(b.id),
      objectId: String(b.objectId)
    })),
    milestones: arr<PmMilestone>(raw?.milestones).map(m => ({
      ...m,
      id: String(m.id),
      taskId: m.taskId === null || m.taskId === undefined ? null : String(m.taskId)
    }))
  };
}

function taskRow(opts: { t: PmTask; depth: number; hasChildren: boolean; critical: boolean }): GanttRow {
  const { t, depth, hasChildren, critical } = opts;
  const isMs = t.isMilestone === '1';
  return {
    key: t.id,
    kind: 'task',
    task: t,
    depth,
    hasChildren,
    title: t.title,
    start: t.plannedStart ?? null,
    end: t.plannedEnd ?? t.plannedStart ?? null,
    isSummary: hasChildren,
    isMilestoneTask: isMs,
    critical,
    progress: Number(t.progress ?? 0),
    assigneeName: t.assigneeName,
    statusCategory: t.statusCategory
  };
}

/** 扁平任务 → WBS 可见行（折叠集剪枝）；未挂任务的独立里程碑追加为虚拟行 */
export function buildRows(data: GanttData, collapsed: ReadonlySet<string>): GanttRow[] {
  const ids = new Set(data.tasks.map(t => t.id));
  const byParent = new Map<string | null, PmTask[]>();
  for (const t of data.tasks) {
    const pid = t.parentId && ids.has(t.parentId) ? t.parentId : null;
    const list = byParent.get(pid) ?? [];
    list.push(t);
    byParent.set(pid, list);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => (a.rank ?? '').localeCompare(b.rank ?? '') || Number(a.taskNo ?? 0) - Number(b.taskNo ?? 0));
  }
  const critical = new Set(data.criticalPath);
  const rows: GanttRow[] = [];
  const walk = (t: PmTask, depth: number) => {
    const kids = byParent.get(t.id) ?? [];
    rows.push(taskRow({ t, depth, hasChildren: kids.length > 0, critical: critical.has(t.id) }));
    if (!collapsed.has(t.id)) kids.forEach(k => walk(k, depth + 1));
  };
  (byParent.get(null) ?? []).forEach(t => walk(t, 0));
  for (const m of data.milestones) {
    if (!(m.taskId && ids.has(m.taskId))) {
      rows.push({
        key: `ms-${m.id}`,
        kind: 'milestone',
        milestone: m,
        depth: 0,
        hasChildren: false,
        title: m.name,
        start: m.plannedDate ?? null,
        end: m.actualDate ?? m.plannedDate ?? null,
        isSummary: false,
        isMilestoneTask: true,
        critical: false,
        progress: m.acceptanceStatus === 'accepted' ? 100 : 0,
        assigneeName: m.ownerName
      });
    }
  }
  return rows;
}

/** 全部摘要任务 id（供「全部折叠」） */
export function summaryKeys(data: GanttData): string[] {
  const ids = new Set(data.tasks.map(t => t.id));
  const out = new Set<string>();
  for (const t of data.tasks) {
    if (t.parentId && ids.has(t.parentId)) out.add(t.parentId);
  }
  return [...out];
}

export interface GanttRange {
  start: string;
  days: number;
}

/** 时间范围：任务/基线/里程碑/预测完工/今日的包络，前垫 3 天后垫 7 天 */
export function computeRange(rows: GanttRow[], data: GanttData, baselineOn: boolean): GanttRange {
  let min: dayjs.Dayjs | null = null;
  let max: dayjs.Dayjs | null = null;
  const consider = (d?: string | null) => {
    if (!d) return;
    const x = dayjs(d);
    if (!x.isValid()) return;
    if (!min || x.isBefore(min)) min = x;
    if (!max || x.isAfter(max)) max = x;
  };
  for (const r of rows) {
    consider(r.start);
    consider(r.end);
  }
  if (baselineOn) {
    for (const b of data.baselineItems) {
      consider(b.plannedStart);
      consider(b.plannedEnd);
    }
  }
  for (const m of data.milestones) {
    consider(m.plannedDate);
    consider(m.actualDate);
  }
  consider(data.projectForecast);
  consider(dayjs().format('YYYY-MM-DD'));
  const lo = (min ?? dayjs().subtract(7, 'day')).subtract(3, 'day');
  const hi = (max ?? dayjs().add(30, 'day')).add(7, 'day');
  return { start: lo.format('YYYY-MM-DD'), days: Math.min(hi.diff(lo, 'day') + 1, 3700) };
}

export function xOf(date: string, rangeStart: string, zoom: GanttZoom): number {
  return dayjs(date).diff(dayjs(rangeStart), 'day') * PX_PER_DAY[zoom];
}

export function shiftDate(date: string, deltaDays: number): string {
  return dayjs(date).add(deltaDays, 'day').format('YYYY-MM-DD');
}

export interface ScaleTick {
  x: number;
  width: number;
  label: string;
}

export interface ScaleModel {
  top: ScaleTick[];
  bottom: ScaleTick[];
  weekends: { x: number; width: number }[];
}

/** 双行刻度：日=月/日，周=月/周一日期，月=年/月；周末底纹仅日/周档 */
export function buildScale(rangeStart: string, days: number, zoom: GanttZoom): ScaleModel {
  const ppd = PX_PER_DAY[zoom];
  const start = dayjs(rangeStart);
  const top: ScaleTick[] = [];
  const bottom: ScaleTick[] = [];
  const weekends: { x: number; width: number }[] = [];
  const topUnit: 'month' | 'year' = zoom === 'month' ? 'year' : 'month';
  let cursor = start;
  const end = start.add(days, 'day');
  while (cursor.isBefore(end)) {
    const next = cursor.add(1, topUnit).startOf(topUnit);
    const stop = next.isAfter(end) ? end : next;
    const w = stop.diff(cursor, 'day') * ppd;
    top.push({
      x: cursor.diff(start, 'day') * ppd,
      width: w,
      label: topUnit === 'year' ? cursor.format('YYYY年') : cursor.format('YYYY年M月')
    });
    cursor = stop;
  }
  cursor = start;
  while (cursor.isBefore(end)) {
    let stop: dayjs.Dayjs;
    let label: string;
    if (zoom === 'day') {
      stop = cursor.add(1, 'day');
      label = cursor.format('D');
      const dow = cursor.day();
      if (dow === 0 || dow === 6) weekends.push({ x: cursor.diff(start, 'day') * ppd, width: ppd });
    } else if (zoom === 'week') {
      const dow = cursor.day();
      let toNextMonday = 8 - dow;
      if (dow === 0) toNextMonday = 1;
      else if (dow === 1) toNextMonday = 7;
      const nextMonday = cursor.add(toNextMonday, 'day');
      stop = nextMonday.isAfter(end) ? end : nextMonday;
      label = cursor.format('M/D');
      for (let d = cursor; d.isBefore(stop); d = d.add(1, 'day')) {
        const dDow = d.day();
        if (dDow === 0 || dDow === 6) weekends.push({ x: d.diff(start, 'day') * ppd, width: ppd });
      }
    } else {
      stop = cursor.add(1, 'month').startOf('month');
      if (stop.isAfter(end)) stop = end;
      label = cursor.format('M月');
    }
    bottom.push({ x: cursor.diff(start, 'day') * ppd, width: stop.diff(cursor, 'day') * ppd, label });
    cursor = stop;
  }
  return { top, bottom, weekends };
}

export interface BarBox {
  x1: number;
  x2: number;
  y: number;
}

/**
 * 依赖折线路由：FS 尾→头、SS 头→头、FF 尾→尾、SF 头→尾。
 * 出口/入口各留 8px 短横，空间不足时绕行走两行中缝，避免穿过任务条。
 */
export function depPath(p: BarBox, s: BarBox, depType: string): string {
  const t = (depType || 'FS').toUpperCase();
  const outDir = t === 'SS' || t === 'SF' ? -1 : 1;
  const inDir = t === 'FF' || t === 'SF' ? -1 : 1;
  const sx = outDir === 1 ? p.x2 : p.x1;
  const ex = inDir === 1 ? s.x1 : s.x2;
  const so = sx + outDir * 8;
  const eo = ex - inDir * 8;
  const direct = inDir === 1 ? eo >= so : eo <= so;
  if (direct && Math.abs(s.y - p.y) < 1) return `M ${sx} ${p.y} H ${ex}`;
  if (direct) return `M ${sx} ${p.y} H ${so} V ${s.y} H ${ex}`;
  const midY = p.y + (s.y > p.y ? ROW_H / 2 : -ROW_H / 2);
  return `M ${sx} ${p.y} H ${so} V ${midY} H ${eo} V ${s.y} H ${ex}`;
}

/** 偏差天数：当前计划完成 − 基线完成（正=滞后） */
export function deviationDays(end: string | null, baselineEnd: string | null | undefined): number | null {
  if (!end || !baselineEnd) return null;
  const a = dayjs(end);
  const b = dayjs(baselineEnd);
  if (!a.isValid() || !b.isValid()) return null;
  return a.diff(b, 'day');
}

export function fmtDate(d: string | null | undefined): string {
  return d ? dayjs(d).format('MM-DD') : '—';
}
