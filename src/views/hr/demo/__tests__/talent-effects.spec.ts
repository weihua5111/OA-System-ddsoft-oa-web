// src/views/hr/demo/__tests__/talent-effects.spec.ts
// 20261116-chenweihua：Offer 跨域联动单测（P3 Task 6，FR-REC-05）：接受→生成 P0 hdb.onboardings
// 待入职记录（candidateId 真源接通，Offer 侧为真源——种子 OFR4 salary=12000/+23/D2 与 P0 OB1
// salary=8000/+7/D1 双投影发散，联动只认 candidateId 不依赖手机/姓名投影，OB1 种子投影不覆盖）；
// 幂等按 candidateId（重复接受返回既有、真源变更更新预填、已生效不回改）；过期门（过期不可接受）；
// 拒绝/过期→人才库沉淀（消费 candidate 沉淀口径：source=candidate 姓名/标签对齐，已沉淀者同步+跟进）。
// vi.mock 置于 import 之后（vitest 自动提升，与 onboarding-effect.spec.ts 同口径）。
// 20261116-chenweihua：P3 Task 9 追加——绩效结果确认联动（FR-PER-05）：calibrated→confirmed 幂等/
// 状态门/等级门；绩效系数投影写员工（grade→系数映射口径）；连续优秀（多周期 S/A）→salaryHistory
// 调薪建议投影（sourceDoc=绩效建议，不改定薪真源，留痕掩码 R49）；档案时间线沉淀（entity=employee）；
// 处分记录提示（消费 rewardPunishments 生效处分）。
// 20261117-chenweihua：P3-T9 审查回归（P3-R2 批准 P0 消费点跨 phase 修复）——C1/I1 建议行不入定薪
// 基数（两周期连续建议基数仍为真源 11000 非 12100）；P0 消费点 effectTransfer/effectRegularization
// 同过滤（确认后发起异动/转正定薪基数不受建议影响）；I2 投影周期单调守卫（旧周期确认不回退）。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HrRegularization, HrTransfer } from '@/types/api/hr/core';
import type { EmployeePerfProjection } from '../talent-effects';
import { acceptOffer, confirmPerf, depositOfferTalent } from '../talent-effects';
import { effectRegularization, effectTransfer } from '../hr-effects';
import * as logic from '../logic';
import { hdb, localTimestamp } from '../store';
import { reloadHrData } from '../source';
import { setDemoMode, setDemoRole } from '../mode';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
// hr-effects 引 perms → useAuth → auth store → @/router 顶层 createRouter，不截断这条链 import 期即崩
// （hr-effects.spec.ts 先例）；演示态鉴权走角色集，hasAuth 不参与。
vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => false }) }));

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

// 种子周期口径与 seed-talent PERIOD 同公式（本地时钟当前季度）；员工投影扩展字段经交叉类型读取。
function seedPeriod(): string {
  const now = localTimestamp();
  return `${now.slice(0, 4)}-Q${Math.floor((Number(now.slice(5, 7)) - 1) / 3) + 1}`;
}
function perfOf(userId: string): EmployeePerfProjection {
  return hdb.employees.find(e => e.id === userId)! as EmployeePerfProjection;
}
function taskOf(id: string) {
  return hdb.perfTasks.find(t => t.id === id)!;
}
// 上一确认周期靶：固定早于任何运行日的种子周期（连续优秀按同方案最近确认周期序，不校验日历相邻）。
const PRIOR_PERIOD = '2000-Q1';
function pushPrior(userId: string, grade: string) {
  hdb.perfTasks.push({ ...taskOf('PT25'), id: 'PT901', userId, period: PRIOR_PERIOD, grade, status: 'confirmed' });
}

