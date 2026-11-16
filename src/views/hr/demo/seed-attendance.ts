// 20261116-chenweihua：人事 P1 考勤假期演示种子（临时层，后端落地即移除）。
// 依赖：types/api/hr/attendance、demo/seed（SEED_TODAY/seedEmployees）。被依赖：demo/store、demo/source。
// 约束：确定性生成（无 Math.random）；SEED_TODAY 复用 P0 本地日口径不重复定义；
// 边界相对 SEED_TODAY 构造（U2 年假余额 0 / U3 余额 5 / 迟到 29、31 分钟 / 缺卡 / 月报 1 条锁定），
// 保证 TC-ATT-02/05 在任何运行日可复现。
import type {
  HrAttRequest,
  HrAttendanceDaily,
  HrAttendanceGroup,
  HrAttendanceMonthly,
  HrLeaveBalance,
  HrLeaveBalanceLog,
  HrLeaveType,
  HrPunchRecord,
  HrSchedule,
  HrShift
} from '@/types/api/hr/attendance';
import { SEED_TODAY, seedEmployees } from './seed';

// 20261116-chenweihua：seed.ts 的 shift() 未导出且 P0 文件不得修改，故按同一先例自建：
// SEED_TODAY 解析与 toISOString 输出均为 UTC，输入日确定则输出确定，不受运行时时区跨日影响。
function dayShift(days: number): string {
  const d = new Date(SEED_TODAY);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
function pad(n: number, w = 2): string {
  return String(n).padStart(w, '0');
}
function isRest(date: string): boolean {
  return [0, 6].includes(new Date(date).getUTCDay());
}
function monthOf(offset: number): string {
  const d = new Date(Date.UTC(Number(SEED_TODAY.slice(0, 4)), Number(SEED_TODAY.slice(5, 7)) - 1 - offset, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}
// 20261116-chenweihua：整月司龄口径与 seed.spec 年假边界断言一致（日不足再减 1），
// U2 的 119 整月（9 年 11 个月）必须落在 5 天档而非 10 天档。
function workMonths(start: string): number {
  let m =
    (Number(SEED_TODAY.slice(0, 4)) - Number(start.slice(0, 4))) * 12 +
    (Number(SEED_TODAY.slice(5, 7)) - Number(start.slice(5, 7)));
  if (Number(SEED_TODAY.slice(8, 10)) < Number(start.slice(8, 10))) m -= 1;
  return m;
}
// 20261116-chenweihua：年假阶梯取法定累计工龄口径：<1 年 0 / 1-10 年 5 / 10-20 年 10 / ≥20 年 15。
function annualQuotaOf(months: number): number {
  if (months < 12) return 0;
  if (months < 120) return 5;
  if (months < 240) return 10;
  return 15;
}
function weekdaysInMonth(month: string, uptoDay: number): number {
  const days = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  let count = 0;
  for (let d = 1; d <= Math.min(days, uptoDay); d += 1) {
    if (!isRest(`${month}-${pad(d)}`)) count += 1;
  }
  return count;
}

// 在职=试用+正式（离职/退休不产生考勤义务）；P0 种子前 175 人即 U1-U175。
const active = seedEmployees.filter(e => e.empStatus === 'regular' || e.empStatus === 'probation');

// 20261116-chenweihua：标准班迟到阈值 30 分钟是 TC-ATT-02 的判定边界（29 不算迟到 / 31 算），
// 与弹性 30 分钟配套；早晚班无弹性，阈值收紧到 10 分钟以覆盖不同制度形态。
export const seedShifts: HrShift[] = [
  {
    id: 'SH1',
    name: '标准班',
    workStart: '09:00',
    workEnd: '18:00',
    flexMinutes: 30,
    breakStart: '12:00',
    breakEnd: '13:00',
    lateThreshold: 30,
    earlyThreshold: 30
  },
  {
    id: 'SH2',
    name: '早班',
    workStart: '07:00',
    workEnd: '16:00',
    flexMinutes: 0,
    breakStart: '11:30',
    breakEnd: '12:30',
    lateThreshold: 10,
    earlyThreshold: 10
  },
  {
    id: 'SH3',
    name: '晚班',
    workStart: '13:00',
    workEnd: '22:00',
    flexMinutes: 0,
    breakStart: '17:30',
    breakEnd: '18:30',
    lateThreshold: 10,
    earlyThreshold: 10
  }
];

function membersOf(deptIds: string[]): string[] {
  return active.filter(e => deptIds.includes(e.deptId)).map(e => e.id);
}
export const seedAttendanceGroups: HrAttendanceGroup[] = [
  {
    id: 'AG1',
    name: '研发固定班',
    kind: 'fixed',
    memberIds: membersOf(['D4']),
    deptIds: ['D4'],
    shiftId: 'SH1',
    overtimeEnabled: true
  },
  {
    id: 'AG2',
    name: '销售排班组',
    kind: 'scheduled',
    memberIds: membersOf(['D10']),
    deptIds: ['D10'],
    shiftId: 'SH1',
    overtimeEnabled: true
  },
  {
    id: 'AG3',
    name: '人力自由工时',
    kind: 'free',
    memberIds: membersOf(['D2']),
    deptIds: ['D2'],
    shiftId: 'SH1',
    overtimeEnabled: false
  }
];

// 20261116-chenweihua：病假 60% 计薪为演示制度值（真实比例以后端制度配置为准）；
// 病假/婚产陪产假需证明材料故 needAttachment=true；仅年假走年度额度账本。
export const seedLeaveTypes: HrLeaveType[] = [
  { id: 'LT1', name: '年假', paid: true, payRatio: 1, minUnit: 'halfDay', needAttachment: false, annualQuota: true },
  { id: 'LT2', name: '事假', paid: false, payRatio: 0, minUnit: 'hour', needAttachment: false, annualQuota: false },
  { id: 'LT3', name: '病假', paid: true, payRatio: 0.6, minUnit: 'hour', needAttachment: true, annualQuota: false },
  { id: 'LT4', name: '婚假', paid: true, payRatio: 1, minUnit: 'halfDay', needAttachment: true, annualQuota: false },
  { id: 'LT5', name: '产假', paid: true, payRatio: 1, minUnit: 'halfDay', needAttachment: true, annualQuota: false },
  { id: 'LT6', name: '陪产假', paid: true, payRatio: 1, minUnit: 'halfDay', needAttachment: true, annualQuota: false },
  { id: 'LT7', name: '丧假', paid: true, payRatio: 1, minUnit: 'halfDay', needAttachment: false, annualQuota: false },
  { id: 'LT8', name: '调休', paid: true, payRatio: 1, minUnit: 'hour', needAttachment: false, annualQuota: false }
];

const REQUEST_KINDS: HrAttRequest['kind'][] = ['leave', 'businessTrip', 'outing', 'overtime', 'punchFix'];
const REQUEST_STATUS: HrAttRequest['status'][] = [
  'effected',
  'pending',
  'approved',
  'rejected',
  'draft',
  'effected',
  'pending',
  'approved',
  'effected',
  'draft'
];
const REQUEST_REASON: Record<HrAttRequest['kind'], string> = {
  leave: '家中有事',
  businessTrip: '客户拜访',
  outing: '外出办事',
  overtime: '版本上线加班',
  punchFix: '忘打卡补卡'
};
// 20261116-chenweihua：AR1（U5 年假 1 天，已生效）与余额账本 U5 的 deduct 留痕互为溯源，
// 其余单据覆盖 5 类 × 各状态供单据中心演示。加班倍率按出现序取 1.5/2（工作日/休息日口径），
// compensatory 仅倍率 2（休息日）时 true——法定假 3 倍不得调休（规则层 overtimeConvert 禁），
// 旧 i%3 散列只产 1.5/3 且出现法定+调休非法组合（T1 审查 Minor-1 授权修正）；
// 样本仅供列表展示，生效联动的倍率/调休资格以 dayKind 实时推导为准（attendance-effects）。
export const seedAttRequests: HrAttRequest[] = Array.from({ length: 10 }, (_, i) => {
  const kind = REQUEST_KINDS[i % 5];
  const status = REQUEST_STATUS[i];
  const date = dayShift(-14 + i);
  const decided = status === 'approved' || status === 'effected' || status === 'rejected';
  // 加班单据在 i%5===3 出现，出现序=floor(i/5)：第一笔 1.5（工作日）、第二笔 2（休息日+调休）。
  const otRate = [1.5, 2][Math.floor(i / 5) % 2];
  // 20261116-chenweihua：仅请假单据携带假期类型（AR1 用年假与账本互溯，其余事假），
  // if 展开而非嵌套三元——eslint no-nested-ternary 门禁，与 P0 deptParentId 先例同口径。
  let leaveTypeId = '';
  if (kind === 'leave') leaveTypeId = i === 0 ? 'LT1' : 'LT2';
  let startTime = `${date} 09:00:00`;
  let endTime = `${date} 18:00:00`;
  let hours = 8;
  if (kind === 'overtime') {
    startTime = `${date} 18:00:00`;
    endTime = `${date} 21:00:00`;
    hours = 3;
  } else if (kind === 'punchFix') {
    endTime = startTime;
    hours = 0;
  }
  return {
    id: `AR${i + 1}`,
    status,
    processInstanceId: '',
    approvedBy: decided ? 'HR' : '',
    approvedTime: decided ? dayShift(-13 + i) : '',
    approvalComment: status === 'rejected' ? '不同意' : '',
    createBy: 'HR',
    createTime: dayShift(-15 + i),
    kind,
    userId: `U${i * 10 + 5}`,
    leaveTypeId,
    startTime,
    endTime,
    hours,
    reason: REQUEST_REASON[kind],
    agentId: '',
    overtimeRate: kind === 'overtime' ? otRate : 0,
    compensatory: kind === 'overtime' && otRate === 2,
    attachments: []
  };
});

const SEED_YEAR = Number(SEED_TODAY.slice(0, 4));
// 20261116-chenweihua：余额单位统一为「天」（调休按 8 小时折算 1 天）。
// 边界：U2（i=1）已休满额度→余额 0（TC-ATT-05）；U3（i=2）未休→余额恰 5 天；
// 其余 used=i%3 散布 0-2 天，Math.min 兜住 0 额度档不出现负余额。
export const seedLeaveBalances: HrLeaveBalance[] = active.flatMap((e, i) => {
  const quota = annualQuotaOf(workMonths(e.workStartDate));
  let used = Math.min(i % 3, quota);
  if (i === 1) used = quota;
  if (i === 2) used = 0;
  return [
    { id: `LB${i * 2 + 1}`, userId: e.id, leaveTypeId: 'LT1', year: SEED_YEAR, quota, used, frozen: 0 },
    {
      id: `LB${i * 2 + 2}`,
      userId: e.id,
      leaveTypeId: 'LT8',
      year: SEED_YEAR,
      quota: (i % 4) * 0.5,
      used: 0,
      frozen: 0
    }
  ];
});

// 20261116-chenweihua：账本与余额可对账（grant 合计=quota、deduct 合计=used）；
// deduct 时刻取今日（任何运行日都不早于年初 grant）；除 U5 年假可溯源 AR1 外，
// 其余已休为历史结转、无单据可溯故 sourceDoc 留空。
export const seedLeaveBalanceLogs: HrLeaveBalanceLog[] = (() => {
  const logs: HrLeaveBalanceLog[] = [];
  seedLeaveBalances.forEach(b => {
    logs.push({
      id: `LBL${logs.length + 1}`,
      balanceId: b.id,
      kind: 'grant',
      amount: b.quota,
      time: `${SEED_YEAR}-01-01 09:00:00`,
      sourceDoc: ''
    });
    if (b.used > 0) {
      logs.push({
        id: `LBL${logs.length + 1}`,
        balanceId: b.id,
        kind: 'deduct',
        amount: b.used,
        time: `${SEED_TODAY} 10:00:00`,
        sourceDoc: b.userId === 'U5' && b.leaveTypeId === 'LT1' ? 'AR1' : ''
      });
    }
  });
  return logs;
})();

// 20261116-chenweihua：排班只给排班组成员、只排工作日（周末无排班行=休），
// 班次按 (成员序+天序)%3 轮转，保证三种班次都有覆盖且确定。
export const seedSchedules: HrSchedule[] = (() => {
  const rows: HrSchedule[] = [];
  const members = seedAttendanceGroups.find(g => g.kind === 'scheduled')!.memberIds;
  for (let d = 0; d < 30; d += 1) {
    const date = dayShift(-d);
    if (!isRest(date)) {
      members.forEach((userId, m) => {
        rows.push({ id: `SC${rows.length + 1}`, userId, date, shiftId: seedShifts[(m + d) % 3].id });
      });
    }
  }
  return rows;
})();

// 20261116-chenweihua：打卡边界固定落在昨日（不受周末抽样影响）：固定班前 3 名成员
// U4 迟到 29 分 / U16 迟到 31 分（TC-ATT-02 阈值 30 两侧）、U28 只有上班卡（缺卡）。
// 常规抽样避开这三人昨日，防止边界被重复行污染；上班卡 08:30-08:54 均早于 09:00 不产生额外迟到。
export const seedPunchRecords: HrPunchRecord[] = (() => {
  const members = seedAttendanceGroups.find(g => g.kind === 'fixed')!.memberIds;
  const yesterday = dayShift(-1);
  const rows: HrPunchRecord[] = [];
  const push = (row: Omit<HrPunchRecord, 'id'>) => {
    rows.push({ id: `PR${rows.length + 1}`, ...row });
  };
  push({ userId: members[0], time: `${yesterday} 09:29:00`, source: 'device', remark: '' });
  push({ userId: members[0], time: `${yesterday} 18:05:00`, source: 'device', remark: '' });
  push({ userId: members[1], time: `${yesterday} 09:31:00`, source: 'device', remark: '' });
  push({ userId: members[1], time: `${yesterday} 18:10:00`, source: 'device', remark: '' });
  push({ userId: members[2], time: `${yesterday} 08:55:00`, source: 'device', remark: '' });
  for (let d = 0; d < 7; d += 1) {
    const date = dayShift(-d);
    // 周末不抽样；昨日边界三人组已显式构造，常规行跳过以免重复
    if (!isRest(date)) {
      members.forEach((userId, m) => {
        const boundaryDay = date === yesterday && m < 3;
        if ((m + d) % 4 !== 0 && !boundaryDay) {
          let source: HrPunchRecord['source'] = 'device';
          let remark = '';
          if ((m + d) % 9 === 0) {
            source = 'manual';
            remark = '外勤补登';
          } else if ((m + d) % 13 === 0) {
            source = 'import';
          }
          push({ userId, time: `${date} 08:${pad(30 + ((m * 7 + d * 3) % 25))}:00`, source, remark });
          push({ userId, time: `${date} 18:${pad((m * 5 + d * 7) % 30)}:00`, source, remark });
        }
      });
    }
  }
  return rows;
})();

// 20261116-chenweihua：日汇总只投影当月 1 日至今（未来日无考勤事实）；
// 异常散布用 (员工序*7+日*3)%20 的确定散列，覆盖 late/early/missing/leave 四态；
// 排班成员当日班次取排班表，其余默认标准班。
export const seedAttendanceDaily: HrAttendanceDaily[] = (() => {
  const shiftOfDay = new Map(seedSchedules.map(s => [`${s.userId}|${s.date}`, s.shiftId]));
  const rows: HrAttendanceDaily[] = [];
  const todayDay = Number(SEED_TODAY.slice(8, 10));
  active.forEach((e, i) => {
    for (let day = 1; day <= todayDay; day += 1) {
      const date = `${SEED_TODAY.slice(0, 8)}${pad(day)}`;
      const shiftId = shiftOfDay.get(`${e.id}|${date}`) ?? 'SH1';
      let status: HrAttendanceDaily['status'] = 'normal';
      let workHours = 8;
      let lateMinutes = 0;
      let earlyMinutes = 0;
      if (isRest(date)) {
        status = 'rest';
        workHours = 0;
      } else {
        const h = (i * 7 + day * 3) % 20;
        if (h === 0) {
          status = 'late';
          lateMinutes = 12;
        } else if (h === 1) {
          status = 'early';
          earlyMinutes = 15;
        } else if (h === 2) {
          status = 'missing';
          workHours = 0;
        } else if (h === 3) {
          status = 'leave';
          workHours = 0;
        }
      }
      rows.push({
        id: `AD${rows.length + 1}`,
        userId: e.id,
        date,
        shiftId,
        status,
        workHours,
        lateMinutes,
        earlyMinutes
      });
    }
  });
  return rows;
})();

// 20261116-chenweihua：月报覆盖当月+前 5 个月；当月应出勤只算到今天（未来日不计义务）。
// 锁定边界恰 1 条：U1 上月月报，锁定时刻取本月 1 日（任何运行日都不在未来），
// 供月报锁定/解锁与 P2 薪酬输入用例复现。
export const seedAttendanceMonthly: HrAttendanceMonthly[] = (() => {
  const rows: HrAttendanceMonthly[] = [];
  for (let offset = 0; offset < 6; offset += 1) {
    const month = monthOf(offset);
    const shouldDays = weekdaysInMonth(month, offset === 0 ? Number(SEED_TODAY.slice(8, 10)) : 31);
    active.forEach((e, i) => {
      const absentCount = (i * 3 + offset) % 17 === 0 ? 1 : 0;
      const leaveHours = ((i + offset) % 4) * 4;
      const locked = i === 0 && offset === 1;
      rows.push({
        id: `AM${rows.length + 1}`,
        userId: e.id,
        month,
        shouldDays,
        actualDays: Math.max(0, shouldDays - absentCount - leaveHours / 8),
        lateCount: (i + offset) % 3,
        earlyCount: (i + offset) % 2,
        absentCount,
        leaveHours,
        overtimeHours: ((i * 2 + offset) % 5) * 2,
        locked,
        lockedBy: locked ? 'HR' : '',
        lockedTime: locked ? `${monthOf(0)}-01 10:00:00` : ''
      });
    });
  }
  return rows;
})();
