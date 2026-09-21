/**
 * 表格单元格矩阵：归一化、读写、增删行列。
 * 对齐 miro-whiteboard：默认 4×4、首行表头、行≤30、列≤20。
 * 20260919-chenweihua
 */

export type CellGrid = string[][];

export const TABLE_MAX_ROWS = 30;
export const TABLE_MAX_COLS = 20;
const DEFAULT_ROWS = 4;
const DEFAULT_COLS = 4;

function blankRow(cols: number): string[] {
  return Array.from({ length: cols }, () => '');
}

/** 新建表格默认矩阵：首行「表头 n」。 */
export function createDefaultTableCells(rows = DEFAULT_ROWS, cols = DEFAULT_COLS): CellGrid {
  const r = Math.min(Math.max(1, rows), TABLE_MAX_ROWS);
  const c = Math.min(Math.max(1, cols), TABLE_MAX_COLS);
  const out: CellGrid = [];
  for (let i = 0; i < r; i += 1) {
    const line: string[] = [];
    for (let j = 0; j < c; j += 1) {
      line.push(i === 0 ? `表头 ${j + 1}` : '');
    }
    out.push(line);
  }
  return out;
}

export function readTableHeader(props: Record<string, unknown> | undefined): boolean {
  return props?.header !== false;
}

/** 补齐缺行缺列，保证矩形。完全空输入才给默认表。 */
export function normalizeCells(raw: unknown, minRows = 1, minCols = 1): CellGrid {
  const source = Array.isArray(raw) ? raw : [];
  let cols = minCols;
  for (const row of source) {
    if (Array.isArray(row)) cols = Math.max(cols, row.length, minCols);
  }
  let rows = Math.max(source.length, minRows);
  if (source.length === 0) {
    return createDefaultTableCells(DEFAULT_ROWS, DEFAULT_COLS);
  }
  cols = Math.min(cols, TABLE_MAX_COLS);
  rows = Math.min(rows, TABLE_MAX_ROWS);
  const out: CellGrid = [];
  for (let r = 0; r < rows; r += 1) {
    const src = Array.isArray(source[r]) ? (source[r] as unknown[]) : [];
    const line: string[] = [];
    for (let c = 0; c < cols; c += 1) {
      const cell = src[c];
      line.push(typeof cell === 'string' ? cell : cell == null ? '' : String(cell));
    }
    out.push(line);
  }
  return out;
}

export function cellSize(cells: CellGrid): { rows: number; cols: number } {
  const grid = normalizeCells(cells);
  return { rows: grid.length, cols: grid[0]?.length ?? 0 };
}

export function setCell(cells: CellGrid, row: number, col: number, text: string): CellGrid {
  const grid = normalizeCells(cells);
  if (row < 0 || col < 0 || row >= grid.length || col >= grid[0].length) return grid;
  if (grid[row][col] === text) return grid;
  const next = grid.map(line => line.slice());
  next[row][col] = text;
  return next;
}

export function insertRow(cells: CellGrid, at: number): CellGrid {
  const grid = normalizeCells(cells);
  if (grid.length >= TABLE_MAX_ROWS) return grid;
  const cols = grid[0].length;
  const index = Math.max(0, Math.min(at, grid.length));
  const next = grid.map(line => line.slice());
  next.splice(index, 0, blankRow(cols));
  return next;
}

export function insertCol(cells: CellGrid, at: number): CellGrid {
  const grid = normalizeCells(cells);
  if (grid[0].length >= TABLE_MAX_COLS) return grid;
  const index = Math.max(0, Math.min(at, grid[0].length));
  return grid.map(line => {
    const copy = line.slice();
    copy.splice(index, 0, '');
    return copy;
  });
}

export function removeRow(cells: CellGrid, at: number): CellGrid {
  const grid = normalizeCells(cells);
  if (grid.length <= 1) return grid;
  if (at < 0 || at >= grid.length) return grid;
  return grid.filter((_, i) => i !== at);
}

export function removeCol(cells: CellGrid, at: number): CellGrid {
  const grid = normalizeCells(cells);
  if (grid[0].length <= 1) return grid;
  if (at < 0 || at >= grid[0].length) return grid;
  return grid.map(line => line.filter((_, i) => i !== at));
}

