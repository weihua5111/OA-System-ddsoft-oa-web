// src/views/hr/demo/__tests__/seed.spec.ts
import { describe, expect, it } from 'vitest';
import * as seed from '../seed';

describe('hr seed', () => {
  it('规模符合需求 §3.3：200 员工 / 12 部门 3 层 / 30 岗位', () => {
    expect(seed.seedEmployees.length).toBe(200);
    expect(seed.seedDepts.length).toBe(12);
    expect(seed.seedPosts.length).toBe(30);
    const depth = (id: string): number => {
      const d = seed.seedDepts.find(x => x.id === id)!;
      return d.parentId === '0' ? 1 : depth(d.parentId) + 1;
    };
    expect(Math.max(...seed.seedDepts.map(d => depth(d.id)))).toBe(3);
  });
  it('状态覆盖试用/正式/离职/退休，且每个员工部门岗位真实存在', () => {
    const statuses = new Set(seed.seedEmployees.map(e => e.empStatus));
    expect([...statuses].sort()).toEqual(['left', 'probation', 'regular', 'retired']);
    const deptIds = new Set(seed.seedDepts.map(d => d.id));
    const postIds = new Set(seed.seedPosts.map(p => p.id));
    seed.seedEmployees.forEach(e => {
      expect(deptIds.has(e.deptId)).toBe(true);
      expect(postIds.has(e.postId)).toBe(true);
    });
  });
  it('构造边界员工：合同+30 天到期、年假边界司龄、今日生日', () => {
    expect(seed.seedContracts.some(c => c.contractStatus === 'expiring')).toBe(true);
    expect(seed.seedEmployees.some(e => e.birthday.slice(5) === seed.SEED_TODAY.slice(5))).toBe(true);
  });
  it('年假阶梯边界：i=1 员工以 SEED_TODAY 计整月司龄 === 119（9 年 11 个月，10 年边界前 1 个月）', () => {
    const start = seed.seedEmployees[1].workStartDate;
    const now = seed.SEED_TODAY;
    // 整月口径：(nowY-startY)*12+(nowM-startM)，nowD<startD 再减 1
    let months =
      (Number(now.slice(0, 4)) - Number(start.slice(0, 4))) * 12 +
      (Number(now.slice(5, 7)) - Number(start.slice(5, 7)));
    if (Number(now.slice(8, 10)) < Number(start.slice(8, 10))) months -= 1;
    expect(months).toBe(119);
  });
  it('种子确定性：工号全局唯一且手机号格式合法', () => {
    const nos = seed.seedEmployees.map(e => e.employeeNo);
    expect(new Set(nos).size).toBe(nos.length);
    seed.seedEmployees.forEach(e => expect(e.phone).toMatch(/^1\d{10}$/));
  });
});
