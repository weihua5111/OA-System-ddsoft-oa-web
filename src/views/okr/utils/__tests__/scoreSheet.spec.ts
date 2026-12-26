/**
 * scoreSheet.ts · 评分表视图合成单测
 *
 * 20261106-chenweihua：这一层同时吃三份数据（KR 全集 / 评分记录 / 后端 sheet），
 * 而这三份各有盲区，最容易出的错不是算错，而是漏行：
 * `ScoreApplicationService.scoreSheet` 对「没有评分记录」和「建议分与定稿分都为空」的 KR
 * 都直接 `continue`，旧页面把它当全集，于是「待评分的 KR」一个都不显示。
 * 下面每条断言都对着后端源码的那一句写，不是对着前端旧口径写。
 */
import { describe, expect, it } from 'vitest';
import type { OkrKeyResult, OkrObjective, OkrScore, OkrScoreSheetRow } from '@/types/api/okr';
import {
  buildDeptSummary,
  buildScoreRows,
  canFinalizeScore,
  countByState,
  cycleWeightedTotal,
  finalizeBlockReason,
  groupByObjective,
  isAdjustedScore
} from '../scoreSheet';
import type { ScoreRowView } from '../scoreSheet';

function makeKr(id: string, overrides: Partial<OkrKeyResult> = {}): OkrKeyResult {
  return {
    id,
    objectiveId: '10',
    cycleId: '1',
    krNo: `KR-${id}`,
    title: `关键结果${id}`,
    description: null,
    attachJson: null,
    metricType: 'percent',
    krType: 'committed',
    direction: 'increase',
    unit: '%',
    startValue: 0,
    targetValue: 100,
    currentValue: 50,
    ownerId: '100',
    ownerName: '张三',
    deptId: '200',
    weight: 40,
    confidence: null,
    progress: 50,
    score: 0.5,
    status: 'active',
    sortOrder: 0,
    createTime: '2026-01-01 00:00:00',
    updateTime: '2026-01-01 00:00:00',
    ...overrides
  };
}

function makeScore(keyResultId: string, overrides: Partial<OkrScore> = {}): OkrScore {
  return {
    id: `S${keyResultId}`,
    cycleId: '1',
    objectiveId: '10',
    keyResultId,
    targetType: 'key_result',
    ownerId: '100',
    ownerName: '张三',
    deptId: '200',
    suggestScore: 0.6,
    finalScore: null,
    scoreLevel: 'good',
    scoreBasis: '基线 0 → 目标 100,当前 60',
    adjustReason: null,
    lockedFlag: '0',
    lockTime: null,
    scorerId: null,
    scoreTime: null,
    createTime: '2026-01-01 00:00:00',
    updateTime: '2026-01-01 00:00:00',
    ...overrides
  };
}

function makeSheetRow(keyResultId: string, overrides: Partial<OkrScoreSheetRow> = {}): OkrScoreSheetRow {
  return {
    keyResultId,
    objectiveId: '10',
    title: `关键结果${keyResultId}`,
    ownerId: '100',
    deptId: '200',
    weight: 40,
    suggestScore: 0.6,
    finalScore: null,
    effectiveScore: 0.6,
    finalized: false,
    locked: false,
    scoreLevel: 'good',
    weightShare: 1,
    ...overrides
  };
}

function makeObjective(id: string, overrides: Partial<OkrObjective> = {}): OkrObjective {
  return {
    id,
    cycleId: '1',
    parentId: '0',
    objectiveNo: `O-${id}`,
    title: `目标${id}`,
    description: null,
    level: 1,
    ownerId: '100',
    ownerName: '李四',
    deptId: '200',
    weight: 50,
    progress: 0,
    status: 'active',
    objectiveType: 'committed',
    projectId: null,
    projectNo: null,
    isPublic: '1',
    attachJson: null,
    participantJson: null,
    ccJson: null,
    abandonReason: null,
    sortOrder: 0,
    createTime: '2026-01-01 00:00:00',
    updateTime: '2026-01-01 00:00:00',
    ...overrides
  };
}

function makeRow(overrides: Partial<ScoreRowView> = {}): ScoreRowView {
  return {
    keyResultId: '1',
    objectiveId: '10',
    title: '关键结果1',
    ownerName: '张三',
    deptId: '200',
    weight: 40,
    achievement: 50,
    suggest: 0.6,
    final: null,
    effective: 0.6,
    level: 'good',
    scoreId: 'S1',
    locked: false,
    adjustReason: null,
    scoreBasis: null,
    stale: false,
    state: 'pending',
    ...overrides
  };
}