/**
 * 行列变化时按当前格子尺寸放大或缩小节点盒，避免格子被挤在旧包围盒里。
 * 行列没变则保持原宽高（只改字不改盒）。
 * 20260921-chenweihua
 */
export function tableOuterSize(
  width: number,
  height: number,
  from: { rows: number; cols: number },
  to: { rows: number; cols: number }
): { width: number; height: number } {
  const fromCols = Math.max(1, from.cols);
  const fromRows = Math.max(1, from.rows);
  const toCols = Math.max(1, to.cols);
  const toRows = Math.max(1, to.rows);
  if (fromCols === toCols && fromRows === toRows) {
    return { width, height };
  }
  const cellW = Math.max(8, width / fromCols);
  const cellH = Math.max(8, height / fromRows);
  return {
    width: Math.max(8, Math.round(cellW * toCols)),
    height: Math.max(8, Math.round(cellH * toRows))
  };
}

const COL_WIDTH_MIN = 0.05;

function equalColWidths(cols: number): number[] {
  const n = Math.max(1, Math.min(cols, TABLE_MAX_COLS));
  const share = 1 / n;
  return Array.from({ length: n }, () => share);
}

/**
 * 列宽比例（合计 1）。缺省或非法则均分。增删列后由 sync 函数改长度。
 * 20260921-chenweihua
 */
export function normalizeColWidths(raw: unknown, cols: number): number[] {
  const n = Math.max(1, Math.min(Math.floor(cols) || 1, TABLE_MAX_COLS));
  if (!Array.isArray(raw) || raw.length === 0) return equalColWidths(n);
  const nums: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const value = raw[i];
    nums.push(typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0);
  }
  const sum = nums.reduce((acc, item) => acc + item, 0);
  if (sum <= 0) return equalColWidths(n);
  return nums.map(item => item / sum);
}

/** 在 at 插入一列：新列拿 1/(n+1)，旧列等比缩小。 */
export function insertColWidth(widths: readonly number[], at: number): number[] {
  const n = Math.max(1, widths.length);
  if (n >= TABLE_MAX_COLS) return normalizeColWidths(widths, n);
  const share = 1 / (n + 1);
  const scale = n / (n + 1);
  const next = widths.map(item => item * scale);
  const index = Math.max(0, Math.min(at, n));
  next.splice(index, 0, share);
  return normalizeColWidths(next, n + 1);
}

/** 删掉 at 列，剩余比例重新归一。 */
export function removeColWidth(widths: readonly number[], at: number): number[] {
  if (widths.length <= 1) return normalizeColWidths(widths, 1);
  const index = Math.max(0, Math.min(at, widths.length - 1));
  const next = widths.filter((_, i) => i !== index);
  return normalizeColWidths(next, next.length);
}

/**
 * 拖左右边界：border 是左列下标，delta 为相对整表宽度的比例（右拖为正）。
 * 两侧都保底 COL_WIDTH_MIN。
 */
export function dragColWidths(widths: readonly number[], border: number, delta: number): number[] {
  if (border < 0 || border >= widths.length - 1 || !Number.isFinite(delta) || delta === 0) {
    return normalizeColWidths(widths, widths.length);
  }
  const left = widths[border];
  const right = widths[border + 1];
  let d = delta;
  if (left + d < COL_WIDTH_MIN) d = COL_WIDTH_MIN - left;
  if (right - d < COL_WIDTH_MIN) d = right - COL_WIDTH_MIN;
  if (d === 0) return normalizeColWidths(widths, widths.length);
  const next = widths.slice();
  next[border] = left + d;
  next[border + 1] = right - d;
  return normalizeColWidths(next, next.length);
}

/** 列数变化时对齐 colWidths：加在末尾或删末列（面板按钮口径）。 */
export function syncColWidths(raw: unknown, fromCols: number, toCols: number): number[] {
  const from = Math.max(1, fromCols);
  const to = Math.max(1, Math.min(toCols, TABLE_MAX_COLS));
  let widths = normalizeColWidths(raw, from);
  if (to === from) return widths;
  if (to > from) {
    for (let i = from; i < to; i += 1) widths = insertColWidth(widths, widths.length);
    return widths;
  }
  for (let i = from; i > to; i -= 1) widths = removeColWidth(widths, widths.length - 1);
  return widths;
}

