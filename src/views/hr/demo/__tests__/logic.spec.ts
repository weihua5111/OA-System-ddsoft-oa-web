// src/views/hr/demo/__tests__/logic.spec.ts
import { describe, expect, it } from 'vitest';
import type { HrCertificate, HrContract, HrEmployee } from '@/types/api/hr/core';
import {
  addMonths,
  buildReminders,
  contractAlertState,
  docTransition,
  headcountCheck,
  headcountUsage,
  maskBankCard,
  maskIdCard,
  maskPhone,
  nextEmployeeNo
} from '../logic';

describe('docTransition 单据状态机（需求 §6.1）', () => {
  it('合法链路 draft→pending→approved→effected', () => {
    expect(docTransition('draft', 'submit')).toBe('pending');
    expect(docTransition('pending', 'approve')).toBe('approved');
    expect(docTransition('approved', 'effect')).toBe('effected');
  });
  it('驳回退回草稿可重新提交；未生效可撤销', () => {
    expect(docTransition('pending', 'reject')).toBe('rejected');
    expect(docTransition('rejected', 'resubmit')).toBe('draft');
    expect(docTransition('draft', 'cancel')).toBe('cancelled');
    expect(docTransition('pending', 'cancel')).toBe('cancelled');
  });
  it('非法迁移抛错：已生效不可撤销、草稿不可直接生效', () => {
    expect(() => docTransition('effected', 'cancel')).toThrow();
    expect(() => docTransition('draft', 'effect')).toThrow();
    expect(() => docTransition('cancelled', 'submit')).toThrow();
  });
});

describe('nextEmployeeNo 工号规则（年份+4位流水）', () => {
  it('空集合从 0001 开始', () => expect(nextEmployeeNo(2026, [])).toBe('20260001'));
  it('取同年最大流水+1，忽略其他年份', () => {
    expect(nextEmployeeNo(2026, ['20260007', '20250099', '20260003'])).toBe('20260008');
  });
});

describe('contractAlertState 合同预警（TC-CORE-25 边界）', () => {
  const now = '2026-11-15';
  it('+30 天命中预警，+31 天不命中', () => {
    expect(contractAlertState('2026-12-15', now)).toBe('expiring');
    expect(contractAlertState('2026-12-16', now)).toBe('normal');
  });
  it('已到期与当天到期', () => {
    expect(contractAlertState('2026-11-14', now)).toBe('expired');
    expect(contractAlertState('2026-11-15', now)).toBe('expiring');
  });
  it('提前天数可配置 60', () => {
    expect(contractAlertState('2027-01-10', now, 60)).toBe('expiring');
  });
});

describe('headcountCheck 编制校验（TC-CORE-02/03/04）', () => {
  it('缺编可招', () => expect(headcountCheck(5, 4, 1)).toEqual({ ok: true, over: 0, reasonRequired: false }));
  it('满编超招需理由', () => expect(headcountCheck(5, 5, 1)).toEqual({ ok: true, over: 1, reasonRequired: true }));
  it('编制 0 视为不限制', () => expect(headcountCheck(0, 9, 1).ok).toBe(true));
});

describe('headcountUsage 在编统计（主岗口径）', () => {
  const emps = [
    { deptId: 'D1', postId: 'P1', empStatus: 'regular' },
    { deptId: 'D1', postId: 'P1', empStatus: 'probation' },
    { deptId: 'D1', postId: 'P1', empStatus: 'left' },
    { deptId: 'D2', postId: 'P1', empStatus: 'regular' }
  ] as HrEmployee[];
  it('离职不计入在编', () => {
    expect(headcountUsage([], emps, { deptId: 'D1', postId: 'P1' }).onboard).toBe(2);
  });
});

describe('addMonths 转正日期', () => {
  it('入职+3 个月', () => expect(addMonths('2026-08-15', 3)).toBe('2026-11-15'));
  it('月末进位：1-31 +1 月 = 2 月最后一天', () => expect(addMonths('2026-01-31', 1)).toBe('2026-02-28'));
});

describe('敏感字段掩码（TC-SEC-02）', () => {
  it('身份证保留前3后4', () => expect(maskIdCard('11010119900101123X')).toBe('110***********123X'));
  it('手机号保留前3后4', () => expect(maskPhone('13812345678')).toBe('138****5678'));
  it('银行卡仅留后4', () => expect(maskBankCard('6222020200123456789')).toBe('***************6789'));
  it('空值返回空串不产生占位词', () => {
    expect(maskIdCard('')).toBe('');
    expect(maskPhone('')).toBe('');
  });
});

