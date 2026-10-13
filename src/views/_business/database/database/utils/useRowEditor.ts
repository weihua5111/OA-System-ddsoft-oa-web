/**
 * 20261013-chenweihua: 行编辑状态编排（FE5.2）
 *
 * <p>把「批次 ↔ 表格组件 ↔ 页面」之间的接线抽出来，让页面只管布局与查询。
 * 之所以拆：拆之前 {@code data/index.vue} 有 510 行，越了《规范》§4.2 的 500 行上限；
 * 而这里面真正需要单测的判定逻辑早已在 {@link ./rowEditor} 里，页面只是转发。</p>
 *
 * @author chenweihua
 * @date 2026-10-13
 */
import { type Ref, computed } from 'vue';
import type { SqlResultData } from '../types';
import {
  type EditBatch,
  batchSize,
  buildBatchPreviewSqls,
  emptyBatch,
  isBatchEmpty,
  pickPrimaryKeyColumns,
  stageDelete,
  stageUpdate,
  unstageRow
} from './rowEditor';

/** 编排所需输入 */
export interface RowEditorContext {
  /** 当前批次 */
  batch: Ref<EditBatch>;
  /** 当前查询结果（含列信息与行） */
  rows: Ref<SqlResultData | null>;
  /** 当前选中的表名 */
  tableName: Ref<string | null>;
}

/** 单元格改动载荷 */
export interface CellChange {
  rowIndex: number;
  column: string;
  value: unknown;
}

/** 拒绝结果（ok 为 false 时带原因） */
type Reject = { ok: false; reason: string };
type Accept = { ok: true };
type Result = Accept | Reject;

export function useRowEditor(ctx: RowEditorContext) {
  const { batch, rows, tableName } = ctx;

  /**
   * 主键列
   *
   * <p>🔴 兼容两种字段名：本地 {@link ../types} 用 {@code isPrimaryKey}，
   * 而后端 {@code SqlResultVo.ColumnInfo} 用 {@code primaryKey}。
   * 只认一个的话，换个数据源就全表退化到「无主键」而页面毫无提示。</p>
   */
  const pkColumns = computed(() => {
    const cols = rows.value?.columns;
    if (!cols) return [];
    return pickPrimaryKeyColumns(
      cols.map(c => {
        const raw = c as unknown as { isPrimaryKey?: boolean; primaryKey?: boolean };
        return {
          name: c.name,
          isPrimaryKey: raw.isPrimaryKey ?? raw.primaryKey,
          nullable: c.nullable
        };
      })
    );
  });

  /** 是否有可用主键 —— 没有就禁编辑，绝不降级成全表 UPDATE */
  const hasPk = computed(() => pkColumns.value.length > 0);

  /** 当前行的主键值 */
  function pkOf(rowIndex: number): Record<string, unknown> {
    const row = rows.value?.rows?.[rowIndex];
    const pk: Record<string, unknown> = {};
    if (!row) return pk;
    for (const c of pkColumns.value) pk[c] = row[c];
    return pk;
  }

  /** 某单元格的原始值 */
  function originalOf(rowIndex: number, column: string): unknown {
    return rows.value?.rows?.[rowIndex]?.[column];
  }

  /** 已改动单元格 */
  const editedCells = computed(() => batch.value.updates.map(u => u.id));
  /** 已标记删除的行 */
  const deletedRows = computed(() => batch.value.deletes.map(d => d.rowIndex));
  /** 待应用改动数 */
  const pendingCount = computed(() => batchSize(batch.value));

  /** 单元格改动 */
  function stageCellChange(change: CellChange): Result {
    const name = tableName.value;
    if (!name) return { ok: false, reason: '尚未选择表' };
    if (!hasPk.value) return { ok: false, reason: '该表没有可识别的主键，无法安全地定位行' };

    return stageUpdate({
      batch: batch.value,
      tableName: name,
      pk: pkOf(change.rowIndex),
      rowIndex: change.rowIndex,
      column: change.column,
      newValue: change.value,
      originalValue: originalOf(change.rowIndex, change.column)
    });
  }

  /** 标记删除行 */
  function stageRowDelete(rowIndex: number): Result {
    const name = tableName.value;
    if (!name) return { ok: false, reason: '尚未选择表' };
    if (!hasPk.value) return { ok: false, reason: '该表没有可识别的主键，无法安全地定位行' };

    return stageDelete({ batch: batch.value, tableName: name, pk: pkOf(rowIndex), rowIndex });
  }

  /** 撤销行 */
  function restoreRow(rowIndex: number): void {
    unstageRow(batch.value, rowIndex);
  }

  /** 清空批次 */
  function reset(): void {
    batch.value = emptyBatch();
  }

  /** 批次是否有改动 */
  function hasPending(): boolean {
    return !isBatchEmpty(batch.value);
  }

  /** 预览对话框要展示的 SQL 清单 */
  function previewSqls(): string {
    const name = tableName.value;
    if (!name) return '';
    return buildBatchPreviewSqls(name, batch.value, pkColumns.value).join(';\n');
  }

  /** 实际要执行的语句数组（与 {@link previewSqls} 同源，保证「所见即所执行」） */
  function pendingSqls(): string[] {
    const name = tableName.value;
    if (!name) return [];
    return buildBatchPreviewSqls(name, batch.value, pkColumns.value);
  }

  return {
    pkColumns,
    hasPk,
    editedCells,
    deletedRows,
    pendingCount,
    pkOf,
    originalOf,
    stageCellChange,
    stageRowDelete,
    restoreRow,
    reset,
    hasPending,
    previewSqls,
    pendingSqls
  };
}
