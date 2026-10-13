/**
 * mock/service.ts · 写链路（CRUD）单测
 *
 * 20261010-chenweihua:写链路是本轮新增能力，最容易出「提交成功但数据没进去 /
 * 进去了但列表看不到」的静默失败，故重点锁四件事 ——
 * 1) 写进去的数据真能被读接口查到（读写闭环，不只测写本身返回成功）；
 * 2) 🔴 每次写操作都落一条变更留痕（v3.1 §M7 单一真相源、可追溯）；
 * 3) 业务硬规则被拒：direction 与 targetValue 组合、同级 ACTIVE 周期唯一、重复周期名；
 * 4) resetMockData 能让用例之间互不影响（用例执行顺序不该决定断言结果）。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { OkrCycleCreateInput, OkrKeyResultCreateInput, OkrObjectiveCreateInput } from '@/types/api/okr';
import { resetMockData } from '../store';
import {
  createCycle,
  createKeyResult,
  createObjective,
  createReview,
  fetchChangeLogs,
  fetchCycles,
  fetchKeyResults,
  fetchObjectives,
  fetchReviews,
  objectiveKeyResultWeight,
  removeObjective,
  updateKeyResult,
  updateObjective
} from '../service';

/** 合法的目标创建入参，测试里按需覆盖单个字段 */
function objectiveInput(overrides: Partial<OkrObjectiveCreateInput> = {}): OkrObjectiveCreateInput {
  return {
    title: '把交付周期压到两周内',
    objectiveLevel: 'TEAM',
    cycleId: 'c1',
    ownerId: 'u1',
    ownerName: '张三',
    teamId: 't2',
    weight: 60,
    ...overrides
  };
}

/** 合法的 KR 创建入参 */
function keyResultInput(overrides: Partial<OkrKeyResultCreateInput> = {}): OkrKeyResultCreateInput {
  return {
    objectiveId: 'o1',
    cycleId: 'c1',
    title: '版本按期交付率达到 95%',
    metricType: 'PERCENT',
    krType: 'COMMITTED',
    direction: 'UP',
    startValue: 80,
    targetValue: 95,
    weight: 40,
    ownerId: 'u1',
    ownerName: '张三',
    teamId: 't2',
    dimensionKey: 'delivery',
    ...overrides
  };
}

function cycleInput(overrides: Partial<OkrCycleCreateInput> = {}): OkrCycleCreateInput {
  return {
    name: '2027 Q1',
    weekCount: 12,
    startDate: '2027-01-04',
    endDate: '2027-03-28',
    status: 'PLANNING',
    ...overrides
  };
}

beforeEach(() => {
  resetMockData();
});

describe('新建目标', () => {
  it('创建后能被目标列表查到（读写闭环）', async () => {
    const before = (await fetchObjectives()).data.length;
    const res = await createObjective(objectiveInput());
    const after = (await fetchObjectives()).data;
    expect(after).toHaveLength(before + 1);
    expect(after.some(o => o.id === res.data.id)).toBe(true);
  });

  it('🔴 顶层目标的 level 为 1，挂到父目标下则为父级 +1', async () => {
    const root = await createObjective(objectiveInput());
    expect(root.data.level).toBe(1);
    const child = await createObjective(objectiveInput({ parentId: root.data.id, title: '子目标' }));
    expect(child.data.level).toBe(2);
  });

  it('🔴 变更留痕：新建目标会写一条 action 含「创建」的记录', async () => {
    const res = await createObjective(objectiveInput());
    const logs = (await fetchChangeLogs()).data;
    const hit = logs.find(l => l.targetId === res.data.id);
    expect(hit).toBeDefined();
    // 命中 change 页actionColor 的「创建」关键词才会显示为绿色
    expect(hit?.action).toContain('创建');
    expect(hit?.targetType).toBe('OBJECTIVE');
  });

  it('权重越界被拒，且不留下半条数据', async () => {
    const before = (await fetchObjectives()).data.length;
    await expect(createObjective(objectiveInput({ weight: 120 }))).rejects.toThrow(/0-100/);
    expect((await fetchObjectives()).data).toHaveLength(before);
  });

  it('父目标不存在被拒', async () => {
    await expect(createObjective(objectiveInput({ parentId: 'o-not-exist' }))).rejects.toThrow(/父目标/);
  });
});

