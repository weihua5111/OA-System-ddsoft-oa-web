/**
 * 变更留痕视图合成 —— 纯函数层单测
 *
 * 判据全部对着后端 `OkrChangeRecorder` 的实际写库形态来：
 * 字段级留痕两侧是**标量 JSON**、新建/删除两侧是**整对象快照**、动作是**英文 code**。
 * 旧页面按中文文案匹配、按顶层键值正则扫，两种形态都显示不对，所以这里逐条钉住。
 */
import { describe, expect, it } from 'vitest';
import type { OkrChangeLog } from '@/types/api/okr';
import { OKR_SEMANTIC } from '@/views/okr/tokens';
import {
  buildChangeDiff,
  changeActionColor,
  changeActionLabel,
  changeEntityName,
  changeReasonText,
  changeSearchText,
  changeTargetLabel,
  countStatusChanges,
  countTargetValueChanges,
  formatChangeValue,
  parseChangeValue,
  uniqueOperators
} from '../changeLog';

function makeLog(patch: Partial<OkrChangeLog> = {}): OkrChangeLog {
  return {
    id: 'log-1',
    cycleId: 'c1',
    targetType: 'key_result',
    targetId: 'kr-1',
    action: 'update',
    fieldName: 'targetValue',
    beforeValue: '8500',
    afterValue: '9000',
    changeReason: '客户追加需求',
    operatorId: 'u1',
    operatorName: '陈伟华',
    createTime: '2026-11-06 10:00:00',
    ...patch
  };
}

describe('parseChangeValue（jsonb 原文 → 值）', () => {
  it('null 与空串都是「这一侧没值」', () => {
    expect(parseChangeValue(null)).toBeNull();
    expect(parseChangeValue('')).toBeNull();
  });

  it('解不出 JSON 时原样返回，不改写', () => {
    expect(parseChangeValue('不是 JSON')).toBe('不是 JSON');
  });

  it('标量与对象都按 JSON 解析', () => {
    expect(parseChangeValue('8500')).toBe(8500);
    expect(parseChangeValue('{"weight":30}')).toEqual({ weight: 30 });
  });
});

describe('formatChangeValue（值 → 展示文本）', () => {
  it('null 显示占位、空串显示「（空）」，两者是不同的审计事实', () => {
    expect(formatChangeValue(null)).toBe('--');
    expect(formatChangeValue('')).toBe('（空）');
  });

  it('🔴 0 与 false 是合法值，不能被当成「没数据」吞掉', () => {
    expect(formatChangeValue(0)).toBe('0');
    expect(formatChangeValue(false)).toBe('false');
  });

  it('对象走 JSON 文本，供表格 tooltip 复核', () => {
    expect(formatChangeValue({ a: 1 })).toBe('{"a":1}');
  });
});

describe('buildChangeDiff：字段级留痕', () => {
  it('标量前后值各成一行，字段名翻成中文', () => {
    const diffs = buildChangeDiff(makeLog());
    expect(diffs).toHaveLength(1);
    expect(diffs[0]).toEqual({ field: 'targetValue', label: '目标值', before: '8500', after: '9000' });
  });

  it('字符串字段带 JSON 引号，展示时去掉引号', () => {
    const diffs = buildChangeDiff(makeLog({ fieldName: 'title', beforeValue: '"旧标题"', afterValue: '"新标题"' }));
    expect(diffs[0].before).toBe('旧标题');
    expect(diffs[0].after).toBe('新标题');
  });

  it('改成为空时 after 显示「（空）」而不是 --', () => {
    const diffs = buildChangeDiff(makeLog({ fieldName: 'unit', beforeValue: '"天"', afterValue: '""' }));
    expect(diffs[0].after).toBe('（空）');
  });

  it('🔴 字典没登记的字段名原样显示，让「后端加了字段而前端没跟上」可见', () => {
    const diffs = buildChangeDiff(makeLog({ fieldName: 'someNewField', beforeValue: '1', afterValue: '2' }));
    expect(diffs[0].label).toBe('someNewField');
  });
});

