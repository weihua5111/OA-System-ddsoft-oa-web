import { fileChildren, fileChildrenDeep, fileDetail } from '@/service/api/filemanager';
import type { FileListItem, PageResult } from '@/types/api/filemanager';
import { resolvePreviewFileUrl } from '@/components/file-viewer/resolve-file-url';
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
    category: '',
    // 20261114-chenweihua：后端上传/补生成的首屏封面，没有就保持骨架占位
    coverUrl: resolvePreviewFileUrl(file.coverUrl)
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
 * <p>后端雪花 ID 超出 JS 安全整数范围，一旦 Number() 转换就会丢精度查不到文件，
 * 所以全程按字符串透传（filemanager API 已放开 number|string 形参）。</p>
 */
export async function getFileDetail(fileId: string): Promise<FileListItem> {
  // 20261114-chenweihua：request 是 flat 封装，真实业务数据在 res.data 里。
  // 之前直接把 flat 对象当文件详情返回，fileName / fileType 全读不到，详情页显示空白。
  const res = await fileDetail(fileId);
  if (res.error) throw res.error;
  return res.data as FileListItem;
}

/** 按字符串文件夹 ID 取文件列表（同样原样传字符串，不做数值转换） */
export async function getFolderFiles(folderId: string, pageNo = 1, pageSize = 200): Promise<PageResult<FileListItem>> {
  // 20261114-chenweihua：同上，分页结果在 res.data（{ list, total, pageNo, pageSize }），
  // 不解包会让常用/热门文档、文件夹详情全部显示为空。
  const res = await fileChildren(folderId, '0', pageNo, pageSize);
  if (res.error) throw res.error;
  return (res.data ?? { list: [], total: 0, pageNo, pageSize }) as PageResult<FileListItem>;
}

/** 深度查询最多返回的文档数（首页卡片只展示这些；后端 Service 层另有 1~500 兜底） */
const MAX_DOCS = 200;

/**
 * 20261116-chenweihua：性能优化——递归取文件夹下所有层级的文档。
 *
 * <p>为什么需要递归：帮文库的目录是「文库文件夹 → 栏目 → 子栏目 → 文档」的多层结构，
 * 文档通常不在所选文件夹的直属下一层，只取直属文件会得到空列表。</p>
 *
 * <p>原实现是前端逐文件夹 BFS 调 /children（每个文件夹一次请求、层间串行），
 * 冷加载首页形成几十个请求的瀑布，且后端每次请求都要对页内文件逐个磁盘 stat。
 * 现改为后端 /children/deep 单条递归 SQL 一次返回全部子孙文档（权限/物理缺失过滤口径不变，
 * 浅层文档优先），每个文件夹只需一次请求。签名与返回结构不变，首页/分类页调用方零改动。</p>
 */
export async function getFolderFilesDeep(folderId: string): Promise<FileListItem[]> {
  if (!folderId) return [];
  // request 是 flat 封装，文档数组在 res.data；业务失败必须判 res.error
  const res = await fileChildrenDeep(folderId, MAX_DOCS);
  if (res.error) throw res.error;
  return (res.data ?? []) as FileListItem[];
}
