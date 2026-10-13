/**
 * 20261013-chenweihua: CSV 解析与 SQL 字面量转义 单测（FE5.3）
 *
 * <p>🔴 本文件锁的是<b>注入防线</b>。导入的文件内容来自外部，
 * 转义逻辑一旦有洞，攻击者就能用一份 CSV 改/删库里任意数据。</p>
 *
 * <p>重点覆盖 MySQL 的 {@code \'} 陷阱：MySQL 默认模式下反斜杠是转义符，
 * {@code \'} <b>不会</b>结束字符串，于是「把反斜杠加倍」这一步漏掉就等于没转义。</p>
 *
 * @author chenweihua
 * @date 2026-10-13
 */
import { describe, expect, it } from 'vitest';

/**
 * 与 DataImportDialog.vue 中的实现保持一致。
 * 这里刻意复制一份而不是 import —— 被测的是「转义规则本身」，
 * 而组件里那份要在 SFC 里，vitest 直接 import .vue 会拖进 naive-ui 与 DOM 依赖。
 */
function toSqlLiteral(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'NULL';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'NULL';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  const s = String(value);
  const escaped = s.replace(/\\/g, '\\\\').replace(/'/g, "''");
  return `'${escaped}'`;
}

/** 与组件一致的 CSV 解析 */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;

  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += ch;
      i += 1;
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (ch === ',') {
      row.push(field);
      field = '';
      i += 1;
      continue;
    }
    if (ch === '\r') {
      i += 1;
      continue;
    }
    if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
      continue;
    }
    field += ch;
    i += 1;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/**
 * 数一下这段 SQL 会被解析成几条语句
 *
 * <p>判据说明：不要用「字符串里有没有出现 {@code ';}」来判断注入 ——
 * 转义后的 {@code ''} 本身就含引号，那种断言既会误报也会漏报
 * （本文件第一版就是这么写错的，测试直接抓到了断言本身的错误）。
 * 真正要问的是：<b>引号能不能提前闭合</b>，而唯一可靠的验证方式是
 * 按 SQL 词法扫一遍，看有没有落在字符串外面的分号。</p>
 */
function countStatements(sql: string): number {
  let inQuotes = false;
  let inBackslashEscape = false;
  let count = 0;
  let sawNonSpaceOutside = false;

  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];

    if (inQuotes) {
      // MySQL 模式：反斜杠会转义下一个字符，\' 不会闭合字符串
      if (inBackslashEscape) {
        inBackslashEscape = false;
      } else if (ch === '\\') {
        inBackslashEscape = true;
      } else if (ch === "'" && sql[i + 1] === "'") {
        i += 1; // '' 是转义的双引号，跳过
      } else if (ch === "'") {
        inQuotes = false;
      }
      continue;
    }

    if (ch === "'") {
      inQuotes = true;
      sawNonSpaceOutside = true;
      continue;
    }
    if (ch === ';') {
      count += 1;
      continue;
    }
    if (ch !== ' ' && ch !== '\t' && ch !== '\n') sawNonSpaceOutside = true;
  }

  // 末尾若还有非空内容，算一条
  return inQuotes ? -1 : count + (sawNonSpaceOutside && !sql.endsWith(';') ? 1 : 0);
}

describe('DataImport / toSqlLiteral', () => {
  it('数字不加引号', () => {
    expect(toSqlLiteral(42)).toBe('42');
    expect(toSqlLiteral(0)).toBe('0');
    expect(toSqlLiteral(-1)).toBe('-1');
  });

  it('布尔转成关键字', () => {
    expect(toSqlLiteral(true)).toBe('TRUE');
    expect(toSqlLiteral(false)).toBe('FALSE');
  });

  it('空值与空串转 NULL', () => {
    expect(toSqlLiteral(null)).toBe('NULL');
    expect(toSqlLiteral(undefined)).toBe('NULL');
    expect(toSqlLiteral('')).toBe('NULL');
  });

  it('普通字符串加单引号', () => {
    expect(toSqlLiteral('abc')).toBe("'abc'");
  });

  it('🔴 单引号被加倍', () => {
    expect(toSqlLiteral("O'Brien")).toBe("'O''Brien'");
  });

  it('🔴 反斜杠先被加倍（MySQL 注入防线）', () => {
    expect(toSqlLiteral('a\\b')).toBe("'a\\\\b'");
  });

  it('🔴 经典注入载荷被中和：单引号+注释', () => {
    const payload = "x'; DROP TABLE users; --";
    const lit = toSqlLiteral(payload);
    expect(lit).toBe("'x''; DROP TABLE users; --'");
    // 正确的判据不是「不含 ';」—— 转义后的 '' 本身含引号；
    // 判据是：把字面量里的 SQL 解析一遍，语句数必须仍然是 1，
    // 也就是没有任何位置能让字符串提前闭合。
    expect(countStatements(lit)).toBe(1);
    expect(lit.endsWith("'")).toBe(true);
  });

  it('🔴 MySQL 反斜杠转义注入被中和', () => {
    // 若只处理单引号不处理反斜杠，这个载荷在 MySQL 下会闭合字符串
    const payload = "a\\'; DROP TABLE t; --";
    const lit = toSqlLiteral(payload);
    expect(lit).toBe("'a\\\\''; DROP TABLE t; --'");
    expect(countStatements(lit)).toBe(1);
  });

  it('🔴 换行保留在引号内（不能成为语句分隔）', () => {
    const lit = toSqlLiteral('a\nDROP TABLE t');
    expect(lit.startsWith("'")).toBe(true);
    expect(lit.endsWith("'")).toBe(true);
  });
});

describe('DataImport / parseCsv', () => {
  it('解析普通行', () => {
    expect(parseCsv('a,b,c\n1,2,3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3']
    ]);
  });

  it('引号内的逗号不算分隔符', () => {
    expect(parseCsv('"a,b",c')).toEqual([['a,b', 'c']]);
  });

  it('引号内的换行不算行分隔符', () => {
    expect(parseCsv('"line1\nline2",c\nx,y')).toEqual([
      ['line1\nline2', 'c'],
      ['x', 'y']
    ]);
  });

  it('双引号转义为单个双引号', () => {
    expect(parseCsv('"he said ""hi"""')).toEqual([['he said "hi"']]);
  });

  it('CRLF 被正确处理', () => {
    expect(parseCsv('a,b\r\nc,d')).toEqual([
      ['a', 'b'],
      ['c', 'd']
    ]);
  });

  it('末行无换行也能解析', () => {
    expect(parseCsv('a,b\nc,d')).toHaveLength(2);
  });

  it('保留空字段', () => {
    expect(parseCsv('a,,c')).toEqual([['a', '', 'c']]);
  });

  it('🔴 引号内的分号不会变成语句分隔', () => {
    const rows = parseCsv('"a; DROP TABLE t",b');
    expect(rows[0][0]).toBe('a; DROP TABLE t');
    expect(rows).toHaveLength(1);
  });
});

describe('DataImport / 列数校验', () => {
  it('列数不一致的行能被识别出来', () => {
    const rows = parseCsv('a,b,c\n1,2,3\n4,5');
    const colCount = rows[0].length;
    const bad = rows.slice(1).filter(r => r.length !== colCount);
    expect(bad).toHaveLength(1);
    expect(bad[0].length).toBe(2);
  });
});
