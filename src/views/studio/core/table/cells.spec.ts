/**
 * 表格单元格矩阵。
 * 20260919-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  TABLE_MAX_COLS,
  TABLE_MAX_ROWS,
  buildTableFrame,
  cellRole,
  createDefaultTableCells,
  dragColWidths,
  insertCol,
  insertColWidth,
  insertRow,
  mergeDown,
  mergeRect,
  mergeRight,
  normalizeCells,
  normalizeColWidths,
  normalizeMerges,
  readTableHeader,
  removeCol,
  removeColWidth,
  removeRow,
  setCell,
  syncColWidths,
  tableOuterSize,
  unmergeAt,
  unmergeRect
} from './cells';

describe('table/cells', () => {
  it('空输入归一成带表头的 4×4', () => {
    const grid = normalizeCells(undefined);
    expect(grid).toHaveLength(4);
    expect(grid[0]).toEqual(['表头 1', '表头 2', '表头 3', '表头 4']);
  });

  it('短行补齐列', () => {
    expect(normalizeCells([['a'], ['b', 'c', 'd']])).toEqual([
      ['a', '', ''],
      ['b', 'c', 'd']
    ]);
  });

  it('setCell 不改原矩阵', () => {
    const src = [
      ['a', 'b'],
      ['c', 'd']
    ];
    const next = setCell(src, 0, 1, 'x');
    expect(next[0][1]).toBe('x');
    expect(src[0][1]).toBe('b');
  });

  it('增删行列保底一行一列，并有上限', () => {
    const one = [['only']];
    expect(removeRow(one, 0)).toEqual(one);
    expect(removeCol(one, 0)).toEqual(one);
    const grown = insertRow(insertCol(one, 1), 1);
    expect(grown).toEqual([
      ['only', ''],
      ['', '']
    ]);
    const wide = createDefaultTableCells(1, TABLE_MAX_COLS);
    expect(insertCol(wide, TABLE_MAX_COLS)).toEqual(wide);
    const tall = createDefaultTableCells(TABLE_MAX_ROWS, 1);
    expect(insertRow(tall, TABLE_MAX_ROWS)).toEqual(tall);
  });

  it('header 缺省为开', () => {
    expect(readTableHeader(undefined)).toBe(true);
    expect(readTableHeader({ header: false })).toBe(false);
  });

  it('连续加行加列按格子尺寸放大包围盒，只改字不改盒', () => {
    expect(tableOuterSize(480, 240, { rows: 4, cols: 4 }, { rows: 5, cols: 4 })).toEqual({
      width: 480,
      height: 300
    });
    expect(tableOuterSize(480, 240, { rows: 4, cols: 4 }, { rows: 4, cols: 5 })).toEqual({
      width: 600,
      height: 240
    });
    const once = tableOuterSize(480, 240, { rows: 4, cols: 4 }, { rows: 5, cols: 4 });
    const twice = tableOuterSize(once.width, once.height, { rows: 5, cols: 4 }, { rows: 6, cols: 4 });
    expect(twice).toEqual({ width: 480, height: 360 });
    expect(tableOuterSize(480, 240, { rows: 4, cols: 4 }, { rows: 4, cols: 4 })).toEqual({
      width: 480,
      height: 240
    });
  });

  it('列宽比例：均分、增删、拖缝、同步', () => {
    expect(normalizeColWidths(undefined, 4).every(w => Math.abs(w - 0.25) < 1e-9)).toBe(true);
    const grown = insertColWidth([0.5, 0.5], 2);
    expect(grown).toHaveLength(3);
    expect(grown.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    const shrunk = removeColWidth([0.2, 0.3, 0.5], 1);
    expect(shrunk).toHaveLength(2);
    expect(shrunk.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    const dragged = dragColWidths([0.5, 0.5], 0, 0.1);
    expect(dragged[0]).toBeCloseTo(0.6, 9);
    expect(dragged[1]).toBeCloseTo(0.4, 9);
    expect(syncColWidths(undefined, 4, 5)).toHaveLength(5);
    expect(syncColWidths([0.4, 0.6], 2, 1)).toEqual([1]);
  });

  it('合并：矩形、向右向下、拆分、重叠丢弃', () => {
    const base = mergeRect([], 4, 4, 0, 0, 1, 1);
    expect(base).toEqual([{ r: 0, c: 0, rs: 2, cs: 2 }]);
    expect(cellRole(base, 0, 0)).toEqual({ kind: 'anchor', rs: 2, cs: 2 });
    expect(cellRole(base, 1, 1).kind).toBe('covered');
    expect(cellRole(base, 2, 0).kind).toBe('normal');
    const right = mergeRight([], 3, 3, 0, 0);
    expect(right).toEqual([{ r: 0, c: 0, rs: 1, cs: 2 }]);
    const down = mergeDown(right, 3, 3, 0, 0);
    expect(down).toEqual([{ r: 0, c: 0, rs: 2, cs: 2 }]);
    expect(unmergeAt(down, 3, 3, 1, 1)).toEqual([]);
    const two = [
      { r: 0, c: 0, rs: 1, cs: 2 },
      { r: 2, c: 2, rs: 1, cs: 2 }
    ];
    expect(unmergeRect(two, 4, 4, 0, 0, 0, 1)).toEqual([{ r: 2, c: 2, rs: 1, cs: 2 }]);
    const overlap = mergeRect(base, 4, 4, 1, 1, 2, 2);
    expect(overlap).toEqual([{ r: 1, c: 1, rs: 2, cs: 2 }]);
    expect(normalizeMerges([{ r: 0, c: 0, rs: 1, cs: 1 }], 4, 4)).toEqual([]);
  });

  it('一帧绘制：合并格不画、列缝按比例', () => {
    const frame = buildTableFrame(
      [
        ['甲', '乙', '丙'],
        ['丁', '戊', '己']
      ],
      { header: true, colWidths: [0.5, 0.25, 0.25], merges: [{ r: 0, c: 0, rs: 1, cs: 2 }] },
      null
    );
    expect(frame.header).toBe(true);
    expect(frame.binds[0]).toEqual({ rowspan: 1, colspan: 2 });
    expect(frame.binds[1]).toBeNull();
    expect(frame.binds[3]).toEqual({});
    expect(frame.borders).toEqual([0, 1]);
    expect(frame.handleLeft[0]).toBe('50%');
    const drafted = buildTableFrame(frame.grid, { colWidths: [0.5, 0.25, 0.25] }, [0.2, 0.3, 0.5]);
    expect(drafted.widths).toEqual([0.2, 0.3, 0.5]);
    expect(drafted.handleLeft[0]).toBe('20%');
  });
});