describe('绩效结果确认联动（P3 Task 9，FR-PER-05）', () => {
  beforeEach(async () => {
    setDemoMode(true);
    await reloadHrData();
  });
  it('PT13 确认：calibrated→confirmed，系数投影写员工（S→1.2）+档案时间线沉淀+perfTask 留痕溯源', () => {
    const pt13 = taskOf('PT13'); // i=12 calibrated，加权 93.5 → S，U13
    expect(pt13.status).toBe('calibrated');
    expect(pt13.grade).toBe('S');
    const r = confirmPerf('PT13');
    expect(r.ok).toBe(true);
    expect(r.coefficient).toBe(1.2);
    expect(pt13.status).toBe('confirmed');
    // 员工绩效投影（P2 核算衔接点）：perfGrade/perfCoefficient/perfPeriod
    const emp = perfOf('U13');
    expect(emp.perfGrade).toBe('S');
    expect(emp.perfCoefficient).toBe(1.2);
    expect(emp.perfPeriod).toBe(seedPeriod());
    // 档案时间线沉淀（entity=employee）+ perfTask 结果确认留痕，sourceDoc 溯源任务
    const empLog = hdb.changeLogs.find(l => l.entity === 'employee' && l.entityId === 'U13' && l.field === '绩效确认')!;
    expect(empLog.sourceDoc).toBe('PT13');
    expect(empLog.after).toContain('S');
    expect(empLog.after).toContain('1.2');
    expect(empLog.after).toContain(seedPeriod());
    const taskLog = hdb.changeLogs.find(
      l => l.entity === 'perfTask' && l.entityId === 'PT13' && l.field === '结果确认'
    )!;
    expect(taskLog.sourceDoc).toBe('PT13');
    expect(taskLog.before).toContain('待确认');
    expect(taskLog.after).toContain('已确认');
    // 单周期 S 无上一确认周期 → 不生成调薪建议
    expect(r.suggestion).toBeUndefined();
    expect(hdb.salaryHistory.some(s => s.sourceDoc === '绩效建议')).toBe(false);
    // U13 无处分记录 → 无提示
    expect(r.punishmentTip).toBeUndefined();
  });
  it('幂等：confirmed 重复确认复用返回零写入零留痕（含种子已确认 PT14）', () => {
    const first = confirmPerf('PT13');
    expect(first.ok).toBe(true);
    const logs = hdb.changeLogs.length;
    const second = confirmPerf('PT13');
    expect(second.ok).toBe(true);
    expect(second.msg).toContain('复用');
    expect(hdb.changeLogs.length).toBe(logs);
    expect(taskOf('PT13').status).toBe('confirmed');
    // 种子 confirmed PT14 直调：复用返回，不产生任何联动写入
    const r14 = confirmPerf('PT14');
    expect(r14.ok).toBe(true);
    expect(hdb.changeLogs.length).toBe(logs);
    expect(hdb.changeLogs.some(l => l.entityId === 'PT14')).toBe(false);
    expect(perfOf('U14').perfGrade).toBeUndefined();
  });
  it('状态门：pending/selfDone/managerDone 拒绝零写入；任务不存在拒绝', () => {
    for (const id of ['PT11', 'PT12', 'PT1']) {
      const r = confirmPerf(id);
      expect(r.ok).toBe(false);
      expect(r.msg).toContain('仅待确认任务可确认');
    }
    expect(taskOf('PT11').status).toBe('pending');
    expect(taskOf('PT12').status).toBe('selfDone');
    expect(taskOf('PT1').status).toBe('managerDone');
    expect(confirmPerf('PT999').ok).toBe(false);
    expect(hdb.changeLogs.some(l => l.entity === 'employee' && l.field === '绩效确认')).toBe(false);
    expect(perfOf('U1').perfGrade).toBeUndefined();
  });
  it('等级门：grade 空/不在方案等级集拒绝零写入；方案缺失拒绝', () => {
    const pt13 = taskOf('PT13');
    pt13.grade = 'X';
    expect(confirmPerf('PT13').ok).toBe(false);
    pt13.grade = '';
    expect(confirmPerf('PT13').ok).toBe(false);
    pt13.grade = 'S';
    pt13.planId = 'PP999';
    expect(confirmPerf('PT13').ok).toBe(false);
    pt13.planId = 'PP1';
    expect(pt13.status).toBe('calibrated');
    expect(perfOf('U13').perfGrade).toBeUndefined();
    expect(hdb.changeLogs.some(l => l.field === '结果确认')).toBe(false);
  });
  it('员工缺失拒绝联动零写入（不产生半截数据）', () => {
    const pt13 = taskOf('PT13');
    pt13.userId = 'U999';
    const r = confirmPerf('PT13');
    expect(r.ok).toBe(false);
    expect(pt13.status).toBe('calibrated');
    expect(hdb.changeLogs.some(l => l.field === '结果确认')).toBe(false);
  });
  it('连续优秀→调薪建议：上一确认周期 S+本周期 A → salaryHistory 建议投影（上浮10%）留痕掩码，定薪真源不动', () => {
    // PT25（i=24 calibrated，加权 87.5 → A，U25）；U25 最新定薪沿革=年度调薪 11000
    expect(taskOf('PT25').grade).toBe('A');
    pushPrior('U25', 'S');
    const profilesBefore = JSON.stringify(hdb.salaryProfiles);
    const historyCount = hdb.salaryHistory.length;
    const r = confirmPerf('PT25');
    expect(r.ok).toBe(true);
    expect(r.suggestion).toBeTruthy();
    expect(r.suggestion!.before).toBe(11000);
    expect(r.suggestion!.after).toBe(12100); // Math.round(11000×1.1)
    expect(hdb.salaryHistory.length).toBe(historyCount + 1);
    const sh = hdb.salaryHistory.find(s => s.id === r.suggestion!.historyId)!;
    expect(sh.userId).toBe('U25');
    expect(sh.salary).toBe(12100);
    expect(sh.sourceDoc).toBe('绩效建议');
    expect(sh.effectDate).toBe(localTimestamp().slice(0, 10));
    // 留痕掩码（R49 写入侧）：前后值固定 ****，不泄露量级
    const log = hdb.changeLogs.find(l => l.entity === 'employee' && l.entityId === 'U25' && l.field === '调薪建议')!;
    expect(log.sourceDoc).toBe('PT25');
    expect(log.before).toBe('****');
    expect(log.after).toContain('****');
    expect(log.after).not.toContain('11000');
    expect(log.after).not.toContain('12100');
    // 建议投影不改定薪真源（salaryProfiles 原样）
    expect(JSON.stringify(hdb.salaryProfiles)).toBe(profilesBefore);
    // 建议幂等键：状态被外部重置后重复确认，不重复生成建议（留痕溯源任务 id 命中即跳过）
    taskOf('PT25').status = 'calibrated';
    const again = confirmPerf('PT25');
    expect(again.ok).toBe(true);
    expect(again.suggestion).toBeUndefined();
    expect(hdb.salaryHistory.length).toBe(historyCount + 1);
    expect(hdb.changeLogs.filter(l => l.field === '调薪建议')).toHaveLength(1);
  });
  it('非连续优秀不生成建议：上一确认周期 B 断档；无定薪沿革不生成建议', () => {
    pushPrior('U25', 'B');
    const r = confirmPerf('PT25');
    expect(r.ok).toBe(true);
    expect(r.suggestion).toBeUndefined();
    expect(hdb.salaryHistory.some(s => s.sourceDoc === '绩效建议')).toBe(false);
    // 无定薪沿革：清空 U25 沿革后连续优秀也不臆造基数
    hdb.salaryHistory = hdb.salaryHistory.filter(s => s.userId !== 'U25');
    taskOf('PT25').status = 'calibrated';
    hdb.perfTasks.find(t => t.id === 'PT901')!.grade = 'S';
    const r2 = confirmPerf('PT25');
    expect(r2.ok).toBe(true);
    expect(r2.suggestion).toBeUndefined();
    expect(hdb.salaryHistory.some(s => s.sourceDoc === '绩效建议')).toBe(false);
  });
  it('处分提示：U8 有生效处分（警告）→ punishmentTip；非生效处分不计；无处分员工无提示', () => {
    const pt8 = taskOf('PT8'); // U8 managerDone/A，校准后确认
    pt8.status = 'calibrated';
    const r = confirmPerf('PT8');
    expect(r.ok).toBe(true);
    expect(r.punishmentTip).toContain('处分');
    expect(r.punishmentTip).toContain('警告');
    // 非生效（draft）处分不计入口径：U36 处分转 draft 后确认无提示
    hdb.rewardPunishments.find(rp => rp.userId === 'U36')!.status = 'draft';
    const pt36 = taskOf('PT36'); // U36 selfDone（grade 空）→ 造 calibrated/B 靶
    pt36.grade = 'B';
    pt36.status = 'calibrated';
    const r36 = confirmPerf('PT36');
    expect(r36.ok).toBe(true);
    expect(r36.punishmentTip).toBeUndefined();
  });
});

