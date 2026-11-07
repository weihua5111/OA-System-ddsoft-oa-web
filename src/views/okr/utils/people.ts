/**
 * OKR 目标「参与人 / 抄送人」名单的序列化与解析。
 *
 * 20261107-chenweihua：后端把这两份名单存为目标表的文本列
 * （participant_json / cc_json），形态与 attach_json 一致：
 * `[{"id":"1900000000000000101","name":"张三"}]`。
 *
 * 🔴 id 全程按字符串承载：雪花 id 超出 JS 安全整数范围，
 * 一旦 Number(id) 走一遍就会丢精度，后端拿到的就是另一个人。
 *
 * 解析失败返回空数组而不是抛异常：名单是展示性字段，
 * 一行历史脏数据不该让整个详情页白屏。
 */

export interface OkrPerson {
  id: string;
  name: string;
}

/** 解析名单 JSON；null / 空串 / 非数组 / 非法 JSON 一律得到空数组 */
export function parsePeople(json: string | null | undefined): OkrPerson[] {
  if (!json) return [];
  try {
    const raw: unknown = JSON.parse(json);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map(item => ({
        id: item.id === null || item.id === undefined ? '' : String(item.id),
        name: typeof item.name === 'string' ? item.name : ''
      }))
      .filter(item => item.id !== '');
  } catch {
    return [];
  }
}

/** 序列化名单；空名单得到 "[]"，后端据此显式清空 */
export function serializePeople(list: OkrPerson[]): string {
  return JSON.stringify(list.map(item => ({ id: String(item.id), name: item.name })));
}

/** 名单展示文本：顿号连接姓名 */
export function peopleNames(list: OkrPerson[]): string {
  return list.map(item => item.name || item.id).join('、');
}
