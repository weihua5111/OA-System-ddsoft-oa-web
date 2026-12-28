/**
 * 流程 AI 原生工作台展示辅助（纯 TS）：运行阶段文案/步骤状态与事件轨迹文案。
 */

export const STAGE_LABELS: Record<string, string> = {
  idle: '待命',
  planning: '理解请求并生成计划',
  calling: '调用已登记能力',
  streaming: '生成受控结果块',
  awaiting_confirm: '等待确认参数',
  awaiting_approval: '等待人工审批（确认单）',
  executing: '执行写操作',
  completed: '已完成',
  failed: '运行失败',
  cancelled: '已取消'
};

export function stageLabelOf(status: string): string {
  return STAGE_LABELS[status] || status;
}

export function stageToneOf(status: string): string {
  if (status === 'failed') return 'error';
  if (status === 'completed') return 'success';
  if (status === 'cancelled') return 'muted';
  if (status === 'idle') return 'idle';
  return 'active';
}

function computeUnderstandState(status: string, hasPlan: boolean): string {
  if (status === 'idle') return 'todo';
  if (status === 'planning') return 'active';
  if (hasPlan) return 'done';
  return 'todo';
}

function computeCallState(status: string, hasPlan: boolean): string {
  if (status === 'planning') return 'todo';
  if (['calling', 'awaiting_confirm', 'awaiting_approval', 'executing'].includes(status)) {
    return 'active';
  }
  if (['streaming', 'completed'].includes(status) && hasPlan) return 'done';
  return 'todo';
}

function computeResultState(status: string): string {
  if (status === 'streaming') return 'active';
  if (status === 'completed') return 'done';
  return 'todo';
}

export function computeStageSteps(status: string, hasPlan: boolean) {
  return [
    { key: 'understand', label: '理解→计划', state: computeUnderstandState(status, hasPlan) },
    { key: 'call', label: '调用能力', state: computeCallState(status, hasPlan) },
    { key: 'result', label: '生成结果', state: computeResultState(status) }
  ];
}

function shortEventText(value: unknown): string {
  return String(value ?? '').slice(0, 40);
}

const EVENT_TEXT_HANDLERS: Record<string, (event: Record<string, unknown>) => string> = {
  'run.started': event => `run.started：${shortEventText(event.prompt)}`,
  'plan.created': event => `plan.created：${Array.isArray(event.plan) ? event.plan.length : 0} 步`,
  'tool.started': event => `tool.started：${String(event.capabilityId ?? '')}`,
  'tool.completed': event => `tool.completed：${String(event.capabilityId ?? '')}`,
  'block.upsert': event => {
    const block = event.block as { type?: string; id?: string } | undefined;
    return `block.upsert：${block?.type ?? ''} / ${block?.id ?? ''}`;
  },
  'approval.required': event => {
    const proposal = event.proposal as { capabilityId?: string } | undefined;
    return `approval.required：${proposal?.capabilityId ?? ''}`;
  },
  'run.completed': event => `run.completed：${shortEventText(event.summary)}`,
  'run.failed': event => `run.failed：[${String(event.code ?? '')}] ${shortEventText(event.message)}`,
  'run.cancelled': () => 'run.cancelled',
  'state.changed': event => `state.changed：${String(event.from ?? '')} → ${String(event.to ?? '')}`
};

export function eventText(event: { type: string; [key: string]: unknown }): string {
  const handler = EVENT_TEXT_HANDLERS[event.type];
  return handler ? handler(event) : event.type;
}