describe('P3-T9 审查回归（C1/I1/I2 + P0 定薪消费点，P3-R2）', () => {
  beforeEach(async () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    await reloadHrData();
  });
  it('C1/I1：两周期连续建议基数仍为定薪真源（11000 非 12100）——建议行不得复利', () => {
    pushPrior('U25', 'S');
    const first = confirmPerf('PT25'); // 本周期 A + 上一确认周期 S → 建议 11000→12100
    expect(first.suggestion!.before).toBe(11000);
    expect(first.suggestion!.after).toBe(12100);
    // 下一确认周期继续优秀：基数必须仍锚定真源 11000，不得以上一建议行 12100 复利（13310）
    hdb.perfTasks.push({ ...taskOf('PT25'), id: 'PT902', period: '2099-Q1', grade: 'A', status: 'calibrated' });
    const second = confirmPerf('PT902');
    expect(second.ok).toBe(true);
    expect(second.suggestion!.before).toBe(11000);
    expect(second.suggestion!.after).toBe(12100);
    const suggestions = hdb.salaryHistory.filter(s => s.sourceDoc === '绩效建议');
    expect(suggestions).toHaveLength(2);
    expect(suggestions.every(s => s.salary === 12100)).toBe(true);
  });
  it('C1 P0 消费点：确认生成建议后发起异动/转正，定薪基数不受建议影响（hr-effects 同过滤）', () => {
    pushPrior('U25', 'S');
    confirmPerf('PT25'); // 建议行 12100（effectDate=今日）晚于年度调薪真源 11000
    const emp = hdb.employees.find(e => e.id === 'U25')!;
    const historyCount = hdb.salaryHistory.length;
    // 异动：after.salary 等于真源 11000 → 零差异零薪资写入（若被建议行 12100 污染会误判调薪并留痕前值 12100）
    const tr: HrTransfer = {
      ...hdb.transfers[0],
      id: 'TR901',
      userId: 'U25',
      status: 'approved',
      types: ['salary'],
      before: { deptId: emp.deptId, postId: emp.postId, levelId: emp.levelId, salary: 11000 },
      after: { deptId: emp.deptId, postId: emp.postId, levelId: emp.levelId, salary: 11000 },
      effectDate: localTimestamp().slice(0, 10)
    };
    expect(effectTransfer(tr).ok).toBe(true);
    expect(tr.status).toBe('effected');
    expect(hdb.salaryHistory.length).toBe(historyCount);
    expect(hdb.changeLogs.some(l => l.field === 'salary' && l.sourceDoc === 'TR901')).toBe(false);
    // 转正：留痕前值取真源 11000——maskSalary 输出恒 ****，以掩码函数入参观测前值口径（R49 写入侧不变）
    emp.empStatus = 'probation';
    const rg: HrRegularization = {
      ...hdb.regularizations[0],
      id: 'RG901',
      userId: 'U25',
      status: 'approved',
      newLevelId: '',
      newSalary: 12500
    };
    const maskSpy = vi.spyOn(logic, 'maskSalary');
    try {
      expect(effectRegularization(rg).ok).toBe(true);
      expect(maskSpy).toHaveBeenCalledWith(11000);
      expect(maskSpy).not.toHaveBeenCalledWith(12100);
    } finally {
      maskSpy.mockRestore();
    }
    expect(hdb.salaryHistory.some(s => s.sourceDoc === 'RG901' && s.salary === 12500)).toBe(true);
  });
  it('I2：旧周期确认不回退员工投影（周期单调守卫），时间线沉淀与留痕不受门控', () => {
    expect(confirmPerf('PT25').ok).toBe(true); // 当前周期 A → 投影 1.1
    hdb.perfTasks.push({ ...taskOf('PT25'), id: 'PT903', period: '2000-Q2', grade: 'C', status: 'calibrated' });
    const r = confirmPerf('PT903');
    expect(r.ok).toBe(true);
    expect(taskOf('PT903').status).toBe('confirmed');
    // 投影保持最新确认周期（P2 核算消费最新口径），不被旧周期 C/0.9 回退
    const emp = perfOf('U25');
    expect(emp.perfGrade).toBe('A');
    expect(emp.perfCoefficient).toBe(1.1);
    expect(emp.perfPeriod).toBe(seedPeriod());
    // 历史周期确认仍完整沉淀档案时间线（守卫只约束投影，不约束留痕）
    expect(hdb.changeLogs.some(l => l.entity === 'employee' && l.entityId === 'U25' && l.sourceDoc === 'PT903')).toBe(
      true
    );
  });
});
