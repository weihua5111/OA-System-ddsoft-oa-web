/**
 * 20261013-chenweihua: SQL 语句分类与危险度判定（FE4.4 交互层的安全底座）
 *
 * <p>🔴 这不是「顺手加的校验」，而是「先预览 SQL 再执行」交互能成立的前提：
 * 只有能可靠地说出「这条语句属于哪一类、会不会改数据、影响多少行」，
 * 前端才敢决定要不要弹二次确认。</p>
 *
 * <p>刻意写成<b>纯函数、无 Vue 依赖</b>，因为这段判定是安全边界，
 * 必须能被单测逐条钉死；一旦它被塞进组件里，改一次模板就可能顺手改坏判定逻辑，
 * 而这种回归没有任何报错。</p>
 *
 * @author chenweihua
 * @date 2026-10-13
 */

/**
 * SQL 标识符白名单
 *
 * <p>只放行字母、数字、下划线、美元符，且必须以字母或下划线开头。
 * 这些值会被拼进 SQL 交给后端执行，一旦含空格、分号或注释符就能改变语句结构。</p>
 */
export const SAFE_IDENTIFIER_RE = /^[A-Za-z_][A-Za-z0-9_$]*$/;

/** 语句类别 */
export type SqlKind =
  /** SELECT / WITH ... SELECT / EXPLAIN —— 只读 */
  | 'select'
  /** INSERT / UPDATE / DELETE —— 改数据 */
  | 'dml'
  /** CREATE / ALTER / DROP / TRUNCATE / RENAME / COMMENT —— 改结构 */
  | 'ddl'
  /** GRANT / REVOKE —— 改权限 */
  | 'dcl'
  /** COMMIT / ROLLBACK / BEGIN / SET —— 事务与会话控制 */
  | 'tcl'
  /** 其它无法判定 */
  | 'other';

/** 危险等级 —— 决定 UI 用什么颜色、要不要二次确认 */
export type SqlDangerLevel = 'safe' | 'caution' | 'danger';

/** 分类结果 */
export interface SqlAnalysis {
  kind: SqlKind;
  dangerLevel: SqlDangerLevel;
  /** 中文描述，直接给 UI 用 */
  label: string;
  /** 该语句是否需要用户二次确认 */
  requiresConfirm: boolean;
  /** 判定依据的说明，便于在预览框里解释「为什么判成危险」 */
  reason: string;
  /** 语句里识别到的库表名（尽力而为，可能不完整） */
  referencedTables: string[];
  /** 疑似无 WHERE 条件的全表操作，如 `DELETE FROM t` / `TRUNCATE t` */
  unboundedOps: string[];
}

/** 语句类别 → 中文名 */
const KIND_LABEL: Record<SqlKind, string> = {
  select: '查询',
  dml: '数据操作',
  ddl: '结构变更',
  dcl: '权限变更',
  tcl: '事务控制',
  other: '未识别'
};

/**
 * 🔴 剥掉注释与字符串字面量后再判类型
 *
 * <p>为什么必须剥：判别用的首关键字一旦能出现在注释或字符串里就会被绕过 ——
 * 比如 `-- SELECT 1`（整行注释）和 `SELECT '-- DROP TABLE x'`。
 * 前者会被误判成查询，后者会把关键字分析污染成 DROP。</p>
 *
 * <p>注意这里<b>没有</b>试图做完整的 SQL 解析（本仓已装 JSqlParser，
 * 但那是后端的事）；前端只需要「第一条真实语句是哪种类型」，
 * 过度解析反而会因方言差异误判。</p>
 *
 * @param sql 原始 SQL
 * @returns 剥离注释与字符串后的骨架（大写）
 */
/**
 * 行注释的结束下标（不含换行符本身）
 *
 * <p>抽出来是为了让 {@link stripSqlNoise} 的圈复杂度降下来 ——
 * 一个函数里塞 5 种引号/注释的 while 循环会直接顶破 eslint 的 complexity 上限。</p>
 */
function endOfLineComment(sql: string, from: number): number {
  let i = from;
  while (i < sql.length && sql[i] !== '\n') i += 1;
  return i;
}

/** 块注释 `/* ... *\/` 的结束下标（指向 `*` 之后） */
function endOfBlockComment(sql: string, from: number): number {
  let i = from + 2;
  while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) i += 1;
  return Math.min(i + 2, sql.length);
}