/** 合并区：锚点 (r,c) + 跨行跨列。被吞掉的格不渲染。20260921-chenweihua */
export interface TableMerge {
  r: number;
  c: number;
  rs: number;
  cs: number;
}

export type CellRole = { kind: 'anchor'; rs: number; cs: number } | { kind: 'covered' } | { kind: 'normal' };

function asMerge(raw: unknown): TableMerge | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const r = typeof item.r === 'number' ? Math.floor(item.r) : -1;
  const c = typeof item.c === 'number' ? Math.floor(item.c) : -1;
  const rs = typeof item.rs === 'number' ? Math.floor(item.rs) : 0;
  const cs = typeof item.cs === 'number' ? Math.floor(item.cs) : 0;
  if (r < 0 || c < 0 || rs < 1 || cs < 1) return null;
  if (rs === 1 && cs === 1) return null;
  return { r, c, rs, cs };
}

/** 裁到表内、去重叠（后写丢弃）、去掉 1×1。 */
export function normalizeMerges(raw: unknown, rows: number, cols: number): TableMerge[] {
  if (!Array.isArray(raw) || rows < 1 || cols < 1) return [];
  const out: TableMerge[] = [];
  const taken = new Set<string>();
  for (const item of raw) {
    const merge = asMerge(item);
    if (!merge) continue;
    if (merge.r >= rows || merge.c >= cols) continue;
    const rs = Math.min(merge.rs, rows - merge.r);
    const cs = Math.min(merge.cs, cols - merge.c);
    if (rs < 2 && cs < 2) continue;
    let conflict = false;
    for (let rr = merge.r; rr < merge.r + rs && !conflict; rr += 1) {
      for (let cc = merge.c; cc < merge.c + cs; cc += 1) {
        const key = `${rr},${cc}`;
        if (taken.has(key)) {
          conflict = true;
          break;
        }
      }
    }
    if (conflict) continue;
    for (let rr = merge.r; rr < merge.r + rs; rr += 1) {
      for (let cc = merge.c; cc < merge.c + cs; cc += 1) {
        taken.add(`${rr},${cc}`);
      }
    }
    out.push({ r: merge.r, c: merge.c, rs, cs });
  }
  return out;
}

export function cellRole(merges: readonly TableMerge[], row: number, col: number): CellRole {
  for (const merge of merges) {
    if (row < merge.r || col < merge.c) continue;
    if (row >= merge.r + merge.rs || col >= merge.c + merge.cs) continue;
    if (row === merge.r && col === merge.c) return { kind: 'anchor', rs: merge.rs, cs: merge.cs };
    return { kind: 'covered' };
  }
  return { kind: 'normal' };
}

/** 画布一帧要用的格子、列宽和 td 绑定。covered 为 null。20260921-chenweihua */
export interface TableCellBind {
  rowspan?: number;
  colspan?: number;
}

export interface TableFrame {
  grid: CellGrid;
  header: boolean;
  widths: number[];
  borders: number[];
  binds: (TableCellBind | null)[];
  handleLeft: string[];
}

/**
 * 把表格收成一帧绘制数据。调用方按 revision / 草稿引用缓存，避免每个 td 重算整表。
 * draftWidths 长度与列数一致时优先于 props.colWidths。
 */
export function buildTableFrame(
  cells: unknown,
  props: Record<string, unknown> | undefined,
  draftWidths: readonly number[] | null
): TableFrame {
  const grid = normalizeCells(cells);
  const rows = grid.length;
  const cols = grid[0]?.length ?? 1;
  const merges = normalizeMerges(props?.merges, rows, cols);
  const widths =
    draftWidths && draftWidths.length === cols ? draftWidths.slice() : normalizeColWidths(props?.colWidths, cols);
  const binds: (TableCellBind | null)[] = new Array(rows * cols);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const role = cellRole(merges, r, c);
      if (role.kind === 'covered') binds[r * cols + c] = null;
      else if (role.kind === 'anchor') binds[r * cols + c] = { rowspan: role.rs, colspan: role.cs };
      else binds[r * cols + c] = {};
    }
  }
  const borders = Array.from({ length: Math.max(0, widths.length - 1) }, (_, i) => i);
  const handleLeft: string[] = [];
  let acc = 0;
  for (let i = 0; i < borders.length; i += 1) {
    acc += widths[i] ?? 0;
    handleLeft.push(`${acc * 100}%`);
  }
  return { grid, header: readTableHeader(props), widths, borders, binds, handleLeft };
}

