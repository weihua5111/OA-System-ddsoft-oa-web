// 20261115-chenweihua：转正/异动/离职生效联动（需求 §6.2）。演示态内存原子写入：
// 幂等短路→状态门→前置校验全部先于写入，冲突/失败零写入；后端阶段对应应用层单事务服务，幂等口径一致。
// 依赖：demo/store、core/perms、types/api/hr/core。被依赖：core/regularization、core/transfer、T13 离职页。
// 约束：R31——生效写函数顶部独立复核 hrCan，页面按钮可见性不构成授权，残留调用路径一律拒写；
// perms.ts 未设三域独立 effect 码，域内单据创建权即写边界（与页面 canEffect 同码）。
import type { HrOffboarding, HrRegularization, HrTransfer } from '@/types/api/hr/core';
import { HR_PERMS, hrCan } from '../core/perms';
import { maskSalary } from './logic';
import { settleAnnualOnLeave } from './attendance-effects';
import { hdb, localTimestamp, logChange, nextId } from './store';

// R16/R27/R33：日期兜底取本地时钟（toISOString 是 UTC，与本地差时区偏移）。
function today(): string {
  return localTimestamp().slice(0, 10);
}

// 20261115-chenweihua：R49——台账/时间线对 CHANGELOG_VIEW 持有者（deptManager/employee 时间线）
// 可见而 SALARY_VIEW 未必持有，salary 留痕前后值在写入侧即掩码，杜绝二次泄露。
// 20261117-chenweihua：P3-T9 审查 C1（P3-R2 批准跨 phase 修复）——排除 sourceDoc='绩效建议'：
// 建议行只是建议投影非定薪真源，effectTransfer 调薪判定/effectRegularization 留痕前值以其为基数
// 会把建议当既成定薪（零差异误判调薪、前值虚高），与 talent-effects.latestSalary 同口径。
function latestSalaryOf(userId: string): number {
  const last = hdb.salaryHistory
    .filter(s => s.userId === userId && s.sourceDoc !== '绩效建议')
    .sort((a, b) => a.effectDate.localeCompare(b.effectDate))
    .pop();
  return last?.salary ?? 0;
}

export function effectRegularization(doc: HrRegularization): { ok: boolean; msg: string } {
  if (!hrCan(HR_PERMS.REGULAR_CREATE)) return { ok: false, msg: '无转正生效权限' };
  if (doc.status === 'effected') return { ok: true, msg: '已生效' };
  if (doc.status !== 'approved') return { ok: false, msg: '仅已审批通过的转正单可生效' };
  const emp = hdb.employees.find(e => e.id === doc.userId);
  if (!emp) return { ok: false, msg: '员工不存在' };
  // R37：仅试用期员工可转正——跨单重复生效（如已经由其他单转正）在此拒绝，零写入；
  // 幂等短路仍在最先，已生效单不受此校验影响。
  if (emp.empStatus !== 'probation') return { ok: false, msg: '仅试用期员工可转正' };
  logChange({
    entity: 'employee',
    entityId: emp.id,
    entityName: emp.name,
    field: 'empStatus',
    before: emp.empStatus,
    after: 'regular',
    sourceDoc: doc.id
  });
  emp.empStatus = 'regular';
  // 20261115-chenweihua：R49（FR-CORE-08 全字段留痕）——转正不止改状态，
  // formalDate/职级/调薪版本逐字段补前后值，台账可完整回放本次生效。
  const formalDate = doc.regularDate || today();
  logChange({
    entity: 'employee',
    entityId: emp.id,
    entityName: emp.name,
    field: 'formalDate',
    before: emp.formalDate,
    after: formalDate,
    sourceDoc: doc.id
  });
  emp.formalDate = formalDate;
  if (doc.newLevelId && doc.newLevelId !== emp.levelId) {
    logChange({
      entity: 'employee',
      entityId: emp.id,
      entityName: emp.name,
      field: 'levelId',
      before: emp.levelId,
      after: doc.newLevelId,
      sourceDoc: doc.id
    });
    emp.levelId = doc.newLevelId;
  }
  if (doc.newSalary > 0) {
    const beforeSalary = latestSalaryOf(emp.id);
    hdb.salaryHistory.push({
      id: nextId('SH'),
      userId: emp.id,
      effectDate: emp.formalDate,
      salary: doc.newSalary,
      sourceDoc: doc.id
    });
    logChange({
      entity: 'employee',
      entityId: emp.id,
      entityName: emp.name,
      field: 'salary',
      before: maskSalary(beforeSalary),
      after: maskSalary(doc.newSalary),
      sourceDoc: doc.id
    });
  }
  doc.status = 'effected';
  return { ok: true, msg: `${emp.name} 已转正` };
}

// 20261115-chenweihua：三键在 HrEmployee/HrTransfer.after 上同名且同为 string，
// 按键名直取直赋即类型安全，无需 as any 断言。
const TRANSFER_FIELDS = ['deptId', 'postId', 'levelId'] as const;

