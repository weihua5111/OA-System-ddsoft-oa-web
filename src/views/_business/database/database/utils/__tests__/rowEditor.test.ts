/**
 * 20261013-chenweihua: 行级编辑模型 单测（FE5.2）
 *
 * <p>🔴 这个模块决定「用户的哪些操作会被写进数据库」。它出错时的表现是
 * <b>安静地写错数据</b>（改错行、漏改、把主键改了），不会有任何报错，
 * 所以每条规则都必须钉死，尤其是「改回原值要撤销」与「拒绝改主键」这两条。</p>
 *
 * @author chenweihua
 * @date 2026-10-13
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  type EditBatch,
  batchSize,
  buildBatchDeleteSql,
  buildBatchInsertSql,
  buildBatchPreviewSqls,
  buildBatchUpdateSql,
  clearBatch,
  emptyBatch,
  isBatchEmpty,
  pickPrimaryKeyColumns,
  stageDelete,
  stageInsert,
  stageUpdate,
  unstageRow
} from '@/views/_business/database/database/utils/rowEditor';

let batch: EditBatch;

beforeEach(() => {
  batch = emptyBatch();
});

const PK = { id: 7 };

describe('rowEditor / 批次基础', () => {
  it('新批次为空', () => {
    expect(isBatchEmpty(batch)).toBe(true);
    expect(batchSize(batch)).toBe(0);
  });

  it('clearBatch 归零', () => {
    stageUpdate({ batch, tableName: 't', pk: PK, rowIndex: 0, column: 'a', newValue: 'x', originalValue: 'y' });
    expect(isBatchEmpty(clearBatch())).toBe(true);
  });
});

describe('rowEditor / stageUpdate', () => {
  it('登记一处修改', () => {
    const r = stageUpdate({
      batch,
      tableName: 't',
      pk: PK,
      rowIndex: 0,
      column: 'name',
      newValue: '新值',
      originalValue: '旧值'
    });
    expect(r.ok).toBe(true);
    expect(batch.updates).toHaveLength(1);
    expect(batch.updates[0].originalValue).toBe('旧值');
    expect(batch.updates[0].newValue).toBe('新值');
  });

  it('🔴 同一格改两次不产生两条', () => {
    stageUpdate({ batch, tableName: 't', pk: PK, rowIndex: 0, column: 'name', newValue: 'a', originalValue: '旧' });
    stageUpdate({ batch, tableName: 't', pk: PK, rowIndex: 0, column: 'name', newValue: 'b', originalValue: '旧' });
    expect(batch.updates).toHaveLength(1);
    expect(batch.updates[0].newValue).toBe('b');
  });

  it('🔴 改回原值即撤销（不残留空 UPDATE）', () => {
    stageUpdate({ batch, tableName: 't', pk: PK, rowIndex: 0, column: 'name', newValue: 'a', originalValue: '旧' });
    expect(batch.updates).toHaveLength(1);

    const r = stageUpdate({
      batch,
      tableName: 't',
      pk: PK,
      rowIndex: 0,
      column: 'name',
      newValue: '旧',
      originalValue: '旧'
    });
    expect(r.ok).toBe(true);
    expect(batch.updates).toHaveLength(0);
  });

  it('🔴 拒绝改主键列', () => {
    const r = stageUpdate({ batch, tableName: 't', pk: PK, rowIndex: 0, column: 'id', newValue: 99, originalValue: 7 });
    expect(r.ok).toBe(false);
    expect(batch.updates).toHaveLength(0);
  });

  it('🔴 无主键时拒绝编辑（绝不能降级成全表 UPDATE）', () => {
    const r = stageUpdate({
      batch,
      tableName: 't',
      pk: {},
      rowIndex: 0,
      column: 'name',
      newValue: 'x',
      originalValue: 'y'
    });
    expect(r.ok).toBe(false);
    expect(batch.updates).toHaveLength(0);
  });

  it('🔴 拒绝注入型列名', () => {
    const r = stageUpdate({
      batch,
      tableName: 't',
      pk: PK,
      rowIndex: 0,
      column: 'a" = 1, b',
      newValue: 'x',
      originalValue: 'y'
    });
    expect(r.ok).toBe(false);
  });

  it('🔴 拒绝注入型表名', () => {
    const r = stageUpdate({
      batch,
      tableName: 't; DROP TABLE x',
      pk: PK,
      rowIndex: 0,
      column: 'name',
      newValue: 'x',
      originalValue: 'y'
    });
    expect(r.ok).toBe(false);
  });

  it('null 与 undefined 可作为新值', () => {
    stageUpdate({ batch, tableName: 't', pk: PK, rowIndex: 0, column: 'memo', newValue: null, originalValue: '原' });
    expect(batch.updates[0].newValue).toBeNull();
  });
});

describe('rowEditor / stageDelete', () => {
  it('登记删除', () => {
    const r = stageDelete({ batch, tableName: 't', pk: PK, rowIndex: 3 });
    expect(r.ok).toBe(true);
    expect(batch.deletes).toHaveLength(1);
    expect(batch.deletes[0].pk).toEqual({ id: 7 });
  });

  it('🔴 删除同一行两次不重复登记', () => {
    stageDelete({ batch, tableName: 't', pk: PK, rowIndex: 3 });
    stageDelete({ batch, tableName: 't', pk: PK, rowIndex: 3 });
    expect(batch.deletes).toHaveLength(1);
  });

  it('🔴 删除会摘掉该行已有的修改（否则 UPDATE 与 DELETE 打架）', () => {
    stageUpdate({ batch, tableName: 't', pk: PK, rowIndex: 3, column: 'name', newValue: 'x', originalValue: 'y' });
    stageDelete({ batch, tableName: 't', pk: PK, rowIndex: 3 });
    expect(batch.updates).toHaveLength(0);
    expect(batch.deletes).toHaveLength(1);
  });

  it('🔴 无主键拒绝删除', () => {
    expect(stageDelete({ batch, tableName: 't', pk: {}, rowIndex: 1 }).ok).toBe(false);
  });
});

describe('rowEditor / stageInsert', () => {
  it('登记新增行', () => {
    const r = stageInsert({ batch, tableName: 't', rowIndex: 5, values: { a: 1, b: 'x' } });
    expect(r.ok).toBe(true);
    expect(batch.inserts).toHaveLength(1);
  });

  it('🔴 全空行拒绝', () => {
    expect(stageInsert({ batch, tableName: 't', rowIndex: 5, values: {} }).ok).toBe(false);
  });

  it('🔴 拒绝注入型列名', () => {
    expect(stageInsert({ batch, tableName: 't', rowIndex: 5, values: { 'a) VALUES (1);--': 1 } }).ok).toBe(false);
  });

  it('🔴 新增会摘掉同一行的删除标记', () => {
    stageDelete({ batch, tableName: 't', pk: PK, rowIndex: 5 });
    stageInsert({ batch, tableName: 't', rowIndex: 5, values: { a: 1 } });
    expect(batch.deletes).toHaveLength(0);
  });
});

describe('rowEditor / unstageRow', () => {
  it('撤销该行的全部改动', () => {
    stageUpdate({ batch, tableName: 't', pk: PK, rowIndex: 2, column: 'a', newValue: 1, originalValue: 0 });
    stageUpdate({ batch, tableName: 't', pk: PK, rowIndex: 2, column: 'b', newValue: 2, originalValue: 0 });
    stageUpdate({ batch, tableName: 't', pk: PK, rowIndex: 3, column: 'c', newValue: 3, originalValue: 0 });

    unstageRow(batch, 2);

    expect(batch.updates).toHaveLength(1);
    expect(batch.updates[0].rowIndex).toBe(3);
  });

  it('撤销该行的删除标记', () => {
    stageDelete({ batch, tableName: 't', pk: PK, rowIndex: 2 });
    unstageRow(batch, 2);
    expect(batch.deletes).toHaveLength(0);
  });
});

describe('rowEditor / SQL 生成', () => {
  it('UPDATE 带完整 WHERE', () => {
    stageUpdate({ batch, tableName: 'users', pk: PK, rowIndex: 0, column: 'name', newValue: 'x', originalValue: 'y' });
    expect(buildBatchUpdateSql('users', batch, ['id'])).toEqual(['UPDATE "users" SET "name" = $1 WHERE "id" = $2']);
  });

  it('🔴 无主键列时不生成任何 UPDATE', () => {
    stageUpdate({ batch, tableName: 'users', pk: PK, rowIndex: 0, column: 'name', newValue: 'x', originalValue: 'y' });
    expect(buildBatchUpdateSql('users', batch, [])).toEqual([]);
  });

  it('INSERT 保留列顺序', () => {
    stageInsert({ batch, tableName: 'users', rowIndex: 0, values: { a: 1, b: 2 } });
    expect(buildBatchInsertSql('users', batch)).toEqual(['INSERT INTO "users" ("a", "b") VALUES ($1, $2)']);
  });

  it('INSERT 对 NULL 用字面量', () => {
    stageInsert({ batch, tableName: 'users', rowIndex: 0, values: { a: null, b: 2 } });
    expect(buildBatchInsertSql('users', batch)).toEqual(['INSERT INTO "users" ("a", "b") VALUES (NULL, $1)']);
  });

  it('DELETE 带完整 WHERE', () => {
    stageDelete({ batch, tableName: 'users', pk: { id: 7 }, rowIndex: 0 });
    expect(buildBatchDeleteSql('users', batch)).toEqual(['DELETE FROM "users" WHERE "id" = $1']);
  });

  it('🔴 预览清单里绝不出现无 WHERE 的 DELETE', () => {
    stageDelete({ batch, tableName: 'users', pk: { id: 7 }, rowIndex: 0 });
    for (const sql of buildBatchDeleteSql('users', batch)) {
      expect(sql).toContain('WHERE');
    }
  });

  it('预览清单按 INSERT → UPDATE → DELETE 排序', () => {
    stageDelete({ batch, tableName: 'users', pk: { id: 7 }, rowIndex: 0 });
    stageUpdate({
      batch,
      tableName: 'users',
      pk: { id: 7 },
      rowIndex: 1,
      column: 'name',
      newValue: 'x',
      originalValue: 'y'
    });
    stageInsert({ batch, tableName: 'users', rowIndex: 2, values: { a: 1 } });

    const sqls = buildBatchPreviewSqls('users', batch, ['id']);
    expect(sqls).toHaveLength(3);
    expect(sqls[0].startsWith('INSERT')).toBe(true);
    expect(sqls[1].startsWith('UPDATE')).toBe(true);
    expect(sqls[2].startsWith('DELETE')).toBe(true);
  });

  it('空批次不生成任何 SQL', () => {
    expect(buildBatchPreviewSqls('users', batch, ['id'])).toEqual([]);
  });
});

describe('rowEditor / pickPrimaryKeyColumns', () => {
  it('优先取显式主键', () => {
    const cols = [
      { name: 'id', isPrimaryKey: true },
      { name: 'code', isPrimaryKey: false, nullable: false }
    ];
    expect(pickPrimaryKeyColumns(cols)).toEqual(['id']);
  });

  it('没有主键标记时退回 NOT NULL 列', () => {
    const cols = [
      { name: 'id', nullable: false },
      { name: 'name', nullable: true }
    ];
    expect(pickPrimaryKeyColumns(cols)).toEqual(['id']);
  });

  it('🔴 全可空表挑不出主键 ⇒ 返回空数组，调用方必须拒绝编辑', () => {
    const cols = [{ name: 'a', nullable: true }, { name: 'b' }];
    expect(pickPrimaryKeyColumns(cols)).toEqual([]);
  });
});
