/**
 * mock/service.ts · 数据服务层单测
 * 20261010-chenweihua:重点锁三件事 ——
 * 1) 派生值确实由 score.ts 现算（改KR 数据统计随之变化，而非写死）；
 * 2) 🔴 至少 3 条taskProgress:100 但 KR 未达标（v3.1 §2 红线演示数据）；
 * 3) 空筛选不产生 NaN / Infinity。
 */
import { describe, expect, it } from 'vitest';
import type { OkrBlocker, OkrChangeLog } from '@/types/api/okr';
import { okrKeyResults, okrTaskLinks } from '../data';
import { calcProgress } from '../../utils/score';
import {
  fetchAchievementDistribution,
  fetchBlockers,
  fetchChangeLogs,
  fetchCheckinCalendar,
  fetchCheckins,
  fetchCycleById,
  fetchCycles,
  fetchDashboardSummary,
  fetchKeyResultById,
  fetchKeyResultPage,
  fetchKeyResults,
  fetchKeyResultsByObjective,
  fetchObjectiveById,
  fetchObjectiveTree,
  fetchObjectives,
  fetchOrgDrill,
  fetchRadarData,
  fetchReviews,
  fetchScores,
  fetchTaskLinks,
  fetchTeams
} from '../service';

describe('fetchTeams / fetchCycles', () => {
  it('返回 3 个团队', async () => {
    const res = await fetchTeams();
    expect(res.code).toBe(0);
    expect(res.data).toHaveLength(3);
  });

  it('周期含进行中/已归档/筹备中三态，按状态可筛', async () => {
    const all = await fetchCycles();
    expect(all.data.map(c => c.status).sort()).toEqual(['ACTIVE', 'ARCHIVED', 'PLANNING']);
    const archived = await fetchCycles({ status: 'ARCHIVED' });
    expect(archived.data.every(c => c.status === 'ARCHIVED')).toBe(true);
  });

  it('fetchCycleById 命中与未命中均返回合法周期（不抛错）', async () => {
    expect((await fetchCycleById('c1')).data.id).toBe('c1');
    expect((await fetchCycleById('not-exist')).data.id).toBe('c1');
  });
});

describe('fetchObjectives / fetchObjectiveTree', () => {
  it('按周期 + 团队 + 关键词筛选', async () => {
    const c1 = await fetchObjectives({ cycleId: 'c1' });
    expect(c1.data.every(o => o.cycleId === 'c1')).toBe(true);
    const t2 = await fetchObjectives({ cycleId: 'c1', teamId: 't2' });
    expect(t2.data.every(o => o.teamId === 't2')).toBe(true);
    const kw = await fetchObjectives({ cycleId: 'c1', keyword: '性能' });
    expect(kw.data.length).toBeGreaterThan(0);
    expect(kw.data.every(o => o.title.includes('性能'))).toBe(true);
  });

  it('不传 query 返回全量（filterByQuery 的 undefined 分支）', async () => {
    expect((await fetchObjectives()).data.length).toBeGreaterThan(0);
  });

  it('对齐树：c1 只有 1 个根节点（COMPANY），且 children 递归嵌套', async () => {
    const tree = await fetchObjectiveTree({ cycleId: 'c1' });
    expect(tree.data).toHaveLength(1);
    expect(tree.data[0].objectiveLevel).toBe('COMPANY');
    expect(tree.data[0].children.length).toBeGreaterThan(0);
    const dept = tree.data[0].children[0];
    expect(dept.children.length).toBeGreaterThan(0);
  });

  it('按团队筛选后树仍自洽（根节点若被过滤掉则返回空数组而非断链）', async () => {
    const tree = await fetchObjectiveTree({ cycleId: 'c1', teamId: 't3' });
    expect(Array.isArray(tree.data)).toBe(true);
  });

  it('fetchObjectiveById 未命中回退首条', async () => {
    expect((await fetchObjectiveById('o1')).data.id).toBe('o1');
    expect((await fetchObjectiveById('nope')).data.id).toBe('o1');
  });
});

