// 20261229-chenweihua：费控能力执行总入口（纯 TS）。
// READ/ANALYZE/DRAFT 直接执行并投影为受控块；WRITE 只生成 approvalCard 提案，绝不在此阶段写入。
import type { ExpenseBlock } from '../blocks/types';
import type { ExpenseObjectRef } from '../semantic/objects';
import { analyzeReport, draftAdjust, draftReport } from './handlers-intelligence';
import { type CapabilityHandler, type HandlerOutput, READ_HANDLERS } from './handlers-read';
import { makeApprovalBlock, makeNoticeBlock } from './projection';
import { getExpenseCapability } from './registry';
import type { ActionProposal, CapabilityResult } from './types';
import { buildWriteProposal } from './write';

export class ExpenseCapabilityError extends Error {
  code: string;
  retryable: boolean;

  constructor(code: string, message: string, retryable = true) {
    super(message);
    this.name = 'ExpenseCapabilityError';
    this.code = code;
    this.retryable = retryable;
  }
}

export interface CapabilityExecMeta {
  demo: boolean;
  engineLabel: string;
  traceId?: string;
}

function metaOf(meta?: Partial<CapabilityExecMeta>): CapabilityExecMeta {
  return {
    demo: meta?.demo ?? true,
    engineLabel: meta?.engineLabel ?? '演示数据 · 本地规则引擎',
    traceId: meta?.traceId ?? `exp-trace-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  };
}

function normalizeCapabilityError(error: unknown): ExpenseCapabilityError {
  if (error instanceof ExpenseCapabilityError) return error;
  if (error && typeof error === 'object') {
    const e = error as { code?: unknown; message?: unknown };
    const code = typeof e.code === 'string' && e.code ? e.code : 'CAPABILITY_FAILED';
    const message = typeof e.message === 'string' && e.message ? e.message : '能力执行失败';
    return new ExpenseCapabilityError(code, message, true);
  }
  return new ExpenseCapabilityError('CAPABILITY_FAILED', typeof error === 'string' ? error : '能力执行失败', true);
}

function dedupeRefs(refs: ExpenseObjectRef[]): ExpenseObjectRef[] {
  const merged = new Map<string, ExpenseObjectRef>();
  for (const ref of refs) merged.set(`${ref.type}:${ref.id}`, ref);
  return Array.from(merged.values());
}

function handlerOf(capabilityId: string): CapabilityHandler | undefined {
  if (READ_HANDLERS[capabilityId]) return READ_HANDLERS[capabilityId];
  if (capabilityId === 'expense.report.analyze') return analyzeReport;
  if (capabilityId === 'expense.report.draft') return draftReport;
  if (capabilityId === 'expense.adjust.draft') return draftAdjust;
  return undefined;
}

async function executeWriteProposal(
  capabilityId: string,
  rawArgs: Record<string, unknown>,
  meta: CapabilityExecMeta
): Promise<CapabilityResult> {
  const capability = getExpenseCapability(capabilityId);
  if (!capability) throw new ExpenseCapabilityError('CAPABILITY_NOT_FOUND', `能力未注册：${capabilityId}`, false);
  let proposal: ActionProposal;
  try {
    proposal = await buildWriteProposal(capability, rawArgs);
  } catch (error) {
    const message = error instanceof Error ? error.message : '写操作参数校验失败';
    throw new ExpenseCapabilityError('INVALID_INPUT', `${message}；可前往传统页手动办理。`, false);
  }
  const block = makeApprovalBlock(proposal);
  return {
    blocks: [block],
    sourceRefs: proposal.sourceRefs,
    dataReady: true,
    notice: proposal.reason,
    actionProposal: proposal,
    demo: meta.demo,
    engineLabel: meta.engineLabel,
    traceId: meta.traceId
  };
}

/** 能力执行统一入口：未知能力拒绝并有可读错误；空结果统一 dataReady=false + notice。 */
export async function executeCapability(
  capabilityId: string,
  rawArgs: Record<string, unknown> = {},
  meta?: Partial<CapabilityExecMeta>
): Promise<CapabilityResult> {
  const capability = getExpenseCapability(capabilityId);
  if (!capability) throw new ExpenseCapabilityError('CAPABILITY_NOT_FOUND', `能力未注册：${capabilityId}`, false);
  const resolvedMeta = metaOf(meta);
  if (capability.kind === 'WRITE') return executeWriteProposal(capability.id, rawArgs, resolvedMeta);
  const handler = handlerOf(capability.id);
  if (!handler) {
    throw new ExpenseCapabilityError('CAPABILITY_HANDLER_MISSING', `能力 ${capability.id} 未实现处理器`, false);
  }
  let output: HandlerOutput;
  try {
    output = await handler(rawArgs);
  } catch (error) {
    throw normalizeCapabilityError(error);
  }
  const sourceRefs = dedupeRefs(output.sourceRefs);
  let blocks: ExpenseBlock[] = output.blocks;
  if (!output.dataReady && !blocks.some(block => block.type === 'notice')) {
    blocks = [
      makeNoticeBlock({
        id: `blk-${capability.id}-empty`,
        text: output.notice || '未查询到数据，可前往传统视图查看完整内容。',
        level: 'warn',
        dataReady: false,
        sourceRefs,
        fallbackRoute: capability.fallbackRoute
      }),
      ...blocks
    ];
  }
  return {
    blocks,
    sourceRefs,
    dataReady: output.dataReady,
    notice: output.notice,
    actionProposal: null,
    demo: resolvedMeta.demo,
    engineLabel: resolvedMeta.engineLabel,
    traceId: resolvedMeta.traceId
  };
}
