// 20261229-chenweihua：写链路辅助（幂等存储契约、执行留痕块构造）。
// 幂等 key 持久化由宿主注入存储实现（工作台注入 localStorage 适配，测试注入内存实现）。
import type { ExpenseBlock } from '../blocks/types';
import type { ActionProposal } from '../capabilities/types';
import type { ExpenseObjectRef } from '../semantic/objects';
import { EXPENSE_ROUTES } from '../semantic/links';

export interface IdempotencyRecord {
  key: string;
  capabilityId: string;
  summary: string;
  resultId: string;
  objectType: ExpenseObjectRef['type'];
  objectTitle: string;
  targetRoute: string;
  executedAt: string;
}

export interface IdempotencyStore {
  get(key: string): IdempotencyRecord | undefined;
  set(record: IdempotencyRecord): void;
  all?(): IdempotencyRecord[];
}

/** 默认内存实现（测试与无 storage 环境使用；页面应注入持久化存储）。 */
export function createMemoryIdempotencyStore(): IdempotencyStore {
  const records = new Map<string, IdempotencyRecord>();
  return {
    get: key => records.get(key),
    set: record => {
      records.set(record.key, record);
    },
    all: () => Array.from(records.values())
  };
}

export interface TimelineBlockInput {
  id: string;
  proposal: ActionProposal;
  capabilityTitle: string;
  summary: string;
  resultId: string;
  executedAt: string;
  applicant: string;
  approver: string;
  replay: boolean;
}

/** 执行留痕块：dataTable 记录 时间/申请人/审批人/动作/对象 ID/结果（含幂等重放标记）。 */
export function buildTimelineBlock(input: TimelineBlockInput): ExpenseBlock {
  return {
    id: input.id,
    type: 'dataTable',
    version: '1',
    title: '执行留痕',
    dataReady: true,
    notice: input.replay ? '命中幂等键，返回首次执行结果，未重复写入。' : '写操作已执行一次并留痕。',
    sourceRefs: input.proposal.sourceRefs,
    fallbackRoute: input.proposal.approvalRoute || EXPENSE_ROUTES.dashboard,
    data: {
      columns: [
        { key: 'at', label: '时间' },
        { key: 'applicant', label: '申请人' },
        { key: 'approver', label: '审批人' },
        { key: 'action', label: '动作' },
        { key: 'objectId', label: '对象 ID' },
        { key: 'result', label: '结果' }
      ],
      rows: [
        {
          at: input.executedAt,
          applicant: input.applicant,
          approver: input.approver,
          action: input.replay ? `幂等重放 · ${input.capabilityTitle}` : input.capabilityTitle,
          objectId: input.resultId,
          result: input.summary
        }
      ],
      rowActions: [],
      emptyText: '暂无留痕记录。'
    }
  };
}
