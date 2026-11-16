// src/views/hr/demo/__tests__/talent-effects.spec.ts
// 20261116-chenweihua：Offer 跨域联动单测（P3 Task 6，FR-REC-05）：接受→生成 P0 hdb.onboardings
// 待入职记录（candidateId 真源接通，Offer 侧为真源——种子 OFR4 salary=12000/+23/D2 与 P0 OB1
// salary=8000/+7/D1 双投影发散，联动只认 candidateId 不依赖手机/姓名投影，OB1 种子投影不覆盖）；
// 幂等按 candidateId（重复接受返回既有、真源变更更新预填、已生效不回改）；过期门（过期不可接受）；
// 拒绝/过期→人才库沉淀（消费 candidate 沉淀口径：source=candidate 姓名/标签对齐，已沉淀者同步+跟进）。
// vi.mock 置于 import 之后（vitest 自动提升，与 onboarding-effect.spec.ts 同口径）。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { acceptOffer, depositOfferTalent } from '../talent-effects';
import { hdb } from '../store';
import { reloadHrData } from '../source';
import { setDemoMode } from '../mode';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));

describe('Offer 接受→入职联动（P3 Task 6，FR-REC-05）', () => {
  beforeEach(async () => {
    setDemoMode(true);
    await reloadHrData();
  });
  it('OFR4 接受联动：以 Offer 侧为真源新建待入职（candidateId 真源，不覆盖 OB1 种子投影）', () => {
    const offer = hdb.offers.find(o => o.id === 'OFR4')!; // accepted，CA5
    const ca5 = hdb.candidates.find(c => c.id === 'CA5')!;
    expect(hdb.onboardings).toHaveLength(5);
    const r = acceptOffer('OFR4');
    expect(r.ok).toBe(true);
    expect(hdb.onboardings).toHaveLength(6);
    const ob = hdb.onboardings.find(o => o.candidateId === 'CA5')!;
    expect(ob).toBeTruthy();
    expect(r.onboarding?.id).toBe(ob.id);
    // 候选人信息预填 + Offer 侧真源（非 OB1 的 8000/+7/D1）
    expect(ob.name).toBe(ca5.name);
    expect(ob.phone).toBe(ca5.phone);
    expect(ob.deptId).toBe('D2'); // JP4→RD4 需求部门
    expect(ob.postId).toBe(offer.postId);
    expect(ob.levelId).toBe(offer.levelId);
    expect(ob.salary).toBe(12000);
    expect(ob.plannedEntryDate).toBe(offer.entryDate);
    expect(ob.status).toBe('draft');
    expect(ob.employeeNo).toBe('');
    expect(ob.probationMonths).toBe(3);
    expect(ob.checklist).toHaveLength(4);
    // OB1 种子投影原样保留（candidateId 恒空不命中幂等键，联动不按手机/姓名覆盖）
    const ob1 = hdb.onboardings.find(o => o.id === 'OB1')!;
    expect(ob1.candidateId).toBe('');
    expect(ob1.salary).toBe(8000);
    expect(ob1.deptId).toBe('D1');
    expect(ob1.plannedEntryDate).not.toBe(offer.entryDate);
    // 留痕薪资掩码（R49 写入侧），sourceDoc 溯源 Offer
    const log = hdb.changeLogs.find(
      l => l.entity === 'onboarding' && l.entityId === ob.id && l.field === 'Offer接受建档'
    )!;
    expect(log.sourceDoc).toBe('OFR4');
    expect(log.after).toContain('****');
    expect(log.after).not.toContain('12000');
    expect(hdb.changeLogs.some(l => l.entity === 'candidate' && l.entityId === 'CA5' && l.sourceDoc === 'OFR4')).toBe(
      true
    );
  });
  it('幂等：同 candidateId 重复接受返回既有记录，不重复建档不重复留痕', () => {
    const first = acceptOffer('OFR4');
    expect(first.ok).toBe(true);
    const second = acceptOffer('OFR4');
    expect(second.ok).toBe(true);
    expect(second.onboarding?.id).toBe(first.onboarding?.id);
    expect(hdb.onboardings).toHaveLength(6);
    expect(hdb.changeLogs.filter(l => l.field === 'Offer接受建档')).toHaveLength(1);
  });
  it('真源更新：既有待入职按 Offer 当前薪资/入职日更新预填（Offer 侧为真源）', () => {
    const first = acceptOffer('OFR4');
    const offer = hdb.offers.find(o => o.id === 'OFR4')!;
    offer.salary = 13000;
    offer.entryDate = '2099-01-15';
    const second = acceptOffer('OFR4');
    expect(second.ok).toBe(true);
    expect(second.onboarding?.id).toBe(first.onboarding?.id);
    expect(hdb.onboardings).toHaveLength(6);
    const ob = hdb.onboardings.find(o => o.candidateId === 'CA5')!;
    expect(ob.salary).toBe(13000);
    expect(ob.plannedEntryDate).toBe('2099-01-15');
    const log = hdb.changeLogs.find(l => l.entity === 'onboarding' && l.field === 'Offer联动更新')!;
    expect(log.after).not.toContain('13000'); // 留痕掩码
  });
  it('已生效入职不回改：effected 记录复用返回，薪资/入职日保持既有', () => {
    acceptOffer('OFR4');
    const ob = hdb.onboardings.find(o => o.candidateId === 'CA5')!;
    ob.status = 'effected';
    const offer = hdb.offers.find(o => o.id === 'OFR4')!;
    offer.salary = 15000;
    const r = acceptOffer('OFR4');
    expect(r.ok).toBe(true);
    expect(r.onboarding?.id).toBe(ob.id);
    expect(ob.salary).toBe(12000);
    expect(hdb.onboardings).toHaveLength(6);
  });
  it('非 accepted 拒绝联动：sent/draft Offer 直调零写入', () => {
    const r = acceptOffer('OFR3'); // sent
    expect(r.ok).toBe(false);
    expect(r.msg).toContain('已接受');
    expect(hdb.onboardings).toHaveLength(5);
    expect(acceptOffer('OFR1').ok).toBe(false); // draft
    expect(hdb.onboardings).toHaveLength(5);
  });
  it('过期门：accepted 但 expireDate 已过且未建档 → 拒绝生成零写入', () => {
    const offer = hdb.offers.find(o => o.id === 'OFR4')!;
    offer.expireDate = '2000-01-01';
    const r = acceptOffer('OFR4');
    expect(r.ok).toBe(false);
    expect(r.msg).toContain('有效期');
    expect(hdb.onboardings).toHaveLength(5);
  });
  it('候选人/职位需求缺失拒绝联动，不产生半截数据', () => {
    const offer = hdb.offers.find(o => o.id === 'OFR4')!;
    offer.candidateId = 'CA999';
    expect(acceptOffer('OFR4').ok).toBe(false);
    offer.candidateId = 'CA5';
    offer.postingId = 'JP999';
    expect(acceptOffer('OFR4').ok).toBe(false);
    expect(hdb.onboardings).toHaveLength(5);
    expect(hdb.changeLogs.some(l => l.entity === 'onboarding')).toBe(false);
  });
  it('Offer 不存在拒绝联动', () => {
    expect(acceptOffer('OFR999').ok).toBe(false);
    expect(hdb.onboardings).toHaveLength(5);
  });
});

