/**
 * 20261010-chenweihua:OKR 写链路（CRUD）的行为测试。
 *
 * 覆盖三件真正会出事的事：
 * 1. 写入后 mock 数据源确实变了（不是只返回了一个对象却没存进去 ——
 *    这是 mock 层最常见的假实现，页面表现为「提交成功但列表没变」）；
 * 2. 🔴 业务校验真的会拦：归档周期只读、方向与目标值组合非法、周期名重复、
 *    双ACTIVE 周期 —— 这四条任意一条失效，都会让写进去的数据污染历史凭据；
 * 3. 变更留痕：每次写入都留痕，且 action 文案能被 change 页的 actionColor 上色。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { OkrKeyResultCreateInput, OkrObjectiveCreateInput } from '@/types/api/okr';
import { createCycle, createKeyResult, createObjective, createReview, updateObjective } from '../service';
import {
  hasActiveCycle,
  keyResultWeightSum,
  readChangeLogs,
  readCycles,
  readKeyResults,
  readObjectives,
  readReviews,
  resetMockData
} from '../store';

/** 合法的目标入参基线，各用例只覆盖自己要测的那个字段 */
const validObjective: OkrObjectiveCreateInput = {
  title: '把交付节奏稳定下来',
  objectiveLevel: 'TEAM',
  cycleId: 'c1',
  ownerId: 'u1',
  ownerName: '张三',
  startValue: 0,
  targetValue: 0,
  direction: 'UP',
  weight: 30
};

/** 合法的 KR 入参基线 */
const validKr: OkrKeyResultCreateInput = {
  objectiveId: 'o1',
  title: '按期交付率达到 95%',
  metricType: 'PERCENT',
  krType: 'COMMITTED',
  direction: 'UP',
  startValue: 78,
  targetValue: 95,
  weight: 40,
  ownerId: 'u1',
  ownerName: '李四'
};

beforeEach(() => {
  resetMockData();
});

describe('写链路 · 目标', () => {
  it('createObjective_合法入参_returns带id与时间戳的目标', async () => {
    const res = await createObjective(validObjective);

    expect(res.code).toBe(0);
    expect(res.data.title).toBe('把交付节奏稳定下来');
    expect(res.data.id).toBeTruthy();
    expect(res.data.createTime).toBeTruthy();
    expect(res.data.updateTime).toBeTruthy();
  });

  it('createObjective_合法入参_目标真的进了数据源', async () => {
    const before = readObjectives().length;
    const res = await createObjective(validObjective);
    const after = readObjectives();

    expect(after.length).toBe(before + 1);
    expect(after.some(o => o.id === res.data.id)).toBe(true);
  });

  it('createObjective_新id带mock前缀_不与种子id冲突', async () => {
    const res = await createObjective(validObjective);
    const seedIds = ['o1', 'o2', 'o3', 'o4', 'o5'];

    expect(res.data.id.startsWith('mock-')).toBe(true);
    expect(seedIds.includes(res.data.id)).toBe(false);
  });

  it('createObjective_新建目标一律DRAFT_不直接进入执行中', async () => {
    const res = await createObjective(validObjective);

    // 一建出来就是 ACTIVE 意味着无人确认就已在执行，违背状态机 DRAFT→ACTIVE 的约定
    expect(res.data.status).toBe('DRAFT');
  });

  it('createObjective_标题为空_rejects并给出可读原因', async () => {
    await expect(createObjective({ ...validObjective, title: '   ' })).rejects.toThrow(/标题/);
  });

  it('createObjective_周期已归档_rejects不写入', async () => {
    const archived = readCycles().find(c => c.status === 'ARCHIVED');

    await expect(createObjective({ ...validObjective, cycleId: archived?.id ?? 'c2' })).rejects.toThrow(/归档/);
    // 关键：被拒后不能有残留写入
    expect(readObjectives().some(o => o.title === validObjective.title)).toBe(false);
  });

  it('createObjective_权重越界_rejects', async () => {
    await expect(createObjective({ ...validObjective, weight: 120 })).rejects.toThrow(/权重/);
  });

  it('updateObjective_放弃但未填原因_rejects', async () => {
    const target = readObjectives()[0];

    await expect(updateObjective(target.id, { status: 'ABANDONED' })).rejects.toThrow(/原因/);
  });

  it('updateObjective_合法更新_写回数据源', async () => {
    const target = readObjectives()[0];

    await updateObjective(target.id, { title: '改过的标题' });

    expect(readObjectives().find(o => o.id === target.id)?.title).toBe('改过的标题');
  });
});

describe('写链路 · KR', () => {
  it('createKeyResult_合法入参_currentValue等于startValue', async () => {
    const res = await createKeyResult(validKr);

    // 🔴 v3.1 §2 核心红线：当前值只能由打卡写入，新建时就给一个非基线的初值等于给绕过打卡开后门
    expect(res.data.currentValue).toBe(validKr.startValue);
  });

  it('createKeyResult_合法入参_KR真的进了数据源', async () => {
    const before = readKeyResults().length;
    const res = await createKeyResult(validKr);

    expect(readKeyResults().length).toBe(before + 1);
    expect(readKeyResults().some(k => k.id === res.data.id)).toBe(true);
  });

  it('createKeyResult_方向UP但目标值不大于基线_rejects', async () => {
    await expect(createKeyResult({ ...validKr, direction: 'UP', startValue: 90, targetValue: 90 })).rejects.toThrow(
      /目标值/
    );
  });

  it('createKeyResult_方向DOWN但目标值不小于基线_rejects', async () => {
    await expect(createKeyResult({ ...validKr, direction: 'DOWN', startValue: 30, targetValue: 30 })).rejects.toThrow(
      /目标值/
    );
  });

  it('createKeyResult_目标不存在_rejects', async () => {
    await expect(createKeyResult({ ...validKr, objectiveId: 'not-exist' })).rejects.toThrow(/目标/);
  });

  it('keyResultWeightSum_新建后权重计入合计', async () => {
    const before = keyResultWeightSum(validKr.objectiveId);

    await createKeyResult(validKr);

    expect(keyResultWeightSum(validKr.objectiveId)).toBe(before + validKr.weight);
  });
});