/** PG 美元引用 `$$ ... $$` 的结束下标 */
function endOfDollarQuote(sql: string, from: number): number {
  let i = from + 2;
  while (i < sql.length && !(sql[i] === '$' && sql[i + 1] === '$')) i += 1;
  return Math.min(i + 2, sql.length);
}

/**
 * 单引号字符串的结束下标（指向收尾引号之后）
 *
 * <p>`''` 是 SQL 里的转义写法，必须成对跳过 —— 否则
 * `SELECT 'it''s -- x'` 会把后面的 `-- x` 误当成注释起点。</p>
 */
function endOfSingleQuote(sql: string, from: number): number {
  let i = from + 1;
  while (i < sql.length) {
    if (sql[i] === "'" && sql[i + 1] === "'") {
      i += 2;
    } else if (sql[i] === "'") {
      return i + 1;
    } else {
      i += 1;
    }
  }
  return i;
}

/** 双引号标识符的结束下标 */
function endOfDoubleQuote(sql: string, from: number): number {
  let i = from + 1;
  while (i < sql.length && sql[i] !== '"') i += 1;
  return Math.min(i + 1, sql.length);
}

/** 判定当前位置是否是某种「要整段跳过」的开头 */
type SkipKind = 'line-comment' | 'block-comment' | 'dollar' | 'single' | 'double' | null;

function skipKindAt(sql: string, i: number): SkipKind {
  const ch = sql[i];
  const next = sql[i + 1];
  if ((ch === '-' && next === '-') || ch === '#') return 'line-comment';
  if (ch === '/' && next === '*') return 'block-comment';
  if (ch === '$' && next === '$') return 'dollar';
  if (ch === "'") return 'single';
  if (ch === '"') return 'double';
  return null;
}

/** 每种 skip 的结束下标 */
function skipEnd(sql: string, kind: SkipKind, from: number): number {
  switch (kind) {
    case 'line-comment':
      return endOfLineComment(sql, from);
    case 'block-comment':
      return endOfBlockComment(sql, from);
    case 'dollar':
      return endOfDollarQuote(sql, from);
    case 'single':
      return endOfSingleQuote(sql, from);
    case 'double':
      return endOfDoubleQuote(sql, from);
    default:
      return from;
  }
}

/**
 * 剥离注释与字符串字面量，只留下可用来判类型的 SQL 骨架
 *
 * @param sql 原始 SQL
 * @returns 剥离后的骨架（保留大小写，调用方按需 toUpperCase）
 */
export function stripSqlNoise(sql: string): string {
  let out = '';
  let i = 0;

  while (i < sql.length) {
    const kind = skipKindAt(sql, i);

    if (!kind) {
      out += sql[i];
      i += 1;
    } else if (kind === 'double') {
      // 双引号标识符：PG 里表名常带引号，内容不能当关键字来源
      out += ' ';
      i = skipEnd(sql, kind, i);
    } else {
      i = skipEnd(sql, kind, i);
    }
  }

  return out;
}

/** 取第一条真实语句（去掉末尾分号后的空片段） */
export function firstStatement(sql: string): string {
  const skeleton = stripSqlNoise(sql).trim();
  const parts = skeleton
    .split(';')
    .map(s => s.trim())
    .filter(Boolean);
  return parts[0] ?? '';
}