describe('buildChangeDiff：整对象快照', () => {
  const snapshot = '{"title":"Q4 冲量","weight":30,"description":null,"abandonReason":null}';

  it('新建只展开有值的键，两侧都空的字段不进时间线', () => {
    const diffs = buildChangeDiff(
      makeLog({ action: 'create', fieldName: null, beforeValue: null, afterValue: snapshot })
    );
    expect(diffs.map(d => d.field)).toEqual(['title', 'weight']);
    expect(diffs[0].before).toBe('--');
    expect(diffs[0].after).toBe('Q4 冲量');
  });

  it('删除时 before 侧有值、after 侧全为占位', () => {
    const diffs = buildChangeDiff(
      makeLog({ action: 'delete', fieldName: null, beforeValue: snapshot, afterValue: null })
    );
    expect(diffs.map(d => [d.field, d.before, d.after])).toEqual([
      ['title', 'Q4 冲量', '--'],
      ['weight', '30', '--']
    ]);
  });

  it('两侧都是裸值且没有字段名时退化为一行原文，不给空区块', () => {
    const diffs = buildChangeDiff(makeLog({ fieldName: null, beforeValue: '30', afterValue: '40' }));
    expect(diffs).toHaveLength(1);
    expect(diffs[0]).toMatchObject({ label: '整段值', before: '30', after: '40' });
  });

  it('快照原文不可解析（脏数据）时同样原样显示', () => {
    const diffs = buildChangeDiff(makeLog({ fieldName: null, beforeValue: '{坏 JSON', afterValue: null }));
    expect(diffs[0].before).toBe('{坏 JSON');
  });

  it('快照两侧都为空时不产出任何行', () => {
    expect(buildChangeDiff(makeLog({ fieldName: null, beforeValue: null, afterValue: null }))).toEqual([]);
  });
});

describe('动作与对象类型的 code 口径', () => {
  it('动作码翻成中文，未知码原样显示', () => {
    expect(changeActionLabel('status_change')).toBe('状态变更');
    expect(changeActionLabel('weird_action' as never)).toBe('weird_action');
  });

  it('配色取自字典，未知码回中性色而不是 undefined', () => {
    expect(changeActionColor('create')).toBe(OKR_SEMANTIC.success);
    expect(changeActionColor('weird_action' as never)).toBe(OKR_SEMANTIC.info);
  });

  it('对象类型码与后端白名单一致（小写）', () => {
    expect(changeTargetLabel('key_result')).toBe('关键结果');
    expect(changeTargetLabel('objective')).toBe('目标');
  });
});

describe('changeEntityName', () => {
  const names = new Map([
    ['kr-1', '把结算周期缩到 3 天'],
    ['o-1', '提升回款效率']
  ]);

  it('字典命中时用业务名称', () => {
    expect(changeEntityName(makeLog(), names)).toBe('把结算周期缩到 3 天');
  });

  it('🔴 删除类留痕的实体已不在字典里，回落到快照标题', () => {
    const log = makeLog({ targetId: 'gone-1', beforeValue: '{"title":"已被删除的目标"}', afterValue: null });
    expect(changeEntityName(log, names)).toBe('已被删除的目标');
  });

  it('两处都查不到时露出 ID，不留没有主语的记录', () => {
    expect(changeEntityName(makeLog({ targetId: 'score-9', targetType: 'score' }), names)).toBe('ID score-9');
  });
});

describe('统计卡的计数判据', () => {
  /** 中文文案写在 changeReason 里，动作与字段才是 code —— 旧页面按中文匹配所以恒为 0 */
  const logs = [
    makeLog({ id: 'a', fieldName: 'targetValue', changeReason: '目标值：8500 → 9000' }),
    makeLog({ id: 'b', fieldName: 'weight', changeReason: '权重从 30 改成 40' }),
    makeLog({ id: 'c', action: 'status_change', fieldName: 'status', changeReason: '状态变更' }),
    makeLog({ id: 'd', action: 'abandon', fieldName: 'abandonReason' }),
    makeLog({ id: 'e', action: 'lock', fieldName: 'lockedFlag' }),
    makeLog({ id: 'f', action: 'delete', fieldName: null })
  ];

  it('目标值调整只数 fieldName，不被原因里的中文骗到', () => {
    expect(countTargetValueChanges(logs)).toBe(1);
  });

  it('状态与退场含状态流转 / 放弃 / 锁定 / 删除，不含普通修改', () => {
    expect(countStatusChanges(logs)).toBe(4);
  });

  it('涉及人数去掉空操作人后去重', () => {
    expect(
      uniqueOperators([
        makeLog({ operatorName: null }),
        makeLog({ operatorName: '甲' }),
        makeLog({ operatorName: '甲' })
      ])
    ).toEqual(['甲']);
  });
});

describe('原因与检索文本', () => {
  it('原因为空显示占位，不显示空白单元格', () => {
    expect(changeReasonText(makeLog({ changeReason: null }))).toBe('--');
  });

  it('检索文本覆盖实体、中文动作、字段名与前后值', () => {
    const text = changeSearchText(makeLog(), '把结算周期缩到 3 天');
    expect(text).toContain('把结算周期缩到 3 天');
    expect(text).toContain('修改');
    expect(text).toContain('目标值');
    expect(text).toContain('9000');
  });
});
