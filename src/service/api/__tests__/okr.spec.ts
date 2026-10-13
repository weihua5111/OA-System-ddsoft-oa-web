/**
 * 20261010-chenweihua:OKR 前端唯一出口 service/api/okr.ts 单测。
 *
 * 三条契约（本文件即契约的活文档）：
 * - 23 个出口函数签名与 mock service 层一一对应，返回 { code:0, message, data }；
 * - **详情类接口对未知 ID 回落首条**：这是刻意的 Mock 兜底，
 *   因为目标/KR 详情页允许直接访问 /okr/objective/detail 而不带 ?id=，
 *   此时需要有一条数据可渲染而不是空白页（详情页的 currentId computed 同样做了首条兜底）；
 * - 写入类交互（打卡提交 / 评分定稿 / 阻塞新增）一律不在出口层落库，只走页面本地 state。
 */
import { describe, expect, it } from 'vitest';
import * as api from '@/service/api/okr';
import { calcProgress, isTaskDoneButKrUnmet } from '@/views/okr/utils/score';

describe('service/api/okr 出口', () => {
  it('团队与周期', async () => {
    const teams = await api.fetchTeams();
    expect(teams.code).toBe(0);
    expect(teams.data.length).toBeGreaterThan(0);

    const cycles = await api.fetchCycles();
    expect(cycles.data.length).toBeGreaterThan(0);

    const one = await api.fetchCycleById(cycles.data[0].id);
    expect(one.data.id).toBe(cycles.data[0].id);
  });

  it('目标与目标树', async () => {
    const list = await api.fetchObjectives();
    expect(list.data.length).toBeGreaterThan(0);

    const tree = await api.fetchObjectiveTree();
    expect(tree.data.length).toBeGreaterThan(0);
    expect(tree.data[0]).toHaveProperty('children');

    const detail = await api.fetchObjectiveById(list.data[0].id);
    expect(detail.data.id).toBe(list.data[0].id);
  });

  it('KR 列表 / 按目标 / 详情 / 分页', async () => {
    const list = await api.fetchKeyResults();
    expect(list.data.length).toBeGreaterThan(0);

    const byObjective = await api.fetchKeyResultsByObjective(list.data[0].objectiveId);
    byObjective.data.forEach(kr => expect(kr.objectiveId).toBe(list.data[0].objectiveId));

    const detail = await api.fetchKeyResultById(list.data[0].id);
    expect(detail.data.id).toBe(list.data[0].id);

    const page = await api.fetchKeyResultPage({ cycleId: 'c1', page: 1, pageSize: 5 });
    expect(page.data.list.length).toBeLessThanOrEqual(5);
    expect(page.data.total).toBeGreaterThan(0);
  });

  it('打卡与打卡日历', async () => {
    const checkins = await api.fetchCheckins();
    expect(checkins.data.length).toBeGreaterThan(0);

    const calendar = await api.fetchCheckinCalendar('c1');
    expect(Array.isArray(calendar.data)).toBe(true);
  });

  it('阻塞与评分', async () => {
    const blockers = await api.fetchBlockers();
    expect(blockers.data.length).toBeGreaterThan(0);

    const scores = await api.fetchScores();
    expect(scores.data.length).toBeGreaterThan(0);
  });

  it('变更记录与复盘', async () => {
    const logs = await api.fetchChangeLogs();
    expect(logs.data.length).toBeGreaterThan(0);

    const reviews = await api.fetchReviews();
    expect(reviews.data.length).toBeGreaterThan(0);
  });

  it('任务关联：单个与全量口径一致，且 progress 为只读快照', async () => {
    const all = await api.fetchAllTaskLinks();
    expect(all.data.length).toBeGreaterThan(0);

    const first = all.data[0];
    const scoped = await api.fetchTaskLinks(first.keyResultId);
    scoped.data.forEach(link => expect(link.keyResultId).toBe(first.keyResultId));
    // 只读快照：按 KR 再查一次，任务进度不得因为读取而变化
    expect(scoped.data.map(l => l.taskProgress)).toEqual(
      all.data.filter(l => l.keyResultId === first.keyResultId).map(l => l.taskProgress)
    );
  });

  it('统计：雷达 / 达成分布 / 看板汇总 / 组织下钻', async () => {
    const radar = await api.fetchRadarData();
    expect(radar.data.dimensions.length).toBeGreaterThan(0);
    expect(radar.data.series.length).toBeGreaterThan(0);

    const dist = await api.fetchAchievementDistribution();
    expect(dist.data.length).toBeGreaterThan(0);

    const summary = await api.fetchDashboardSummary();
    expect(summary.data).toHaveProperty('objectiveTotal');

    const org = await api.fetchOrgDrill();
    expect(org.data).toHaveProperty('label');
    expect(typeof org.data.avgAchievement).toBe('number');
  });

  it('详情类接口对未知 ID 回落首条，保证详情页裸访问可渲染', async () => {
    const cycles = (await api.fetchCycles()).data;
    const objectives = (await api.fetchObjectives()).data;
    const krs = (await api.fetchKeyResults()).data;

    expect((await api.fetchCycleById('not-exist')).data.id).toBe(cycles[0].id);
    expect((await api.fetchObjectiveById('not-exist')).data.id).toBe(objectives[0].id);
    expect((await api.fetchKeyResultById('not-exist')).data.id).toBe(krs[0].id);
  });

  it('🔴 演示数据含「关联任务 100% 完成但 KR 未达标」的条目（v3.1 §2 红线）', async () => {
    const links = (await api.fetchAllTaskLinks()).data;
    const krs = (await api.fetchKeyResults()).data;

    // 按 KR 聚合关联任务进度，再交给唯一的红线判定函数，避免在测试里重写判定逻辑
    const progressByKr = new Map<string, number[]>();
    links.forEach(link => {
      const list = progressByKr.get(link.keyResultId) ?? [];
      list.push(link.taskProgress);
      progressByKr.set(link.keyResultId, list);
    });

    const conflicting = [...progressByKr.entries()].filter(([krId, list]) => {
      const kr = krs.find(k => k.id === krId);
      if (!kr) return false;
      return isTaskDoneButKrUnmet({
        taskProgressList: list,
        krProgress: calcProgress({
          start: kr.startValue,
          target: kr.targetValue,
          current: kr.currentValue,
          direction: kr.direction
        })
      });
    });

    expect(conflicting.length).toBeGreaterThanOrEqual(3);
  });
});
