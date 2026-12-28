/**
 * 20261227-chenweihua：写操作提案构造（纯同步、无副作用、无随机数）。
 * W3 DemoPlanner / 审批运行时在 WRITE 步骤调用 buildActionProposal 生成 approvalCard；
 * 审批通过后由执行器以 { ...proposal.params, idempotencyKey: proposal.idempotencyKey } 调用 capability.execute。
 * 本模块不执行写操作、不访问仓库、不产生时间戳。
 */
import type { ActionProposal } from '../types';
import type { AuditObjectRef } from '../../semantic/objects';
import { makeRef } from '../shared/blocks';

function canonical(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .map(k => `${JSON.stringify(k)}:${canonical(obj[k])}`)
    .join(',')}}`;
}

function previewValue(v: unknown): string | number | boolean {
  if (typeof v === 'string') return v.length > 60 ? `${v.slice(0, 60)}…` : v;
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  if (v === null || v === undefined) return '';
  return JSON.stringify(v).slice(0, 60);
}

function buildRemediationKey(args: Record<string, unknown>): string {
  const findingId = String(args.findingId || 'unknown');
  const owner = String(args.owner || 'unassigned');
  const dueAt = String(args.dueAt || 'na');
  return `audit.remediation.create:${findingId}:${owner}:${dueAt}`;
}

export interface BuildProposalOptions {
  reason?: string;
  sourceRefs?: AuditObjectRef[];
  /** 覆盖默认幂等键（一般由调用方传入；缺省按业务键确定性生成） */
  idempotencyKey?: string;
}

/**
 * 构造写操作审批提案。当前内置 audit.remediation.create 的业务幂等键；
 * 其他 WRITE 能力按能力 ID + 规范化参数生成确定性键。
 */
export function buildActionProposal(
  capabilityId: string,
  args: Record<string, unknown>,
  options?: BuildProposalOptions
): ActionProposal {
  const safeArgs = args && typeof args === 'object' && !Array.isArray(args) ? args : {};
  const isRemediation = capabilityId === 'audit.remediation.create';
  const idempotencyKey =
    options?.idempotencyKey ||
    (isRemediation ? buildRemediationKey(safeArgs) : `${capabilityId}:${canonical(safeArgs)}`);

  const paramsPreview: Record<string, string | number | boolean> = {};
  Object.keys(safeArgs).forEach(k => {
    const pv = previewValue(safeArgs[k]);
    if (pv !== '') paramsPreview[k] = pv;
  });

  const sourceRefs =
    options?.sourceRefs && options.sourceRefs.length
      ? options.sourceRefs
      : [
          makeRef(
            'finding',
            String(safeArgs.findingId || 'unknown'),
            String(safeArgs.findingTitle || safeArgs.findingId || '整改事项'),
            '/audit/finding/list',
            'remediation.create'
          )
        ];

  let riskLevel: ActionProposal['riskLevel'] = 'LOW';
  if (String(safeArgs.severity || '').toUpperCase() === 'HIGH') {
    riskLevel = 'HIGH';
  } else if (isRemediation) {
    riskLevel = 'MID';
  }

  return {
    id: `proposal-${idempotencyKey}`,
    capabilityId,
    actionLabel: isRemediation ? '创建整改任务并指派责任人（需审批）' : `执行写操作：${capabilityId}`,
    params: { ...safeArgs },
    paramsPreview,
    riskLevel,
    approvalRoute: '/audit/approval',
    idempotencyKey,
    sourceRefs,
    reason: options?.reason
  };
}