/** 把一条（已剥噪的）语句归类 */
function classifyStatement(stmt: string): SqlKind {
  const upper = stmt.toUpperCase();

  // DDL 必须排在 DML 之前判定：
  // 「ALTER」与「ALTER TABLE」前缀相同，但两者都归 DDL，无歧义；
  // 而 DML 的 INSERT/UPDATE/DELETE 首关键字不会与 DDL 撞车。
  if (/^(CREATE|ALTER|DROP|TRUNCATE|RENAME|COMMENT\s+ON)\b/.test(upper)) return 'ddl';
  if (/^(GRANT|REVOKE)\b/.test(upper)) return 'dcl';
  if (/^(INSERT|UPDATE|DELETE|MERGE|COPY)\b/.test(upper)) return 'dml';
  if (/^(SELECT|WITH|EXPLAIN|SHOW|DESCRIBE|\(|VALUES|TABLE)\b/.test(upper)) return 'select';
  if (/^(BEGIN|COMMIT|ROLLBACK|SAVEPOINT|RELEASE|SET|RESET|BEGIN)\b/.test(upper)) return 'tcl';

  return 'other';
}

/** 从已剥噪的骨架里尽力提取被引用的表名 */
function extractTables(stmt: string): string[] {
  const tables = new Set<string>();
  const patterns = [
    /\bFROM\s+([A-Za-z_][\w$]*)/gi,
    /\bJOIN\s+([A-Za-z_][\w$]*)/gi,
    /\bINTO\s+([A-Za-z_][\w$]*)/gi,
    /\bUPDATE\s+([A-Za-z_][\w$]*)/gi,
    /\bTRUNCATE\s+(?:TABLE\s+)?([A-Za-z_][\w$]*)/gi,
    /\bALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?([A-Za-z_][\w$]*)/gi,
    /\bDROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?([A-Za-z_][\w$]*)/gi
  ];
  for (const re of patterns) {
    let m = re.exec(stmt);
    while (m) {
      tables.add(m[1]);
      m = re.exec(stmt);
    }
  }
  return [...tables];
}

/** 找出「无 WHERE 约束」的全表危险操作 */
function findUnboundedOps(stmt: string): string[] {
  const upper = stmt.toUpperCase();
  const ops: string[] = [];

  const hasWhere = /\bWHERE\b/.test(upper);
  const hasLimit = /\bLIMIT\b/.test(upper);

  // DELETE FROM t 没有 WHERE ⇒ 删全表
  if (/\bDELETE\s+FROM\b/.test(upper) && !hasWhere && !hasLimit) {
    ops.push('DELETE 无 WHERE 条件，将清空整张表');
  }
  // UPDATE t 没有 WHERE ⇒ 全表更新
  if (/^\s*UPDATE\b/.test(upper) && !hasWhere) {
    ops.push('UPDATE 无 WHERE 条件，将改写整张表');
  }
  if (/\bTRUNCATE\b/.test(upper)) {
    ops.push('TRUNCATE 会清空整张表且不可回滚');
  }
  if (/\bDROP\s+(TABLE|SCHEMA|DATABASE)\b/.test(upper)) {
    ops.push('DROP 会删除对象且不可恢复');
  }
  if (/\bGRANT\b/.test(upper)) {
    ops.push('GRANT 会授予权限');
  }

  return ops;
}

/**
 * 分析一段 SQL，给出类别与危险等级
 *
 * <p>🔴 判定原则是<b>保守</b>：识别不出类型一律按 {@code 'other' + 'danger'} 处理并要求确认。
 * 把未知语句误判成安全，代价是让用户在没意识到的情况下执行了 DDL。</p>
 *
 * @param sql 用户输入的原始 SQL（可多语句）
 */
export function analyzeSql(sql: string): SqlAnalysis {
  const trimmed = (sql || '').trim();
  if (!trimmed) {
    return {
      kind: 'other',
      dangerLevel: 'safe',
      label: '空语句',
      requiresConfirm: false,
      reason: '尚未输入 SQL',
      referencedTables: [],
      unboundedOps: []
    };
  }

  const stmt = firstStatement(trimmed);
  const kind = classifyStatement(stmt);
  const referencedTables = extractTables(stmt);
  const unboundedOps = findUnboundedOps(stmt);

  // 多语句本身就是风险：用户可能只注意到第一条
  const multiStatement =
    stripSqlNoise(trimmed)
      .split(';')
      .map(s => s.trim())
      .filter(Boolean).length > 1;

  let dangerLevel: SqlDangerLevel;
  let reason: string;

  if (kind === 'select') {
    dangerLevel = 'safe';
    reason = '只读语句，不修改数据';
  } else if (kind === 'dml') {
    dangerLevel = 'caution';
    reason = '会修改数据，建议确认条件无误后再执行';
  } else if (kind === 'ddl') {
    dangerLevel = 'danger';
    reason = '会修改数据库结构，通常不可回滚';
  } else if (kind === 'dcl') {
    dangerLevel = 'danger';
    reason = '会修改权限授予';
  } else if (kind === 'tcl') {
    dangerLevel = 'caution';
    reason = '会改变事务状态或会话变量';
  } else {
    // 🔴 识别不出来 = 高风险，不是安全
    dangerLevel = 'danger';
    reason = '无法识别语句类型，已按高风险处理';
  }

  if (unboundedOps.length) {
    dangerLevel = 'danger';
    reason = `${reason}；${unboundedOps[0]}`;
  }

  const requiresConfirm = dangerLevel !== 'safe' || multiStatement;

  return {
    kind,
    dangerLevel,
    label: KIND_LABEL[kind],
    requiresConfirm,
    reason: multiStatement ? `${reason}；且包含多条语句，将按顺序全部执行` : reason,
    referencedTables,
    unboundedOps
  };
}

/**
 * 🔴 生成带参数占位符的 UPDATE 语句预览（FE4.4）
 *
 * <p>刻意用 {@code $1} 占位符而不是把值内联进 SQL：</p>
 * <ul>
 *   <li>内联值需要处理引号转义，做错就是 SQL 注入</li>
 *   <li>预览里直接看到用户输入的原值，反而更符合「让人确认自己改了什么」的直觉</li>
 * </ul>
 *
 * @param tableName 表名（会做标识符白名单校验）
 * @param setColumns 被修改的列名
 * @param whereColumns WHERE 条件的列名
 */
export function buildUpdatePreview(tableName: string, setColumns: string[], whereColumns: string[]): string {
  if (!SAFE_IDENTIFIER_RE.test(tableName)) {
    throw new Error(`非法的表名：${tableName}`);
  }
  if (!setColumns.length) throw new Error('没有需要更新的列');
  if (!whereColumns.length) {
    // 🔴 无 WHERE 的 UPDATE 等于全表改写，必须在 SQL 文本里就写出来，
    //    而不是让调用方自己记得检查 —— 让危险语句自己长得危险。
    throw new Error('缺少 WHERE 条件，拒绝生成无约束的 UPDATE 语句');
  }

  const cols = [...new Set([...setColumns, ...whereColumns])];
  for (const c of cols) {
    if (!SAFE_IDENTIFIER_RE.test(c)) throw new Error(`非法的列名：${c}`);
  }

  const setPart = setColumns.map((c, i) => `"${c}" = $${i + 1}`).join(', ');
  const wherePart = whereColumns.map((c, i) => `"${c}" = $${setColumns.length + i + 1}`).join(' AND ');

  return `UPDATE "${tableName}" SET ${setPart} WHERE ${wherePart}`;
}

/** 生成 INSERT 语句预览 */
export function buildInsertPreview(tableName: string, columns: string[], values: unknown[]): string {
  if (!SAFE_IDENTIFIER_RE.test(tableName)) throw new Error(`非法的表名：${tableName}`);
  if (!columns.length) throw new Error('没有需要插入的列');
  if (columns.length !== values.length) {
    throw new Error(`列数(${columns.length})与值数(${values.length})不一致`);
  }
  for (const c of columns) {
    if (!SAFE_IDENTIFIER_RE.test(c)) throw new Error(`非法的列名：${c}`);
  }
  /** 只为需要绑定的值递增的占位符序号 */
  let bindIndex = 0;

  const colPart = columns.map(c => `"${c}"`).join(', ');

  // 🔴 占位符编号必须只对**真正要绑定的参数**递增。
  // 早先这里用 values 的下标 i 编号，于是 `[null, 2]` 会生成 `VALUES (NULL, $2)` ——
  // $1 永远绑不上任何参数，执行时必然报「bind message supplies 1 parameters,
  // but prepared statement requires 2」。这类错只有真跑一次 SQL 才暴露。
  const valueParts: string[] = [];
  for (const v of values) {
    if (v === null || v === undefined) {
      valueParts.push('NULL');
    } else {
      bindIndex += 1;
      valueParts.push(`$${bindIndex}`);
    }
  }

  return `INSERT INTO "${tableName}" (${colPart}) VALUES (${valueParts.join(', ')})`;
}

/** 生成 DELETE 语句预览 */
export function buildDeletePreview(tableName: string, whereColumns: string[]): string {
  if (!SAFE_IDENTIFIER_RE.test(tableName)) throw new Error(`非法的表名：${tableName}`);
  if (!whereColumns.length) {
    throw new Error('缺少 WHERE 条件，拒绝生成无约束的 DELETE 语句');
  }
  for (const c of whereColumns) {
    if (!SAFE_IDENTIFIER_RE.test(c)) throw new Error(`非法的列名：${c}`);
  }
  const wherePart = whereColumns.map((c, i) => `"${c}" = $${i + 1}`).join(' AND ');
  return `DELETE FROM "${tableName}" WHERE ${wherePart}`;
}
