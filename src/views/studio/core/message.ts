/**
 * 20260916-chenweihua
 * 把未知抛出值收敛成一行可展示的文案。
 *
 * 依赖：无
 * 被依赖：index.vue（列表页）、composables/useDocumentSession.ts
 * 约束：请求层的失败可能是 Error、字符串或任意对象，直接渲染会得到 "[object Object]"，
 *       所以凡是「要把失败展示给用户」的地方都必须先过这里，不允许各处自己 instanceof 判断。
 *
 * 20261008-chenweihua：补「后端错误体是普通对象」这一档。
 *   请求层把失败包成 `{ code, msg, data }` 这类普通对象（不是 Error 实例）是常态，
 *   旧实现只认 Error/string，于是后端 500 的真实原因（如「字段 order_num 不存在」）
 *   被替换成兜底文案「保存失败，改动仍保留在内存中」—— 用户只看到"失败"，
 *   排查时无从下手。现在按 msg → message → data.msg → data.message 依次取。
 */
/**
 * 20261008-chenweihua：扩展后端错误字段提取。
 * 常见后端框架（Spring Boot / NestJS / Django 等）的错误体字段名不统一，
 * 依次扫描 msg / message / error / errorText / detail / description / reason，
 * 确保后台连通时用户能看到具体原因，而不是兜底文案。
 */
export function toMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  if (error && typeof error === 'object') {
    const rec = error as Record<string, unknown>;
    for (const key of ['msg', 'message', 'error', 'errorText', 'detail', 'description', 'reason'] as const) {
      const value = rec[key];
      if (typeof value === 'string' && value) return value;
    }
    const data = rec.data;
    if (data && typeof data === 'object') {
      const inner = data as Record<string, unknown>;
      for (const key of ['msg', 'message', 'error', 'errorText', 'detail', 'description', 'reason'] as const) {
        const value = inner[key];
        if (typeof value === 'string' && value) return value;
      }
    }
  }
  return fallback;
}

/**
 * 识别后端乐观锁冲突（HTTP 体 code=409 或文案含「其他会话」）。
 * 事件/变量与页面共用。20260923-chenweihua（审计 B6）
 *
 * 20261013-chenweihua：补`response.data.msg` 这一层。
 * 原实现读的是 `rec.message` / `rec.msg`，而保存失败时 `flatRequest` 会把业务错误
 * **re-throw 成裸错误**（刻意设计，见 request/index.ts），此时 msg 落在
 * `error.response.data.msg` 里 —— 顶层 msg 是空的。
 * 后果实测：判据对后端真实返回 `{code:500,msg:"该页面已被其他会话修改…"}`
 * 返回 false ⇒ 走不进冲突分支，文案退回笼统兜底，冲突自愈也永远不触发。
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
      if (body && typeof body === 'object') {
        if (String((body as Record<string, unknown>).code) === '409') return true;
        // 20261013-chenweihua：业务码是 500（R.fail 默认码），只能靠文案识别
        const bodyMsg = (body as Record<string, unknown>).msg;
        if (typeof bodyMsg === 'string' && isConflictText(bodyMsg)) return true;
      }
    }
    const msg = typeof rec.message === 'string' ? rec.message : typeof rec.msg === 'string' ? rec.msg : '';
    if (isConflictText(msg)) return true;
  }
  if (typeof error === 'string' && isConflictText(error)) {
    return true;
  }
  return false;
}

/**
 * 冲突文案特征。
 *
 * 「刷新后重试」是后端乐观锁失败的固定措辞；「其他会话」覆盖同义变体。
 * 两处都认，是因为后端不同分支可能只带其中之一。
 */
function isConflictText(text: string): boolean {
  return text.includes('其他会话') || text.includes('刷新后重试');
}
