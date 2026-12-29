/**
 * 流程 AI 原生工作台命令面板数据（纯 TS）：对象/能力/传统视图/快捷任务统一可搜索。
 */
import { WORKFLOW_CLASSIC_LINKS } from '../semantic/objects';
import type { WorkflowCapability } from '../capabilities/types';

export interface QuickTask {
  id: string;
  label: string;
  prompt: string;
  hint: string;
}

export const WORKFLOW_QUICK_TASKS: QuickTask[] = [
  {
    id: 'quick-todo',
    label: '查看我的待办',
    prompt: '查看我的待办',
    hint: '只读 · workflow.todo.list'
  },
  {
    id: 'quick-done',
    label: '查看我已办流程',
    prompt: '查看我已办流程',
    hint: '只读 · workflow.done.list'
  },
  {
    id: 'quick-initiated',
    label: '查看我发起的流程',
    prompt: '查看我发起的流程',
    hint: '只读 · workflow.initiated.list'
  },
  {
    id: 'quick-prefill',
    label: '智能发起预填',
    prompt: '智能发起预填：帮我填一张出差申请单，出差事由：拜访客户，预算 8000 元，formKey=travel',
    hint: '只读 · workflow.form.prefill'
  },
  {
    id: 'quick-precheck',
    label: '流程预审',
    prompt: '流程预审 formKey=leave amount=12000 title=请假申请',
    hint: '只读 · workflow.precheck'
  },
  {
    id: 'quick-brief',
    label: '审批摘要',
    prompt: '审批摘要 taskId=T-1',
    hint: '只读 · workflow.task.brief'
  },
  {
    id: 'quick-route',
    label: '路由预演',
    prompt: '路由预演 formKey=expense amount=80000 riskScore=55',
    hint: '只读 · workflow.route.evaluate'
  },
  {
    id: 'quick-post-status',
    label: '审批后执行台账',
    prompt: '审批后执行台账 limit=20',
    hint: '只读 · workflow.post.status'
  },
  {
    id: 'quick-start',
    label: '发起流程（需确认）',
    prompt: '发起流程 标题：工作台发起测试 procKey=demo',
    hint: 'L2 写 · 经网关确认单，可在工作台拒绝'
  },
  {
    id: 'quick-approve',
    label: '审批通过（转人工）',
    prompt: '审批通过',
    hint: 'L3 · agent_allowed=false，回经典页面办理'
  },
  {
    id: 'quick-withdraw',
    label: '撤回流程（转人工）',
    prompt: '撤回流程',
    hint: 'L3 · agent_allowed=false，回经典页面办理'
  }
];

export interface CommandItem {
  id: string;
  label: string;
  hint: string;
  group: '快捷任务' | '能力' | '传统页面';
  kind: 'ROUTE' | 'PROMPT';
  route?: string;
  prompt?: string;
  keywords: string[];
}

function capabilityKindLabel(capability: WorkflowCapability): string {
  if (capability.handoffOnly) return '转人工';
  if (capability.kind === 'READ') return '只读';
  return '写操作';
}

export function buildWorkflowCommandItems(capabilities: WorkflowCapability[]): CommandItem[] {
  const items: CommandItem[] = [];

  for (const task of WORKFLOW_QUICK_TASKS) {
    items.push({
      id: task.id,
      label: task.label,
      hint: task.hint,
      group: '快捷任务',
      kind: 'PROMPT',
      prompt: task.prompt,
      keywords: [task.label, task.prompt, task.hint]
    });
  }

  for (const capability of capabilities) {
    const kindLabel = capabilityKindLabel(capability);
    items.push({
      id: `cap-${capability.id}`,
      label: `${capability.title}（${capability.id}）`,
      hint: `${kindLabel} · L${capability.riskLevel}${capability.handoffOnly ? ' · handoffOnly' : ''}`,
      group: '能力',
      kind: 'PROMPT',
      prompt: capability.title,
      keywords: [capability.id, capability.title, capability.description, ...capability.keywords]
    });
  }

  for (const link of WORKFLOW_CLASSIC_LINKS) {
    items.push({
      id: `route-${link.key}`,
      label: `传统页面：${link.label}`,
      hint: `${link.route} · ${link.hint}`,
      group: '传统页面',
      kind: 'ROUTE',
      route: link.route,
      keywords: [link.label, link.route, link.key, link.hint]
    });
  }

  return items;
}

export function filterWorkflowCommandItems(items: CommandItem[], query: string): CommandItem[] {
  const text = query.trim().toLowerCase();
  if (!text) return items.slice(0, 14);
  const matched = items.filter(item => {
    const haystack = [item.label, item.hint, ...item.keywords].join(' ').toLowerCase();
    return haystack.includes(text);
  });
  return matched.slice(0, 14);
}
