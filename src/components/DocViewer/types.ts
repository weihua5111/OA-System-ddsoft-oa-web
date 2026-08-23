/**
 * DocViewer 类型定义
 */
export interface DocViewerProps {
  /** 文档 URL */
  url?: string;
  /** 文档二进制数据 */
  data?: ArrayBuffer;
  /** 文件名（用于下载） */
  fileName?: string;
  /** 文件类型（自动检测时省略） */
  fileType?: DocType;
  /** 是否显示工具栏 */
  showToolbar?: boolean;
  /** 是否显示下载按钮 */
  showDownload?: boolean;
  /** 是否显示全屏按钮 */
  showFullscreen?: boolean;
  /** 是否显示页码导航 */
  showPagination?: boolean;
  /** 初始缩放比例 */
  initialScale?: number;
}

export type DocType = 'pdf' | 'doc' | 'docx' | 'xls' | 'xlsx' | 'ppt' | 'pptx' | 'txt' | 'md';

export interface DocInfo {
  name: string;
  size: number;
  pageCount: number;
  type: DocType;
}

export const SUPPORTED_TYPES: DocType[] = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'md'];

export const TYPE_EXTENSIONS: Record<DocType, string[]> = {
  pdf: ['pdf'],
  doc: ['doc'],
  docx: ['docx'],
  xls: ['xls'],
  xlsx: ['xlsx'],
  ppt: ['ppt'],
  pptx: ['pptx'],
  txt: ['txt'],
  md: ['md', 'markdown']
};

export const TYPE_MIME: Record<DocType, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain',
  md: 'text/markdown'
};

/**
 * 根据文件名检测文档类型
 */
export function detectDocType(fileName: string): DocType | null {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  for (const [type, extensions] of Object.entries(TYPE_EXTENSIONS)) {
    if (extensions.includes(ext)) {
      return type as DocType;
    }
  }
  return null;
}

/**
 * 格式化文档大小
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}
