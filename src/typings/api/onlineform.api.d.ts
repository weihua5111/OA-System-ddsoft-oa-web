/**
 * 在线表单类型定义
 */

export interface LuckySheetCell {
  v: any;
  ct?: { t: string };
  r?: number;
  c?: number;
  f?: string;
}

export interface LuckySheetRow {
  [colIndex: number]: LuckySheetCell;
}

export interface LuckySheetSheet {
  name: string;
  index: number;
  status?: number;
  celldata?: LuckySheetRow[];
  data?: any[][];
  config?: {
    merge?: Array<{ r: number; c: number; rs: number; cs: number }>;
    columnLen?: Record<string, number>;
    rowLen?: Record<string, number>;
  };
}

export interface LuckySheetData {
  name: string;
  index: number;
  status: number;
  order: number;
  celldata: LuckySheetRow[];
  config?: {
    merge?: Array<{ r: number; c: number; rs: number; cs: number }>;
    columnLen?: Record<string, number>;
    rowLen?: Record<string, number>;
  };
  title?: string;
}

export interface OnlineForm {
  id?: string;
  formName: string;
  formUrl?: string;
  formType?: string;
  permissionType?: string;
  viewCount?: number;
  collectCount?: number;
  likeCount?: number;
  status?: string;
  remark?: string;
  createBy?: number;
  createTime?: string;
  updateBy?: number;
  updateTime?: string;
  delFlag?: string;
  createByName?: string;
  updateByName?: string;
}

export interface OnlineFormQuery {
  pageNo?: number;
  pageSize?: number;
  formName?: string;
  formType?: string;
  status?: string;
}

export interface OnlineFormVersion {
  id?: string;
  formId: string;
  versionName?: string;
  content: string;
  createBy?: number;
  createByName?: string;
  createTime?: string;
}
