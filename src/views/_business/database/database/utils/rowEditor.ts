/**
 * 20261013-chenweihua: 行级编辑模型（FE5.2 数据浏览页）
 *
 * <p>🔴 抽成独立模块而不是塞在页面组件里，理由和 {@link sqlAnalyzer} 一样：
 * 「哪些格子被改了」「改动会生成什么 SQL」「能不能安全应用」是<b>数据正确性</b>的边界，
 * 必须能被单测钉死。放进 500 行的页面里，改一次模板就可能顺手改坏它，
 * 而这类回归<b>不产生任何报错</b>，只会安静地把用户的值写错进库。</p>
 *
 * @author chenweihua
 * @date 2026-10-13
 */
import { SAFE_IDENTIFIER_RE, buildDeletePreview, buildInsertPreview, buildUpdatePreview } from './sqlAnalyzer';

/** 一行数据里的主键列集合 —— 行级修改必须靠它定位 */
export type PrimaryKeyMap = Record<string, unknown>;

/** 一处待应用的改动 */
export interface PendingEdit {
  /** 稳定 id：rowIndex + column */
  id: string;
  /** 行下标 */
  rowIndex: number;
  /** 列名 */
  column: string;
  /** 原始值 */
  originalValue: unknown;
  /** 新值（null 表示置空） */
  newValue: unknown;
}

/** 待新增的行 */
export interface PendingInsert {
  /** 稳定 id */
  id: string;
  /** 各列的值 */
  values: Record<string, unknown>;
}

/** 编辑批次：若干 UPDATE + 若干 INSERT + 若干 DELETE */
export interface EditBatch {
  updates: PendingEdit[];
  inserts: PendingInsert[];
  deletes: Array<{ rowIndex: number; pk: PrimaryKeyMap }>;
}

/** 空批次 */
export function emptyBatch(): EditBatch {
  return { updates: [], inserts: [], deletes: [] };
}

/** 批次是否为空 */
export function isBatchEmpty(batch: EditBatch): boolean {
  return batch.updates.length === 0 && batch.inserts.length === 0 && batch.deletes.length === 0;
}

/** 批次里的改动总数 */
export function batchSize(batch: EditBatch): number {
  return batch.updates.length + batch.inserts.length + batch.deletes.length;
}

/** 登记单元格修改所需的全部上下文 */
export interface StageUpdateInput {
  batch: EditBatch;
  tableName: string;
  /** 当前行的主键值 */
  pk: PrimaryKeyMap;
  rowIndex: number;
  column: string;
  /** 新值 */
  newValue: unknown;
  /** 该单元格在本次查询结果里的原始值 —— 判断「改回原样」的唯一依据 */
  originalValue: unknown;
}

/**
 * 登记一处单元格修改
 *
 * <p>🔴 关键约束：<b>把值改回原样等于没改</b>，此时必须把该单元格从待改列表里移除。
 * 原因：用户改错了又改回来是很常见的操作，如果只追加不撤销，
 * 待应用列表会一直留着这条，用户点「应用」时就会生成一条没必要的 UPDATE，
 * 在有触发器/审计的表上那是一次真实的副作用。</p>
 *
 * @param input 全部上下文（用对象传参而不是 7 个位置参数 ——
 *              位置参数下 {@code originalValue} 与 {@code newValue} 极易传反，
 *              而传反的后果是「改回原值不撤销」这条规则静默失效）
 */
export function stageUpdate(input: StageUpdateInput): { ok: true } | { ok: false; reason: string } {
  const { batch, tableName, pk, rowIndex, column, newValue, originalValue } = input;

  // 🔴 不允许改主键：改了主键意味着「换了一行」，语义上是删除+插入，
  //    而删除旧行的 WHERE 条件就依赖原主键值。这里直接拒绝，比默默改错强。
  if (Object.hasOwn(pk, column)) {
    return { ok: false, reason: '主键列不可修改' };
  }
  if (!SAFE_IDENTIFIER_RE.test(tableName)) {
    return { ok: false, reason: `非法的表名：${tableName}` };
  }
  if (!SAFE_IDENTIFIER_RE.test(column)) {
    return { ok: false, reason: `非法的列名：${column}` };
  }
  if (!Object.keys(pk).length) {
    return { ok: false, reason: '该表没有可用的主键，无法安全地定位行' };
  }

  const id = `${rowIndex}::${column}`;
  const existing = batch.updates.findIndex(u => u.id === id);

  // 🔴 改回原值 = 没改 ⇒ 整条撤销。
  //    否则用户「改错又改回来」之后，点应用仍会生成一条 UPDATE，
  //    在有触发器/审计的表上那是一次真实的副作用。
  if (Object.is(originalValue, newValue)) {
    if (existing !== -1) batch.updates.splice(existing, 1);
    return { ok: true };
  }

  if (existing === -1) {
    batch.updates.push({ id, rowIndex, column, originalValue, newValue });
  } else {
    batch.updates[existing].originalValue = originalValue;
    batch.updates[existing].newValue = newValue;
  }
  return { ok: true };
}

/** 撤销某一行的全部修改 */
export function unstageRow(batch: EditBatch, rowIndex: number): void {
  batch.updates = batch.updates.filter(u => u.rowIndex !== rowIndex);
  batch.inserts = batch.inserts.filter(i => i.id !== `new:${rowIndex}`);
  batch.deletes = batch.deletes.filter(d => d.rowIndex !== rowIndex);
}

