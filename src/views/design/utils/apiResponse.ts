/**
 * 20260322-修复：request 拦截器在成功时返回的是 Axios 的 response.data（业务体），
 * 结构为 { code, data, success, message }。业务数据在 res.data，不要用 res.data.success。
 *
 * 20260811-陈伟华-修复：禁止"HTTP 200 空 body"被算成成功。
 * 真实成功必须满足：res 是带 code/success 字段的 R.ok() 业务对象。
 * - success === true / 'true'      → 成功
 * - code === 200 / '200' / 0 / '0' → 成功
 * - 其他（包括 undefined、null、空对象）→ 失败
 */
export function isBizSuccess(res: any): boolean {
  if (!res || typeof res !== 'object') return false;
  if (res.success === true || res.success === 'true') return true;
  // 20260327-修复：与 request.ts 拦截器一致：code 可能为数字或字符串（网关/序列化机）
  const c = res.code;
  if (c === 200 || c === '200' || c === '0' || c === 0) return true;
  return false;
}

export function bizErrorMessage(res: any, fallback = '未知错误'): string {
  if (!res || typeof res !== 'object') return fallback;
  return (res.message || res.msg || fallback) as string;
}
