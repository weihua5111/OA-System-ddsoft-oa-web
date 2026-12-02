import type { AffairTask } from '@/types/api/affair-progress';

/**
 * 依赖：src/types/api/affair-progress.ts 的 TaskVO 契约
 * 被依赖：本页 index.vue
 * 约束：只做「接口数据 → 卡片视图」的字段映射，不补写接口没有的进度百分比
 *       （TaskVO 无该字段，步骤/时间线接口在现有数据上返回空，写死数字等于假数据）。
 */

/** 沿用页面既有三档配色；approved 档承载「已结束 / 已作废 / 已挂起」，文案仍如实显示真实状态 */
export type AffairStatusKey = 'processing' | 'approved' | 'finished';

export interface AffairCard {
  key: string;
  title: string;
  no: string;
  type: string;
  date: string;
  statusKey: AffairStatusKey;
  statusText: string;
  stepText: string;
  instanceId: string;
  definitionId: string;
  taskId: string;
  stepId: string;
}

function firstText(...values: (string | null | undefined)[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim() !== '') return value;
  }
  return '';
}

/** status 在实测响应里是字符串，统一先转数字再判，避免 '3' 被当成「进行中」 */
function resolveStatus(task: AffairTask): { key: AffairStatusKey; text: string } {
  const status = Number(task.status);
  if (status === 3 || Number(task.isEnd) === 1) return { key: 'finished', text: '已办结' };
  if (status === 9) return { key: 'approved', text: '已结束' };
  if (status === 99) return { key: 'approved', text: '已作废' };
  // 挂起由 hold_up_status 表达；status=2 是执行中，沿用进行中档位
  if (Number(task.holdUpStatus) === 1) return { key: 'approved', text: '已挂起' };
  return { key: 'processing', text: status === 2 ? '办理中' : '进行中' };
}

export function toAffairCard(task: AffairTask): AffairCard {
  const status = resolveStatus(task);
  const instanceId = task.instId ?? '';
  const taskId = firstText(task.taskId, instanceId);
  const no = firstText(task.sn, task.businessKey, instanceId) || '—';

  return {
    key: `${instanceId}-${taskId}-${no}`,
    // 20261127-chenweihua：办件标题与流程详情页同源，取实例标题 instName，流程定义名只作兜底
    title: firstText(task.instName, task.processName) || '未命名办件',
    no,
    type: task.businessType || '—',
    date: task.createTime ? String(task.createTime).slice(0, 10) : '—',
    statusKey: status.key,
    statusText: status.text,
    stepText: firstText(task.stepName, task.currentStepName, task.curstep),
    instanceId,
    definitionId: firstText(task.procId, task.procKey),
    taskId,
    stepId: task.stepId ?? ''
  };
}