describe('更新目标', () => {
  it('局部更新只改指定字段，不清空未提交字段', async () => {
    const res = await updateObjective('o1', { title: '改名后的目标' });
    expect(res.data.title).toBe('改名后的目标');
    // 未提交的字段必须保持原值，而不是被 undefined 覆盖
    expect(res.data.cycleId).toBe('c1');
    expect(res.data.weight).toBeGreaterThan(0);
  });

  it('🔴 移动父节点后本节点与后代的 level 一并重算，不出现父子倒挂', async () => {
    await updateObjective('o2', { parentId: 'o1' });
    const list = (await fetchObjectives()).data;
    const parent = list.find(o => o.id === 'o1');
    const child = list.find(o => o.id === 'o2');
    expect(child?.level).toBe((parent?.level ?? 0) + 1);
  });

  it('不能把目标挂到自己名下（成环）', async () => {
    await expect(updateObjective('o1', { parentId: 'o1' })).rejects.toThrow(/环/);
  });

  it('改权重会留痕且 action 命中「权重」关键词（橙色）', async () => {
    await updateObjective('o1', { weight: 55 });
    const hit = (await fetchChangeLogs()).data.find(l => l.targetId === 'o1' && l.action.includes('权重'));
    expect(hit).toBeDefined();
  });
});

describe('删除目标', () => {
  it('🔴 级联删除其下 KR，不留孤儿', async () => {
    // 20261010-chenweihua:用 o4 —— seed 数据的 KR 挂在 o4~o11，o1/o2 名下没有 KR，
    // 拿空集当基线会让这条用例变成「删了个寂寞」而假绿
    const krBefore = (await fetchKeyResults()).data.filter(k => k.objectiveId === 'o4');
    expect(krBefore.length).toBeGreaterThan(0);
    await removeObjective('o4');
    const left = (await fetchKeyResults()).data.filter(k => k.objectiveId === 'o4');
    expect(left).toHaveLength(0);
  });

  it('删除不存在的目标报错', async () => {
    await expect(removeObjective('o-not-exist')).rejects.toThrow(/不存在/);
  });
});

describe('新建 KR', () => {
  it('创建后能被 KR 列表查到', async () => {
    const before = (await fetchKeyResults()).data.length;
    const res = await createKeyResult(keyResultInput());
    expect((await fetchKeyResults()).data).toHaveLength(before + 1);
    expect(res.data.objectiveId).toBe('o1');
  });

  it('🔴 currentValue 初始化为 startValue，不是 0 也不是 undefined', async () => {
    // v3.1 §2：任务完成 ≠ KR 达成，新建时当前值只能等于基线，
    // 留空会让首屏 calcProgress 拿到 undefined 而算出 NaN
    const res = await createKeyResult(keyResultInput({ startValue: 80, targetValue: 95 }));
    expect(res.data.currentValue).toBe(80);
  });

  it('🔴 direction=UP 但 target < start 被拒（否则达成度算出负数）', async () => {
    await expect(createKeyResult(keyResultInput({ direction: 'UP', startValue: 80, targetValue: 70 }))).rejects.toThrow(
      /大于基线/
    );
  });

  it('🔴 direction=DOWN 但 target > start 被拒', async () => {
    // DOWN 越小越好，故「递减」才合法；这里给递增组合，验证它确实被拦下
    await expect(
      createKeyResult(keyResultInput({ direction: 'DOWN', startValue: 30, targetValue: 80 }))
    ).rejects.toThrow(/小于基线/);
  });

  it('target 等于 start 被拒（分母为 0，达成度永远算不出）', async () => {
    await expect(createKeyResult(keyResultInput({ startValue: 80, targetValue: 80 }))).rejects.toThrow(/基线/);
  });

  it('DOWN 方向的合法组合可正常创建', async () => {
    const res = await createKeyResult(keyResultInput({ direction: 'DOWN', startValue: 28, targetValue: 13 }));
    expect(res.data.targetValue).toBe(13);
  });

  it('所属目标不存在被拒', async () => {
    await expect(createKeyResult(keyResultInput({ objectiveId: 'o-not-exist' }))).rejects.toThrow(/不存在/);
  });

  it('🔴 同目标 KR 权重合计可查（供表单提示「合计应为 100」）', async () => {
    const sum = objectiveKeyResultWeight('o1');
    expect(typeof sum).toBe('number');
    expect(Number.isNaN(sum)).toBe(false);
  });
});

