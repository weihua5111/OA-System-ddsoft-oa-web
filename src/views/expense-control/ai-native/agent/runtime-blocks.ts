// 20261229-chenweihua：Agent 运行时提示块构造（只输出白名单 notice 块，不承载业务规则）。
import type { ExpenseBlock } from '../blocks/types';
import type { ExpenseObjectRef } from '../semantic/objects';
import { EXPENSE_ROUTES, isSafeExpenseRoute } from '../semantic/links';

export function makeRuntimeNotice(input: {
  id: string;
  text: string;
  level: 'info' | 'warn' | 'error' | 'success';
  fallbackRoute?: string;
  sourceRefs?: ExpenseObjectRef[];
}): ExpenseBlock {
  const text = (input.text || '').replace(/<[^>]*>/g, '').slice(0, 400) || '暂无提示';
  const fallbackRoute =
    input.fallbackRoute && isSafeExpenseRoute(input.fallbackRoute) ? input.fallbackRoute : EXPENSE_ROUTES.dashboard;
  return {
    id: input.id,
    type: 'notice',
    version: '1',
    title: '提示',
    dataReady: input.level !== 'error',
    notice: text,
    sourceRefs: input.sourceRefs ?? [],
    fallbackRoute,
    data: { level: input.level, text }
  };
}