function rectOverlap(
  a: { r: number; c: number; rs: number; cs: number },
  b: { r: number; c: number; rs: number; cs: number }
): boolean {
  return !(a.r + a.rs <= b.r || b.r + b.rs <= a.r || a.c + a.cs <= b.c || b.c + b.cs <= a.c);
}

/**
 * 合并矩形。锚点取左上角。与已有区重叠则拆掉旧区再写入。
 * 越界或只有一格时不新增。
 * 20260921-chenweihua
 */
export function mergeRect(
  merges: readonly TableMerge[],
  rows: number,
  cols: number,
  r0: number,
  c0: number,
  r1: number,
  c1: number
): TableMerge[] {
  const top = Math.min(r0, r1);
  const left = Math.min(c0, c1);
  const bottom = Math.max(r0, r1);
  const right = Math.max(c0, c1);
  if (top < 0 || left < 0 || bottom >= rows || right >= cols) {
    return normalizeMerges(merges, rows, cols);
  }
  const rs = bottom - top + 1;
  const cs = right - left + 1;
  if (rs < 2 && cs < 2) return normalizeMerges(merges, rows, cols);
  const next = { r: top, c: left, rs, cs };
  const kept = normalizeMerges(merges, rows, cols).filter(item => !rectOverlap(item, next));
  return normalizeMerges([...kept, next], rows, cols);
}

/** 向右扩一列（锚点或普通格）。失败返回原 merges。 */
export function mergeRight(
  merges: readonly TableMerge[],
  rows: number,
  cols: number,
  row: number,
  col: number
): TableMerge[] {
  const role = cellRole(merges, row, col);
  if (role.kind === 'covered') return normalizeMerges(merges, rows, cols);
  if (role.kind === 'anchor') {
    return mergeRect(merges, rows, cols, row, col, row + role.rs - 1, col + role.cs);
  }
  return mergeRect(merges, rows, cols, row, col, row, col + 1);
}

/** 向下扩一行。 */
export function mergeDown(
  merges: readonly TableMerge[],
  rows: number,
  cols: number,
  row: number,
  col: number
): TableMerge[] {
  const role = cellRole(merges, row, col);
  if (role.kind === 'covered') return normalizeMerges(merges, rows, cols);
  if (role.kind === 'anchor') {
    return mergeRect(merges, rows, cols, row, col, row + role.rs, col + role.cs - 1);
  }
  return mergeRect(merges, rows, cols, row, col, row + 1, col);
}

/** 拆分：点在合并区内则拆掉该区。 */
export function unmergeAt(
  merges: readonly TableMerge[],
  rows: number,
  cols: number,
  row: number,
  col: number
): TableMerge[] {
  return unmergeRect(merges, rows, cols, row, col, row, col);
}

/**
 * 拆掉与矩形相交的合并区。框选拆分用。越界则只做归一化。
 * 20260921-chenweihua
 */
export function unmergeRect(
  merges: readonly TableMerge[],
  rows: number,
  cols: number,
  r0: number,
  c0: number,
  r1: number,
  c1: number
): TableMerge[] {
  const top = Math.min(r0, r1);
  const left = Math.min(c0, c1);
  const bottom = Math.max(r0, r1);
  const right = Math.max(c0, c1);
  if (top < 0 || left < 0 || bottom >= rows || right >= cols) {
    return normalizeMerges(merges, rows, cols);
  }
  const box = { r: top, c: left, rs: bottom - top + 1, cs: right - left + 1 };
  return normalizeMerges(merges, rows, cols).filter(item => !rectOverlap(item, box));
}

/**
 * 行列增删后整理 merges（面板：末行/末列）。
 * 插末行/末列不动；删末行/末列裁掉越界。
 */
export function syncMerges(
  raw: unknown,
  from: { rows: number; cols: number },
  to: { rows: number; cols: number }
): TableMerge[] {
  return normalizeMerges(raw, to.rows, to.cols);
}
