// 20261229-chenweihua：费控工作台状态展示文案（只做状态 → 标签/阶段映射，不含业务判断）。
import type { AgentRunStatus } from '../agent/types';

const STAGE_LABELS: Record<AgentRunStatus, string> = {
  idle: '待发起',
  planning: '理解与规划',
  calling: '调用已登记能力',
  streaming: '生成受控块',
  awaiting_confirm: '等待人工确认提案',
  awaiting_approval: '等待审批人批准',
  executing: '执行已批准写操作（幂等）',
  completed: '已完成',
  failed: '执行失败',
  cancelled: '已取消'
};

export function stageLabelOf(status: AgentRunStatus): string {
  return STAGE_LABELS[status] || status;
}

type StageState = 'done' | 'active' | 'idle';

function stateOf(active: boolean, done: boolean): StageState {
  if (active) return 'active';
  return done ? 'done' : 'idle';
}

export function computeStageSteps(
  status: AgentRunStatus,
  hasPlan: boolean
): Array<{ label: string; state: StageState }> {
  const order: AgentRunStatus[] = [
    'planning',
    'calling',
    'streaming',
    'awaiting_confirm',
    'awaiting_approval',
    'executing',
    'completed'
  ];
  const current = order.indexOf(status);
  const passed = (target: AgentRunStatus): boolean => {
    const idx = order.indexOf(target);
    return current > idx || status === 'completed';
  };
  return [
    { label: '理解', state: stateOf(status === 'planning', hasPlan || passed('planning')) },
    { label: '计划', state: stateOf(status === 'planning', hasPlan) },
    { label: '调用能力', state: stateOf(status === 'calling', passed('calling')) },
    {
      label: '确认/审批',
      state: stateOf(status === 'awaiting_confirm' || status === 'awaiting_approval', passed('awaiting_approval'))
    },
    { label: '执行与留痕', state: stateOf(status === 'executing', passed('executing')) },
    { label: '结果', state: stateOf(status === 'streaming', status === 'completed') }
  ];
}

export function isBusyStatus(status: AgentRunStatus): boolean {
  return ['planning', 'calling', 'streaming', 'executing'].includes(status);
}

export function isTerminalStatus(status: AgentRunStatus): boolean {
  return ['completed', 'failed', 'cancelled'].includes(status);
}
