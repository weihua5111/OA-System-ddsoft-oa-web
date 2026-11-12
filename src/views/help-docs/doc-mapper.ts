import { fileChildren, fileDetail } from '@/service/api/filemanager';
import type { FileListItem, PageResult } from '@/types/api/filemanager';
import type { DocItem, DocType } from './mock/docs';

/**
 * 20261112-chenweihua：文件管理器的文件 → 文档卡片数据。
 *
 * <p>帮文库首页/文件夹详情显示的都是真实文件管理器里的文件，
 * 卡片组件仍复用原来的 DocCard（它只是要一份 DocItem 渲染标题与缩略占位），
 * 这里做一次最小映射，避免为了接真实数据把卡片组件整个重写。</p>
 */

/** 后端 fileType 词表（guessFileType）→ 卡片文档类型（只区分图标差异） */
const DOC_TYPE_MAP: Record<string, DocType> = {
  excel: 'excel',
  ppt: 'ppt',
  pdf: 'pdf',
  word: 'word'
};

/** 后端 fileType → 卡片文档类型（只区分图标差异） */
export function toDocType(fileType?: string): DocType {
  return DOC_TYPE_MAP[String(fileType ?? '')] ?? 'word';
}

/** 单个文件 → 卡片项（id 一律字符串，路由与接口都按字符串传） */
export function toDocItem(file: FileListItem): DocItem {
  return {
    id: String(file.id ?? ''),
    title: file.fileName || '未命名文件',
    type: toDocType(file.fileType),
    badge: 'none',
    thumb: 'text',
    views: '',
    collects: 0,
    category: ''
  };
}

/** 文件夹类型判定（后端新数据写 folder，旧数据写 dir） */
export const FOLDER_FILE_TYPES = ['dir', 'folder'];

export function isFolderItem(item?: { fileType?: string } | null): boolean {
  return Boolean(item) && FOLDER_FILE_TYPES.includes(item?.fileType ?? '');
}

/**
 * 按字符串 ID 取文件详情。
 *
 * <p>文件管理 API 的形参声明是 number，但后端的雪花 ID 超出 JS 安全整数范围，
 * 一旦 Number() 转换就会丢精度、查不到文件，所以这里原样透传字符串，
 * 只在类型层面做一次断言（运行期不做任何转换）。</p>
 */
export function getFileDetail(fileId: string): Promise<FileListItem> {
  return fileDetail(fileId as unknown as number);
}

/** 按字符串文件夹 ID 取文件列表（同样只做类型断言，不转换 ID） */
export function getFolderFiles(folderId: string, pageNo = 1, pageSize = 200): Promise<PageResult<FileListItem>> {
  return fileChildren(folderId as unknown as number, '0', pageNo, pageSize);
}