describe('buildScoreRows · 以 KR 全集为基准', () => {
  it('🔴 没有评分记录的 KR 仍在表里（后端 sheet 会剔除它，旧页面因此看不到待评分项）', () => {
    const rows = buildScoreRows([makeKr('1')], [], []);
    expect(rows).toHaveLength(1);
    expect(rows[0].scoreId).toBeNull();
    expect(rows[0].state).toBe('unsaved');
    expect(rows[0].suggest).toBe(0.5);
  });

  it('建议分取记录快照而不是 KR 列，同时把过期标记打开', () => {
    const rows = buildScoreRows([makeKr('1', { score: 0.8 })], [makeScore('1', { suggestScore: 0.6 })], []);
    expect(rows[0].suggest).toBe(0.6);
    expect(rows[0].stale).toBe(true);
  });

  it('KR 重算值与记录一致时不算过期（末位精度内相等）', () => {
    const rows = buildScoreRows([makeKr('1', { score: 0.6 })], [makeScore('1', { suggestScore: 0.6 })], []);
    expect(rows[0].stale).toBe(false);
  });

  it('0 基线不可评分：建议分为 null 时不显示档位、不标过期', () => {
    const rows = buildScoreRows(
      [makeKr('1', { score: null })],
      [makeScore('1', { suggestScore: null, scoreLevel: null })],
      []
    );
    expect(rows[0].suggest).toBeNull();
    expect(rows[0].level).toBeNull();
    expect(rows[0].stale).toBe(false);
  });

  it('🔴 记录里建议分为 null 时不回落到 KR 列：界面判据必须与后端 finalize 查的那一列同源', () => {
    const rows = buildScoreRows([makeKr('1', { score: 0.7 })], [makeScore('1', { suggestScore: null })], []);
    expect(rows[0].suggest).toBeNull();
    expect(canFinalizeScore(rows[0], 0.7, '')).toBe(false);
    expect(finalizeBlockReason(rows[0], 0.7, '')).toContain('未出分');
  });

  it('达成度读后端 progress 列，不由三值重算', () => {
    const rows = buildScoreRows([makeKr('1', { progress: 72.5 })], [], []);
    expect(rows[0].achievement).toBe(72.5);
  });

  it('生效分优先取 sheet 行；没进 sheet 的已定稿记录回落到定稿分', () => {
    const inSheet = buildScoreRows([makeKr('1')], [makeScore('1')], [makeSheetRow('1', { effectiveScore: 0.9 })]);
    expect(inSheet[0].effective).toBe(0.9);
    const onlyRecord = buildScoreRows(
      [makeKr('1')],
      [makeScore('1', { finalScore: 0.35, scoreLevel: 'poor' })],
      // 后端把「建议分与定稿分都为空」的行剔除，这里模拟没进 sheet 的已定稿记录
      []
    );
    expect(onlyRecord[0].effective).toBe(0.35);
    expect(onlyRecord[0].state).toBe('finalized');
  });

  it('四态判定：锁定优先于已定稿，0 分也算已定稿而不是待定稿', () => {
    const rows = buildScoreRows(
      [makeKr('1'), makeKr('2'), makeKr('3'), makeKr('4')],
      [
        makeScore('1', { lockedFlag: '1' }),
        makeScore('2', { finalScore: 0, scoreLevel: 'poor' }),
        makeScore('3', { finalScore: 0.7 }),
        makeScore('4', { finalScore: null })
      ],
      []
    );
    expect(rows.map(row => row.state)).toEqual(['locked', 'finalized', 'finalized', 'pending']);
  });

  it('计数按状态汇总，四个桶之和等于行数', () => {
    const rows = buildScoreRows([makeKr('1'), makeKr('2'), makeKr('3')], [makeScore('2'), makeScore('3')], []);
    const counts = countByState(rows);
    expect(counts).toEqual({ unsaved: 1, pending: 2, finalized: 0, locked: 0 });
    expect(Object.values(counts).reduce((sum, v) => sum + v, 0)).toBe(rows.length);
  });
});

describe('groupByObjective', () => {
  it('组的顺序跟随目标列表，而不是行的出现顺序', () => {
    const rows = buildScoreRows([makeKr('1', { objectiveId: '20' }), makeKr('2', { objectiveId: '10' })], [], []);
    const groups = groupByObjective(rows, [makeObjective('10'), makeObjective('20')]);
    expect(groups.map(group => group.objectiveId)).toEqual(['10', '20']);
    expect(groups.map(group => group.rows.length)).toEqual([1, 1]);
  });

  it('🔴 目标列表取不到该目标时保留行并标 matched=false（静默丢行会让人以为 KR 没进评分表）', () => {
    const rows = buildScoreRows([makeKr('1', { objectiveId: '99' })], [], []);
    const groups = groupByObjective(rows, [makeObjective('10')]);
    expect(groups).toHaveLength(1);
    expect(groups[0].matched).toBe(false);
    expect(groups[0].rows[0].keyResultId).toBe('1');
    expect(groups[0].title).toContain('99');
  });

  it('没有行的目标不建空组', () => {
    const rows = buildScoreRows([makeKr('1')], [], []);
    expect(groupByObjective(rows, [makeObjective('10'), makeObjective('11')])).toHaveLength(1);
  });
});

