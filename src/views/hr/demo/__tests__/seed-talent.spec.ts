// src/views/hr/demo/__tests__/seed-talent.spec.ts
// 20261116-chenweihua：P3 Task 1 种子验收——规模/边界（超编需求/黑名单候选人/权重≠100 草稿/
// 分布超限校准靶/Offer 接受入职投影）/引用完整性/确定性/跨集合 id 不相交，
// 期望值全部由 SEED_TODAY 与 P0 种子推导，保证任何运行日可复现（与 seed-payroll.spec 同口径）。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as seed from '../seed';
import * as att from '../seed-attendance';
import * as pay from '../seed-payroll';
import * as tal from '../seed-talent';
import { blacklistHit, headcountCheck, headcountUsage } from '../logic';
import { hdb } from '../store';
import { setDemoMode } from '../mode';
import { reloadHrData, resourceOf } from '../source';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn(),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));

const active = seed.seedEmployees.filter(e => e.empStatus === 'regular' || e.empStatus === 'probation');
const activeIds = new Set(active.map(e => e.id));
const SEED_YEAR = Number(seed.SEED_TODAY.slice(0, 4));
const QUARTER = Math.floor((Number(seed.SEED_TODAY.slice(5, 7)) - 1) / 3) + 1;
const PERIOD = `${SEED_YEAR}-Q${QUARTER}`;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
// 分数→等级演示口径（Task 2 gradeOf 冻结前的种子侧约定）：S≥90/A≥80/B≥70/C≥60/D<60。
function gradeOfScore(score: number): string {
  if (score >= 90) return 'S';
  if (score >= 80) return 'A';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C';
  return 'D';
}
function demandOf(id: string) {
  return tal.seedRecruitDemands.find(d => d.id === id)!;
}
function postingOf(id: string) {
  return tal.seedJobPostings.find(p => p.id === id)!;
}
function candidateOf(id: string) {
  return tal.seedCandidates.find(c => c.id === id)!;
}
function courseOf(id: string) {
  return tal.seedCourses.find(c => c.id === id)!;
}
function planOf(id: string) {
  return tal.seedPerfPlans.find(p => p.id === id)!;
}
function weightSum(items: { weight: number }[]): number {
  return round1(items.reduce((s, x) => s + x.weight, 0));
}

