// 20261116-chenweihua：假勤单据生效联动（P1 Task 8，FR-ATT-07 / TC-ATT-04/05/06/07）。
// 职责：时长自动（leaveHours 扣休息/周末 + 最小单位取整 / 加班原始时长）、单据模型校验、
// 请假提交冻结（freeze 流水）→生效扣减（deduct+unfreeze 流水）→驳回/撤销解冻（账本净额幂等）、
// 加班折算（overtimeConvert 1.5/2/3，休息日调休 grant 入账，法定假 compensatory 强制 false）、
// 补卡生效写 punchRecord(source='manual')。
// 并发口径（TC-ATT-06）：演示态顺序执行保证一致——冻结先占额度（used+frozen），第二笔在途即被拒；
// 后台态并发扣减一致性由后端乐观锁承担，本层 backendWrite 仅按资源路由，不承诺跨页/跨端一致性。
// 原子性口径：演示态先校验全部前置再一次性写内存（onboarding-effect 先例）；后台态冻结/解冻是
// 两条独立写（余额 update + 流水 create），失败由全局请求层提示，复合事务留后端单事务服务阶段。
// 依赖：demo/store、demo/source、demo/logic-attendance、demo/mode、core/perms（T10 锁定/刷新守卫）。
// 被依赖：attendance/request、attendance/monthly 页面、hr-effects（T10 离职结算联动）。
// 口径：演示态无法定节假日日历，holidays 入参缺省空数组（规则层参数预留后台日历接入）；
// T9 已接管：补卡/请假/出差/外出生效后由 effectAttRequest 统一触发 recalcDaily 重算覆盖人×日。
import { hrAttAction, hrLockMonthly, hrRecalcDaily, hrRefreshMonthly } from '@/service/api/hr-actions';
import type {
  HrAttRequest,
  HrAttendanceDaily,
  HrLeaveBalance,
  HrLeaveBalanceLog,
  HrShift
} from '@/types/api/hr/attendance';
import { HR_PERMS, hrCan } from '../core/perms';
import { hdb, localTimestamp, logChange, nextId, pushToast } from './store';
import { backendWrite, reloadDataset } from './source';
import { demoMode } from './mode';
import {
  aggregateDaily,
  deductBalance,
  judgePunch,
  leaveHours,
  overtimeConvert,
  settleAnnual
} from './logic-attendance';