describe('cycleWeightedTotal', () => {
  it('Σ(生效分 × 权重占比)：占比已由后端归一化，不再除第二次', () => {
    const sheet = [
      makeSheetRow('1', { effectiveScore: 0.8, weightShare: 0.25 }),
      makeSheetRow('2', { effectiveScore: 0.4, weightShare: 0.75 })
    ];
    expect(cycleWeightedTotal(sheet)).toBe(0.5);
  });

  it('空表返回 null（没数据不等于 0.00 分）', () => {
    expect(cycleWeightedTotal([])).toBeNull();
  });

  it('权重占比和不为 1 时也只按后端给的值相加，不做归一化', () => {
    expect(cycleWeightedTotal([makeSheetRow('1', { effectiveScore: 0.6, weightShare: 0.5 })])).toBe(0.3);
  });
});

describe('buildDeptSummary', () => {
  const teams = new Map([['200', '增长组']]);

  it('均分只统计已生效的行：未评分的 KR 不参与，否则被当 0 分拉低', () => {
    const rows = [
      makeRow({ keyResultId: '1', effective: 0.8, deptId: '200' }),
      makeRow({ keyResultId: '2', effective: null, deptId: '200' })
    ];
    const summary = buildDeptSummary(rows, teams);
    expect(summary).toHaveLength(1);
    expect(summary[0].name).toBe('增长组');
    expect(summary[0].avg).toBe(0.8);
    expect(summary[0].scoredCount).toBe(1);
    expect(summary[0].krCount).toBe(2);
  });

  it('团队下拉里查不到的部门写「未匹配到团队」，不编一个「部门 201」的名字', () => {
    const summary = buildDeptSummary([makeRow({ deptId: '201' })], teams);
    expect(summary[0].name).toBe('未匹配到团队（id 201）');
  });

  it('deptId 为 null 归入未归属部门', () => {
    const summary = buildDeptSummary([makeRow({ deptId: null })], teams);
    expect(summary[0].name).toBe('未归属部门');
    expect(summary[0].avg).toBe(0.6);
  });

  it('一条生效分都没有时 avg 为 null 而不是 0', () => {
    const summary = buildDeptSummary([makeRow({ effective: null })], teams);
    expect(summary[0].avg).toBeNull();
  });

  it('均分高的部门排在前面', () => {
    const summary = buildDeptSummary(
      [
        makeRow({ keyResultId: '1', deptId: '201', effective: 0.3 }),
        makeRow({ keyResultId: '2', deptId: '200', effective: 0.9 })
      ],
      teams
    );
    expect(summary.map(item => item.deptId)).toEqual(['200', '201']);
  });
});

describe('定稿判定（对着 ScoreApplicationService.finalizeScore 的四条校验）', () => {
  it('与建议分相同不算改分；末位精度内的差值也不触发「必须填原因」', () => {
    const row = makeRow({ suggest: 0.6 });
    expect(isAdjustedScore(row, 0.6)).toBe(false);
    expect(isAdjustedScore(row, 0.60001)).toBe(false);
    expect(isAdjustedScore(row, 0.61)).toBe(true);
  });

  it('0 分是合法定稿分：不因 falsy 被判成没填', () => {
    const row = makeRow({ suggest: 0 });
    expect(canFinalizeScore(row, 0, '')).toBe(true);
  });

  it('改分但理由不足 4 字 → 拦下，并给出该条原因', () => {
    const row = makeRow({ suggest: 0.6 });
    expect(canFinalizeScore(row, 0.5, '手感')).toBe(false);
    expect(finalizeBlockReason(row, 0.5, '手感')).toContain('改分原因');
    expect(canFinalizeScore(row, 0.5, '达成度低于预期，按部门口径扣 0.1')).toBe(true);
  });

  it('没有评分记录（未落库）不能定稿：finalize 只认评分主键', () => {
    const row = makeRow({ scoreId: null, state: 'unsaved' });
    expect(canFinalizeScore(row, 0.6, '')).toBe(false);
    expect(finalizeBlockReason(row, 0.6, '')).toContain('落库建议分');
  });

  it('引擎未出分的记录不能定稿（后端：请先补齐数据再定稿）', () => {
    const row = makeRow({ suggest: null });
    expect(canFinalizeScore(row, 0.6, '')).toBe(false);
    expect(finalizeBlockReason(row, 0.6, '')).toContain('未出分');
  });

  it('已锁定为终态：既不给定稿也说明原因', () => {
    const row = makeRow({ locked: true, state: 'locked' });
    expect(canFinalizeScore(row, 0.6, '理由够长了吧')).toBe(false);
    expect(finalizeBlockReason(row, 0.6, '理由够长了吧')).toContain('锁定');
  });

  it('超出 [0,1] 的分值被拦下（后端 BigDecimal 区间校验同口径）', () => {
    const row = makeRow({ suggest: 0.6 });
    expect(canFinalizeScore(row, 1.0001, '理由够长了吧')).toBe(false);
    expect(finalizeBlockReason(row, 1.0001, '理由够长了吧')).toContain('0 到 1');
  });
});