describe('buildReminders 提醒生成（TC-CORE-18/25/29/31）', () => {
  const now = '2026-11-15';
  const base = { employees: [] as HrEmployee[], contracts: [] as HrContract[], certificates: [], now };
  it('今日生日生成 birthday 提醒', () => {
    const e = {
      id: 'U1',
      name: '张三',
      birthday: '1990-11-15',
      empStatus: 'regular',
      entryDate: '2020-01-01'
    } as HrEmployee;
    const rs = buildReminders({ ...base, employees: [e] });
    expect(rs.some(r => r.kind === 'birthday' && r.userId === 'U1')).toBe(true);
  });
  it('转正到期前 15 天生成 regular 提醒（试用期员工）', () => {
    const e = {
      id: 'U2',
      name: '李四',
      birthday: '1990-01-01',
      empStatus: 'probation',
      entryDate: '2026-08-20',
      probationMonths: 3
    } as HrEmployee;
    const rs = buildReminders({ ...base, employees: [e] });
    // 2026-08-20 + 3 月 = 2026-11-20，距 now 5 天 ≤15
    expect(rs.some(r => r.kind === 'regular' && r.dueDate === '2026-11-20')).toBe(true);
  });
  it('合同+30 天生成 contract 提醒；离职员工不生成生日提醒', () => {
    const c = { id: 'C1', userId: 'U3', endDate: '2026-12-15', contractStatus: 'active' } as HrContract;
    const left = {
      id: 'U3',
      name: '王五',
      birthday: '1990-11-15',
      empStatus: 'left',
      entryDate: '2020-01-01'
    } as HrEmployee;
    const rs = buildReminders({ ...base, employees: [left], contracts: [c] });
    expect(rs.some(r => r.kind === 'contract')).toBe(true);
    expect(rs.some(r => r.kind === 'birthday')).toBe(false);
  });
});

describe('敏感字段掩码空值补充（审查测试缺口）', () => {
  it('银行卡空值返回空串', () => expect(maskBankCard('')).toBe(''));
});

describe('buildReminders aheadDays 可配置窗口（T14 承接 FR-CORE-23/27）', () => {
  const now = '2026-11-15';
  const base = {
    employees: [] as HrEmployee[],
    contracts: [] as HrContract[],
    certificates: [] as HrCertificate[],
    now
  };
  it('缺省 30 天：+31 天合同/证照不命中（既有调用方行为不变）', () => {
    const c = { id: 'C9', userId: 'U9', endDate: '2026-12-16', contractStatus: 'active' } as HrContract;
    const ct = { id: 'CT9', userId: 'U9', type: '注册会计师', expireDate: '2026-12-16' } as HrCertificate;
    expect(buildReminders({ ...base, contracts: [c], certificates: [ct] })).toHaveLength(0);
  });
  it('aheadDays=60：+31 天合同与证照命中，+61 天不命中', () => {
    const hitC = { id: 'C10', userId: 'U9', endDate: '2026-12-16', contractStatus: 'active' } as HrContract;
    const missC = { id: 'C11', userId: 'U9', endDate: '2027-01-15', contractStatus: 'active' } as HrContract;
    const hitCt = { id: 'CT10', userId: 'U9', type: '法律职业资格', expireDate: '2026-12-16' } as HrCertificate;
    const rs = buildReminders({ ...base, contracts: [hitC, missC], certificates: [hitCt], aheadDays: 60 });
    expect(rs.map(r => r.id).sort()).toEqual(['certificate-CT10', 'contract-C10']);
  });
  it('aheadDays 不影响员工侧提醒（生日窗口是需求定值）', () => {
    const e = {
      id: 'U10',
      name: '钱九',
      birthday: '1990-11-15',
      empStatus: 'regular',
      entryDate: '2020-01-01'
    } as HrEmployee;
    const rs = buildReminders({ ...base, employees: [e], aheadDays: 90 });
    expect(rs.some(r => r.kind === 'birthday' && r.userId === 'U10')).toBe(true);
  });
});

