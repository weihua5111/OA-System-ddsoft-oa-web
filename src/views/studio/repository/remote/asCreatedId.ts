/**
 * 从「新建」接口解包出雪花 ID。
 * 兼容：纯字符串/数字、实体 `{id}`、以及 data=null 时 transform 退回的整包 R
 * （后端误用 R.ok(String) 时 ID 落在 msg）。绝不能 String(object)→[object Object]。
 * 20260922-chenweihua
 */
export function asCreatedId(raw: unknown): string {
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (text && text !== '[object Object]') return text;
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw);
  if (raw && typeof raw === 'object') {
    const bag = raw as Record<string, unknown>;
    if ('data' in bag || 'code' in bag) {
      try {
        return asCreatedId(bag.data);
      } catch {
        if (typeof bag.msg === 'string' && /^\d{1,20}$/.test(bag.msg.trim())) return bag.msg.trim();
      }
    }
    if ('id' in bag) return asCreatedId(bag.id);
  }
  throw new Error('新建接口未返回有效 ID');
}

/** 路径参数 ID：拒绝对象与占位串。20260922-chenweihua */
export function asPathId(raw: unknown, label: string): string {
  try {
    return asCreatedId(raw);
  } catch {
    throw new Error(`${label} ID 无效`);
  }
}