describe('Offer 拒绝/过期→人才库沉淀（消费 candidate 沉淀口径）', () => {
  beforeEach(async () => {
    setDemoMode(true);
    await reloadHrData();
  });
  it('OFR5 拒绝：未沉淀候选人 CA6 新建 talent（source=candidate 姓名/标签对齐）并回填 talentId', () => {
    const ca6 = hdb.candidates.find(c => c.id === 'CA6')!;
    expect(ca6.talentId).toBe('');
    const r = depositOfferTalent('OFR5', 'rejected');
    expect(r.ok).toBe(true);
    expect(hdb.talents).toHaveLength(9);
    expect(ca6.talentId).toBeTruthy();
    const talent = hdb.talents.find(t => t.id === ca6.talentId)!;
    expect(talent.source).toBe('candidate');
    expect(talent.name).toBe(ca6.name);
    expect(talent.tags).toEqual(ca6.tags);
    expect(talent.follows.some(f => f.text.includes('Offer 拒绝'))).toBe(true);
    const log = hdb.changeLogs.find(l => l.entity === 'talent' && l.entityId === talent.id)!;
    expect(log.field).toBe('Offer拒绝沉淀');
    expect(log.sourceDoc).toBe('OFR5');
  });
  it('OFR6 过期：CA7 沉淀跟进含过期口径', () => {
    const r = depositOfferTalent('OFR6', 'expired');
    expect(r.ok).toBe(true);
    expect(hdb.talents).toHaveLength(9);
    const ca7 = hdb.candidates.find(c => c.id === 'CA7')!;
    const talent = hdb.talents.find(t => t.id === ca7.talentId)!;
    expect(talent.follows.some(f => f.text.includes('Offer 过期'))).toBe(true);
    expect(hdb.changeLogs.some(l => l.entity === 'talent' && l.field === 'Offer过期沉淀')).toBe(true);
  });
  it('已沉淀者同步不新建：CA2→TL5 姓名/标签对齐+追加跟进，talentId 不变', () => {
    const ofr1 = hdb.offers.find(o => o.id === 'OFR1')!; // CA2，种子 draft
    ofr1.status = 'rejected';
    const ca2 = hdb.candidates.find(c => c.id === 'CA2')!;
    const r = depositOfferTalent('OFR1', 'rejected');
    expect(r.ok).toBe(true);
    expect(hdb.talents).toHaveLength(8);
    expect(ca2.talentId).toBe('TL5');
    const tl5 = hdb.talents.find(t => t.id === 'TL5')!;
    expect(tl5.name).toBe(ca2.name);
    expect(tl5.tags).toEqual(ca2.tags);
    expect(tl5.follows.some(f => f.text.includes('Offer 拒绝'))).toBe(true);
  });
  it('状态口径不符/候选人缺失/Offer 缺失拒绝沉淀零写入', () => {
    expect(depositOfferTalent('OFR5', 'expired').ok).toBe(false); // 种子 rejected
    const ofr5 = hdb.offers.find(o => o.id === 'OFR5')!;
    ofr5.candidateId = 'CA999';
    expect(depositOfferTalent('OFR5', 'rejected').ok).toBe(false);
    expect(depositOfferTalent('OFR999', 'rejected').ok).toBe(false);
    expect(hdb.talents).toHaveLength(8);
    expect(hdb.changeLogs.some(l => l.entity === 'talent')).toBe(false);
  });
});
