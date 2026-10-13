/**
 * 20261013-chenweihua: 数据库管理模块 —— 契约归一层
 *
 * <p>🔴 为什么必须有这一层：后端 `JacksonConfig` 全局注册了
 * `NumberAsStringSerializer`（见 `flowengine-common-json`），把
 * `Long`/`Integer`/`BigDecimal` 一律序列化成<b>带引号的字符串</b>。
 * 于是后端返回的 {@code total: 50000} 在前端实际是 {@code "50000"}。</p>
 *
 * <p>TypeScript 的 {@code number} 声明<b>不产生任何运行时转换</b>，
 * 后果是：</p>
 * <ul>
 *   <li>{@code d.total > 0} —— 侥幸能比（JS 会隐式转数字）</li>
 *   <li>{@code page.value + 1} —— 得到 {@code "01"} 这种字符串拼接炸弹</li>
 *   <li>{@code total - 1} —— 得到 {@code "4999"}，页码算错</li>
 * </ul>
 *
 * <p>归一必须且只能发生在 <b>API 边界</b>（{@code database.ts}），
 * 组件/composable 拿到的必须永远是 {@code number | null}。</p>
 *
 * <p>🔴 归一规则：<b>非数字一律返回 {@code null}</b>，不返回 {@code NaN} 也不返回 {@code 0}。
 * 因为 {@code NaN} 参与运算会静默污染整个结果（{@code NaN + 1 === NaN}），
 * 而 {@code 0} 会把「后端没给这个字段」伪装成「总数是 0」——
 * 后者会让分页器显示「共 0 条」，比报错更难排查。</p>
 *
 * @author chenweihua
 * @date 2026-10-13
 */

/** 允许被归一的原始值类型：后端可能给字符串、也可能给真数字 */
type RawNumeric = string | number | null | undefined;

/**
 * 把后端契约里的数字字段归一为 {@code number | null}
 *
 * @param raw 后端原始值（可能是 {@code "50000"} / {@code 50000} / {@code null}）
 * @returns 归一后的数字；非数字（含 {@code ""}、{@code "abc"}、{@code null}）一律返回 {@code null}
 *
 * @example
 * toNumberOrNull("50000") // => 50000
 * toNumberOrNull("")      // => null  （空串不是 0）
 * toNumberOrNull("-1")    // => -1   （-1 是后端约定的「未知总数」，必须保留）
 */
export function toNumberOrNull(raw: RawNumeric): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;

  const trimmed = raw.trim();
  // 空串显式挡掉：Number('') === 0，会把「没这个字段」伪装成「0 行」
  if (trimmed === '') return null;

  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

/**
 * 归一为非负整数，非法/缺失时回落到 {@code fallback}
 *
 * <p>用于 {@code pageNum} / {@code pageSize} 这类<b>必须有值</b>的字段。
 * 与 {@link toNumberOrNull} 的区别：这里不能返回 {@code null}，
 * 因为 {@code pageSize=null} 拼进请求体是 {@code null} 而不是数字。</p>
 *
 * @param raw 后端原始值或前端本地值
 * @param fallback 非法时使用的兜底值
 * @param min 下限（含）
 */
export function toPositiveInt(raw: RawNumeric, fallback: number, min = 1): number {
  const n = toNumberOrNull(raw);
  if (n === null) return fallback;
  const i = Math.floor(n);
  return i < min ? fallback : i;
}

/**
 * 归一布尔值
 *
 * <p>🔴 后端 Jackson 会把 {@code Boolean} 保持为真正的 {@code true/false}
 * （只有数字被转字符串），所以这里不能用 {@code !!raw}——
 * 那会让字符串 {@code "false"} 变成 {@code true}。</p>
 *
 * @param raw 后端原始值
 * @param fallback 为 null/undefined 时的兜底
 */
export function toBooleanOr(raw: unknown, fallback = false): boolean {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw !== 0;
  if (typeof raw === 'string') {
    const s = raw.trim().toLowerCase();
    if (s === 'true' || s === '1' || s === 'yes') return true;
    if (s === 'false' || s === '0' || s === 'no' || s === '') return false;
    return fallback;
  }
  return fallback;
}

/**
 * 把可能是字符串的数字数组归一为 {@code number[]}
 *
 * <p>用于 {@code affectedRows}、{@code resultRows} 这类逐行数字字段。</p>
 */
export function toNumberArray(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(toNumberOrNull).filter((n): n is number => n !== null);
}

/**
 * 保证是数组
 *
 * <p>用于 {@code rows} / {@code columns}：后端异常时可能返回 {@code null}，
 * 直接 {@code .map()} 会抛 {@code TypeError}，而这种崩溃发生在渲染期，
 * 栈信息完全指不回真实原因。</p>
 */
export function toArray<T>(raw: unknown): T[] {
  return Array.isArray(raw) ? (raw as T[]) : [];
}

/**
 * 🔴 从「形状不一」的载荷里取出列表
 *
 * <p>{@link request} 的 transform 已剥掉一层 {@code R.data}，但后端各接口的
 * <b>载荷本身</b>仍不统一：有的直接是裸数组，有的裹成 {@code {rows}} /
 * {@code {list}} / {@code {records}} / {@code {data}}。这里挨个试。</p>
 *
 * <p><b>调用前必须已经剥掉 flat 包装</b>（{@code const { data } = await fetchXxx()}），
 * 别把 {@code {data, error, response}} 整个丢进来：那种情况下 {@code data} 分支
 * 有时能歪打正着，有时取不到，表现为「接口 200、后端数据正确、页面空白且零报错」。</p>
 *
 * @param raw 已剥掉 flat 包装的载荷
 * @returns 列表；识别不出形状时返回空数组（绝不返回 {@code null}）
 */
export function pickList<T = unknown>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  const obj = raw as Record<string, unknown> | null | undefined;
  for (const key of ['list', 'rows', 'data', 'records'] as const) {
    const v = obj?.[key];
    if (Array.isArray(v)) return v as T[];
  }
  return [];
}
