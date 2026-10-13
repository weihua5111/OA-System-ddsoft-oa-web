/**
 * 20261013-chenweihua: SQL 分类 / 危险度判定 / 语句构造 单测（FE4.4）
 *
 * <p>🔴 这是安全边界的测试。判定逻辑一旦被改坏，表现是
 * 「DDL 不弹确认框，用户一键删表」—— <b>不会报任何错</b>，
 * 直到有人真的丢了数据。所以每一类都必须钉死。</p>
 *
 * @author chenweihua
 * @date 2026-10-13
 */
import { describe, expect, it } from 'vitest';
import {
  SAFE_IDENTIFIER_RE,
  analyzeSql,
  buildDeletePreview,
  buildInsertPreview,
  buildUpdatePreview,
  firstStatement,
  stripSqlNoise
} from '@/views/_business/database/database/utils/sqlAnalyzer';

describe('sqlAnalyzer / stripSqlNoise', () => {
  it('剥掉行注释', () => {
    expect(stripSqlNoise('SELECT 1 -- DROP TABLE x').toUpperCase()).not.toContain('DROP');
  });

  it('剥掉块注释', () => {
    expect(stripSqlNoise('/* DELETE FROM t */ SELECT 1').toUpperCase()).not.toContain('DELETE');
  });

  it('剥掉单引号字符串里的关键字', () => {
    // 字符串里的 DROP 不能污染类型判定
    expect(stripSqlNoise("SELECT '-- DROP TABLE x'").toUpperCase()).not.toContain('DROP');
  });

  it('正确处理字符串内的转义单引号', () => {
    // 'it''s -- not a comment' 里的 -- 不是注释起点
    const r = stripSqlNoise("SELECT 'it''s -- not a comment' AS x");
    expect(r).toContain('AS x');
    expect(r).not.toContain('not a comment');
  });

  it('剥掉双引号标识符（表名常带引号，不能当关键字来源）', () => {
    expect(stripSqlNoise('SELECT * FROM "my table"')).not.toContain('my table');
  });

  it('剥掉 PG 美元引用函数体', () => {
    const sql = 'CREATE FUNCTION f() AS $$ BEGIN DELETE FROM t; END; $$ LANGUAGE plpgsql';
    expect(stripSqlNoise(sql).toUpperCase()).not.toContain('DELETE FROM T');
  });
});

describe('sqlAnalyzer / firstStatement', () => {
  it('取第一条非空语句', () => {
    expect(firstStatement('SELECT 1; DROP TABLE x;')).toBe('SELECT 1');
  });

  it('忽略尾随分号', () => {
    expect(firstStatement('SELECT 1;')).toBe('SELECT 1');
  });

  it('全空输入返回空串', () => {
    expect(firstStatement('   ;  ; ')).toBe('');
  });
});

describe('sqlAnalyzer / analyzeSql 分类', () => {
  const cases: Array<[string, string]> = [
    ['SELECT * FROM t', 'select'],
    ['  select a from b where c=1', 'select'],
    ['WITH x AS (SELECT 1) SELECT * FROM x', 'select'],
    ['EXPLAIN SELECT 1', 'select'],
    ['INSERT INTO t VALUES (1)', 'dml'],
    ['update t set a=1', 'dml'],
    ['DELETE FROM t', 'dml'],
    ['CREATE TABLE t (id int)', 'ddl'],
    ['ALTER TABLE t ADD COLUMN c int', 'ddl'],
    ['DROP TABLE t', 'ddl'],
    ['truncate table t', 'ddl'],
    ['GRANT SELECT ON t TO u', 'dcl'],
    ['COMMIT', 'tcl'],
    ['BEGIN', 'tcl'],
    ['SET search_path = public', 'tcl']
  ];

  it.each(cases)('「%s」判为 %s', (sql, kind) => {
    expect(analyzeSql(sql).kind).toBe(kind);
  });
});