const HOURS_PER_DAY = 8;
const DATETIME = /^(\d{4})-(\d{2})-(\d{2}) ([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
// 'YYYY-MM-DD HH:mm[:ss]' → UTC 毫秒（与规则层 tsOf 同根因：本地 getter 在负偏移时区会跨日）。
function tsOf(datetime: string): number {
  return Date.UTC(
    Number(datetime.slice(0, 4)),
    Number(datetime.slice(5, 7)) - 1,
    Number(datetime.slice(8, 10)),
    Number(datetime.slice(11, 13)),
    Number(datetime.slice(14, 16)),
    Number(datetime.slice(17, 19) || 0)
  );
}
// datetime 归一化：秒可选补 :00（种子秒级口径）；历法不存在的日期（2026-02-30）按 UTC 往返校验拦截。
export function normalizeDatetime(raw: unknown): string {
  const v = String(raw ?? '').trim();
  const m = DATETIME.exec(v);
  if (!m) return '';
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return '';
  return v.length === 16 ? `${v}:00` : v;
}
function nameOf(userId: string): string {
  return hdb.employees.find(e => e.id === userId)?.name ?? userId;
}
// 班次解析：排班行优先 → 考勤组班次 → 默认标准班（种子 shiftOfDay 同口径）。
export function shiftOfUser(userId: string, date: string): HrShift | undefined {
  const sch = hdb.schedules.find(s => s.userId === userId && s.date === date);
  if (sch) return hdb.shifts.find(s => s.id === sch.shiftId);
  const group = hdb.attendanceGroups.find(g => g.memberIds.includes(userId));
  if (group) return hdb.shifts.find(s => s.id === group.shiftId);
  return hdb.shifts[0];
}
export type DayKind = 'workday' | 'restday' | 'holiday';
export function dayKindOf(date: string, holidays: string[] = []): DayKind {
  if (!DATE.test(date)) return 'workday';
  if (holidays.includes(date)) return 'holiday';
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
  return dow === 0 || dow === 6 ? 'restday' : 'workday';
}
const RATE: Record<DayKind, number> = { workday: 1.5, restday: 2, holiday: 3 };
export function overtimeRateOf(dayKind: DayKind): number {
  return RATE[dayKind];
}
export function balanceOf(userId: string, leaveTypeId: string, year: number): HrLeaveBalance | undefined {
  return hdb.leaveBalances.find(b => b.userId === userId && b.leaveTypeId === leaveTypeId && b.year === year);
}
// 时长自动（TC-ATT-04）：请假/出差/外出走 leaveHours（扣休息时段+周末+节假日）；
// 请假再按假期类型最小单位向上取整（halfDay=4h、hour=1h，规则层注释冻结的单据层职责）；
// 加班按原始时长不扣休息（加班本就发生在休息时段/下班后）；补卡时长恒 0。
// 限制（T4 审查 Minor-5，规则层冻结不改）：跨天班次（workEnd<workStart）leaveHours 恒 0。
export function requestHours(doc: HrAttRequest, holidays: string[] = []): number {
  if (doc.kind === 'punchFix') return 0;
  if (!normalizeDatetime(doc.startTime) || !normalizeDatetime(doc.endTime)) return 0;
  if (doc.kind === 'overtime') {
    const ms = tsOf(doc.endTime) - tsOf(doc.startTime);
    return ms > 0 ? round2(ms / 3600000) : 0;
  }
  const shift = shiftOfUser(doc.userId, doc.startTime.slice(0, 10));
  if (!shift) return 0;
  const raw = leaveHours(doc.startTime, doc.endTime, shift, holidays);
  if (doc.kind === 'leave') {
    const unit = hdb.leaveTypes.find(t => t.id === doc.leaveTypeId)?.minUnit === 'halfDay' ? 4 : 1;
    return Math.ceil(raw / unit) * unit;
  }
  return raw;
}
// 单据模型校验（提交送审前置门）：返回错误文案，空串=通过。datetime 格式/员工/类型/事由/证明材料/时长。
export function requestModelError(doc: HrAttRequest): string {
  if (!hdb.employees.some(e => e.id === doc.userId)) return '员工不存在';
  if (!normalizeDatetime(doc.startTime)) {
    return doc.kind === 'punchFix' ? '补卡时间须为 YYYY-MM-DD HH:mm 格式' : '开始时间须为 YYYY-MM-DD HH:mm 格式';
  }
  if (doc.kind === 'punchFix') return '';
  if (!normalizeDatetime(doc.endTime)) return '结束时间须为 YYYY-MM-DD HH:mm 格式';
  if (doc.kind === 'overtime') {
    if (requestHours(doc) <= 0) return '加班时长须大于 0';
    return '';
  }
  if (tsOf(doc.endTime) <= tsOf(doc.startTime)) return '结束时间须晚于开始时间';
  if (!doc.reason.trim()) return '事由必填';
  if (doc.kind === 'leave') {
    const type = hdb.leaveTypes.find(t => t.id === doc.leaveTypeId);
    if (!type) return '假期类型不存在';
    if (type.needAttachment && !doc.attachments.length) return '该假期类型须上传证明材料';
    if (requestHours(doc) <= 0) return '请假时长须大于 0（周末/节假日/休息时段不计入）';
  }
  return '';
}
// 账本净额对账：freeze 合计 − unfreeze 合计（按 sourceDoc），解冻/生效释放共用，保证幂等。
function freezeNet(docId: string): number {
  let net = 0;
  hdb.leaveBalanceLogs.forEach(l => {
    if (l.sourceDoc !== docId) return;
    if (l.kind === 'freeze') net += l.amount;
    else if (l.kind === 'unfreeze') net -= l.amount;
  });
  return round2(net);
}
// 流水构造收成一个对象入参，守住 max-params≤3。
function balanceLog(args: {
  balanceId: string;
  kind: HrLeaveBalanceLog['kind'];
  amount: number;
  docId: string;
}): HrLeaveBalanceLog {
  return {
    id: nextId('LBL'),
    balanceId: args.balanceId,
    kind: args.kind,
    amount: args.amount,
    time: localTimestamp(),
    sourceDoc: args.docId
  };
}
// 提交冻结（TC-ATT-05/06）：deductBalance 纯函数校验（used+frozen 口径）通过后 frozen 落账+freeze 流水。
// 非账本类型（事假/病假等无余额行）不占额度直接放行；年假无该年度余额拒绝（先发放再申请）。
export async function freezeLeave(doc: HrAttRequest): Promise<{ ok: boolean; msg: string }> {
  // B4-T2：后台态冻结由后端 submit 单事务承载（余额校验+冻结原子），前端不双写两条独立写。
  if (!demoMode.value) return { ok: true, msg: '' };
  if (doc.kind !== 'leave') return { ok: true, msg: '' };
  // 幂等守卫：submit 冻结成功但状态写失败重试时，本单已持有冻结（净额>0），短路防二次冻结叠加。
  if (freezeNet(doc.id) > 0) return { ok: true, msg: '' };
  const type = hdb.leaveTypes.find(t => t.id === doc.leaveTypeId);
  if (!type) return { ok: false, msg: '假期类型不存在' };
  const year = Number(doc.startTime.slice(0, 4));
  const balance = balanceOf(doc.userId, doc.leaveTypeId, year);
  if (!balance) {
    if (type.annualQuota) return { ok: false, msg: '该年度无假期余额，请先发放' };
    return { ok: true, msg: '' };
  }
  const hours = requestHours(doc);
  const check = deductBalance(balance, hours);
  if (!check.ok) return check;
  const days = round2(hours / HOURS_PER_DAY);
  const log = balanceLog({ balanceId: balance.id, kind: 'freeze', amount: days, docId: doc.id });
  const before = balance.frozen;
  // 余额+流水成对写入（freeze/unfreeze 同口径）：后台态是两条独立写（余额 update + 流水 create），
  // 非复合事务——任一失败由全局请求层提示，可能留下单边写；复合事务与并发一致留后端单事务服务阶段。
  const handled = await backendWrite(hdb.leaveBalances, 'update', { ...balance, frozen: round2(before + days) });
  await backendWrite(hdb.leaveBalanceLogs, 'create', log);
  if (!handled) {
    balance.frozen = round2(before + days);
    hdb.leaveBalanceLogs.push(log);
    logChange({
      entity: 'leaveBalance',
      entityId: balance.id,
      entityName: `${nameOf(doc.userId)} ${type.name} ${year}`,
      field: '冻结',
      before: `冻结${before}天`,
      after: `冻结${balance.frozen}天（${hours}小时）`,
      sourceDoc: doc.id
    });
  }
  return { ok: true, msg: '' };
}
// 驳回/撤销解冻：按账本净额释放（freeze−unfreeze），重复调用幂等——驳回后再撤销不重复解冻。
export async function unfreezeLeave(doc: HrAttRequest): Promise<{ ok: boolean; msg: string }> {
  // B4-T2：后台态解冻由后端 reject/cancel 单事务承载（账本净额幂等），前端不双写。
  if (!demoMode.value) return { ok: true, msg: '' };
  if (doc.kind !== 'leave') return { ok: true, msg: '' };
  const net = freezeNet(doc.id);
  if (net <= 0) return { ok: true, msg: '' };
  // 按当前 doc 解析账本（与 effectLeave 同口径），不取首条 freeze 流水的 balanceId：
  // 驳回→重提可改 leaveTypeId/userId/年份，再冻结落新账本；若按首条流水配对会把解冻落回旧账本，
  // 新账本 frozen 永久泄漏。净额>0 时单据必处于最后一次冻结后的状态（draft 重提前已解冻），当前 doc 即最新冻结账本。
  const year = Number(doc.startTime.slice(0, 4));
  const balance = balanceOf(doc.userId, doc.leaveTypeId, year);
  if (!balance) return { ok: false, msg: '余额账本不存在，无法解冻' };
  const log = balanceLog({ balanceId: balance.id, kind: 'unfreeze', amount: net, docId: doc.id });
  const before = balance.frozen;
  const handled = await backendWrite(hdb.leaveBalances, 'update', {
    ...balance,
    frozen: Math.max(0, round2(before - net))
  });
  await backendWrite(hdb.leaveBalanceLogs, 'create', log);
  if (!handled) {
    balance.frozen = Math.max(0, round2(before - net));
    hdb.leaveBalanceLogs.push(log);
    logChange({
      entity: 'leaveBalance',
      entityId: balance.id,
      entityName: `${nameOf(doc.userId)} ${balance.year}`,
      field: '解冻',
      before: `冻结${before}天`,
      after: `冻结${balance.frozen}天`,
      sourceDoc: doc.id
    });
  }
  return { ok: true, msg: '' };
}
// 请假生效：used 扣减 + 释放本单冻结（净额与 frozen 取小防负），写 deduct+unfreeze 流水。
// 生效时再校验 quota−used（审批期间额度可能被结算/调整收窄），不足整体拒绝零写入。
function effectLeave(doc: HrAttRequest): { ok: boolean; msg: string } {
  const type = hdb.leaveTypes.find(t => t.id === doc.leaveTypeId);
  if (!type) return { ok: false, msg: '假期类型不存在' };
  const year = Number(doc.startTime.slice(0, 4));
  const balance = balanceOf(doc.userId, doc.leaveTypeId, year);
  if (!balance) {
    if (type.annualQuota) return { ok: false, msg: '该年度无假期余额，请先发放' };
    return { ok: true, msg: '已生效' };
  }
  const hours = requestHours(doc);
  if (hours <= 0) return { ok: false, msg: '请假时长须大于 0' };
  const days = round2(hours / HOURS_PER_DAY);
  const remain = round2(balance.quota - balance.used);
  if (days > remain + 1e-9) return { ok: false, msg: `余额不足：剩余 ${remain} 天，本次需 ${days} 天` };
  const release = round2(Math.min(freezeNet(doc.id), balance.frozen));
  if (release > 0)
    hdb.leaveBalanceLogs.push(balanceLog({ balanceId: balance.id, kind: 'unfreeze', amount: release, docId: doc.id }));
  hdb.leaveBalanceLogs.push(balanceLog({ balanceId: balance.id, kind: 'deduct', amount: days, docId: doc.id }));
  balance.frozen = round2(balance.frozen - release);
  balance.used = round2(balance.used + days);
  doc.hours = hours;
  logChange({
    entity: 'leaveBalance',
    entityId: balance.id,
    entityName: `${nameOf(doc.userId)} ${type.name} ${year}`,
    field: '请假生效',
    before: `已用${round2(balance.used - days)}天`,
    after: `已用${balance.used}天（扣减${days}天）`,
    sourceDoc: doc.id
  });
  return { ok: true, msg: `已生效：扣减 ${days} 天` };
}
// 加班生效（TC-ATT-07）：overtimeConvert 折算；计薪 payHours 由 T10 月报从已生效加班单据聚合回填，
// 此处不写月报；调休 compHours 按 8h=1 天 grant 入调休类型余额（无余额行自动建账，T7 交接口径）。
// 法定假/工作日 compensatory 强制 false（规则层 overtimeConvert 已禁，此处同步单据字段防误配）。
function effectOvertime(doc: HrAttRequest, holidays: string[]): { ok: boolean; msg: string } {
  const hours = requestHours(doc, holidays);
  if (hours <= 0) return { ok: false, msg: '加班时长须大于 0' };
  const dayKind = dayKindOf(doc.startTime.slice(0, 10), holidays);
  const toComp = doc.compensatory && dayKind === 'restday';
  const { payHours, compHours } = overtimeConvert(hours, dayKind, toComp);
  const year = Number(doc.startTime.slice(0, 4));
  const compType = compHours > 0 ? hdb.leaveTypes.find(t => t.name === '调休') : undefined;
  if (compHours > 0 && !compType) return { ok: false, msg: '调休假期类型缺失，无法入账' };
  // 前置校验全部通过，一次性写入（演示态原子；后台态单事务）。
  doc.hours = hours;
  doc.overtimeRate = overtimeRateOf(dayKind);
  doc.compensatory = toComp;
  if (compHours > 0 && compType) {
    const days = round2(compHours / HOURS_PER_DAY);
    let balance = balanceOf(doc.userId, compType.id, year);
    if (!balance) {
      balance = { id: nextId('LB'), userId: doc.userId, leaveTypeId: compType.id, year, quota: 0, used: 0, frozen: 0 };
      hdb.leaveBalances.push(balance);
    }
    balance.quota = round2(balance.quota + days);
    hdb.leaveBalanceLogs.push(balanceLog({ balanceId: balance.id, kind: 'grant', amount: days, docId: doc.id }));
    logChange({
      entity: 'leaveBalance',
      entityId: balance.id,
      entityName: `${nameOf(doc.userId)} ${compType.name} ${year}`,
      field: '调休入账',
      before: `额度${round2(balance.quota - days)}天`,
      after: `额度${balance.quota}天（${compHours}小时）`,
      sourceDoc: doc.id
    });
    return { ok: true, msg: `已生效：调休入账 ${compHours} 小时` };
  }
  logChange({
    entity: 'attRequest',
    entityId: doc.id,
    entityName: nameOf(doc.userId),
    field: '加班生效',
    before: '',
    after: `计薪加班${payHours}小时（${dayKind}×${overtimeRateOf(dayKind)}）`,
    sourceDoc: doc.id
  });
  return { ok: true, msg: `已生效：计薪加班 ${payHours} 小时` };
}
// 补卡生效：写 punchRecord(source='manual')；日汇总重算在 effectAttRequest 统一触发（T9 接管）。
function effectPunchFix(doc: HrAttRequest): { ok: boolean; msg: string } {
  const time = normalizeDatetime(doc.startTime);
  if (!time) return { ok: false, msg: '补卡时间须为 YYYY-MM-DD HH:mm 格式' };
  const rec = { id: nextId('PR'), userId: doc.userId, time, source: 'manual' as const, remark: doc.reason };
  hdb.punchRecords.push(rec);
  logChange({
    entity: 'punchRecord',
    entityId: rec.id,
    entityName: nameOf(doc.userId),
    field: '单据补卡',
    before: '',
    after: time,
    sourceDoc: doc.id
  });
  return { ok: true, msg: '已生效：补卡已写入' };
}
// 生效统一入口：幂等短路（effected 直接返回）→状态门（仅 approved）→kind 分支联动→effected。
// 权限由页面写入口复核（R31/R32，与 applyDocAction/onboarding-effect 同口径），本函数只做状态与数据规则。
export function effectAttRequest(doc: HrAttRequest, holidays: string[] = []): { ok: boolean; msg: string } {
  if (doc.status === 'effected') return { ok: true, msg: '已生效' };
  if (doc.status !== 'approved') return { ok: false, msg: '仅已审批通过的假勤单据可生效' };
  let msg = '已生效';
  if (doc.kind === 'leave') {
    const r = effectLeave(doc);
    if (!r.ok) return r;
    msg = r.msg;
  } else if (doc.kind === 'overtime') {
    const r = effectOvertime(doc, holidays);
    if (!r.ok) return r;
    msg = r.msg;
  } else if (doc.kind === 'punchFix') {
    const r = effectPunchFix(doc);
    if (!r.ok) return r;
    msg = r.msg;
  }
  // businessTrip/outing：无余额/打卡联动，日汇总覆盖由下方 recalcDaily 触发接管（T9）。
  doc.status = 'effected';
  logChange({
    entity: 'attRequest',
    entityId: doc.id,
    entityName: nameOf(doc.userId),
    field: '生效',
    before: 'approved',
    after: 'effected',
    sourceDoc: doc.id
  });
  // T9 触发点接管（回填 T8 预留）：补卡/请假/出差/外出生效后重算覆盖人×日；加班不改日汇总
  // （计薪时长由 T10 月报从单据聚合）。recalcDaily 演示态函数体同步执行（async 仅签名预留），
  // 本调用栈内即完成日汇总替换；后台态 no-op（后端聚合服务接管），无未决异步窗口。
  if (doc.kind !== 'overtime') {
    effectedDates(doc).forEach(d => {
      // T9 审查 Minor-4：浮空 Promise 显式收口（no-void 禁 void 运算符，contract/offboarding 先例
      // .catch 兜底）；演示态函数体同步完成、后台态 no-op，实际无拒绝路径。
      recalcDaily(doc.userId, d).catch(() => {});
    });
  }
  return { ok: true, msg };
}

// ===== P1 Task 9：日汇总重算引擎 recalcDaily（FR-ATT-04/09，签名冻结 recalcDaily(userId,date)）=====

// B4-T2：假勤单据生效后台态统一入口——POST /hr/attRequest/{id}/effect（五类原子联动后端单事务：
// 请假扣减/调休入账/补卡写 manual/日汇总重算），成功后回填从属集合；前端不双写派生数据。
// 契约与 backendWrite 同：演示态 false（调用方走 effectAttRequest 内存原子生效）；后台态已路由即 true，
// 失败由全局请求层原样冒后端 msg，不静默回退本地写。request.vue/my-request.vue 共用。
export async function backendEffectAttRequest(id: string): Promise<boolean> {
  if (demoMode.value) return false;
  try {
    await hrAttAction(id, 'effect');
    await Promise.all(
      ['attRequest', 'leaveBalance', 'leaveBalanceLog', 'attendanceDaily', 'punchRecord', 'changeLog'].map(r =>
        reloadDataset(r)
      )
    );
    pushToast('success', '已生效并同步后台');
  } catch {
    // 失败提示由全局请求层原样弹出后端 msg；零本地写
  }
  return true;
}

const DAY_MS = 86400000;
// 规则层 toMinutes 未导出且冻结不改，此处按同口径自建（HH:mm → 当日分钟数）。
function minutesOf(clock: string): number {
  return Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
}
// 生效单据覆盖的人×日集合：补卡取当日；其余按起止逐日（UTC 推导，输入日确定则输出确定）。
function effectedDates(doc: HrAttRequest): string[] {
  const start = normalizeDatetime(doc.startTime);
  const end = doc.kind === 'punchFix' ? start : normalizeDatetime(doc.endTime);
  if (!start || !end) return [];
  const out: string[] = [];
  const endDay = tsOf(`${end.slice(0, 10)} 00:00:00`);
  for (let t = tsOf(`${start.slice(0, 10)} 00:00:00`); t <= endDay; t += DAY_MS) {
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}
// 已生效请假/出差/外出对当日工作窗口的覆盖小时：按单据区间∩当日逐日交集（leaveHours 扣午休/周末）。
// 最小单位取整是余额扣减口径（T8），日汇总反映实际覆盖，故此处取原始交集不取整。
// T9 审查 I1：同人同日重叠单据须先合并区间取并集再计小时（半天假 09-13+外出 09-12 覆盖 3h 非 5h），
// 逐单累加会重复累计重叠时段致工时被多扣。合并后逐段走 leaveHours，扣午休/周末口径与单据时长一致。
const COVER_KINDS: HrAttRequest['kind'][] = ['leave', 'businessTrip', 'outing'];
// UTC 毫秒 → 'YYYY-MM-DD HH:mm:ss'（tsOf 逆运算，喂回 leaveHours 保持同根因 UTC 口径）。
function datetimeOf(ts: number): string {
  return new Date(ts).toISOString().slice(0, 19).replace('T', ' ');
}
function coveredHours(userId: string, date: string, shift: HrShift): number {
  const spans: { start: number; end: number }[] = [];
  hdb.attRequests.forEach(r => {
    if (r.userId !== userId || r.status !== 'effected' || !COVER_KINDS.includes(r.kind)) return;
    if (!normalizeDatetime(r.startTime) || !normalizeDatetime(r.endTime)) return;
    const start = r.startTime > `${date} 00:00:00` ? r.startTime : `${date} 00:00:00`;
    const end = r.endTime < `${date} 23:59:59` ? r.endTime : `${date} 23:59:59`;
    if (end > start) spans.push({ start: tsOf(start), end: tsOf(end) });
  });
  // 按起点排序后线性合并重叠/相接区间（s.start<=last.end），并集逐段计小时。
  spans.sort((a, b) => a.start - b.start);
  const merged: { start: number; end: number }[] = [];
  spans.forEach(s => {
    const last = merged[merged.length - 1];
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end);
    else merged.push({ ...s });
  });
  let total = 0;
  merged.forEach(s => {
    total += leaveHours(datetimeOf(s.start), datetimeOf(s.end), shift, []);
  });
  return round2(total);
}
interface DailyJudge {
  status: HrAttendanceDaily['status'];
  workHours: number;
  lateMinutes: number;
  earlyMinutes: number;
}
// 工作日判定：首末卡 → 请假覆盖 → 缺卡/旷工。单状态 DTO 口径：覆盖优先取 leave，
// 迟到早退并存取 late（分钟列两者都保留，供异常页展示）。
function judgeDay(userId: string, date: string, shift: HrShift): DailyJudge {
  const sorted = hdb.punchRecords
    .filter(p => p.userId === userId && p.time.slice(0, 10) === date)
    .sort((a, b) => a.time.localeCompare(b.time));
  // T9 审查 Minor-3：重复导入可能产生同时刻两条记录，配对前按 time 去重——
  // 否则同一时刻被当作首末卡配对（两条 09:00 误判早退），实为单卡缺卡。
  const punches = sorted.filter((p, i) => i === 0 || p.time !== sorted[i - 1].time);
  const start = minutesOf(shift.workStart);
  const end = minutesOf(shift.workEnd);
  const mid = (start + end) / 2;
  const grace = Math.max(shift.flexMinutes, shift.lateThreshold);
  // 工时取标准班次窗口小时（扣午休）：种子日汇总与 aggregateDaily 冻结口径——迟到/早退另计
  // 分钟列与月报次数，不减工时；缺卡/旷工/休息 0，请假日减覆盖。跨天班次窗口恒 0（T4-Minor-5）。
  const windowHours = leaveHours(`${date} ${shift.workStart}`, `${date} ${shift.workEnd}`, shift, []);
  let late = 0;
  let early = 0;
  let workHours = 0;
  if (punches.length >= 2) {
    const first = punches[0];
    const last = punches[punches.length - 1];
    const firstMin = minutesOf(first.time.slice(11, 16));
    const lastMin = minutesOf(last.time.slice(11, 16));
    // T2 交接反例修正：首卡只取 late、末卡只取 early，不得沿用单卡中点启发式的另一侧分支。
    if (firstMin <= mid) {
      late = judgePunch(shift, first.time, date).late;
    } else {
      // 首卡晚于中点：judgePunch 落入早退分支产 late=0，按上班时刻+宽限直接算迟到（对称二次判断）。
      const diff = firstMin - start;
      late = diff > grace ? diff : 0;
    }
    if (lastMin <= mid) {
      // 末卡早于中点（反例 09:00+13:00，中点 13:30）：judgePunch(13:00) 误判迟到 240，
      // 此处不依赖其 late 分支，按 workEnd−earlyThreshold 口径直接算早退分钟（实为早退 300）。
      const diff = end - lastMin;
      early = diff > shift.earlyThreshold ? diff : 0;
    } else {
      early = judgePunch(shift, last.time, date).early;
    }
    workHours = windowHours;
  } else if (punches.length === 1) {
    // 单卡日按中点分上/下班（judgePunch 既有口径）。局限：无法区分「早退的单上班卡」与
    // 「迟到的单下班卡」，中点附近单卡判定可能失真，须补卡后按首末卡口径重算消除（TC-ATT-08）。
    const j = judgePunch(shift, punches[0].time, date);
    late = j.late;
    early = j.early;
  }
  const covered = coveredHours(userId, date, shift);
  let status: HrAttendanceDaily['status'];
  if (covered > 0) {
    status = 'leave';
    // 请假日工时=班次窗口−覆盖小时（半天假 4h 覆盖 → 工时 4，与 aggregateDaily 的 8−workHours 对账）。
    workHours = round2(Math.max(0, windowHours - covered));
  } else if (punches.length === 0) {
    // 全旷工口径：无卡且无已生效请假/出差/外出覆盖。
    status = 'absent';
  } else if (punches.length === 1) {
    // 缺卡不计旷工（补卡后可消除，TC-ATT-08）；工时 0 与种子口径一致，补卡重算后恢复。
    status = 'missing';
  } else if (late > 0) {
    status = 'late';
  } else if (early > 0) {
    status = 'early';
  } else {
    status = 'normal';
  }
  return { status, workHours, lateMinutes: late, earlyMinutes: early };
}
// 日汇总重算：取排班/组班次（shiftOfUser 冻结口径）→当日打卡首末卡判定→请假覆盖→写 attendanceDaily
// （替换该人该日，幂等保留既有行 id）。演示态内存同步重算；async 签名为后台演进预留——后台态日汇总
// 由后端聚合服务产出（前端不写派生数据，避免与后端聚合双写冲突），本函数 no-op。
// 月报锁定检查（TC-ATT-09）：该人该月月报 locked 即跳过——T10 月报聚合以日汇总为输入，锁定后
// 日数据不得再变动，否则解锁重算会与已锁定月报口径漂移（锁定/解锁口径 T10 冻结，此处预留检查）。
// 日汇总是派生投影：留痕在源头写入（打卡/单据/异常标记），重算本身不重复记台账。
// 权限由触发页写入口复核（R31，punch/request 页先例），本函数只做数据规则。
export async function recalcDaily(userId: string, date: string): Promise<HrAttendanceDaily | null> {
  if (!demoMode.value) {
    // B4-T2：后台态改接 POST /hr/attendanceDaily/recalc（后端聚合服务产出，前端不写派生数据），
    // 成功后 reloadDataset 回填真源行；失败由全局请求层冒后端 msg，返回 null 不本地推导。
    try {
      await hrRecalcDaily(userId, date);
      await reloadDataset('attendanceDaily');
      return hdb.attendanceDaily.find(r => r.userId === userId && r.date === date) ?? null;
    } catch {
      return null;
    }
  }
  if (!hdb.employees.some(e => e.id === userId)) return null;
  const month = date.slice(0, 7);
  if (hdb.attendanceMonthly.some(m => m.userId === userId && m.month === month && m.locked)) return null;
  const shift = shiftOfUser(userId, date);
  if (!shift) return null;
  // 周末=休息（演示态无法定节假日日历，dayKindOf holidays 缺省空，与种子 isRest 同口径）。
  const fields: DailyJudge =
    dayKindOf(date) === 'restday'
      ? { status: 'rest', workHours: 0, lateMinutes: 0, earlyMinutes: 0 }
      : judgeDay(userId, date, shift);
  const existing = hdb.attendanceDaily.find(r => r.userId === userId && r.date === date);
  if (existing) {
    // 原位替换保留行 id（R39 真源口径）：重复重算不产生第二行，下游引用不漂移。
    Object.assign(existing, fields, { shiftId: shift.id });
    return existing;
  }
  const row: HrAttendanceDaily = { id: nextId('AD'), userId, date, shiftId: shift.id, ...fields };
  hdb.attendanceDaily.push(row);
  return row;
}

// ===== P1 Task 10：月报聚合/锁定 + 离职结算联动（FR-ATT-08，TC-ATT-09/10/12）=====

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
// 加班计薪回填（T2 交接）：aggregateDaily.overtimeHours 恒 0（日汇总 DTO 无加班字段，规则层签名冻结），
// 月报层从已生效加班单据按 payHours 口径汇总（overtimeConvert 与 effectOvertime 同口径：工作日 1.5/
// 休息日 2 或调休/法定 3，演示态 holidays 缺省空）；休息日调休单 payHours=0 不计薪；跨月单归属起始月。
function overtimePayHoursOf(userId: string, month: string): number {
  let total = 0;
  hdb.attRequests.forEach(r => {
    if (r.userId !== userId || r.kind !== 'overtime' || r.status !== 'effected') return;
    const start = normalizeDatetime(r.startTime);
    if (!start || start.slice(0, 7) !== month) return;
    const kind = dayKindOf(start.slice(0, 10));
    total += overtimeConvert(requestHours(r), kind, r.compensatory && kind === 'restday').payHours;
  });
  return round2(total);
}
// 月报刷新：在职员工×aggregateDaily(该人该月日汇总)，overtimeHours 从单据回填；已锁定行跳过
// （TC-ATT-09，锁定计数冻结为 P2 薪酬输入）；无日汇总且无既有月报不臆造零行；既有行无日汇总重算归零
// （日汇总是唯一输入，种子历史月无日明细属演示数据局限）。upsert 保留行 id（R39）；派生投影不留痕
// （recalcDaily 同口径，留痕在源头写入）。后台态月报由后端聚合服务产出，前端仅 reloadDataset 回填。
export async function refreshMonthly(month: string): Promise<{ ok: boolean; msg: string }> {
  // R31：刷新是派生数据写入口，独立复核 ATT_EDIT（recalcDaily 触发页同码），不信任按钮可见性。
  if (!hrCan(HR_PERMS.ATT_EDIT)) return { ok: false, msg: '无考勤编辑权限' };
  if (!MONTH.test(month)) return { ok: false, msg: '月份须为 YYYY-MM 格式' };
  if (!demoMode.value) {
    // B4-T2：改接 POST /hr/attendanceMonthly/refresh（后端 daily 聚合 upsert，锁定行跳过）。
    // T10 审查 M1：成功以回填数组身份判定（lock/unlock syncFailed 同口径）——reloadDataset
    // 失败吞错保留原数组，身份未变即判失败可重试，不得无条件 ok:true 掩盖后端不可用。
    try {
      await hrRefreshMonthly(month);
    } catch {
      return { ok: false, msg: '同步失败，请重试' };
    }
    const before = hdb.attendanceMonthly;
    await reloadDataset('attendanceMonthly');
    if (hdb.attendanceMonthly === before) return { ok: false, msg: '同步失败，请重试' };
    return { ok: true, msg: '已刷新后台月报' };
  }
  let refreshed = 0;
  let skipped = 0;
  hdb.employees.forEach(e => {
    if (e.empStatus !== 'regular' && e.empStatus !== 'probation') return;
    const existing = hdb.attendanceMonthly.find(m => m.userId === e.id && m.month === month);
    if (existing?.locked) {
      skipped += 1;
      return;
    }
    const rows = hdb.attendanceDaily.filter(r => r.userId === e.id && r.date.startsWith(month));
    if (!rows.length && !existing) return;
    const agg = aggregateDaily(rows);
    agg.overtimeHours = overtimePayHoursOf(e.id, month);
    if (existing) {
      Object.assign(existing, agg);
    } else {
      hdb.attendanceMonthly.push({
        id: nextId('AM'),
        userId: e.id,
        month,
        locked: false,
        lockedBy: '',
        lockedTime: '',
        ...agg
      });
    }
    refreshed += 1;
  });
  return {
    ok: true,
    msg: skipped ? `已刷新 ${refreshed} 人月报，跳过锁定 ${skipped} 人` : `已刷新 ${refreshed} 人月报`
  };
}
// 锁定/解锁（TC-ATT-10）：ATT_LOCK 独立复核（R31）+幂等短路+留痕；lockedBy 取台账 operator 同口径 'HR'。
// 后台态经 backendWrite/update，成功以回填数组身份判定（backendWrite 返回 true 仅表示已路由，
// hrUpdate 失败被 catch 吞错仍返回 true——leave-balance syncFailed 先例），失败返回可重试错误。
export async function lockMonthly(id: string): Promise<{ ok: boolean; msg: string }> {
  if (!hrCan(HR_PERMS.ATT_LOCK)) return { ok: false, msg: '无月报锁定权限' };
  const row = hdb.attendanceMonthly.find(m => m.id === id);
  if (!row) return { ok: false, msg: '月报不存在' };
  if (row.locked) return { ok: true, msg: '已锁定' };
  if (!demoMode.value) {
    // B4-T2：改接 POST /hr/attendanceMonthly/{id}/lock（幂等+留痕后端承载），回填数组身份判定成功。
    try {
      await hrLockMonthly(id, true);
    } catch {
      return { ok: false, msg: '同步失败，请重试' };
    }
    const before = hdb.attendanceMonthly;
    await reloadDataset('attendanceMonthly');
    if (hdb.attendanceMonthly === before) return { ok: false, msg: '同步失败，请重试' };
    return { ok: true, msg: '已锁定并同步后台' };
  }
  const stamp = localTimestamp();
  row.locked = true;
  row.lockedBy = 'HR';
  row.lockedTime = stamp;
  logChange({
    entity: 'attendanceMonthly',
    entityId: row.id,
    entityName: `${nameOf(row.userId)} ${row.month}`,
    field: '锁定',
    before: '未锁定',
    after: `已锁定（${stamp}）`
  });
  return { ok: true, msg: '已锁定：打卡/单据不再改变该月报' };
}
export async function unlockMonthly(id: string): Promise<{ ok: boolean; msg: string }> {
  if (!hrCan(HR_PERMS.ATT_LOCK)) return { ok: false, msg: '无月报锁定权限' };
  const row = hdb.attendanceMonthly.find(m => m.id === id);
  if (!row) return { ok: false, msg: '月报不存在' };
  if (!row.locked) return { ok: true, msg: '月报未锁定' };
  if (!demoMode.value) {
    // B4-T2：改接 POST /hr/attendanceMonthly/{id}/unlock（幂等+留痕后端承载），回填数组身份判定成功。
    try {
      await hrLockMonthly(id, false);
    } catch {
      return { ok: false, msg: '同步失败，请重试' };
    }
    const before = hdb.attendanceMonthly;
    await reloadDataset('attendanceMonthly');
    if (hdb.attendanceMonthly === before) return { ok: false, msg: '同步失败，请重试' };
    return { ok: true, msg: '已解锁并同步后台' };
  }
  const lockedStamp = row.lockedTime;
  row.locked = false;
  row.lockedBy = '';
  row.lockedTime = '';
  logChange({
    entity: 'attendanceMonthly',
    entityId: row.id,
    entityName: `${nameOf(row.userId)} ${row.month}`,
    field: '解锁',
    before: `已锁定（${lockedStamp}）`,
    after: '未锁定'
  });
  return { ok: true, msg: '已解锁：刷新可重算该月报' };
}
// 离职结算联动（TC-ATT-12，P0 effectOffboarding 生效时调用）：settleAnnual 折算最后工作日年度的
// 年假账本，写 settle 流水（sourceDoc 溯源离职单）并 quota 收敛为 used 关闭账本（剩余归零，
// 折算天数供 P2 薪酬折薪）。留痕以 settle 流水承载——离职生效 changeLogs 逐字段口径由 R49 冻结，
// 此处不追加台账条目。在途冻结（frozen>0）/已结算账本跳过：前者由余额页手动结算兜底（入口仅对
// 离职员工开放），后者幂等守卫。后台态结算由后端离职事务服务承担（effectOffboarding 演示路径）。
export function settleAnnualOnLeave(userId: string, lastWorkDate: string, sourceDoc: string): number {
  if (!DATE.test(lastWorkDate)) return 0;
  const year = Number(lastWorkDate.slice(0, 4));
  const annualIds = new Set(hdb.leaveTypes.filter(t => t.annualQuota).map(t => t.id));
  let total = 0;
  hdb.leaveBalances.forEach(b => {
    if (b.userId !== userId || !annualIds.has(b.leaveTypeId) || b.year !== year) return;
    if (b.frozen > 0) return;
    if (hdb.leaveBalanceLogs.some(l => l.balanceId === b.id && l.kind === 'settle')) return;
    const days = settleAnnual(b, lastWorkDate);
    hdb.leaveBalanceLogs.push(balanceLog({ balanceId: b.id, kind: 'settle', amount: days, docId: sourceDoc }));
    b.quota = b.used;
    total += days;
  });
  return round2(total);
}
