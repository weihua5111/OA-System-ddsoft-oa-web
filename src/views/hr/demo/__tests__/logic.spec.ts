// src/views/hr/demo/__tests__/logic.spec.ts
import { describe, expect, it } from 'vitest';
import type { HrContract, HrEmployee } from '@/types/api/hr/core';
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