describe('fetchKeyResults*', () => {
  it('按周期筛选，覆盖 6 个维度', async () => {
    const res = await fetchKeyResults({ cycleId: 'c1' });
    expect(res.data.every(kr => kr.cycleId === 'c1')).toBe(true);
    expect(new Set(res.data.map(kr => kr.dimensionKey)).size).toBe(6);
  });

  it('按目标取 KR', async () => {
    const res = await fetchKeyResultsByObjective('o5');
    expect(res.data.every(kr => kr.objectiveId === 'o5')).toBe(true);
    expect(res.data.length).toBeGreaterThan(0);
  });

  it('按 id 取 KR，未命中回退首条', async () => {
    expect((await fetchKeyResultById('kr1')).data.id).toBe('kr1');
    expect((await fetchKeyResultById('x')).data.id).toBe('kr1');
  });

  it('分页返回 total/page/pageSize 且 slice 正确', async () => {
    const page1 = await fetchKeyResultPage({ cycleId: 'c1', page: 1, pageSize: 5 });
    expect(page1.data.pageSize).toBe(5);
    expect(page1.data.list).toHaveLength(5);
    expect(page1.data.total).toBeGreaterThan(5);
    const page99 = await fetchKeyResultPage({ cycleId: 'c1', page: 99, pageSize: 5 });
    expect(page99.data.list).toHaveLength(0);
  });

  it('分页缺省 page/pageSize 时走默认值', async () => {
    const res = await fetchKeyResultPage({ cycleId: 'c1' });
    expect(res.data.page).toBe(1);
    expect(res.data.pageSize).toBe(10);
  });
});

describe('fetchCheckins / fetchCheckinCalendar', () => {
  it('按周期筛选打卡', async () => {
    const res = await fetchCheckins({ cycleId: 'c1' });
    expect(res.data.every(c => c.cycleId === 'c1')).toBe(true);
  });

  it('不传周期返回全量', async () => {
    expect((await fetchCheckins()).data.length).toBeGreaterThan(0);
  });

  it('日历按周次倒序', async () => {
    const res = await fetchCheckinCalendar('c1');
    const weeks = res.data.map(c => c.week);
    expect(weeks).toEqual([...weeks].sort((a, b) => b - a));
  });
});

describe('fetchBlockers', () => {
  it('按状态筛选，未命中返回空数组', async () => {
    const open = await fetchBlockers({ status: 'OPEN' });
    expect(open.data.every(b => b.status === 'OPEN')).toBe(true);
    expect((await fetchBlockers({ status: 'NOPE' as never })).data).toHaveLength(0);
  });

  it('不传状态返回全量', async () => {
    const all: OkrBlocker[] = (await fetchBlockers()).data;
    expect(all.length).toBeGreaterThan(0);
  });
});

describe('fetchScores', () => {
  it('按 KR 标题关键词筛选', async () => {
    const res = await fetchScores({ keyword: 'P95' });
    expect(res.data.every(s => s.keyResultId === 'kr7')).toBe(true);
  });

  it('不传关键词返回全量', async () => {
    expect((await fetchScores()).data.length).toBeGreaterThan(0);
  });
});

describe('fetchChangeLogs / fetchReviews', () => {
  it('变更记录默认倒序（最新在前）', async () => {
    const res: OkrChangeLog[] = (await fetchChangeLogs()).data;
    expect(res[0].id).toBe('cl6');
  });

  it('变更记录可按 targetId 过滤', async () => {
    const res = await fetchChangeLogs({ keyword: 'kr4' });
    expect(res.data.every(c => c.targetId === 'kr4')).toBe(true);
  });

  it('复盘按周期筛选', async () => {
    expect((await fetchReviews({ cycleId: 'c2' })).data.length).toBe(2);
    expect((await fetchReviews()).data.length).toBeGreaterThan(2);
  });
});

describe('fetchTaskLinks（🔴 红线数据校验）', () => {
  it('按 KR 取关联任务', async () => {
    const res = await fetchTaskLinks('kr7');
    expect(res.data.every(l => l.keyResultId === 'kr7')).toBe(true);
    expect(res.data.length).toBe(3);
  });

  it('未知 KR 返回空数组', async () => {
    expect((await fetchTaskLinks('nope')).data).toHaveLength(0);
  });

  it('🟥 至少 3 条「任务 100% 完成但 KR 未达标」，且 KR 数值未被回写', async () => {
    const offenders = okrTaskLinks.filter(link => {
      if (link.taskProgress < 100) return false;
      const kr = okrKeyResults.find(k => k.id === link.keyResultId);
      if (!kr) return false;
      return (
        calcProgress({
          start: kr.startValue,
          target: kr.targetValue,
          current: kr.currentValue,
          direction: kr.direction
        }) < 1
      );
    });
    expect(offenders.length).toBeGreaterThanOrEqual(3);
    // 红线 KR 的 currentValue 必须仍是打卡写入的低值（未被任务进度污染）
    const kr4 = okrKeyResults.find(k => k.id === 'kr4');
    expect(kr4?.currentValue).toBe(36);
  });

  it('存在至少 1 条逾期任务关联', async () => {
    expect(okrTaskLinks.some(l => l.taskOverdue)).toBe(true);
  });
});

