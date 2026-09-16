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
