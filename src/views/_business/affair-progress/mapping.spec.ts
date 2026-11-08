import { describe, expect, it } from 'vitest';
import type { AffairTask } from '@/types/api/affair-progress';
import { toAffairCard } from './mapping';

const base: AffairTask = {
  taskId: '25007',
  instId: '7d44024b',
  procKey: 'model_1ae5c15f6d494001',
  instName: '测试流程',
  sn: 'WF20260801-7d44024b',
  businessType: '财务审批',
  createTime: '2026-08-01T18:48:05.528359',
  stepName: '部门审核',
  stepId: 'Activity_1tjbncb'
};

describe('办件卡片状态映射（后端 status 实测为字符串）', () => {
  it.each([
    [{ status: '3' }, 'finished', '已办结'],
    [{ status: 3 }, 'finished', '已办结'],
    [{ status: undefined, isEnd: '1' }, 'finished', '已办结'],
    [{ status: '9' }, 'approved', '已退回'],
    [{ status: '99' }, 'approved', '已作废'],
    [{ status: '2' }, 'approved', '已挂起'],
    [{ status: '1', holdUpStatus: '1' }, 'approved', '已挂起'],
    [{ status: '1' }, 'processing', '进行中'],
    [{ status: undefined }, 'processing', '进行中'],
    [{ status: null }, 'processing', '进行中']
  ])('%j => %s / %s', (patch, key, text) => {
    const card = toAffairCard({ ...base, ...(patch as AffairTask) });
    expect(card.statusKey).toBe(key);
    expect(card.statusText).toBe(text);
  });
});

describe('办件卡片字段映射', () => {
  it('取流水号、业务类型、提交日期与真实当前步骤', () => {
    const card = toAffairCard({ ...base, status: '1' });
    expect(card.no).toBe('WF20260801-7d44024b');
    expect(card.type).toBe('财务审批');
    expect(card.date).toBe('2026-08-01');
    expect(card.stepText).toBe('部门审核');
    expect(card.definitionId).toBe('model_1ae5c15f6d494001');
  });

  it('标题优先流程名，流水号按 sn → businessKey → instId 兜底', () => {
    const card = toAffairCard({
      instId: 'inst-1',
      processName: '请假申请',
      instName: '测试流程',
      businessKey: 'BK-001',
      curstep: '人事归档'
    });
    expect(card.title).toBe('请假申请');
    expect(card.no).toBe('BK-001');
    expect(card.stepText).toBe('人事归档');
  });

  it('字段全空时不编造业务内容，进度百分比也不生成', () => {
    const card = toAffairCard({});
    expect(card.title).toBe('未命名办件');
    expect(card.no).toBe('—');
    expect(card.type).toBe('—');
    expect(card.date).toBe('—');
    expect(card.stepText).toBe('');
    expect(Object.keys(card)).not.toContain('progress');
  });
});
