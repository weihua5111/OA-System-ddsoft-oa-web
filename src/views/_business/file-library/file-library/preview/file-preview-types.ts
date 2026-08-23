/**
 * 文件预览类型定义
 *
 * 支持的预览类型：
 * - PDF 文档
 * - Office 文档 (Word, Excel, PPT)
 * - 图片文件
 * - OpenOffice 在线编辑
 */

/** ==================== 基础类型 ==================== */

/** 文件信息 */
export interface FileInfo {
  /** 文件ID */
  id: string | number;
  /** 文件显示名称 */
  fileShowName: string;
  /** 文件大小 */
  fileSize?: number;
  /** 文件类型 */
  fileType: string;
  /** 文件访问路径 */
  fileHref: string;
  /** 缩略图路径 */
  thumbnailPath?: string;
  /** 库缩略图路径 */
  libraryThumbnailPath?: string;
  /** 创建者名称 */
  createByName?: string;
  /** 创建时间 */
  createDate?: string;
  /** 原始URL */
  origUrl?: string;
}

/** 文件权限信息 */
export interface FileAuth {
  /** 下载权限 */
  downAuth?: number;
  /** 创建权限 */
  createAuth?: number;
  /** 拥有者权限 */
  ownerAuth?: number;
}

/** ==================== 预览模式 ==================== */

/** 预览类型枚举 */
export type PreviewType =
  | 'image'      // 图片预览
  | 'pdf'        // PDF 预览
  | 'docx'       // Word 文档预览
  | 'xlsx'       // Excel 预览
  | 'pptx'       // PPT 预览
  | 'iframe'     // iframe 通用预览
  | 'openoffice' // OpenOffice 在线编辑
  | 'unsupported'; // 不支持的格式

/** ==================== PDF 预览 ==================== */

/** PDF 页面信息 */
export interface PdfPageItem {
  /** 唯一标识 */
  uniqueId: string;
  /** PDF 文档对象 */
  pdfDoc: any;
  /** 页码索引 */
  pageIndex: number;
}

/** PDF 加载配置 */
export interface PdfLoadConfig {
  /** 批次大小 */
  batchSize?: number;
  /** 是否强制全量加载 */
  forceFullLoad?: boolean;
  /** 缩放比例 */
  scale?: number;
}

/** ==================== Excel 预览 ==================== */

/** Excel 文件信息 */
export interface ExcelFileInfo {
  /** 文件名 */
  fileName: string;
  /** Sheet 列表 */
  sheets: ExcelSheet[];
  /** 文件信息 */
  info?: {
    name?: string;
    author?: string;
    created?: string;
  };
}

/** Excel Sheet */
export interface ExcelSheet {
  /** Sheet 名称 */
  name: string;
  /** Sheet 索引 */
  index: number;
  /** 单元格数据 */
  celldata?: any[];
  /** 行数 */
  row?: number;
  /** 列数 */
  column?: number;
}

/** ==================== OpenOffice 编辑 ==================== */

/** OpenOffice 配置 */
export interface OpenOfficeConfig {
  /** 文件ID */
  id: string;
  /** 是否临时文件 */
  temp?: boolean;
  /** 编辑模式 */
  mode?: 'view' | 'edit';
}

/** OpenOffice API 响应 */
export interface OpenOfficeTokenResponse {
  /** 响应码 */
  code: string;
  /** 消息 */
  message?: string;
  /** 是否成功 */
  success?: boolean;
}

/** ==================== 预览组件 Props ==================== */

/** 文件预览入口 Props */
export interface FilePreviewProps {
  /** 文件ID */
  fileId: string | number;
  /** 文件信息（可选，如果不传则自动获取） */
  fileInfo?: FileInfo;
  /** 是否全屏预览 */
  fullscreen?: boolean;
  /** 是否显示操作栏 */
  showToolbar?: boolean;
}

/** PDF 预览 Props */
export interface PdfPreviewProps {
  /** 文件ID */
  fileId: string | number;
  /** 文件信息 */
  fileInfo?: FileInfo;
  /** 加载配置 */
  config?: PdfLoadConfig;
  /** 高度 */
  height?: string | number;
}

/** Office 预览 Props */
export interface OfficePreviewProps {
  /** 文件URL */
  src: string;
  /** 文件名 */
  fileName?: string;
  /** 文档类型 */
  type: 'docx' | 'xlsx' | 'pptx';
  /** 是否加载中 */
  loading?: boolean;
  /** 高度 */
  height?: string | number;
}

/** Excel 预览 Props */
export interface ExcelPreviewProps {
  /** 文件URL */
  src: string;
  /** 文件名 */
  fileName?: string;
  /** 高度 */
  height?: string | number;
}

/** PPT 预览 Props */
export interface PptPreviewProps {
  /** 文件ID */
  fileId: string | number;
  /** 文件信息 */
  fileInfo?: FileInfo;
  /** 高度 */
  height?: string | number;
}

/** OpenOffice 编辑 Props */
export interface OpenOfficeEditProps {
  /** 文件ID */
  id: string;
  /** 是否临时文件 */
  temp?: boolean;
  /** 高度 */
  height?: string | number;
}

/** ==================== API 响应类型 ==================== */

/** 文件详情响应 */
export interface FileDetailResponse {
  /** 响应码 */
  code: number;
  /** 消息 */
  message?: string;
  /** 数据 */
  data?: FileInfo & {
    authRel?: FileAuth;
  };
}

/** 收藏操作响应 */
export interface CollectResponse {
  /** 响应码 */
  code: string;
  /** 消息 */
  message?: string;
}

/** 分享响应 */
export interface ShareResponse {
  /** 响应码 */
  code: string;
  /** 消息 */
  message?: string;
}

/** ==================== 工具函数 ==================== */

/** 文件扩展名映射 */
export const FILE_EXTENSIONS = {
  // 图片
  image: ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg', '.ico'],
  // PDF
  pdf: ['.pdf'],
  // Word
  word: ['.doc', '.docx'],
  // Excel
  excel: ['.xls', '.xlsx', '.et'],
  // PPT
  ppt: ['.ppt', '.pptx'],
  // 文本
  text: ['.txt', '.md', '.log', '.json', '.xml', '.html', '.css', '.js']
} as const;

/** 根据文件名获取预览类型 */
export function getPreviewType(fileName: string): PreviewType {
  if (!fileName) return 'unsupported';

  // 获取扩展名
  let ext = fileName.slice(-4).toLowerCase();
  if (!ext.includes('.')) {
    ext = fileName.slice(-5).toLowerCase();
  }

  // 图片
  if (FILE_EXTENSIONS.image.some(e => ext.endsWith(e))) {
    return 'image';
  }

  // PDF
  if (FILE_EXTENSIONS.pdf.some(e => ext.endsWith(e))) {
    return 'pdf';
  }

  // Word
  if (ext.endsWith('.docx')) {
    return 'docx';
  }

  // Excel
  if (FILE_EXTENSIONS.excel.some(e => ext.endsWith(e))) {
    return 'xlsx';
  }

  // PPT
  if (FILE_EXTENSIONS.ppt.some(e => ext.endsWith(e))) {
    return 'pptx';
  }

  return 'iframe';
}

/** 获取文件扩展名 */
export function getFileExtension(fileName: string): string {
  if (!fileName) return '';
  const lastDot = fileName.lastIndexOf('.');
  return lastDot > -1 ? fileName.slice(lastDot).toLowerCase() : '';
}

/** 格式化文件大小 */
export function formatFileSize(bytes: number | undefined): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}