describe('fetchRadarData', () => {
  it('默认返回 3 个团队 × 6 维度', async () => {
    const res = await fetchRadarData();
    expect(res.data.dimensions).toHaveLength(6);
    expect(res.data.series).toHaveLength(3);
    expect(res.data.series.every(s => s.points.length === 6)).toBe(true);
  });

  it('维度顺序与 okrDimensions 一致（首个为产品交付）', async () => {
    const res = await fetchRadarData();
    expect(res.data.series[0].points[0].dimensionKey).toBe('delivery');
  });

  it('按 teamId 只返回单系列', async () => {
    const res = await fetchRadarData({ teamId: 't2' });
    expect(res.data.series).toHaveLength(1);
    expect(res.data.series[0].teamId).toBe('t2');
  });

  it('产品/技术/设计三组各有高低项（避免三条线重合）', async () => {
    const res = await fetchRadarData();
    const actuals = res.data.series.map(s => s.points.map(p => p.actual));
    expect(new Set(actuals.map(a => a.join(','))).size).toBe(3);
  });
});

describe('fetchAchievementDistribution', () => {
  it('三档计数之和等于 KR 总数', async () => {
    const krs = (await fetchKeyResults({ cycleId: 'c1' })).data;
    const dist = await fetchAchievementDistribution({ cycleId: 'c1' });
    expect(dist.data).toHaveLength(3);
    expect(dist.data.reduce((s, d) => s + d.count, 0)).toBe(krs.length);
  });

  it('百分比合计约 100（无 KR 时为 0 而非 NaN）', async () => {
    const dist = await fetchAchievementDistribution({ cycleId: 'c1' });
    expect(dist.data.reduce((s, d) => s + d.percent, 0)).toBeCloseTo(100);
    const empty = await fetchAchievementDistribution({ cycleId: 'c-not-exist' });
    expect(empty.data.every(d => d.percent === 0)).toBe(true);
  });
});

describe('fetchDashboardSummary', () => {
  it('7 项聚合值均为有限数，且目标/KR 数与列表一致', async () => {
    const res = await fetchDashboardSummary({ cycleId: 'c1' });
    const s = res.data;
    const objectives = (await fetchObjectives({ cycleId: 'c1' })).data;
    const krs = (await fetchKeyResults({ cycleId: 'c1' })).data;
    expect(s.objectiveTotal).toBe(objectives.length);
    expect(s.krTotal).toBe(krs.length);
    expect(Number.isFinite(s.avgAchievement)).toBe(true);
    expect(Number.isFinite(s.avgConfidence)).toBe(true);
    expect(Number.isFinite(s.checkinRate)).toBe(true);
  });

  it('空周期返回全 0，不出现 NaN', async () => {
    const s = (await fetchDashboardSummary({ cycleId: 'c-not-exist' })).data;
    expect(s.krTotal).toBe(0);
    expect(s.avgAchievement).toBe(0);
    expect(s.checkinRate).toBe(0);
  });

  it('不传 query走全量分支，阻塞数只统计未解决', async () => {
    const s = (await fetchDashboardSummary()).data;
    expect(s.blockerCount).toBe(3);
  });

  it('逾期关联数大于 0（演示数据含逾期任务）', async () => {
    expect((await fetchDashboardSummary({ cycleId: 'c1' })).data.overdueLinkCount).toBeGreaterThan(0);
  });
});

describe('fetchOrgDrill', () => {
  it('返回公司根节点 + 团队子节点，达成度为有限数', async () => {
    const res = await fetchOrgDrill();
    expect(res.data.id).toBe('company');
    expect(res.data.children).toHaveLength(3);
    expect(res.data.children.every(c => Number.isFinite(c.avgAchievement))).toBe(true);
  });

  it('按团队筛选只返回该团队', async () => {
    const res = await fetchOrgDrill({ teamId: 't1' });
    expect(res.data.children).toHaveLength(1);
    expect(res.data.children[0].id).toBe('t1');
  });
});
