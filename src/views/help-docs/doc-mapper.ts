import { fileChildren, fileDetail } from '@/service/api/filemanager';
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

/** 递归采集时最多返回的文档数（首页卡片只展示这些，防止超大目录拖死页面） */
const MAX_DOCS = 200;
/** 递归采集时最多扫描的文件夹数（含起始文件夹） */
const MAX_FOLDERS = 100;
/** 单个文件夹最多翻页次数（200 条/页，异常数据也不会无限翻） */
const MAX_PAGES_PER_FOLDER = 5;
/** 单页条数：普通目录一页就能拉完 */
const DEEP_PAGE_SIZE = 200;

/** 取一个目录下的全部子项：首页只打一页，超出部分按 total 并行补取，避免串行翻页 */
async function listFolderItems(folderId: string): Promise<FileListItem[]> {
  const first = await fileChildren(folderId, '0', 1, DEEP_PAGE_SIZE);
  if (first.error) throw first.error;
  const firstList = (first.data?.list ?? []) as FileListItem[];
  const total = Number(first.data?.total ?? firstList.length) || 0;
  // 页数按 total 推算，异常 total 由上限兜底
  const pageCount = Math.min(Math.ceil(total / DEEP_PAGE_SIZE), MAX_PAGES_PER_FOLDER);
  if (pageCount <= 1) return firstList;

  const restPages = await Promise.all(
    Array.from({ length: pageCount - 1 }, (_, index) => fileChildren(folderId, '0', index + 2, DEEP_PAGE_SIZE))
  );
  restPages.forEach(page => {
    if (page.error) throw page.error;
  });
  return restPages.reduce<FileListItem[]>(
    (acc, page) => acc.concat((page.data?.list ?? []) as FileListItem[]),
    firstList
  );
}

/** 从一批子项里挑出未访问过的子文件夹（受扫描目录数上限约束） */
function pickFolders(items: FileListItem[], visited: Set<string>): string[] {
  const next: string[] = [];
  for (const item of items) {
    const id = isFolderItem(item) ? String(item.id ?? '') : '';
    const canVisit = Boolean(id) && !visited.has(id) && visited.size < MAX_FOLDERS;
    if (canVisit) {
      visited.add(id);
      next.push(id);
    }
  }
  return next;
}

/** 从一批子项里挑出文档（受文档数上限约束） */
function pickDocs(items: FileListItem[], docs: FileListItem[]): void {
  for (const item of items) {
    if (docs.length >= MAX_DOCS) return;
    if (!isFolderItem(item)) docs.push(item);
  }
}

/**
 * 按层广度优先收集下一层：同层并行请求，收集完再递归下一层。
 * 用递归而不是 while 是为了避免「循环里 await」把一次层序遍历拖成完全串行。
 */
async function collectLevel(level: string[], visited: Set<string>, docs: FileListItem[]): Promise<void> {
  if (!level.length || docs.length >= MAX_DOCS) return;
  const levelItems = await Promise.all(level.map(folderId => listFolderItems(folderId)));
  const nextLevel: string[] = [];
  levelItems.forEach(items => nextLevel.push(...pickFolders(items, visited)));
  levelItems.forEach(items => pickDocs(items, docs));
  await collectLevel(nextLevel, visited, docs);
}

/**
 * 20261114-chenweihua：递归取文件夹下所有层级的文档。
 *
 * <p>为什么需要递归：帮文库的目录是「文库文件夹 → 栏目 → 子栏目 → 文档」的多层结构，
 * 文档通常不在所选文件夹的直属下一层。只取直属文件时，选一个只有子文件夹的目录会得到空列表，
 * 首页就会误报「还没有常用文档」。</p>
 *
 * <p>三个上限（文档数/扫描目录数/单目录翻页数）保证任何异常目录都不会拖垮首页；
 * visited 去重，避免脏数据里的环导致重复请求。</p>
 */
export async function getFolderFilesDeep(folderId: string): Promise<FileListItem[]> {
  const docs: FileListItem[] = [];
  if (!folderId) return docs;
  await collectLevel([folderId], new Set<string>([folderId]), docs);
  return docs;
}
