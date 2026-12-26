/**
 * 合同中心契约层自检
 *
 * 依赖：演示数据仓储、统一口径函数、状态机
 * 被依赖：无
 * 约束：只断言"口径是否自洽"，不断言演示数据的具体业务数值；
 *       后端接入后替换仓储实现，这套断言仍应成立。
 */

import { describe, expect, it } from 'vitest';
import { demoContractRepository } from '../adapters/demoContractRepository';
import { canTransition, needsReason } from '../model/status-machine';
import { computeWorkbenchStats, isCounted, isOverdue, validateTransition } from '../model/metrics';

describe('合同中心契约层', () => {
  it('演示数据派生指标与原始列表口径一致', async () => {
    const snap = await demoContractRepository.load();
    const recalculated = computeWorkbenchStats(snap.contracts);

    expect(recalculated.total).toBe(snap.stats.total);
    expect(recalculated.monthAmount).toBe(snap.stats.monthAmount);
    expect(recalculated.yearAmount).toBe(snap.stats.yearAmount);
    expect(snap.contracts.filter(isCounted)).toHaveLength(snap.stats.total);
    expect(snap.contracts.filter(c => isOverdue(c))).toHaveLength(snap.stats.overdue);
    expect(snap.todos.length).toBeGreaterThan(0);
    expect(snap.risks.length).toBeGreaterThan(0);
  });

  it('合同编号与相对方引用完整', async () => {
    const snap = await demoContractRepository.load();
    const partyIds = new Set(snap.parties.map(p => p.id));

    expect(new Set(snap.contracts.map(c => c.contractNo)).size).toBe(snap.contracts.length);
    snap.contracts.forEach(c => {
      expect(c.partyIds.length).toBeGreaterThan(0);
      c.partyIds.forEach(id => expect(partyIds.has(id)).toBe(true));
    });
  });

  it('状态流转只允许主线内的跳转', () => {
    expect(canTransition('DRAFT', 'PENDING_APPROVAL')).toBe(true);
    expect(canTransition('DRAFT', 'EXECUTING')).toBe(false);
    expect(canTransition('EXECUTING', 'COMPLETED')).toBe(true);
    expect(needsReason('APPROVING', 'REJECTED')).toBe(true);
    expect(needsReason('SIGNING', 'EXECUTING')).toBe(false);
    expect(validateTransition('ARCHIVED', 'DRAFT')).toContain('不允许');
  });

  it('详情档案 7 分区子对象结构完整', async () => {
    const snap = await demoContractRepository.load();
    const detail = await demoContractRepository.getContractDetail(snap.contracts[0].id);

    expect(detail).not.toBeNull();
    if (!detail) return;
    // 收付款计划比例合计为 1，金额由主合同金额派生
    const ratioSum = detail.paymentPlans.reduce((s, p) => s + p.ratio, 0);
    expect(ratioSum).toBeCloseTo(1, 5);
    // 里程碑权重合计为 100
    const weightSum = detail.milestones.reduce((s, m) => s + m.weight, 0);
    expect(weightSum).toBe(100);
    // 风险值 = 概率 × 影响
    detail.risks.forEach(r => expect(r.riskValue).toBe(r.probability * r.impact));
    // 相对方关系角色齐全
    expect(detail.partyRels.map(r => r.role)).toEqual(['甲方', '乙方']);
    // 7 分区的数组字段都存在
    expect(Array.isArray(detail.invoices)).toBe(true);
    expect(Array.isArray(detail.changes)).toBe(true);
    expect(Array.isArray(detail.activities)).toBe(true);
    expect(Array.isArray(detail.attachments)).toBe(true);
    expect(Array.isArray(detail.signatories)).toBe(true);
    expect(Array.isArray(detail.disputes)).toBe(true);
  });

  it('集团主数据接口返回可用数据', async () => {
    const templates = await demoContractRepository.listTemplates();
    const clauses = await demoContractRepository.listClauses();
    const seals = await demoContractRepository.listSeals();
    const rules = await demoContractRepository.listWarningRules();
    expect(templates.length).toBeGreaterThan(0);
    expect(clauses.length).toBeGreaterThan(0);
    expect(seals.length).toBeGreaterThan(0);
    expect(rules.length).toBeGreaterThan(0);
  });
});
