/**
 * 演示仓储契约测试
 *
 * 依赖：demoContractRepository、DEMO_TODAY
 * 被依赖：vitest
 * 约束：验证多页面共享同一份派生结论，避免口径漂移与重复计算。
 */
import { describe, expect, it } from 'vitest';
import { DEMO_TODAY } from '../adapters/demoClock';
import { demoContractRepository } from '../adapters/demoContractRepository';
import { computeWorkbenchStats, isCounted } from '../model/metrics';

describe('演示仓储', () => {
  it('快照复用同一份派生结论，多页面不会各算一套', async () => {
    const a = await demoContractRepository.load();
    const b = await demoContractRepository.load();
    expect(b).toBe(a);
    // total 按状态机的 counted 口径，草稿/待审批等未生效合同不纳入统计。
    expect(a.stats.total).toBe(a.contracts.filter(isCounted).length);
  });

  it('引擎数据共享同一个 Promise，7 个引擎页不会重复成链', async () => {
    const p1 = demoContractRepository.loadEngineData();
    const p2 = demoContractRepository.loadEngineData();
    expect(p2).toBe(p1);
    const d = await p1;
    expect(d.audit.verified).toBe(true);
    expect(d.kpis).toBeTruthy();
  });

  it('快照统计与直接计算使用同一个时间基准', async () => {
    const snap = await demoContractRepository.load();
    expect(snap.stats).toEqual(computeWorkbenchStats(snap.contracts, DEMO_TODAY));
  });

  it('查询条件与快照统计共用逾期口径', async () => {
    const snap = await demoContractRepository.load();
    const overdue = await demoContractRepository.listContracts({ overdueOnly: true });
    expect(overdue.length).toBeLessThanOrEqual(snap.stats.overdue);
  });
});
