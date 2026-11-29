import type { Template } from '@/views/design/types/canvas';

export interface SVGInfo {
  width: number;
  height: number;
  index: number;
  svg: string;
}

/**
 * 解析结果（20261128：请求层已解包 R，这里只描述内层 data 的字段）
 */
export interface UploadResult {
  file: string;
  svg: SVGInfo[];
  data?: Template | Template[];
}

export interface ExportContent {
  data: string;
  width: number;
  height: number;
}

export interface ExportData {
  data: string[];
  width: number;
  height: number;
}

/**
 * 导出结果（20261128：请求层已解包 R，这里只描述内层 data 的字段）
 */
export interface ExportResult {
  link: string;
}

/**
 * 文件API类型定义
 */
export interface ImgData {
  id: number;
  name: string;
  dateTime: string;
  imgPath: string;
}
