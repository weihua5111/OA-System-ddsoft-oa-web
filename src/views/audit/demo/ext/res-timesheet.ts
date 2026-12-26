/**
 * 20261225-chenweihua：W08 工时填报与审批演示内存库（reactive）。
 * 覆盖：本人周填报（项目/任务 × 周一至周日工时）、批量填充、提交记录；审批待办、批量通过/驳回留意见、详情抽屉。
 * 演示态提交 / 审批 / 批量处理均实时改写本内存库，resetResTimesheetDemo() 复位。
 * 口径对齐后端：单日工时 0-12 小时；周合计不超过 60 小时；审批通过/驳回必须留意见。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

export type TimesheetStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';

export const TS_STATUS_MAP: Record<TimesheetStatus, string> = {
  DRAFT: '草稿',
  SUBMITTED: '待审批',
  APPROVED: '已通过',
  REJECTED: '已驳回'
};

export interface TimesheetProject {
  id: string;
  code: string;
  name: string;
  task: string;
}

export interface WeekEntry {
  projectId: string;
  projectName: string;
  task: string;
  hours: number[];
}

export interface TimesheetRecord {
  id: string;
  code: string;
  staffName: string;
  dept: string;
  weekLabel: string;
  weekStart: string;
  projectName: string;
  task: string;
  daily: number[];
  totalHours: number;
  status: TimesheetStatus;
  opinion: string;
  appliedAt: string;
}

export const resTimesheetState = reactive({
  projects: [] as TimesheetProject[],
  /** @deprecated 保留兼容；当前周草稿以 weekDrafts[0] 为准 */
  weekEntries: [] as WeekEntry[],
  /** 按周偏移（0=本周，-1=上周，1=下周）隔离的填报草稿 */
  weekDrafts: {} as Record<number, WeekEntry[]>,
  records: [] as TimesheetRecord[]
});

/** 取指定周偏移的草稿数组；本周首次访问时播种演示数据，其他周从空表开始 */
function draftOf(offset: number): WeekEntry[] {
  const key = Number(offset) || 0;
  if (!resTimesheetState.weekDrafts[key]) {
    resTimesheetState.weekDrafts[key] = key === 0 ? seedWeekEntries() : [];
  }
  return resTimesheetState.weekDrafts[key];
}

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 4000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

/** 周一为一周起始 */
export function weekStart(offset = 0): dayjs.Dayjs {
  const d = dayjs();
  const dow = d.day() === 0 ? 7 : d.day();
  return d.subtract(dow - 1, 'day').add(offset, 'week');
}

export function weekLabel(offset = 0): string {
  const start = weekStart(offset);
  const end = start.add(6, 'day');
  return `${start.format('YYYY-MM-DD')} ~ ${end.format('YYYY-MM-DD')}`;
}

function seedProjects(): TimesheetProject[] {
  return [
    { id: 'PRJ-TS-01', code: 'PRJ-2026-01', name: '本部综合审计', task: '现场抽凭与底稿编制' },
    { id: 'PRJ-TS-02', code: 'PRJ-2026-02', name: '资金管理专项审计', task: '银行流水与对账核查' },
    { id: 'PRJ-TS-03', code: 'PRJ-2026-03', name: '采购与招标合规专项', task: '供应商资质与合同复核' },
    { id: 'PRJ-TS-04', code: 'PRJ-2026-04', name: '信息化项目专项审计', task: '系统穿行测试与权限核查' },
    { id: 'PRJ-TS-05', code: 'PRJ-2026-05', name: '审计模型优化', task: '异常交易规则校验' }
  ];
}

function seedWeekEntries(): WeekEntry[] {
  return [
    { projectId: 'PRJ-TS-01', projectName: '本部综合审计', task: '现场抽凭与底稿编制', hours: [8, 8, 7, 8, 6, 0, 0] },
    {
      projectId: 'PRJ-TS-02',
      projectName: '资金管理专项审计',
      task: '银行流水与对账核查',
      hours: [2, 2, 3, 2, 4, 0, 0]
    }
  ];
}

