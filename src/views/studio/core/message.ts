/**
 * 20260916-chenweihua
 * 把未知抛出值收敛成一行可展示的文案。
 *
 * 依赖：无
 * 被依赖：index.vue（列表页）、composables/useDocumentSession.ts
 * 约束：请求层的失败可能是 Error、字符串或任意对象，直接渲染会得到 "[object Object]"，
 *       所以凡是「要把失败展示给用户」的地方都必须先过这里，不允许各处自己 instanceof 判断。
 */

export function toMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  return fallback;
}

/**
 * 识别后端乐观锁冲突（HTTP 体 code=409 或文案含「其他会话」）。
 * 事件/变量与页面共用。20260923-chenweihua（审计 B6）
 */
export function isStudioRevisionConflict(error: unknown): boolean {
  if (error == null) return false;
  if (typeof error === 'object') {
    const rec = error as Record<string, unknown>;
    if (String(rec.code) === '409') return true;
    const data = rec.data;
    if (data && typeof data === 'object' && String((data as Record<string, unknown>).code) === '409') {
      return true;
    }
    const response = rec.response;
    if (response && typeof response === 'object') {
      const body = (response as Record<string, unknown>).data;
      if (body && typeof body === 'object' && String((body as Record<string, unknown>).code) === '409') {
        return true;
      }
    }
    const msg = typeof rec.message === 'string' ? rec.message : typeof rec.msg === 'string' ? rec.msg : '';
    if (msg.includes('其他会话') || msg.includes('刷新后重试')) return true;
  }
  if (typeof error === 'string' && (error.includes('其他会话') || error.includes('刷新后重试'))) {
    return true;
  }
  return false;
}
