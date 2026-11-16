// 20261116-chenweihua：人事 P1 考勤假期 DTO（契约冻结自 P1 实施计划 Task 1，字段不得增删改名）。
// 依赖：types/api/hr/core（HrDocBase/HrAttachment）。被依赖：demo/seed-attendance、后续规则层与考勤各页。
// 约束：单据类沿用 HrDocBase 审批预留口径；余额/账本以「天」为统一单位（调休 8 小时折算 1 天），
// 后端接通后以真源为准，此处不建第二份主数据。
import type { HrAttachment, HrDocBase } from './core';

export interface HrShift {
  id: string;
  name: string;
  workStart: string;
  workEnd: string;
  flexMinutes: number;
  breakStart: string;
  breakEnd: string;
  lateThreshold: number;
  earlyThreshold: number;
}

export interface HrAttendanceGroup {
  id: string;
  name: string;
  kind: 'fixed' | 'scheduled' | 'free';
  memberIds: string[];
  deptIds: string[];
  shiftId: string;
  overtimeEnabled: boolean;
}

export interface HrSchedule {
  id: string;
  userId: string;
  date: string;
  shiftId: string;
}

export interface HrPunchRecord {
  id: string;
  userId: string;
  time: string;
  source: 'manual' | 'import' | 'device';
  remark: string;
}

export interface HrLeaveType {
  id: string;
  name: string;
  paid: boolean;
  payRatio: number;
  minUnit: 'halfDay' | 'hour';
  needAttachment: boolean;
  annualQuota: boolean;
}

export interface HrLeaveBalance {
  id: string;
  userId: string;
  leaveTypeId: string;
  year: number;
  quota: number;
  used: number;
  frozen: number;
}

export interface HrLeaveBalanceLog {
  id: string;
  balanceId: string;
  kind: 'grant' | 'deduct' | 'freeze' | 'unfreeze' | 'settle';
  amount: number;
  time: string;
  sourceDoc: string;
}

export type HrAttRequestKind = 'leave' | 'businessTrip' | 'outing' | 'overtime' | 'punchFix';

export interface HrAttRequest extends HrDocBase {
  kind: HrAttRequestKind;
  userId: string;
  leaveTypeId: string;
  startTime: string;
  endTime: string;
  hours: number;
  reason: string;
  agentId: string;
  overtimeRate: number;
  compensatory: boolean;
  attachments: HrAttachment[];
}

export interface HrAttendanceDaily {
  id: string;
  userId: string;
  date: string;
  shiftId: string;
  status: 'normal' | 'late' | 'early' | 'absent' | 'missing' | 'leave' | 'rest';
  workHours: number;
  lateMinutes: number;
  earlyMinutes: number;
}

export interface HrAttendanceMonthly {
  id: string;
  userId: string;
  month: string;
  shouldDays: number;
  actualDays: number;
  lateCount: number;
  earlyCount: number;
  absentCount: number;
  leaveHours: number;
  overtimeHours: number;
  locked: boolean;
  lockedBy: string;
  lockedTime: string;
}