function seedRecords(): TimesheetRecord[] {
  const base: Array<
    Partial<TimesheetRecord> & {
      staffName: string;
      dept: string;
      projectName: string;
      task: string;
      daily: number[];
      status: TimesheetStatus;
      appliedAt: string;
    }
  > = [
    {
      staffName: '陈静怡',
      dept: '审计一部',
      projectName: '本部综合审计',
      task: '现场抽凭与底稿编制',
      daily: [8, 8, 8, 7, 8, 0, 0],
      status: 'APPROVED',
      appliedAt: '2026-12-15 17:20:00'
    },
    {
      staffName: '李建国',
      dept: '审计一部',
      projectName: '经责审计（工程部）',
      task: '工程资料复核与访谈',
      daily: [7, 8, 6, 8, 7, 0, 0],
      status: 'APPROVED',
      appliedAt: '2026-12-15 16:40:00'
    },
    {
      staffName: '王雅琴',
      dept: '审计二部',
      projectName: '采购与招标合规专项',
      task: '供应商资质与合同复核',
      daily: [8, 7, 8, 6, 8, 0, 0],
      status: 'SUBMITTED',
      appliedAt: '2026-12-22 18:05:00'
    },
    {
      staffName: '赵鹏飞',
      dept: '审计二部',
      projectName: '信息化项目专项审计',
      task: '系统穿行测试与权限核查',
      daily: [8, 8, 8, 8, 7, 0, 0],
      status: 'SUBMITTED',
      appliedAt: '2026-12-23 09:12:00'
    },
    {
      staffName: '刘思远',
      dept: '审计三部',
      projectName: '重大对外投资投后审计',
      task: '尽调资料整理与分析',
      daily: [6, 7, 6, 8, 5, 0, 0],
      status: 'APPROVED',
      appliedAt: '2026-12-16 15:30:00'
    },
    {
      staffName: '吴国栋',
      dept: '审计一部',
      projectName: '本部综合审计',
      task: '底稿索引与证据归档',
      daily: [8, 8, 7, 8, 8, 0, 0],
      status: 'SUBMITTED',
      appliedAt: '2026-12-23 17:48:00'
    },
    {
      staffName: '郑丽华',
      dept: '审计二部',
      projectName: '区域收入与回款专项',
      task: '账龄分析与函证跟进',
      daily: [7, 6, 8, 7, 6, 0, 0],
      status: 'REJECTED',
      opinion: '驳回：周三工时记录与项目台账不符，请核对后重新提交。',
      appliedAt: '2026-12-14 11:26:00'
    },
    {
      staffName: '孙浩宇',
      dept: '审计三部',
      projectName: '基建技改资金专项',
      task: '现场测量与结算复核',
      daily: [8, 8, 8, 6, 7, 0, 0],
      status: 'SUBMITTED',
      appliedAt: '2026-12-24 10:05:00'
    },
    {
      staffName: '黄子涵',
      dept: '审计一部',
      projectName: '审计模型优化',
      task: '异常交易规则校验',
      daily: [7, 8, 7, 8, 8, 0, 0],
      status: 'SUBMITTED',
      appliedAt: '2026-12-24 14:40:00'
    },
    {
      staffName: '周晓梅',
      dept: '审计三部',
      projectName: '合规与法律意见支持',
      task: '制度条款比对',
      daily: [4, 4, 0, 0, 0, 0, 0],
      status: 'APPROVED',
      appliedAt: '2026-12-10 10:18:00'
    }
  ];
  return base.map((r, i) => {
    const totalHours = r.daily.reduce((a, b) => a + b, 0);
    const applied = dayjs(r.appliedAt);
    return {
      id: `TS-2026-${String(i + 1).padStart(3, '0')}`,
      code: `TS-2026-${String(i + 1).padStart(3, '0')}`,
      staffName: r.staffName,
      dept: r.dept,
      weekLabel: weekLabelFromDate(applied),
      weekStart: applied.format('YYYY-MM-DD'),
      projectName: r.projectName,
      task: r.task,
      daily: r.daily,
      totalHours,
      status: r.status,
      opinion: r.opinion || '',
      appliedAt: r.appliedAt
    } as TimesheetRecord;
  });
}

function weekLabelFromDate(d: dayjs.Dayjs): string {
  const dow = d.day() === 0 ? 7 : d.day();
  const monday = d.subtract(dow - 1, 'day');
  return `${monday.format('YYYY-MM-DD')} ~ ${monday.add(6, 'day').format('YYYY-MM-DD')}`;
}

export function resetResTimesheetDemo(): void {
  resTimesheetState.projects = seedProjects();
  resTimesheetState.weekEntries = seedWeekEntries();
  resTimesheetState.weekDrafts = { 0: seedWeekEntries() };
  resTimesheetState.records = seedRecords();
}

resetResTimesheetDemo();

// ---------------- 工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

export function projects(): TimesheetProject[] {
  return [...resTimesheetState.projects];
}

export function currentWeekEntries(offset = 0): WeekEntry[] {
  return JSON.parse(JSON.stringify(draftOf(offset))) as WeekEntry[];
}

export function weekTotal(entry: WeekEntry): number {
  return entry.hours.reduce((a, b) => a + (Number(b) || 0), 0);
}

export function weekGrandTotal(offset = 0): number {
  return draftOf(offset).reduce((a, e) => a + weekTotal(e), 0);
}

export function upsertWeekEntry(cmd: { projectId: string; task: string; hours: number[] }, offset = 0): void {
  const p = resTimesheetState.projects.find(x => x.id === cmd.projectId);
  if (!p) throw new Error('AUD-TS-404 项目不存在');
  const hours = cmd.hours.map(h => Math.min(12, Math.max(0, Number(h) || 0)));
  const draft = draftOf(offset);
  const idx = draft.findIndex(e => e.projectId === cmd.projectId);
  if (idx >= 0) {
    draft[idx].task = cmd.task || p.task;
    draft[idx].hours = hours;
  } else {
    draft.push({ projectId: p.id, projectName: p.name, task: cmd.task || p.task, hours });
  }
}

export function removeWeekEntry(projectId: string, offset = 0): void {
  const draft = draftOf(offset);
  const idx = draft.findIndex(e => e.projectId === projectId);
  if (idx >= 0) draft.splice(idx, 1);
}

