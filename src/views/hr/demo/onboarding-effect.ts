// 20261115-chenweihua：入职生效联动（需求 §6.2）。演示态在内存内保证原子性：
// 先校验全部前置（状态/入职日期必填/工号唯一），再一次性写入；后端阶段此函数对应应用层单事务服务。
// 依赖：demo/store、demo/logic、types/api/hr/core。被依赖：core/onboarding 页面。
// 约束：权限由页面写入口复核（R29，与 applyDocAction 同口径），本函数只做状态与数据规则。
import type { HrEmployee, HrOnboarding } from '@/types/api/hr/core';
import { hdb, localTimestamp, logChange, nextId } from './store';
import { addMonths, nextEmployeeNo } from './logic';

export function effectOnboarding(ob: HrOnboarding): { ok: boolean; msg: string } {
  if (ob.status === 'effected') return { ok: true, msg: '已生效' };
  if (ob.status !== 'approved') return { ok: false, msg: '仅已审批通过的入职单可生效' };
  // 20261115-chenweihua：R34——计划入职日期是建档/合同期锚点，空值前置拒绝，不产生半截数据。
  if (!ob.plannedEntryDate) return { ok: false, msg: '计划入职日期必填' };
  // R16/R27：本地时钟口径（toISOString 是 UTC，与本地差时区偏移），年份兜底同口径。
  const year = Number((ob.plannedEntryDate || localTimestamp().slice(0, 10)).slice(0, 4));
  const no =
    ob.employeeNo ||
    nextEmployeeNo(
      year,
      hdb.employees.map(e => e.employeeNo)
    );
  if (hdb.employees.some(e => e.employeeNo === no)) return { ok: false, msg: `工号冲突：${no}` };
  const emp: HrEmployee = {
    id: nextId('U'),
    employeeNo: no,
    name: ob.name,
    sex: '2',
    deptId: ob.deptId,
    postId: ob.postId,
    otherPostIds: [],
    levelId: ob.levelId,
    empStatus: 'probation',
    entryDate: ob.plannedEntryDate,
    formalDate: '',
    probationMonths: ob.probationMonths,
    phone: ob.phone,
    email: '',
    idCard: '',
    bankCard: '',
    education: '',
    address: '',
    birthday: '',
    workStartDate: '',
    avatar: '',
    accountActive: true,
    leaveDate: '',
    leaveReason: ''
  };
  hdb.employees.push(emp);
  hdb.contracts.push({
    id: nextId('C'),
    status: 'effected',
    processInstanceId: '',
    approvedBy: 'HR',
    approvedTime: '',
    approvalComment: '',
    createBy: 'HR',
    // R16/R27：创建日期取本地时钟（toISOString 是 UTC，与本地差时区偏移）。
    createTime: localTimestamp().slice(0, 10),
    userId: emp.id,
    type: '劳动合同',
    signDate: emp.entryDate,
    startDate: emp.entryDate,
    // 20261115-chenweihua：R34——三年期止日经 addMonths 月末钳制（T4），闰日 2/29 入职 → 2/28 止，
    // 不再字符串拼接产出非法日期。
    endDate: addMonths(emp.entryDate, 36),
    signTimes: 1,
    parentId: '',
    contractStatus: 'active',
    attachments: []
  });
  hdb.salaryHistory.push({
    id: nextId('SH'),
    userId: emp.id,
    effectDate: emp.entryDate,
    salary: ob.salary,
    sourceDoc: ob.id
  });
  ob.status = 'effected';
  // 20261115-chenweihua：工号回填——档案时间线按生效后回填的 employeeNo 关联入职单（T10 契约），
  // 自动取号的单据不写回则新档案无法关联其入职单。
  ob.employeeNo = no;
  logChange({
    entity: 'employee',
    entityId: emp.id,
    entityName: emp.name,
    field: '入职建档',
    before: '',
    after: no,
    sourceDoc: ob.id
  });
  return { ok: true, msg: `已为 ${emp.name} 建档（工号 ${no}）` };
}