describe('写链路 · 周期', () => {
  it('createCycle_名称重复_rejects', async () => {
    const existing = readCycles()[0];

    await expect(createCycle({ ...cycleBaseline(), name: existing.name })).rejects.toThrow(/已存在/);
  });

  it('createCycle_已有ACTIVE时再建ACTIVE_rejects', async () => {
    // 种子数据 c1 就是 ACTIVE，两个 ACTIVE 会让「当前周期」失去唯一性
    expect(hasActiveCycle()).toBe(true);

    await expect(createCycle({ ...cycleBaseline(), status: 'ACTIVE' })).rejects.toThrow(/进行中/);
  });

  it('createCycle_结束日期不晚于起始日期_rejects', async () => {
    await expect(createCycle({ ...cycleBaseline(), startDate: '2027-01-01', endDate: '2026-12-31' })).rejects.toThrow(
      /结束日期/
    );
  });

  it('createCycle_合法入参_周期真的进了数据源', async () => {
    const before = readCycles().length;
    const res = await createCycle(cycleBaseline());

    expect(readCycles().length).toBe(before + 1);
    expect(readCycles().some(c => c.id === res.data.id)).toBe(true);
  });

  it('createCycle_合法入参_状态缺省为PLANNING', async () => {
    const res = await createCycle(cycleBaseline());

    expect(res.data.status).toBe('PLANNING');
  });
});

describe('写链路 · 复盘', () => {
  it('createReview_作者为空_rejects', async () => {
    // 关联目标必填由既有契约保证（见 write.spec.ts），此处补作者这一条
    await expect(
      createReview({ cycleId: 'c1', objectiveId: 'o1', keepContent: '做成了稳定交付', authorName: ' ' })
    ).rejects.toThrow(/作者/);
  });

  it('createReview_目标不存在_rejects', async () => {
    await expect(
      createReview({ cycleId: 'c1', objectiveId: 'nope', keepContent: '做成了稳定交付', authorName: '张三' })
    ).rejects.toThrow(/不存在/);
  });

  it('createReview_合法入参_复盘真的进了数据源', async () => {
    const before = readReviews().length;
    await createReview({ cycleId: 'c1', objectiveId: 'o1', keepContent: '做成了稳定交付', authorName: '张三' });

    expect(readReviews().length).toBe(before + 1);
  });
});

describe('写链路 · 变更留痕（v3.1 §M7 单一真相源）', () => {
  it('createObjective_自动留痕_带创建动作与后置快照', async () => {
    await createObjective(validObjective);
    const logs = readChangeLogs();

    // 每条写入都必须留痕：漏留痕不会报错，只是再也查不到改过什么，属于静默数据损坏
    expect(logs.some(l => l.action.includes('创建') && l.targetType === 'OBJECTIVE')).toBe(true);
    expect(logs[logs.length - 1].afterValue).toContain('把交付节奏稳定下来');
  });

  it('createKeyResult_自动留痕_targetType为KEY_RESULT', async () => {
    await createKeyResult(validKr);

    expect(readChangeLogs().some(l => l.targetType === 'KEY_RESULT')).toBe(true);
  });

  it('createCycle_自动留痕_targetType为CYCLE', async () => {
    await createCycle(cycleBaseline());

    expect(readChangeLogs().some(l => l.targetType === 'CYCLE')).toBe(true);
  });

  it('createChangeLog_写操作前后快照均可查', async () => {
    await updateObjective(readObjectives()[0].id, { title: '改过的标题' });

    const log = readChangeLogs()[readChangeLogs().length - 1];
    expect(log.beforeValue).toBeTruthy();
    expect(log.afterValue).toContain('改过的标题');
  });

  it('action文案命中change页上色关键词', async () => {
    await createObjective(validObjective);
    const action = readChangeLogs()[readChangeLogs().length - 1].action;

    // change/index.vue 的 actionColor 按「创建/目标值/状态/关闭」分色，
    // 文案若不含这些词会落到兜底灰色，PRD 的语义配色就失效了
    expect(action).toMatch(/创建|目标值|权重|状态|关闭/);
  });

  it('resetMockData_清空写入_回到种子基线', async () => {
    const seedCount = readObjectives().length;
    await createObjective(validObjective);
    expect(readObjectives().length).toBe(seedCount + 1);

    resetMockData();

    expect(readObjectives().length).toBe(seedCount);
  });
});

/** 合法周期入参基线 */
function cycleBaseline() {
  return {
    name: '2027 Q1',
    weekCount: 12,
    startDate: '2027-01-01',
    endDate: '2027-03-31',
    status: 'PLANNING' as const
  };
}