export function effectTransfer(doc: HrTransfer): { ok: boolean; msg: string } {
  if (!hrCan(HR_PERMS.TRANSFER_CREATE)) return { ok: false, msg: '无人事异动生效权限' };
  if (doc.status === 'effected') return { ok: true, msg: '已生效' };
  if (doc.status !== 'approved') return { ok: false, msg: '仅已审批通过的异动单可生效' };
  const emp = hdb.employees.find(e => e.id === doc.userId);
  if (!emp) return { ok: false, msg: '员工不存在' };
  TRANSFER_FIELDS.forEach(k => {
    const next = doc.after[k];
    if (next && emp[k] !== next) {
      logChange({
        entity: 'employee',
        entityId: emp.id,
        entityName: emp.name,
        field: k,
        before: emp[k],
        after: next,
        sourceDoc: doc.id
      });
      emp[k] = next;
    }
  });
  const lastSalary = latestSalaryOf(emp.id);
  if (doc.after.salary > 0 && doc.after.salary !== lastSalary) {
    hdb.salaryHistory.push({
      id: nextId('SH'),
      userId: emp.id,
      effectDate: doc.effectDate || today(),
      salary: doc.after.salary,
      sourceDoc: doc.id
    });
    logChange({
      entity: 'employee',
      entityId: emp.id,
      entityName: emp.name,
      field: 'salary',
      before: maskSalary(lastSalary),
      after: maskSalary(doc.after.salary),
      sourceDoc: doc.id
    });
  }
  doc.status = 'effected';
  return { ok: true, msg: `${emp.name} 异动已生效` };
}

export function effectOffboarding(doc: HrOffboarding): { ok: boolean; msg: string } {
  if (!hrCan(HR_PERMS.OFFBOARD_CREATE)) return { ok: false, msg: '无离职生效权限' };
  if (doc.status === 'effected') return { ok: true, msg: '已生效' };
  if (doc.status !== 'approved') return { ok: false, msg: '仅已审批通过的离职单可生效' };
  // 20261115-chenweihua：交接门禁先于一切写入——任一项未完成即整体拒绝，不产生半截离职数据。
  const undone = doc.handover.filter(h => !h.done);
  if (undone.length) return { ok: false, msg: `交接未完成：${undone.map(h => h.item).join('、')}` };
  const emp = hdb.employees.find(e => e.id === doc.userId);
  if (!emp) return { ok: false, msg: '员工不存在' };
  logChange({
    entity: 'employee',
    entityId: emp.id,
    entityName: emp.name,
    field: 'empStatus',
    before: emp.empStatus,
    after: 'left',
    sourceDoc: doc.id
  });
  emp.empStatus = 'left';
  // 20261115-chenweihua：R49（FR-CORE-08 全字段留痕）——离职联动不止状态：
  // 账号停用/最后工作日/离职原因/合同终止逐项补前后值，台账可完整回放。
  logChange({
    entity: 'employee',
    entityId: emp.id,
    entityName: emp.name,
    field: 'accountActive',
    before: String(emp.accountActive),
    after: 'false',
    sourceDoc: doc.id
  });
  emp.accountActive = false;
  const leaveDate = doc.lastWorkDate || today();
  logChange({
    entity: 'employee',
    entityId: emp.id,
    entityName: emp.name,
    field: 'leaveDate',
    before: emp.leaveDate,
    after: leaveDate,
    sourceDoc: doc.id
  });
  emp.leaveDate = leaveDate;
  logChange({
    entity: 'employee',
    entityId: emp.id,
    entityName: emp.name,
    field: 'leaveReason',
    before: emp.leaveReason,
    after: doc.type,
    sourceDoc: doc.id
  });
  emp.leaveReason = doc.type;
  hdb.contracts.forEach(c => {
    if (c.userId === emp.id && (c.contractStatus === 'active' || c.contractStatus === 'expiring')) {
      logChange({
        entity: 'contract',
        entityId: c.id,
        entityName: `${emp.name}-${c.type}`,
        field: 'contractStatus',
        before: c.contractStatus,
        after: 'terminated',
        sourceDoc: doc.id
      });
      c.contractStatus = 'terminated';
    }
  });
  // 20261116-chenweihua：P1 T10 联动（TC-ATT-12）——离职生效自动结算年假：settleAnnual 折算写
  // settle 流水（sourceDoc 溯源本单）+quota 收敛关闭账本；留痕以 settle 流水承载，离职逐字段
  // 台账（R49 口径）不追加；在途冻结账本跳过，由余额页手动结算兜底（入口仅对离职员工开放）。
  settleAnnualOnLeave(emp.id, leaveDate, doc.id);
  doc.status = 'effected';
  return { ok: true, msg: `${emp.name} 已离职，账号已停用` };
}