describe('hr talent seed 规模', () => {
  it('需求 5（状态覆盖 draft/pending/recruiting/closed），职位 5 与需求一一对应', () => {
    expect(tal.seedRecruitDemands.length).toBe(5);
    expect(new Set(tal.seedRecruitDemands.map(d => d.status))).toEqual(
      new Set(['draft', 'pending', 'recruiting', 'closed'])
    );
    expect(tal.seedJobPostings.length).toBe(5);
    expect(new Set(tal.seedJobPostings.map(p => p.demandId))).toEqual(new Set(tal.seedRecruitDemands.map(d => d.id)));
    tal.seedJobPostings.forEach(p => {
      expect(p.salaryMin).toBeGreaterThan(0);
      expect(p.salaryMax).toBeGreaterThan(p.salaryMin);
      expect(['open', 'paused', 'closed']).toContain(p.status);
      expect(p.jd).not.toBe('');
      expect(p.requirements).not.toBe('');
    });
    expect(new Set(tal.seedJobPostings.map(p => p.status))).toEqual(new Set(['open', 'paused', 'closed']));
  });
  it('候选人 50：手机/邮箱唯一，渠道合法，简历与标签为演示投影', () => {
    expect(tal.seedCandidates.length).toBe(50);
    const phones = tal.seedCandidates.map(c => c.phone);
    expect(new Set(phones).size).toBe(50);
    const emails = tal.seedCandidates.map(c => c.email);
    expect(new Set(emails).size).toBe(50);
    tal.seedCandidates.forEach(c => {
      expect(c.name).not.toBe('');
      expect(c.phone).toMatch(/^1\d{10}$/);
      expect(c.createTime).not.toBe('');
      expect(Array.isArray(c.tags)).toBe(true);
    });
  });
  it('面试 30：轮次 1-3、同候选人轮次不重复且连续，状态四种齐全', () => {
    expect(tal.seedInterviews.length).toBe(30);
    const byCandidate = new Map<string, number[]>();
    tal.seedInterviews.forEach(iv => {
      expect([1, 2, 3]).toContain(iv.round);
      const rounds = byCandidate.get(iv.candidateId) ?? [];
      rounds.push(iv.round);
      byCandidate.set(iv.candidateId, rounds);
      expect(['scheduled', 'done', 'passed', 'failed']).toContain(iv.status);
      expect(activeIds.has(iv.interviewerId)).toBe(true);
      if (iv.status === 'scheduled') {
        expect(iv.scores).toEqual([]);
        expect(iv.comment).toBe('');
      } else {
        expect(iv.scores.length).toBeGreaterThan(0);
        iv.scores.forEach(s => {
          expect(s.dimension).not.toBe('');
          expect(s.score).toBeGreaterThanOrEqual(0);
          expect(s.score).toBeLessThanOrEqual(100);
        });
        expect(iv.comment).not.toBe('');
      }
    });
    byCandidate.forEach(rounds => {
      const sorted = [...rounds].sort((a, b) => a - b);
      expect(new Set(sorted).size).toBe(sorted.length);
      sorted.forEach((r, k) => expect(r).toBe(k + 1));
    });
    expect(new Set(tal.seedInterviews.map(iv => iv.status))).toEqual(
      new Set(['scheduled', 'done', 'passed', 'failed'])
    );
    expect(new Set(tal.seedInterviews.map(iv => iv.round))).toEqual(new Set([1, 2, 3]));
  });
  it('Offer 8：六种状态齐全，薪资落在职位区间内，过期门与状态一致', () => {
    expect(tal.seedOffers.length).toBe(8);
    expect(new Set(tal.seedOffers.map(o => o.status))).toEqual(
      new Set(['draft', 'pending', 'sent', 'accepted', 'rejected', 'expired'])
    );
    tal.seedOffers.forEach(o => {
      const posting = postingOf(o.postingId);
      expect(o.salary).toBeGreaterThanOrEqual(posting.salaryMin);
      expect(o.salary).toBeLessThanOrEqual(posting.salaryMax);
      expect(o.entryDate > seed.SEED_TODAY).toBe(true);
      if (o.status === 'expired') expect(o.expireDate < seed.SEED_TODAY).toBe(true);
      else expect(o.expireDate > seed.SEED_TODAY).toBe(true);
    });
  });
  it('指标 12：数据来源三种齐全、权重范围合法、序列合法', () => {
    expect(tal.seedPerfIndicators.length).toBe(12);
    expect(new Set(tal.seedPerfIndicators.map(i => i.dataSource))).toEqual(new Set(['manual', 'system', 'okr']));
    tal.seedPerfIndicators.forEach(i => {
      expect(i.name).not.toBe('');
      expect(i.definition).not.toBe('');
      expect(i.weightMin).toBeGreaterThan(0);
      expect(i.weightMax).toBeGreaterThanOrEqual(i.weightMin);
      expect(['管理', '专业', '技术', '操作']).toContain(i.sequence);
    });
  });
  it('方案 2：active KPI 权重合计 100 + 强制分布 S10/A20/B40/C20/D10；draft 为权重校验靶', () => {
    expect(tal.seedPerfPlans.length).toBe(2);
    const p1 = planOf('PP1');
    const p2 = planOf('PP2');
    expect(p1.status).toBe('active');
    expect(weightSum(p1.items)).toBe(100);
    expect(p1.gradeRatios).toEqual([
      { grade: 'S', ratio: 10 },
      { grade: 'A', ratio: 20 },
      { grade: 'B', ratio: 40 },
      { grade: 'C', ratio: 20 },
      { grade: 'D', ratio: 10 }
    ]);
    expect(p2.status).toBe('draft');
    expect(weightSum(p2.items)).not.toBe(100);
    tal.seedPerfPlans.forEach(p => {
      expect(round1(p.gradeRatios.reduce((s, r) => s + r.ratio, 0))).toBe(100);
      p.items.forEach(x => {
        const ind = tal.seedPerfIndicators.find(i => i.id === x.indicatorId)!;
        expect(x.weight).toBeGreaterThanOrEqual(ind.weightMin);
        expect(x.weight).toBeLessThanOrEqual(ind.weightMax);
      });
    });
  });
  it('任务 = 在职抽样 40 × 当期（季度），全部挂 active 方案，状态五种齐全', () => {
    expect(active.length).toBe(175);
    expect(tal.seedPerfTasks.length).toBe(40);
    const users = new Set(tal.seedPerfTasks.map(t => t.userId));
    expect(users.size).toBe(40);
    tal.seedPerfTasks.forEach(t => {
      expect(activeIds.has(t.userId)).toBe(true);
      expect(t.planId).toBe('PP1');
      expect(t.period).toBe(PERIOD);
      expect(['pending', 'selfDone', 'managerDone', 'calibrated', 'confirmed']).toContain(t.status);
    });
    expect(new Set(tal.seedPerfTasks.map(t => t.status))).toEqual(
      new Set(['pending', 'selfDone', 'managerDone', 'calibrated', 'confirmed'])
    );
    expect(tal.seedPerfTasks.some(t => t.okrRef !== '')).toBe(true);
    expect(tal.seedPerfTasks.some(t => t.okrRef === '')).toBe(true);
  });
  it('课程 10（学时/学分>0），计划 2（active+draft，年度=种子年），报名 60', () => {
    expect(tal.seedCourses.length).toBe(10);
    tal.seedCourses.forEach(c => {
      expect(c.name).not.toBe('');
      expect(c.hours).toBeGreaterThan(0);
      expect(c.credits).toBeGreaterThan(0);
      expect(c.lecturer).not.toBe('');
    });
    expect(tal.seedCourses.some(c => c.attachments.length > 0)).toBe(true);
    expect(tal.seedTrainingPlans.length).toBe(2);
    expect(new Set(tal.seedTrainingPlans.map(p => p.status))).toEqual(new Set(['active', 'draft']));
    tal.seedTrainingPlans.forEach(p => {
      expect(p.year).toBe(SEED_YEAR);
      expect(p.budget).toBeGreaterThan(0);
      expect(p.courseIds.length).toBeGreaterThan(0);
    });
    expect(tal.seedTrainingEnrollments.length).toBe(60);
    expect(new Set(tal.seedTrainingEnrollments.map(e => e.status))).toEqual(
      new Set(['enrolled', 'attended', 'completed', 'cancelled'])
    );
  });
});

