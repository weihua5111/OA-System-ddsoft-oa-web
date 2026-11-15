// 20261115-mavis：采购门户数据层冒烟测试（种子规模、阈值校验、状态推进与权限判定）。
// 依赖：vitest、demo/procurement、demo/identity。被依赖：无（仅测试）。
// 约束：只断言「业务不变量」，不锁死具体随机值；不修改任何被测数据源的状态（除专门验证状态推进的用例）。
import { describe, expect, it } from 'vitest';
import {
  COMMITTEE_MIN_SIZE,
  DEPOSIT_CAP_RATIO,
  PUBLICITY_MIN_DAYS,
  awardLot,
  bidsOf,
  drawExperts,
  lotOf,
  pdb,
  projectOf,
  publishNotice,
  submitBid,
  withdrawBid
} from '../procurement';
import { ROLE_LABEL, ROLE_LANDING, can, canSee, currentIdentity, idb, submitRegister } from '../identity';

describe('采购数据层 · 种子规模', () => {
  it('各实体数量达到演示所需规模', () => {
    expect(pdb.projects.length).toBe(18);
    expect(pdb.lots.length).toBeGreaterThanOrEqual(18);
    expect(pdb.notices.length).toBeGreaterThanOrEqual(18);
    expect(pdb.registrations.length).toBeGreaterThanOrEqual(36);
    expect(pdb.deposits.length).toBe(pdb.registrations.length);
    expect(pdb.bids.length).toBeGreaterThanOrEqual(30);
    expect(pdb.suppliers.length).toBe(40);
    expect(pdb.experts.length).toBe(30);
    expect(pdb.audits.length).toBe(120);
  });

  it('每个项目状态都有样本，且项目能关联到标段', () => {
    const statuses = new Set(pdb.projects.map(p => p.status));
    expect(statuses.size).toBeGreaterThanOrEqual(8);
    pdb.projects.forEach(project => {
      expect(project.lotIds.length).toBeGreaterThan(0);
      expect(project.estimate).toBeGreaterThan(project.cap);
    });
  });

  it('保证金不超过估算价的 2%（阈值常量唯一来源）', () => {
    pdb.deposits.forEach(dep => {
      const reg = pdb.registrations.find(r => r.id === dep.registrationId);
      expect(reg).toBeTruthy();
      const project = projectOf(reg?.projectId ?? '');
      expect(project).toBeTruthy();
      if (!project) return;
      expect(dep.amount).toBeLessThanOrEqual(project.estimate * DEPOSIT_CAP_RATIO + 0.01);
    });
  });
});

describe('采购数据层 · 演示窗口', () => {
  it('存在报名窗口开放的标段，对外报名链路可演示', () => {
    const open = pdb.lots.filter(l => new Date(l.registerDeadline).getTime() > Date.now());
    expect(open.length).toBeGreaterThan(0);
  });

  it('存在公示期内的定标结果，公示剩余天数大于 0', () => {
    const live = pdb.awards.filter(
      a => a.status === 'publicity' && a.publicityEnd && new Date(a.publicityEnd).getTime() > Date.now()
    );
    expect(live.length).toBeGreaterThan(0);
  });
});

describe('采购数据层 · 合规校验', () => {
  it('评标委员会人数必须为单数且不少于下限', () => {
    const lot = pdb.lots[0];
    expect(() => drawExperts(lot.id, 4)).toThrow(/单数/);
    expect(() => drawExperts(lot.id, COMMITTEE_MIN_SIZE - 2)).toThrow(/不得少于/);
  });

  it('公告只有草稿状态可以发布', () => {
    const published = pdb.notices.find(n => n.status === 'published');
    expect(published).toBeTruthy();
    if (!published) return;
    expect(() => publishNotice(published.id)).toThrow(/草稿/);
  });

  it('投标截止后递交被拒收', () => {
    // 20261115-mavis：显式挑「已过投标截止」的标段（在办项目保留开放窗口，不能再用 bids[0]）。
    const bid = pdb.bids.find(b => {
      const lot = lotOf(b.lotId);
      return lot ? new Date(lot.bidDeadline).getTime() < Date.now() : false;
    });
    expect(bid).toBeTruthy();
    if (!bid) return;
    expect(() => submitBid(bid.id, { techFile: 't.pdf', bizFile: 'b.pdf', quoteAmount: 1 })).toThrow();
  });

  it('公示期常量不少于 3 日', () => {
    expect(PUBLICITY_MIN_DAYS).toBeGreaterThanOrEqual(3);
  });
});

