/**
 * 20261225-chenweihua：W08 工时填报与审批数据出口。
 * 演示态走 ../demo/ext/res-timesheet 内存库；后台态走 /audit/v1/timesheet/** 接口；解包与数值归一化在 ../http-client。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/res-timesheet';
import type { TimesheetProject, TimesheetRecord, WeekEntry } from '../demo/ext/res-timesheet';
import type { PageData } from '../types';

registerNumericKeys(['totalHours', 'days', 'daily']);

export const resTimesheetApi = {
  projects: () =>
    via(
      () => demo.projects(),
      () => http<TimesheetProject[]>({ url: `${BASE}/timesheet/projects`, method: 'get' })
    ),
  weekEntries: () =>
    via(
      () => demo.currentWeekEntries(),
      () => http<WeekEntry[]>({ url: `${BASE}/timesheet/my/week`, method: 'get' })
    ),
  weekTotal: (entry: WeekEntry) => demo.weekTotal(entry),
  upsertEntry: (cmd: { projectId: string; task: string; hours: number[] }) =>
    via(
      () => demo.upsertWeekEntry(cmd),
      () => http({ url: `${BASE}/timesheet/my/entry`, method: 'post', data: cmd })
    ),
  removeEntry: (projectId: string) =>
    via(
      () => demo.removeWeekEntry(projectId),
      () => http({ url: `${BASE}/timesheet/my/entry/${projectId}`, method: 'delete' })
    ),
  fillEntry: (projectId: string, daily: number, includeWeekend: boolean) =>
    via(
      () => demo.fillWeekEntry(projectId, daily, includeWeekend),
      () => http({ url: `${BASE}/timesheet/my/fill`, method: 'post', data: { projectId, daily, includeWeekend } })
    ),
  submit: (weekOffset: number) =>
    via(
      () => demo.submitWeek(weekOffset),
      () => http<TimesheetRecord>({ url: `${BASE}/timesheet/my/submit`, method: 'post', data: { weekOffset } })
    ),
  myRecords: (query: {
    keyword?: string;
    week?: string | null;
    status?: string | null;
    pageNum?: number;
    pageSize?: number;
  }) =>
    via(
      () => demo.myRecordPage(query),
      () => http<PageData<TimesheetRecord>>({ url: `${BASE}/timesheet/my/records`, method: 'get', params: query })
    ),
  myWeeks: () =>
    via(
      () => demo.myWeeks(),
      () => http<string[]>({ url: `${BASE}/timesheet/my/weeks`, method: 'get' })
    ),

  stats: () =>
    via(
      () => demo.approveStats(),
      () =>
        http<{ pending: number; pendingHours: number; approved: number }>({
          url: `${BASE}/timesheet/approve/stats`,
          method: 'get'
        })
    ),
  staffs: () =>
    via(
      () => demo.approveStaffs(),
      () => http<string[]>({ url: `${BASE}/timesheet/approve/staffs`, method: 'get' })
    ),
  page: (query: {
    keyword?: string;
    staff?: string | null;
    status?: string | null;
    week?: string | null;
    pageNum?: number;
    pageSize?: number;
  }) =>
    via(
      () => demo.approvePage(query),
      () => http<PageData<TimesheetRecord>>({ url: `${BASE}/timesheet/approve/page`, method: 'get', params: query })
    ),
  get: (id: string) =>
    via(
      () => demo.approveGet(id),
      () => http<TimesheetRecord>({ url: `${BASE}/timesheet/approve/${id}`, method: 'get' })
    ),
  approveOne: (id: string, pass: boolean, opinion: string) =>
    via(
      () => demo.approveOne(id, pass, opinion),
      () => http({ url: `${BASE}/timesheet/approve/${id}`, method: 'post', data: { pass, opinion } })
    ),
  approveBatch: (ids: string[], pass: boolean, opinion: string) =>
    via(
      () => demo.approveBatch(ids, pass, opinion),
      () =>
        http<{ done: number }>({ url: `${BASE}/timesheet/approve/batch`, method: 'post', data: { ids, pass, opinion } })
    )
};

export default resTimesheetApi;
