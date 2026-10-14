/**
 * 20261014-chenweihua: JSONB 单元格的读 / 显 / 校验（F3.4 前端侧）
 *
 * <p>🔴 抽成纯函数模块（不依赖 Vue）的理由同 {@link ./sqlAnalyzer}：
 * 「这一格是不是 JSON」「用户填的是不是合法 JSON」「展示时会不会被截断」
 * 是<b>数据正确性</b>的边界，必须能被单测钉死。</p>
 *
 * <p>本模块补的是清单 F3.4 里<b>前端侧一直为零</b>的部分 ——
 * 后端 {@code RowSqlBuilder} 早已处理 jsonb 写入，但前端
 * {@code src/views/_business/database/} 下 {@code jsonb} 的匹配数为 0，
 * 于是存在一个具体后果：动态表单物理表「大量字段是 JSONB」，
 * 而这些列在数据页既没有格式化展示、也没有合法性校验，
 * 只读态还会被 {@code slice(0, 200)} 截断 ——
 * 截断正是 F3.4 明令禁止的（旧映射表踩过的坑：截断了看不出数据已经坏了）。</p>
 *
 * <p>依赖：无（纯函数）。被依赖：{@code components/EditableDataTable.vue}。</p>
 */

/** PG 的 json/jsonb 与 MySQL 的 json —— 大小写不敏感（PG 的 format_type 输出固定小写，但不同驱动/版本有差异） */
const JSON_TYPES = new Set(['jsonb', 'json']);

/**
 * 该列是否为 JSON 类型
 *
 * @param type 后端返回的列类型（PG 如 {@code jsonb} / {@code json}；MySQL 为 {@code json}）
 */
export function isJsonColumn(type?: string | null): boolean {
  if (!type) return false;
  return JSON_TYPES.has(type.trim().toLowerCase());
}

/**
 * 把单元格原始值取成「JSON 文本」
 *
 * <p>🔴 后端读侧目前没有做 {@code PGobject} 归一化（清单第十四轮已记录、未改），
 * 驱动把 jsonb 读成 {@code PGobject}，Jackson 再按 bean 属性把它序列化成
 * {@code {null,type,value}} 这样的<b>包裹对象</b>。所以这里必须能同时吃下三种形态：</p>
 * <ul>
 *   <li>{@code "{\"k\":1}"} —— 已经是 JSON 文本（后端归一化后的形态）</li>
 *   <li>{@code {null:false, type:"jsonb", value:"{\"k\":1}"}} —— PGobject 包裹对象（当前形态）</li>
 *   <li>真对象 / 数组 —— 由别处解析过</li>
 * </ul>
 *
 * <p>🔴 解包<b>只在确认这一列是 JSON 类型时</b>才做。不加这个前提，
 * 业务数据里一个恰好含 {@code type} / {@code value} 字段的普通对象会被误拆成它的 value。</p>
 *
 * @param value 单元格原始值
 * @param type 列类型（决定是否解包 PGobject 包裹）
 * @returns JSON 文本；原始值为 NULL 时返回 null
 */
export function jsonbToText(value: unknown, type?: string | null): string | null {
  if (value === null || value === undefined) return null;

  if (isJsonColumn(type) && typeof value === 'object' && !Array.isArray(value)) {
    const wrapped = value as { type?: unknown; value?: unknown };
    if (typeof wrapped.value === 'string') return wrapped.value;
    return JSON.stringify(value);
  }
  if (typeof value === 'string') return value;
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/**
 * 格式化（缩进 2 空格）便于阅读
 *
 * <p>🔴 解析失败时<b>原样返回、不抛异常也不静默改内容</b>：
 * 「这格是不是合法 JSON」由 {@link validateJsonText} 单独判定并向用户报错，
 * 若在格式化这一步偷偷吞掉，用户会以为自己输入的内容被系统改过。</p>
 *
 * @param text JSON 文本
 */
export function formatJsonText(text: string): string {
  if (!text) return text;
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

/**
 * 校验 JSON 合法性
 *
 * <p>🔴 空串 / NULL 视为合法：清空一格是「置空」的正常意图，
 * 与「填了但填错」是两回事，不该用同一条错误提示拦下来。</p>
 *
 * @param text 待校验文本
 * @returns ok=false 时 reason 可直接展示给用户
 */
export function validateJsonText(text: string | null): { ok: true } | { ok: false; reason: string } {
  if (text === null || text === undefined || text.trim() === '') return { ok: true };
  try {
    JSON.parse(text);
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: `不是合法的 JSON：${e instanceof Error ? e.message : String(e)}` };
  }
}

/**
 * JSON 列输入框的字符串转回待写入的值
 *
 * <p>🔴 与 {@code fromInputValue} 对其它类型的处理不同：JSON 列清空一律写成 {@code null}，
 * 而不是空串 —— 空串不是合法 JSON，写进 jsonb 列只会在后端换来一句
 * 「invalid input syntax for type json」，而用户看到的是「我明明清空了却报错」。</p>
 *
 * @param text 输入框内容
 * @returns 校验失败返回 null 且 ok=false（调用方<b>不得</b>登记这次修改）
 */
export function parseJsonCell(text: string | null): { ok: true; value: unknown } | { ok: false; reason: string } {
  const checked = validateJsonText(text);
  if (!checked.ok) return checked;
  if (text === null || text.trim() === '') return { ok: true, value: null };
  return { ok: true, value: JSON.parse(text) };
}