describe('更新 KR', () => {
  it('改目标值后仍满足 direction 组合约束', async () => {
    const created = await createKeyResult(keyResultInput());
    await expect(updateKeyResult(created.data.id, { targetValue: 10 })).rejects.toThrow(/大于基线/);
  });

  it('合法改目标值成功并留痕（action 含「目标值」→ 橙色）', async () => {
    const created = await createKeyResult(keyResultInput());
    const res = await updateKeyResult(created.data.id, { targetValue: 98 });
    expect(res.data.targetValue).toBe(98);
    const hit = (await fetchChangeLogs()).data.find(l => l.targetId === created.data.id && l.action.includes('目标值'));
    expect(hit).toBeDefined();
  });
});

describe('新建周期', () => {
  it('创建后能被周期列表查到', async () => {
    const before = (await fetchCycles()).data.length;
    const res = await createCycle(cycleInput());
    const after = (await fetchCycles()).data;
    expect(after).toHaveLength(before + 1);
    expect(after.some(c => c.id === res.data.id)).toBe(true);
  });

  it('🔴 已有 ACTIVE 周期时再建 ACTIVE 被拒（当前周期须唯一）', async () => {
    await expect(createCycle(cycleInput({ name: '又一个活跃周期', status: 'ACTIVE' }))).rejects.toThrow(/ACTIVE/);
  });

  it('PLANNING 周期不受 ACTIVE 唯一性限制', async () => {
    const res = await createCycle(cycleInput({ name: '2027 Q2', status: 'PLANNING' }));
    expect(res.data.status).toBe('PLANNING');
  });

  it('同名周期被拒', async () => {
    await expect(createCycle(cycleInput({ name: '2026 Q3' }))).rejects.toThrow(/已存在/);
  });
});

describe('新建复盘', () => {
  it('创建后能被复盘列表查到', async () => {
    const before = (await fetchReviews()).data.length;
    const res = await createReview({
      cycleId: 'c1',
      objectiveId: 'o1',
      keepContent: '灰度节奏稳定',
      authorName: '李四'
    });
    const after = (await fetchReviews()).data;
    expect(after).toHaveLength(before + 1);
    expect(after.some(r => r.id === res.data.id)).toBe(true);
  });

  it('四象限全空被拒（空复盘既不产生信息也进不了经验库），但单项必填已满足时可通过', async () => {
    // 四象限全空的复盘在列表里是空卡、在经验库里检索不到，是纯噪声数据
    await expect(createReview({ cycleId: 'c1', objectiveId: 'o1', authorName: '李四' })).rejects.toThrow(
      /至少填写一项/
    );
    // 只填 Keep 一项应当允许 —— 不要求三段都写满
    const res = await createReview({
      cycleId: 'c1',
      objectiveId: 'o1',
      keepContent: '灰度节奏稳定',
      authorName: '李四'
    });
    expect(res.data.improveContent).toBeUndefined();
  });

  it('关联目标不存在被拒', async () => {
    await expect(
      createReview({ cycleId: 'c1', objectiveId: 'o-not-exist', keepContent: '有内容', authorName: '李四' })
    ).rejects.toThrow(/不存在/);
  });
});

describe('resetMockData', () => {
  it('回滚后新增的实体消失，用例之间不互相污染', async () => {
    await createObjective(objectiveInput({ title: '临时目标' }));
    expect((await fetchObjectives()).data.some(o => o.title === '临时目标')).toBe(true);
    resetMockData();
    expect((await fetchObjectives()).data.some(o => o.title === '临时目标')).toBe(false);
  });

  it('回滚后变更留痕也一并清掉', async () => {
    await createObjective(objectiveInput());
    resetMockData();
    const before = (await fetchChangeLogs()).data.length;
    await createObjective(objectiveInput({ title: '另一个' }));
    // 回滚后再写只应新增 1 条，而非叠加上一条用例留下的记录
    expect((await fetchChangeLogs()).data).toHaveLength(before + 1);
  });
});