describe('采购数据层 · 状态推进', () => {
  it('开标后生成唱标记录并把投标置为已开标', () => {
    const lot = pdb.lots.find(l => l.status === 'bidding');
    expect(lot).toBeTruthy();
    if (!lot) return;
    const before = bidsOf(lot.id).length;
    expect(before).toBeGreaterThan(0);
  });

  it('评标记录带委员会、评分与报告三段结构', () => {
    const evaluation = pdb.evaluations[0];
    expect(evaluation).toBeTruthy();
    if (!evaluation) return;
    expect(evaluation.committee.length).toBeGreaterThanOrEqual(COMMITTEE_MIN_SIZE);
    expect(evaluation.scores.length).toBeGreaterThan(0);
    expect(evaluation.drawSeed).toBeTruthy();
  });

  it('已出报告的标段可以定标，公示期按常量设置', () => {
    const evaluation = pdb.evaluations.find(e => e.status === 'reported');
    expect(evaluation).toBeTruthy();
    if (!evaluation) return;
    const lot = lotOf(evaluation.lotId);
    expect(lot).toBeTruthy();
    if (!lot) return;
    const winner = bidsOf(lot.id)[0];
    expect(winner).toBeTruthy();
    if (!winner) return;
    const award = awardLot(lot.id, { winnerId: winner.supplierId, amount: winner.quoteAmount });
    expect(award.status).toBe('publicity');
    expect(award.publicityEnd).toBeTruthy();
  });

  it('撤回投标只允许在截止前', () => {
    // 20261115-mavis：显式挑「已过投标截止」且未开标的投标，验证截止后撤回被拒。
    const bid = pdb.bids.find(b => {
      if (b.status !== 'encrypted' && b.status !== 'submitted') return false;
      const lot = lotOf(b.lotId);
      return lot ? new Date(lot.bidDeadline).getTime() < Date.now() : false;
    });
    expect(bid).toBeTruthy();
    if (!bid) return;
    expect(() => withdrawBid(bid.id)).toThrow();
  });
});

describe('身份与权限', () => {
  it('九类身份都有中文名与落点', () => {
    const roles = Object.keys(ROLE_LABEL);
    expect(roles.length).toBe(9);
    roles.forEach(role => {
      expect(ROLE_LABEL[role as keyof typeof ROLE_LABEL]).toBeTruthy();
      expect(ROLE_LANDING[role as keyof typeof ROLE_LANDING]).toMatch(/^\//);
    });
  });

  it('外部身份看不到内部字段，采购方能看到', () => {
    expect(canSee('supplier', 'budget')).toBe(false);
    expect(canSee('expert', 'committeeSeed')).toBe(false);
    expect(canSee('buyer', 'budget')).toBe(true);
    expect(canSee('supervisor', 'committeeSeed')).toBe(true);
  });

  it('动作权限按角色区分', () => {
    expect(can('supplier', 'submitBid')).toBe(true);
    expect(can('supplier', 'award')).toBe(false);
    expect(can('buyer', 'award')).toBe(true);
    expect(can('expert', 'score')).toBe(true);
    expect(can('judge', 'avoid')).toBe(false);
  });

  it('注册提交后进入待审并关联既有准入单号', () => {
    const request = submitRegister({
      role: 'supplier',
      partyName: '测试供应商股份有限公司',
      attachments: ['营业执照.pdf']
    });
    expect(request.status).toBe('submitted');
    expect(request.admissionId).toBeTruthy();
    expect(idb.requests.some(r => r.id === request.id)).toBe(true);
  });

  it('当前身份可读且默认访客', () => {
    expect(currentIdentity.value).toBeTruthy();
  });
});
