// 20261229-chenweihua：费控块注册表与协议校验（纯 TS）。
// 渲染器与验收脚本共用同一份白名单元数据；未知类型一律拒绝进入渲染分支。
import { EXPENSE_BLOCK_TYPES, type ExpenseBlock, type ExpenseBlockType, type UnknownExpenseBlock } from './types';

export interface ExpenseBlockMeta {
  type: ExpenseBlockType;
  label: string;
  description: string;
  requiredDataKeys: string[];
}

export const EXPENSE_BLOCK_META: Record<ExpenseBlockType, ExpenseBlockMeta> = {
  kpiGrid: {
    type: 'kpiGrid',
    label: '指标概览',
    description: 'KPI 指标卡组（金额/执行率/预警数），口径来自 semantic/metrics。',
    requiredDataKeys: ['items']
  },
  chart: {
    type: 'chart',
    label: '图表',
    description: '趋势 / 条形 / 环形 / 组合图，数据与报表同源。',
    requiredDataKeys: ['chartType']
  },
  dataTable: {
    type: 'dataTable',
    label: '数据表格',
    description: '受控列与行的表格，支持行内下钻与空态提示。',
    requiredDataKeys: ['columns', 'rows']
  },
  alertList: {
    type: 'alertList',
    label: '预警清单',
    description: '阈值/超预算预警条目，含级别与处理状态。',
    requiredDataKeys: ['items']
  },
  nextActions: {
    type: 'nextActions',
    label: '下一步建议',
    description: '可点击的后续任务或传统页入口。',
    requiredDataKeys: ['items']
  },
  draftDocument: {
    type: 'draftDocument',
    label: '文档草稿',
    description: '结构化草稿（章节 + 要点），支持导出文本。',
    requiredDataKeys: ['sections']
  },
  approvalCard: {
    type: 'approvalCard',
    label: '写操作审批卡',
    description: '写提案预览：能力/参数/风险/幂等键/审批入口，确认前零写入。',
    requiredDataKeys: [
      'capabilityId',
      'actionLabel',
      'paramsPreview',
      'riskLevel',
      'approvalRoute',
      'idempotencyKey',
      'state'
    ]
  },
  notice: {
    type: 'notice',
    label: '提示',
    description: '系统提示、降级与兜底说明。',
    requiredDataKeys: ['level', 'text']
  }
};

export function isExpenseBlockType(type: unknown): type is ExpenseBlockType {
  return typeof type === 'string' && (EXPENSE_BLOCK_TYPES as readonly string[]).includes(type);
}

export function listExpenseBlockTypes(): ExpenseBlockMeta[] {
  return EXPENSE_BLOCK_TYPES.map(type => EXPENSE_BLOCK_META[type]);
}

export interface BlockContractViolation {
  blockId: string;
  errors: string[];
}

/** 校验单块是否满足受控块协议（id/type/version/dataReady/sourceRefs/data 必须齐全）。 */
export function validateExpenseBlock(block: unknown): string[] {
  if (!block || typeof block !== 'object') return ['块必须为对象'];
  const candidate = block as Partial<ExpenseBlock> & { type?: unknown };
  const errors: string[] = [];
  if (typeof candidate.id !== 'string' || !candidate.id.trim()) errors.push('缺少 id');
  if (!isExpenseBlockType(candidate.type)) {
    errors.push(`未知块类型：${String(candidate.type)}`);
    return errors;
  }
  if (candidate.version !== '1') errors.push('version 必须为 "1"');
  if (typeof candidate.dataReady !== 'boolean') errors.push('缺少 dataReady');
  if (!Array.isArray(candidate.sourceRefs)) errors.push('缺少 sourceRefs 数组');
  if (!candidate.data || typeof candidate.data !== 'object' || Array.isArray(candidate.data))
    errors.push('缺少 data 对象');
  const meta = EXPENSE_BLOCK_META[candidate.type];
  if (candidate.data && typeof candidate.data === 'object' && !Array.isArray(candidate.data)) {
    for (const key of meta.requiredDataKeys) {
      if (!(key in (candidate.data as Record<string, unknown>))) errors.push(`data 缺少字段 ${key}`);
    }
  }
  return errors;
}

/** 批量校验：返回违规块清单，空数组代表全部合规。 */
export function validateExpenseBlocks(blocks: unknown[]): BlockContractViolation[] {
  const violations: BlockContractViolation[] = [];
  blocks.forEach((block, index) => {
    const errors = validateExpenseBlock(block);
    if (!errors.length) return;
    const id =
      block && typeof block === 'object' && typeof (block as UnknownExpenseBlock).id === 'string'
        ? String((block as UnknownExpenseBlock).id)
        : `#${index}`;
    violations.push({ blockId: id, errors });
  });
  return violations;
}
