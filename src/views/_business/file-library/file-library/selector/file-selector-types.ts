/**
 * 文件选择器类型定义
 * 从 trunk 的 Vue 2 + Ant Design Vue 迁移到 soybean-master 的 Vue 3 + Naive UI + TypeScript
 */
import type { FileItem } from '@/types/api/file';

/** 文件选择器 Props */
export interface FileSelectorProps {
  /** 弹窗显示状态 */
  visible: boolean;
  /** 弹窗标题 */
  title?: string;
  /** 文件类型过滤器（扩展名数组） */
  filter?: string[];
  /** 是否只选择文件夹 */
  isFileType?: boolean;
  /** 是否只显示模板文件 */
  isShowUeditor?: boolean;
  /** 是否多选模式 */
  multiple?: boolean;
}

/** 文件选择器 Emits */
export interface FileSelectorEmits {
  (e: 'update:visible', value: boolean): void;
  (e: 'selected', file: FileItem): void;
  (e: 'close'): void;
}

/** 文件选择器列表 Props */
export interface FileSelectorListProps {
  /** 是否多选模式 */
  multiple?: boolean;
}

/** 文件选择器列表 Emits */
export interface FileSelectorListEmits {
  (e: 'fileDataList', list: FileItem[]): void;
}

/** 文件选择器列表项 Props */
export interface FileSelectorListBoxProps {
  file: FileItem;
  target: FileItem | null;
  checkedList: FileItem[];
  multiple?: boolean;
}

/** 文件选择器列表项 Emits */
export interface FileSelectorListBoxEmits {
  (e: 'updateCheckedList', list: FileItem[]): void;
  (e: 'getIntoFolder', item: FileItem): void;
}

/** 迷你文件 Props */
export interface FileMiniProps {
  /** 文件数据 */
  file: FileItem;
}

/** 迷你文件 Emits */
export interface FileMiniEmits {
  (e: 'getIntoFolder', fileId: string | number): void;
}

/** 根目录响应数据 */
export interface RootFileData {
  rootPath: string;
  rootId: string | number;
  fileDatas: FileItem[];
  authRel: Record<string, any>;
  totalCount?: number;
}

/** 文件夹内容响应数据 */
export interface FolderFileData {
  rootPath?: string;
  fileDatas: FileItem[];
  authRel: Record<string, any>;
  allParents: FileItem[];
  totalCount?: number;
}

/** 分享响应数据 */
export interface ShareResponseData {
  fileDatas: Array<{
    id: string | number;
    fileManager: FileItem;
    shareFileType: string;
    fileShareId?: string;
  }>;
  hasUnRead?: string;
}

/** 默认文件过滤器 */
export const DEFAULT_FILE_FILTERS = [
  'doc',
  'docx',
  'xlsx',
  'xls',
  'ppt',
  'pptx',
  'pdf',
  'jpg',
  'gif',
  'png',
  'rar',
  'zip',
  'txt',
  'ueditorTemplate',
  'ueditor'
] as const;