/** 登记一行删除所需的上下文 */
export interface StageDeleteInput {
  batch: EditBatch;
  tableName: string;
  pk: PrimaryKeyMap;
  rowIndex: number;
}

/** 登记一行删除 */
export function stageDelete(input: StageDeleteInput): { ok: true } | { ok: false; reason: string } {
  const { batch, tableName, pk, rowIndex } = input;
  if (!SAFE_IDENTIFIER_RE.test(tableName)) return { ok: false, reason: `非法的表名：${tableName}` };
  if (!Object.keys(pk).length) return { ok: false, reason: '该表没有可用的主键，无法安全地定位行' };

  // 同一行既改又删没有意义，直接从改动里摘掉
  batch.updates = batch.updates.filter(u => u.rowIndex !== rowIndex);
  batch.inserts = batch.inserts.filter(i => i.id !== `new:${rowIndex}`);

  if (!batch.deletes.some(d => d.rowIndex === rowIndex)) {
    batch.deletes.push({ rowIndex, pk: { ...pk } });
  }
  return { ok: true };
}

/** 登记一行新增所需的上下文 */
export interface StageInsertInput {
  batch: EditBatch;
  tableName: string;
  rowIndex: number;
  values: Record<string, unknown>;
}

/** 登记一行新增 */
export function stageInsert(input: StageInsertInput): { ok: true } | { ok: false; reason: string } {
  const { batch, tableName, rowIndex, values } = input;
  if (!SAFE_IDENTIFIER_RE.test(tableName)) return { ok: false, reason: `非法的表名：${tableName}` };

  const cols = Object.keys(values);
  if (!cols.length) return { ok: false, reason: '新增行不能全为空' };
  for (const c of cols) {
    if (!SAFE_IDENTIFIER_RE.test(c)) return { ok: false, reason: `非法的列名：${c}` };
  }

  const id = `new:${rowIndex}`;
  const idx = batch.inserts.findIndex(i => i.id === id);
  if (idx === -1) batch.inserts.push({ id, values: { ...values } });
  else batch.inserts[idx].values = { ...values };

  // 新增行不该同时出现在删除列表里
  batch.deletes = batch.deletes.filter(d => d.rowIndex !== rowIndex);
  return { ok: true };
}

/** 清空整个批次 */
export function clearBatch(): EditBatch {
  return emptyBatch();
}

/**
 * 生成 UPDATE 语句
 *
 * <p>🔴 每处改动生成一条带完整 WHERE 的语句，而不是把同一行的多处改动合并成一条。
 * 合并看起来更「省」，但要正确合并就得在一条语句里同时 SET 和 WHERE 引用同一列
 * （PG 会直接报 {@code column "x" specified more than once}），
 * 而且会让「这一行到底改了哪些列」的追踪变复杂 —— 对一个给人看预览的编辑界面来说，
 * 一处改动一条语句更安全也更易读。</p>
 */
export function buildBatchUpdateSql(tableName: string, batch: EditBatch, pkCols: string[]): string[] {
  const sqls: string[] = [];
  if (!pkCols.length) return sqls;

  return batch.updates.reduce<string[]>((acc, edit) => {
    try {
      acc.push(buildUpdatePreview(tableName, [edit.column], pkCols));
    } catch {
      // 标识符不合法就跳过，不生成半截 SQL
    }
    return acc;
  }, sqls);
}

/** 生成 INSERT 语句 */
export function buildBatchInsertSql(tableName: string, batch: EditBatch): string[] {
  return batch.inserts.reduce<string[]>((acc, ins) => {
    const cols = Object.keys(ins.values);
    if (!cols.length) return acc;
    try {
      acc.push(
        buildInsertPreview(
          tableName,
          cols,
          cols.map(c => ins.values[c])
        )
      );
    } catch {
      /* 跳过非法项 */
    }
    return acc;
  }, []);
}

/** 生成 DELETE 语句 */
export function buildBatchDeleteSql(tableName: string, batch: EditBatch): string[] {
  return batch.deletes.reduce<string[]>((acc, del) => {
    const pkCols = Object.keys(del.pk);
    if (!pkCols.length) return acc;
    try {
      acc.push(buildDeletePreview(tableName, pkCols));
    } catch {
      /* 跳过非法项 */
    }
    return acc;
  }, []);
}

/** 生成整个批次的 SQL 清单（预览对话框用） */
export function buildBatchPreviewSqls(tableName: string, batch: EditBatch, pkCols: string[]): string[] {
  return [
    ...buildBatchInsertSql(tableName, batch),
    ...buildBatchUpdateSql(tableName, batch, pkCols),
    ...buildBatchDeleteSql(tableName, batch)
  ];
}

/**
 * 从列信息里挑出主键列
 *
 * <p>🔴 必须挑出主键才能生成 WHERE。挑不出来就只能生成无 WHERE 的语句，
 * 而那等于「改全表」—— 所以这种情况必须让调用方拒绝编辑，而不是降级。</p>
 */
export function pickPrimaryKeyColumns(
  columns: Array<{ name?: string; isPrimaryKey?: boolean; nullable?: boolean }>
): string[] {
  const explicit = columns.filter(c => c.isPrimaryKey && c.name).map(c => c.name!);
  if (explicit.length) return explicit;

  // 没有主键标记时，退而求其次：找所有 NOT NULL 的标识符列
  return columns.filter(c => c.name && c.nullable === false).map(c => c.name!);
}