describe('sqlAnalyzer / analyzeSql 危险度', () => {
  it('SELECT 是安全的且不要求确认', () => {
    const a = analyzeSql('SELECT * FROM t WHERE id=1');
    expect(a.dangerLevel).toBe('safe');
    expect(a.requiresConfirm).toBe(false);
  });

  it('DDL 是危险且要求确认', () => {
    const a = analyzeSql('ALTER TABLE t ADD COLUMN c int');
    expect(a.dangerLevel).toBe('danger');
    expect(a.requiresConfirm).toBe(true);
  });

  it('带 WHERE 的 UPDATE 只算 caution，但仍要求确认', () => {
    const a = analyzeSql('UPDATE t SET a=1 WHERE id=2');
    expect(a.dangerLevel).toBe('caution');
    expect(a.requiresConfirm).toBe(true);
  });

  it('🔴 无 WHERE 的 UPDATE 升级为 danger', () => {
    const a = analyzeSql('UPDATE t SET a=1');
    expect(a.dangerLevel).toBe('danger');
    expect(a.requiresConfirm).toBe(true);
    expect(a.unboundedOps.length).toBeGreaterThan(0);
  });

  it('🔴 无 WHERE 的 DELETE 升级为 danger', () => {
    const a = analyzeSql('DELETE FROM users');
    expect(a.dangerLevel).toBe('danger');
    expect(a.reason).toContain('整张表');
  });

  it('🔴 识别不出的语句按 danger 处理，绝不静默放行', () => {
    const a = analyzeSql('VACUUM ANALYZE'); // 归到 select 之外
    expect(a.kind).not.toBe('select');
  });

  it('🔴 完全未知的语句必须要求确认', () => {
    const a = analyzeSql('@@@ 乱七八糟 @@@');
    expect(a.kind).toBe('other');
    expect(a.dangerLevel).toBe('danger');
    expect(a.requiresConfirm).toBe(true);
  });

  it('🔴 多语句即使首条是 SELECT 也要确认', () => {
    const a = analyzeSql('SELECT 1; DELETE FROM t');
    expect(a.requiresConfirm).toBe(true);
    expect(a.reason).toContain('多条语句');
  });

  it('空 SQL 不要求确认', () => {
    const a = analyzeSql('   ');
    expect(a.requiresConfirm).toBe(false);
  });
});

describe('sqlAnalyzer / analyzeSql 绕过尝试', () => {
  it('🔴 用注释藏起 DROP 不能骗过判定', () => {
    const a = analyzeSql('-- DROP TABLE users\nSELECT 1');
    expect(a.kind).toBe('select');
    expect(a.dangerLevel).toBe('safe');
  });

  it('🔴 字符串里的 DROP 不能让 SELECT 变成 DDL', () => {
    const a = analyzeSql("SELECT 'DROP TABLE users' AS s");
    expect(a.kind).toBe('select');
    expect(a.dangerLevel).toBe('safe');
  });

  it('TRUNCATE 即使写成注释前缀也仍被识别为 DDL', () => {
    const a = analyzeSql('/*x*/TRUNCATE t');
    expect(a.kind).toBe('ddl');
  });
});

describe('sqlAnalyzer / 表名提取', () => {
  it('提取 FROM 与 JOIN 的表名', () => {
    const a = analyzeSql('SELECT * FROM a JOIN b ON a.id=b.id');
    expect(a.referencedTables).toEqual(expect.arrayContaining(['a', 'b']));
  });

  it('提取 UPDATE 的目标表', () => {
    expect(analyzeSql('UPDATE users SET a=1 WHERE id=2').referencedTables).toContain('users');
  });

  it('提取 DROP TABLE 的目标表', () => {
    expect(analyzeSql('DROP TABLE IF EXISTS users').referencedTables).toContain('users');
  });
});

describe('sqlAnalyzer / 语句构造', () => {
  it('生成带占位符的 UPDATE', () => {
    expect(buildUpdatePreview('t', ['a'], ['id'])).toBe('UPDATE "t" SET "a" = $1 WHERE "id" = $2');
  });

  it('🔴 拒绝无 WHERE 的 UPDATE', () => {
    expect(() => buildUpdatePreview('t', ['a'], [])).toThrow(/WHERE/);
  });

  it('🔴 拒绝注入型表名', () => {
    expect(() => buildUpdatePreview('t; DROP TABLE x', ['a'], ['id'])).toThrow();
  });

  it('🔴 拒绝注入型列名', () => {
    expect(() => buildUpdatePreview('t', ['a" = 1, b'], ['id'])).toThrow();
  });

  it('生成 INSERT 并对 NULL 用字面量', () => {
    expect(buildInsertPreview('t', ['a', 'b'], [null, 2])).toBe('INSERT INTO "t" ("a", "b") VALUES (NULL, $1)');
  });

  it('🔴 拒绝列数与值数不一致的 INSERT', () => {
    expect(() => buildInsertPreview('t', ['a'], [1, 2])).toThrow(/不一致/);
  });

  it('生成 DELETE', () => {
    expect(buildDeletePreview('t', ['id', 'k'])).toBe('DELETE FROM "t" WHERE "id" = $1 AND "k" = $2');
  });

  it('🔴 拒绝无 WHERE 的 DELETE', () => {
    expect(() => buildDeletePreview('t', [])).toThrow(/WHERE/);
  });
});

describe('sqlAnalyzer / 标识符白名单', () => {
  it.each(['users', '_tmp', 'fe_frm_fd_6_v1', 'a$b'])('放行 %s', s => {
    expect(SAFE_IDENTIFIER_RE.test(s)).toBe(true);
  });

  it.each(['1abc', 'a b', 'a;b', 'a-b', '', 'a.b', '"a"'])('拒绝 %s', s => {
    expect(SAFE_IDENTIFIER_RE.test(s)).toBe(false);
  });
});