describe('buildReminders 补充边界（审查测试缺口 / R18）', () => {
  const now = '2026-11-15';
  const base = {
    employees: [] as HrEmployee[],
    contracts: [] as HrContract[],
    certificates: [] as HrCertificate[],
    now
  };
  it('入职周年命中：月日相同且早于当年 → anniversary，文案含年差', () => {
    const e = {
      id: 'U4',
      name: '赵六',
      birthday: '1990-01-01',
      empStatus: 'regular',
      entryDate: '2020-11-15'
    } as HrEmployee;
    const rs = buildReminders({ ...base, employees: [e] });
    const a = rs.find(r => r.kind === 'anniversary' && r.userId === 'U4');
    expect(a).toBeTruthy();
    expect(a?.text).toContain('6 周年'); // 2026 - 2020 = 6
    expect(a?.id).toBe(`anniversary-U4-${now}`); // 员工侧 id 公式维持不变
  });
  it('证照 +30 天命中 certificate 提醒（id 纳入源单据），+31 天不命中', () => {
    const hit = { id: 'CT1', userId: 'U5', type: '注册会计师', expireDate: '2026-12-15' } as HrCertificate;
    const miss = { id: 'CT2', userId: 'U5', type: '法律职业资格', expireDate: '2026-12-16' } as HrCertificate;
    const rs = buildReminders({ ...base, certificates: [hit, miss] });
    const cs = rs.filter(r => r.kind === 'certificate');
    expect(cs).toHaveLength(1);
    expect(cs[0].id).toBe('certificate-CT1');
  });
  it('retired 员工不生成生日/周年提醒（月日均命中）', () => {
    const e = {
      id: 'U6',
      name: '孙七',
      birthday: '1955-11-15',
      empStatus: 'retired',
      entryDate: '1990-11-15'
    } as HrEmployee;
    const rs = buildReminders({ ...base, employees: [e] });
    expect(rs.some(r => r.kind === 'birthday')).toBe(false);
    expect(rs.some(r => r.kind === 'anniversary')).toBe(false);
  });
  it('R18：同一员工两份 active 合同同日到期 → 两条提醒且 id 不同', () => {
    const e = {
      id: 'U7',
      name: '周八',
      birthday: '1990-01-01',
      empStatus: 'regular',
      entryDate: '2020-01-01'
    } as HrEmployee;
    const c1 = { id: 'C1', userId: 'U7', endDate: '2026-12-15', contractStatus: 'active' } as HrContract;
    const c2 = { id: 'C2', userId: 'U7', endDate: '2026-12-15', contractStatus: 'active' } as HrContract;
    const rs = buildReminders({ ...base, employees: [e], contracts: [c1, c2] });
    const cs = rs.filter(r => r.kind === 'contract');
    expect(cs).toHaveLength(2);
    expect(cs.map(r => r.id)).toEqual(['contract-C1', 'contract-C2']);
  });
});

// B4-T2（20261117-chenweihua）：reminder handled 合并键修复——后台台账主键是雪花 Long，
// 现算预警 id 是确定性键（contract-${id}），两域按 id 不命中；合并改按 kind+userId+dueDate。
describe('B4-T2 mergeHandledReminders（kind+userId+dueDate 合并键）', () => {
  const fresh = [
    {
      id: 'contract-C1',
      kind: 'contract',
      userId: 'U7',
      userName: '张三',
      dueDate: '2026-12-15',
      text: '合同到期',
      handled: false
    },
    {
      id: 'certificate-CT1',
      kind: 'certificate',
      userId: 'U7',
      userName: '张三',
      dueDate: '2026-12-20',
      text: '证照到期',
      handled: false
    },
    {
      id: 'birthday-U7-2026-11-17',
      kind: 'birthday',
      userId: 'U7',
      userName: '张三',
      dueDate: '2026-11-17',
      text: '生日',
      handled: false
    }
  ] as any[];
  it('雪花 id 台账行按 kind+userId+dueDate 命中现算行，handled 事实不丢', async () => {
    const { mergeHandledReminders } = await import('../logic');
    const ledger = [
      {
        id: '1990000000000000001',
        kind: 'contract',
        userId: 'U7',
        userName: '张三',
        dueDate: '2026-12-15',
        text: '合同到期',
        handled: true
      }
    ] as any[];
    const merged = mergeHandledReminders(fresh, ledger);
    expect(merged[0].handled).toBe(true);
    expect(merged[0].id).toBe('contract-C1'); // 现算投影 id 保持确定性键
    expect(merged[1].handled).toBe(false);
    expect(merged[2].handled).toBe(false);
  });
  it('未处理台账行不置位；dueDate/kind/userId 任一不同不命中', async () => {
    const { mergeHandledReminders } = await import('../logic');
    const ledger = [
      { id: '1', kind: 'contract', userId: 'U7', dueDate: '2026-12-15', handled: false },
      { id: '2', kind: 'contract', userId: 'U7', dueDate: '2026-12-16', handled: true },
      { id: '3', kind: 'certificate', userId: 'U8', dueDate: '2026-12-20', handled: true },
      { id: '4', kind: 'contract', userId: 'U8', dueDate: '2026-12-15', handled: true }
    ] as any[];
    const merged = mergeHandledReminders(fresh, ledger);
    expect(merged.every(r => !r.handled)).toBe(true);
  });
  it('空台账全待处理；不改动入参数组', async () => {
    const { mergeHandledReminders } = await import('../logic');
    const merged = mergeHandledReminders(fresh, []);
    expect(merged.every(r => !r.handled)).toBe(true);
    expect(fresh[0].handled).toBe(false);
    expect(merged).not.toBe(fresh);
  });
});
