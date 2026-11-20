/**
 * 数据查询系统 前端类型。
 * 20261116-chenweihua：id 一律 string（雪花 id 超出 JS Number 精度），
 * 列一律 { idx, name, letter }，前端按 idx 渲染与提交，name 只用于显示 ——
 * 表头允许重名，用名称做键会串列。
 */

export interface DataQueryColumn {
  idx: number;
  name: string;
  letter: string;
}

export interface DataQueryListItem {
  id: string;
  sysName: string;
  logoUrl?: string;
  status: string;
  dataRowCount?: number;
  createBy?: string;
  createTime?: string;
}

export interface DataQueryDetail {
  id: string;
  sysName: string;
  logoUrl?: string;
  promptText?: string;
  headerRow: number;
  startRow: number;
  resultColumns: DataQueryColumn[];
  queryColumns: DataQueryColumn[];
  columnNames: DataQueryColumn[];
  queryLimit: number;
  deadline?: string;
  anonymous: boolean;
  status: string;
  fileName?: string;
  hasSourceFile?: boolean;
  dataRowCount?: number;
  accessCode?: string;
  createBy?: string;
  createTime?: string;
  version: number;
}

export interface DataQueryPreview {
  columns: DataQueryColumn[];
  totalRows: number;
  sampleRows: string[][];
}

/** 新增/编辑提交体（multipart 的 config 部分） */
export interface DataQuerySaveConfig {
  id?: string;
  sysName: string;
  logoUrl?: string;
  promptText?: string;
  headerRow: number;
  startRow: number;
  resultColumns: number[];
  queryColumns: number[];
  queryLimit: number;
  deadline?: string;
  anonymous: boolean;
  version?: number;
}

export interface DataQueryLogItem {
  id: string;
  createTime?: string;
  subjectType?: string;
  subjectKey?: string;
  conditions?: Array<{ idx: number | string; value: string }>;
  resultCount: number;
  deducted: boolean;
  outcome: string;
  elapsedMs?: number;
  ip?: string;
}

/** 公开页首屏 */
export interface DataQueryOpenConfig {
  sysName: string;
  logoUrl?: string;
  promptText?: string;
  enabled: boolean;
  expired: boolean;
  needLogin: boolean;
  remaining: number | null;
  queryColumns: DataQueryColumn[];
}

/** 公开页查询结果 */
export interface DataQueryQueryResult {
  resultColumns: DataQueryColumn[];
  rows: string[][];
  resultCount: number;
  truncated: boolean;
  remaining: number | null;
}