describe('hr talent seed 边界', () => {
  it('超编需求：RD5 编制余量校验 reasonRequired=true 且 overReason 非空；其余需求不超编且 overReason 为空', () => {
    const rd5 = demandOf('RD5');
    const usage = headcountUsage(seed.seedHeadcounts, seed.seedEmployees, { deptId: rd5.deptId, postId: rd5.postId });
    const check = headcountCheck(usage.count, usage.onboard, rd5.headcount);
    expect(check.reasonRequired).toBe(true);
    expect(check.over).toBeGreaterThan(0);
    expect(rd5.overReason).not.toBe('');
    tal.seedRecruitDemands
      .filter(d => d.id !== 'RD5')
      .forEach(d => {
        const u = headcountUsage(seed.seedHeadcounts, seed.seedEmployees, { deptId: d.deptId, postId: d.postId });
        expect(headcountCheck(u.count, u.onboard, d.headcount).reasonRequired).toBe(false);
        expect(d.overReason).toBe('');
      });
  });
  it('黑名单候选人：恰 1 人手机命中 BL1（13700000000），blacklistHit 标记与 P0 名单一致', () => {
    const hits = tal.seedCandidates.filter(c => c.blacklistHit);
    expect(hits.length).toBe(1);
    expect(hits[0].phone).toBe('13700000000');
    expect(blacklistHit(hits[0].phone, seed.seedBlacklist)?.id).toBe('BL1');
    tal.seedCandidates.forEach(c => {
      expect(c.blacklistHit).toBe(blacklistHit(c.phone, seed.seedBlacklist) !== undefined);
    });
  });
  it('Offer 接受→已转入职投影：accepted 恰 1 单，其候选人与 P0 待入职单手机/姓名一致（演示期双投影）', () => {
    const accepted = tal.seedOffers.filter(o => o.status === 'accepted');
    expect(accepted.length).toBe(1);
    const cand = candidateOf(accepted[0].candidateId);
    const ob = seed.seedOnboardings.find(o => o.phone === cand.phone);
    expect(ob).toBeDefined();
    expect(ob!.name).toBe(cand.name);
    expect(ob!.status).toBe('approved');
  });
  it('面试/Offer 链路自洽：accepted/sent Offer 的候选人无 failed 终面且终面非 scheduled', () => {
    const issued = tal.seedOffers.filter(o => o.status === 'accepted' || o.status === 'sent');
    expect(issued.length).toBeGreaterThan(0);
    issued.forEach(o => {
      const rounds = tal.seedInterviews.filter(iv => iv.candidateId === o.candidateId);
      expect(rounds.length).toBeGreaterThan(0);
      const final = rounds.reduce((a, b) => (b.round > a.round ? b : a));
      expect(final.status).not.toBe('failed');
      expect(final.status).not.toBe('scheduled');
    });
    // failed 终面只允许出现在 Offer 被拒（或无 Offer）的候选人身上
    tal.seedInterviews
      .filter(iv => iv.status === 'failed')
      .forEach(iv => {
        const offer = tal.seedOffers.find(o => o.candidateId === iv.candidateId);
        if (offer) expect(offer.status).toBe('rejected');
      });
  });
  it('人才库姓名投影：CA2-CA4 姓名与 TL5-TL7 一致；CA5 受 OB1 姓名约束 talentId 留空', () => {
    ['CA2', 'CA3', 'CA4'].forEach((id, k) => {
      const cand = candidateOf(id);
      const tl = seed.seedTalents.find(t => t.id === `TL${k + 5}`)!;
      expect(cand.talentId).toBe(tl.id);
      expect(cand.name).toBe(tl.name);
    });
    const ca5 = candidateOf('CA5');
    expect(ca5.talentId).toBe('');
    expect(ca5.name).toBe(seed.seedOnboardings[0].name);
    tal.seedCandidates
      .filter(c => c.talentId !== '')
      .forEach(c => {
        expect(c.name).toBe(seed.seedTalents.find(t => t.id === c.talentId)!.name);
      });
  });
  it('分布超限校准靶：PP1 待校准（managerDone）任务 S 级实际占比远超强制比例 10%', () => {
    const pool = tal.seedPerfTasks.filter(t => t.planId === 'PP1' && t.status === 'managerDone');
    expect(pool.length).toBeGreaterThanOrEqual(5);
    const sCount = pool.filter(t => t.grade === 'S').length;
    const actual = (sCount / pool.length) * 100;
    const expected = planOf('PP1').gradeRatios.find(r => r.grade === 'S')!.ratio;
    expect(actual).toBeGreaterThan(expected);
  });
  it('权重校验靶：PP2 草稿权重合计 90（≠100），供 Task 7 validateWeights 拒绝用例消费', () => {
    expect(weightSum(planOf('PP2').items)).toBe(90);
  });
});