export interface FillWeekEntryCmd {
  projectId: string;
  daily: number;
  includeWeekend: boolean;
  offset?: number;
}

export function fillWeekEntry(cmd: FillWeekEntryCmd): void {
  const { projectId, daily, includeWeekend, offset = 0 } = cmd;
  const entry = draftOf(offset).find(e => e.projectId === projectId);
  if (!entry) throw new Error('AUD-TS-404 填报记录不存在');
  const v = Math.min(12, Math.max(0, Number(daily) || 0));
  entry.hours = entry.hours.map((_, i) => (i >= 5 && !includeWeekend ? 0 : v));
}

export function submitWeek(weekOffset: number): TimesheetRecord {
  const offset = Number(weekOffset) || 0;
  const draft = draftOf(offset);
  if (!draft.length) throw new Error('AUD-TS-400 该周尚无填报工时');
  const grand = weekGrandTotal(offset);
  if (grand <= 0) throw new Error('AUD-TS-400 该周合计工时为 0，不能提交');
  if (grand > 60) throw new Error(`AUD-TS-422 周合计 ${grand} 小时，超过 60 小时上限，请核对`);
  const start = weekStart(offset);
  const label = `${start.format('YYYY-MM-DD')} ~ ${start.add(6, 'day').format('YYYY-MM-DD')}`;
  const first = draft[0];
  const record: TimesheetRecord = {
    id: uid('TS-2026'),
    code: `TS-2026-${String(resTimesheetState.records.length + 1).padStart(3, '0')}`,
    staffName: '当前用户',
    dept: '审计一部',
    weekLabel: label,
    weekStart: start.format('YYYY-MM-DD'),
    projectName: first.projectName,
    task: first.task,
    daily: first.hours,
    totalHours: grand,
    status: 'SUBMITTED',
    opinion: '',
    appliedAt: now()
  };
  resTimesheetState.records.unshift(record);
  resTimesheetState.weekDrafts[offset] = [];
  if (offset === 0) resTimesheetState.weekEntries = [];
  return record;
}

export function myRecordPage(query: {
  keyword?: string;
  week?: string | null;
  status?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<TimesheetRecord> {
  const text = kw(query.keyword);
  const list = resTimesheetState.records.filter(r => {
    if (query.week && r.weekLabel !== query.week) return false;
    if (query.status && r.status !== query.status) return false;
    if (text && ![r.projectName, r.task, r.code, r.staffName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function myWeeks(): string[] {
  return [...new Set(resTimesheetState.records.map(r => r.weekLabel))].sort().reverse();
}

// ---------------- 审批 ----------------

export function approveStats(): { pending: number; pendingHours: number; approved: number } {
  const pending = resTimesheetState.records.filter(r => r.status === 'SUBMITTED');
  return {
    pending: pending.length,
    pendingHours: pending.reduce((a, r) => a + r.totalHours, 0),
    approved: resTimesheetState.records.filter(r => r.status === 'APPROVED').length
  };
}

export function approvePage(query: {
  keyword?: string;
  staff?: string | null;
  status?: string | null;
  week?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<TimesheetRecord> {
  const text = kw(query.keyword);
  const list = resTimesheetState.records.filter(r => {
    if (query.staff && r.staffName !== query.staff) return false;
    if (query.status && r.status !== query.status) return false;
    if (query.week && r.weekLabel !== query.week) return false;
    if (text && ![r.projectName, r.task, r.code, r.staffName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function approveStaffs(): string[] {
  return [...new Set(resTimesheetState.records.map(r => r.staffName))].sort();
}

export function approveGet(id: string): TimesheetRecord {
  const r = resTimesheetState.records.find(x => x.id === id);
  if (!r) throw new Error('AUD-TS-404 工时记录不存在');
  return JSON.parse(JSON.stringify(r)) as TimesheetRecord;
}

export function approveOne(id: string, pass: boolean, opinion: string): void {
  const r = resTimesheetState.records.find(x => x.id === id);
  if (!r) throw new Error('AUD-TS-404 工时记录不存在');
  if (r.status !== 'SUBMITTED') throw new Error('AUD-TS-409 仅待审批记录可处理');
  if (!opinion.trim()) throw new Error(pass ? 'AUD-TS-400 审批意见不能为空' : 'AUD-TS-400 驳回意见不能为空');
  r.status = pass ? 'APPROVED' : 'REJECTED';
  r.opinion = opinion.trim();
}

export function approveBatch(ids: string[], pass: boolean, opinion: string): number {
  if (!ids.length) throw new Error('AUD-TS-400 请先勾选记录');
  if (!opinion.trim()) throw new Error(pass ? 'AUD-TS-400 审批意见不能为空' : 'AUD-TS-400 驳回意见不能为空');
  let done = 0;
  for (const id of ids) {
    const r = resTimesheetState.records.find(x => x.id === id);
    if (r && r.status === 'SUBMITTED') {
      r.status = pass ? 'APPROVED' : 'REJECTED';
      r.opinion = opinion.trim();
      done += 1;
    }
  }
  return done;
}
