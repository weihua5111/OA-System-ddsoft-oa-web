// 20261229-chenweihua：费控适配层统一错误类型。
// 错误码与《跨模块联动接入规范》一致（EXP_*），页面与 AI 能力都按 code/message 展示，不吞错。
export class ExpenseDataError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ExpenseDataError';
    this.code = code;
  }
}

export function isExpenseDataError(error: unknown): error is ExpenseDataError {
  return error instanceof ExpenseDataError;
}

export function errorMessageOf(error: unknown, fallback = '操作失败，请稍后重试'): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  return fallback;
}

export function errorCodeOf(error: unknown, fallback = 'EXP_UNKNOWN_ERROR'): string {
  if (error instanceof ExpenseDataError) return error.code;
  const maybe = error as { code?: unknown } | null;
  return typeof maybe?.code === 'string' && maybe.code ? maybe.code : fallback;
}