describe('hr talent seed 引用完整性', () => {
  it('外键全部真实存在：需求/职位/候选人/面试/Offer', () => {
    const deptIds = new Set(seed.seedDepts.map(d => d.id));
    const postIds = new Set(seed.seedPosts.map(p => p.id));
    const levelIds = new Set(seed.seedLevels.map(l => l.id));
    const talentIds = new Set(seed.seedTalents.map(t => t.id));
    const demandIds = new Set(tal.seedRecruitDemands.map(d => d.id));
    const postingIds = new Set(tal.seedJobPostings.map(p => p.id));
    const candidateIds = new Set(tal.seedCandidates.map(c => c.id));
    tal.seedRecruitDemands.forEach(d => {
      expect(deptIds.has(d.deptId)).toBe(true);
      expect(postIds.has(d.postId)).toBe(true);
      expect(d.headcount).toBeGreaterThan(0);
      expect(d.deadline).not.toBe('');
      expect(d.processInstanceId).toBe('');
    });
    tal.seedJobPostings.forEach(p => expect(demandIds.has(p.demandId)).toBe(true));
    tal.seedCandidates.forEach(c => {
      if (c.talentId !== '') {
        expect(talentIds.has(c.talentId)).toBe(true);
        expect(seed.seedTalents.find(t => t.id === c.talentId)!.source).toBe('candidate');
      }
    });
    tal.seedInterviews.forEach(iv => {
      expect(candidateIds.has(iv.candidateId)).toBe(true);
      expect(postingIds.has(iv.postingId)).toBe(true);
    });
    tal.seedOffers.forEach(o => {
      expect(candidateIds.has(o.candidateId)).toBe(true);
      expect(postingIds.has(o.postingId)).toBe(true);
      expect(postIds.has(o.postId)).toBe(true);
      expect(levelIds.has(o.levelId)).toBe(true);
      expect(o.processInstanceId).toBe('');
    });
  });
  it('外键全部真实存在：指标/方案/任务，任务行项目与方案模板镜像一致', () => {
    const indicatorIds = new Set(tal.seedPerfIndicators.map(i => i.id));
    const deptIds = new Set(seed.seedDepts.map(d => d.id));
    tal.seedPerfPlans.forEach(p => {
      p.items.forEach(x => expect(indicatorIds.has(x.indicatorId)).toBe(true));
      p.scopeDeptIds.forEach(id => expect(deptIds.has(id)).toBe(true));
      expect(p.processInstanceId).toBe('');
    });
    tal.seedPerfTasks.forEach(t => {
      const plan = planOf(t.planId);
      expect(t.items.map(x => x.indicatorId)).toEqual(plan.items.map(x => x.indicatorId));
      expect(t.items.map(x => x.weight)).toEqual(plan.items.map(x => x.weight));
      expect(weightSum(t.items)).toBe(100);
      t.items.forEach(x => {
        expect(x.target).toBeGreaterThan(0);
        expect(x.score).toBeGreaterThanOrEqual(0);
        expect(x.score).toBeLessThanOrEqual(100);
      });
    });
  });
  it('任务得分自洽：managerScore=加权和（0.1 精度），等级与分数口径一致，自评/上级评随状态递进', () => {
    tal.seedPerfTasks.forEach(t => {
      if (t.status === 'pending') {
        expect(t.selfScore).toBe(0);
        expect(t.managerScore).toBe(0);
        expect(t.grade).toBe('');
        return;
      }
      expect(t.selfScore).toBeGreaterThan(0);
      if (t.status === 'selfDone') {
        expect(t.managerScore).toBe(0);
        expect(t.grade).toBe('');
        return;
      }
      const weighted = round1(t.items.reduce((s, x) => s + (x.score * x.weight) / 100, 0));
      expect(t.managerScore).toBe(weighted);
      expect(t.grade).toBe(gradeOfScore(t.managerScore));
    });
  });
  it('外键全部真实存在：课程/计划/报名；报名同人同课同计划不重复且课程在计划组合内', () => {
    const courseIds = new Set(tal.seedCourses.map(c => c.id));
    const planIds = new Set(tal.seedTrainingPlans.map(p => p.id));
    const deptIds = new Set(seed.seedDepts.map(d => d.id));
    tal.seedTrainingPlans.forEach(p => {
      p.courseIds.forEach(id => expect(courseIds.has(id)).toBe(true));
      p.scopeDeptIds.forEach(id => expect(deptIds.has(id)).toBe(true));
      expect(p.processInstanceId).toBe('');
    });
    const seen = new Set<string>();
    tal.seedTrainingEnrollments.forEach(en => {
      expect(planIds.has(en.planId)).toBe(true);
      expect(courseIds.has(en.courseId)).toBe(true);
      expect(activeIds.has(en.userId)).toBe(true);
      const plan = tal.seedTrainingPlans.find(p => p.id === en.planId)!;
      expect(plan.courseIds).toContain(en.courseId);
      const key = `${en.planId}|${en.courseId}|${en.userId}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    });
  });
  it('报名完成态含学分：completed 学分=课程学分、成绩>0、证书附件非空；非完成态学分 0 无证书', () => {
    const completed = tal.seedTrainingEnrollments.filter(en => en.status === 'completed');
    expect(completed.length).toBeGreaterThan(0);
    completed.forEach(en => {
      expect(en.score).toBeGreaterThan(0);
      expect(en.credits).toBe(courseOf(en.courseId).credits);
      expect(en.certificate.length).toBeGreaterThan(0);
    });
    tal.seedTrainingEnrollments
      .filter(en => en.status !== 'completed')
      .forEach(en => {
        expect(en.credits).toBe(0);
        expect(en.score).toBe(0);
        expect(en.certificate).toEqual([]);
      });
  });
});

describe('hr talent seed id 唯一与跨集合不相交', () => {
  const collections = [
    tal.seedRecruitDemands,
    tal.seedJobPostings,
    tal.seedCandidates,
    tal.seedInterviews,
    tal.seedOffers,
    tal.seedPerfIndicators,
    tal.seedPerfPlans,
    tal.seedPerfTasks,
    tal.seedCourses,
    tal.seedTrainingPlans,
    tal.seedTrainingEnrollments
  ];
  it('各集合 id 唯一，11 个新集合之间 id 不相交', () => {
    const all: string[] = [];
    collections.forEach(rows => {
      const ids = rows.map(r => r.id);
      expect(new Set(ids).size).toBe(ids.length);
      all.push(...ids);
    });
    expect(new Set(all).size).toBe(all.length);
  });
  it('新前缀不与 P0-P2 任何种子 id 相撞（同入 hdb；RD/JP/CA/IV/OFR/PI/PP/PT/CO/TP/TE 已 grep 核实）', () => {
    const oldIds = new Set<string>();
    [seed, att, pay].forEach(mod => {
      Object.values(mod).forEach(v => {
        if (Array.isArray(v)) {
          v.forEach(row => {
            if (row && typeof row === 'object' && typeof (row as { id?: unknown }).id === 'string') {
              oldIds.add((row as { id: string }).id);
            }
          });
        }
      });
    });
    expect(oldIds.size).toBeGreaterThan(0);
    collections.forEach(rows => {
      expect(rows.filter(r => oldIds.has(r.id))).toEqual([]);
    });
  });
});

describe('hr talent seed 确定性', () => {
  it('禁用 Math.random：屏蔽后重新加载模块，全部集合与首次深相等', async () => {
    vi.resetModules();
    const spy = vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('种子生成不得使用 Math.random');
    });
    const again = await import('../seed-talent');
    spy.mockRestore();
    expect(again.seedRecruitDemands).toEqual(tal.seedRecruitDemands);
    expect(again.seedJobPostings).toEqual(tal.seedJobPostings);
    expect(again.seedCandidates).toEqual(tal.seedCandidates);
    expect(again.seedInterviews).toEqual(tal.seedInterviews);
    expect(again.seedOffers).toEqual(tal.seedOffers);
    expect(again.seedPerfIndicators).toEqual(tal.seedPerfIndicators);
    expect(again.seedPerfPlans).toEqual(tal.seedPerfPlans);
    expect(again.seedPerfTasks).toEqual(tal.seedPerfTasks);
    expect(again.seedCourses).toEqual(tal.seedCourses);
    expect(again.seedTrainingPlans).toEqual(tal.seedTrainingPlans);
    expect(again.seedTrainingEnrollments).toEqual(tal.seedTrainingEnrollments);
  });
});

describe('hr talent 演示层扩展（store/source 仅追加）', () => {
  beforeEach(() => {
    setDemoMode(true);
  });
  it('hdb 追加 11 集合并按种子播种；resourceOf 映射到约定 camel 资源名', async () => {
    await reloadHrData();
    const pairs: [keyof typeof hdb, string, unknown[]][] = [
      ['recruitDemands', 'recruitDemand', tal.seedRecruitDemands],
      ['jobPostings', 'jobPosting', tal.seedJobPostings],
      ['candidates', 'candidate', tal.seedCandidates],
      ['interviews', 'interview', tal.seedInterviews],
      ['offers', 'offer', tal.seedOffers],
      ['perfIndicators', 'perfIndicator', tal.seedPerfIndicators],
      ['perfPlans', 'perfPlan', tal.seedPerfPlans],
      ['perfTasks', 'perfTask', tal.seedPerfTasks],
      ['courses', 'course', tal.seedCourses],
      ['trainingPlans', 'trainingPlan', tal.seedTrainingPlans],
      ['trainingEnrollments', 'trainingEnrollment', tal.seedTrainingEnrollments]
    ];
    pairs.forEach(([key, resource, seedRows]) => {
      expect((hdb[key] as unknown[]).length).toBe(seedRows.length);
      expect(resourceOf(hdb[key] as unknown[])).toBe(resource);
    });
  });
  it('演示态 reload：人才集合被种子整体覆盖（Object.keys(seedMap) 遍历自动生效）', async () => {
    await reloadHrData();
    hdb.candidates = [];
    hdb.trainingEnrollments = [];
    await reloadHrData();
    expect(hdb.candidates.length).toBe(tal.seedCandidates.length);
    expect(hdb.trainingEnrollments.length).toBe(tal.seedTrainingEnrollments.length);
  });
  it('P0-P2 既有集合不受追加影响：员工/编制/黑名单/入职/定薪规模不变', async () => {
    await reloadHrData();
    expect(hdb.employees.length).toBe(seed.seedEmployees.length);
    expect(hdb.headcounts.length).toBe(seed.seedHeadcounts.length);
    expect(hdb.blacklist.length).toBe(seed.seedBlacklist.length);
    expect(hdb.onboardings.length).toBe(seed.seedOnboardings.length);
    expect(hdb.salaryProfiles.length).toBe(pay.seedSalaryProfiles.length);
  });
});
