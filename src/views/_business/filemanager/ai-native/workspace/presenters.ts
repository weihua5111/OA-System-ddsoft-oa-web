/**
 * 运行状态展示文案（20261228-chenweihua）：只负责状态→标签映射，不含业务判断。
 */
import type { AgentRunStatus } from '../agent/types';

const STAGE_LABELS: Record<AgentRunStatus, string> = {
  idle: '待发起',
  planning: '理解与规划',
  calling: '调用已登记能力',
  streaming: '生成受控块',
  awaiting_confirm: '等待人工确认',
  awaiting_approval: '等待审批 / 人工接手',
  executing: '执行已批准写操作',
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

export function computeStageSteps(status: AgentRunStatus, hasPlan: boolean): Array<{ label: string; state: StageState }> {
  const order: AgentRunStatus[] = ['planning', 'calling', 'streaming', 'completed'];
  const current = order.indexOf(status);
  return [
    { label: '理解', state: stateOf(status === 'planning', current > 0 || status === 'completed') },
    { label: '计划', state: stateOf(status === 'planning', hasPlan && current > 0) },
    { label: '调用能力', state: stateOf(status === 'calling' || status === 'executing', current > 1) },
    { label: '结果', state: stateOf(status === 'streaming', status === 'completed') }
  ];
}
