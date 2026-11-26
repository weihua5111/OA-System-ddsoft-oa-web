import { request } from '@/service/request';
import { assertUploadableFormData } from '@/utils/upload-guard';
import type {
  AnonShareFile,
  AnonShareInfo,
  AuthFlag,
  AuthGrant,
  FileAuthItem,
  FileListItem,
  FilePreviewInfo,
  FileScanResult,
  FolderItem,
  FolderTreeFile,
  PageResult,
  ShareCreateParams,
  ShareDetail,
  SharePage
} from '@/types/api/filemanager';

/**
 * 文件管理 API
 * 20260401-新增：用户文件记录、异步任务、预览功能
 *
 * 20261005-chenweihua：治理本层 any，返回结构改用 @/types/api/filemanager 的契约类型。
 *   未标注的接口返回结构仍不明确，保留 any 并在下方注明原因，不强行猜测契约。
 */

// ==================== 文件预览 ====================

/**
 * 获取文件预览URL
 * @param fileId 文件ID
 */
export const filePreview = (fileId: number | string) => {
  return request.get<FilePreviewInfo>(`/file/preview/${fileId}`);
};

/**
 * 20261110-chenweihua：取图片缩略图二进制（列表网格 / 画廊共用）。
 *
 * <p>后端 FeFileManagerController#thumbnail（GET /fe/file-manager/thumbnail/{fileId}）与下载口径一致，
 * 走 canDownload 鉴权、只认 Authorization 头；而 <code>&lt;img src&gt;</code> 带不上请求头，
 * dev 下 Vite 又只代理 /dev-api（见 build/config/proxy.ts），接口给的裸 /fe/... 会被 SPA fallback
 * 兜成 index.html（实测 200 + text/html）。两个原因叠加，缩略图直挂地址从来没画出来过。
 * 这里交给统一请求层：baseURL 前缀、鉴权头、401 静默续期全部和其它接口一样，调用方拿 Blob 自己转地址。</p>
 *
 * <p>skipGlobalError：缩略图是弱资源，404（后端只给图片类型出图）、403（无下载权）不该弹全局红 toast，
 * 由 useFileThumb 静默回退成类型图标。</p>
 */
export const fileThumbnailBlob = (fileId: number | string) => {
  return request<Blob>({
    url: `/fe/file-manager/thumbnail/${fileId}`,
    method: 'get',
    responseType: 'blob',
    skipGlobalError: true
  });
};

/**
 * 20261110-chenweihua：按文件 ID 取原始字节（预览用）。
 *
 * <p>列表接口返回的 fileHref 历史数据多种口径：切片上传写的是 /fe/file/download/{日期}/{文件名}
 * （后端根本没有这个路由，直接 404），拷贝/模板文件又落在 /tmp 下；dev 下 Vite 也只代理 /dev-api。
 * 因此预览引擎直拉 fileHref 必然拿不到文件内容，弹层里只会是空白/不支持。
 * 这里统一走带鉴权的下载接口取 Blob，再转 blob: 地址交给预览引擎，绕开所有路径口径问题。</p>
 *
 * <p>skipGlobalError：预览失败由调用方回退到原地址，不必再弹全局红 toast。</p>
 */
export const fileContentBlob = (fileId: number | string) => {
  return request<Blob>({
    url: `/fe/file-manager/download/byId/${fileId}`,
    method: 'get',
    responseType: 'blob',
    skipGlobalError: true
  });
};

/**
 * 后台已知的 kkFileView 状态（不直连 kk）
 */
export const fetchKkPreviewStatus = () => {
  return request.get<{
    enabled?: boolean;
    available?: boolean;
    serverUrl?: string;
    maxFileSize?: number;
    message?: string;
    cached?: boolean;
    expireAt?: number;
  }>('/file/preview/status/kk');
};

// ==================== 旧系统API兼容层 (/admin/file_record/*) ====================
// ✅ 20260604-100%对齐：使用旧系统API路径，保持返回结构完全一致

// 获取根目录文件列表
export const fileManagerRoot = () => {
  return request.get<any>('admin/file_manager/', { params: { _t: Date.now() } });
};

// 根据ID获取文件夹/文件信息
export const fileManagerGetFileInfoById = (fileId: number | string) => {
  return request.get<any>('admin/file_manager/getFileInfoById', { params: { fileId, _t: Date.now() } });
};

// 文件检索
export const fileManagerFind = (params: { fileName?: string; fileType?: string }) => {
  return request.get<any>('admin/file_manager/find', { params });
};

// 文件重命名
export const fileManagerRename = (fileId: number | string, newName: string) => {
  return request.post<any>('admin/file_manager/rename', null, { params: { fileId, newName } });
};

// 创建新文件夹
export const fileManagerCreateFile = (name: string, parentId?: string, parentPath?: string) => {
  return request.post<any>('admin/file_manager/createFile', null, { params: { name, parentId, parentPath } });
};

// 移动到回收站
export const fileManagerDelToRecycle = (fileIds: number[]) => {
  return request.post<any>('admin/file_manager_del/delToRecycle', { path: fileIds });
};

// 获取回收站文件列表
export const fileManagerRecycleList = () => {
  return request.get<any>('admin/file_manager_del/getRecycleList');
};

// 恢复回收站文件（批量）
export const fileManagerRestoreRecycle = (fileIds: number[]) => {
  return request.post<any>('admin/file_manager_del/restoreRecycle', { fileId: fileIds });
};

// 从回收站彻底删除文件（批量）
export const fileManagerDeleteRecycle = (fileIds: number[]) => {
  return request.post<any>('admin/file_manager_del/deleteRecycle', { fileId: fileIds });
};

// ✅ 20260604-100%对齐：我分享的文件（修改路径避免冲突）
export const fileManagerGetMeShareFile = () => {
  return request.get<any>('admin/file_share/private/getMeShareFile');
};

// ✅ 20260604-100%对齐：分享给我的文件（修改路径避免冲突）
export const fileManagerGetToMeShare = () => {
  return request.get<any>('admin/file_share/private/getToMeShare');
};

// ✅ 20260604-100%对齐：清除分享给我的文件未读标记（修改路径避免冲突）
export const fileManagerReadShareDir = (shareId: number | string) => {
  return request.get<any>('admin/file_share/private/readShareDir', { params: { shareId } });
};

// ✅ 20260604-100%对齐：把文件分享给其他用户（修改路径避免冲突）
export const fileManagerShareToUser = (data: {
  fileId: number | string;
  // 20261110-chenweihua：用户 ID 可能是雪花字符串，统一原样提交（后端 List<Long> 由 Jackson 直接转换），
  // 前端不要 Number() 转换，避免超出安全整数范围后丢精度分享到错误的人
  users: Array<number | string>;
  pcAccessUrl?: string;
  appAccessUrl?: string;
}) => {
  return request.post<any>('admin/file_share/private/shareToUser', data);
};

// 文件/文件夹粘贴（复制或移动）
export const fileManagerPaste = (data: {
  copyOrMoveSourcePath: string[];
  copyOrMoveDescPath: string;
  fileOperType: string;
}) => {
  return request.post<any>('admin/file_manager/paste', data);
};

// 获取最近文件
export const fileManagerGetRecently = () => {
  return request.get<any>('admin/file_manager/getFileUserRecently');
};

// 添加最近使用的文件
export const fileManagerAddRecently = (fileId: number | string) => {
  return request.get<any>('admin/file_manager/addFileUserRecently', { params: { fileId } });
};

// 获取常用的文件
export const fileManagerGetCommonUse = () => {
  return request.get<any>('admin/file_manager/getFileInCommonUse');
};

// 添加常用的文件
export const fileManagerAddCommonUse = (fileId: number | string, type: string) => {
  return request.get<any>('admin/file_manager/addFileInCommonUse', { params: { fileId, type } });
};

// 获取收藏的文件
export const fileManagerGetCollect = () => {
  return request.get<any>('admin/file_manager/getFileInCollect');
};

// 添加收藏的文件
export const fileManagerAddCollect = (fileId: number | string, type: string) => {
  return request.get<any>('admin/file_manager/addFileInCollect', { params: { fileId, type } });
};

// 获取文件夹树状目录
export const fileManagerGetTreeCatalog = () => {
  return request.post<any>('admin/file_manager/getTreeCatalog', {});
};

// 文件搜索
export const fileManagerSearch = (haoFileManagerId: number | string, fileName: string) => {
  return request.get<any>('admin/file_manager/seleteFileChildLevelFileInfoByIdAndName', {
    params: { haoFileManagerId, fileName }
  });
};

// ✅ 20261005-chenweihua：全局文件搜索（真实落地：后端 fe/file-manager/search 已含 userId 权限过滤）
export const fileManagerSearchAll = (keyword: string, pageNo = 1, pageSize = 20) => {
  return request.get<PageResult<FileListItem>>('fe/file-manager/search', {
    params: { keyword, pageNo, pageSize }
  });
};

/**
 * 20261115-chenweihua：P1-10 高级筛选参数契约（与后端 FeFileManagerController#searchAllFiles 对齐）。
 * 时间用 'YYYY-MM-DD HH:mm:ss' 字符串而非时间戳：后端按 CAST(... AS TIMESTAMP) 比较，
 * 字符串口径避免前后端时区换算歧义；大小统一字节，MB→字节换算由 FilterPanel 完成。
 * 排序字段/方向后端有白名单兜底（非法值回落 createTime desc），前端仍按联合类型收紧。
 */
export interface FileAdvancedFilter {
  fileType?: string | null;
  createTimeStart?: string | null;
  createTimeEnd?: string | null;
  sizeMin?: number | null;
  sizeMax?: number | null;
  sortField?: 'name' | 'size' | 'createTime' | null;
  sortOrder?: 'asc' | 'desc' | null;
}

/**
 * 20261115-chenweihua：P1-10 高级筛选全局搜索。
 * 复用 fe/file-manager/search（后端已扩展区间筛选 + 服务端排序，ACL 过滤不变）；
 * 不改动 fileManagerSearchAll，避免影响未接线的既有调用方。
 * 空值参数由 axios 默认序列化丢弃，不会发给后端。
 */
export const fileManagerSearchAdvanced = (
  keyword: string,
  filter: FileAdvancedFilter = {},
  pagination: { pageNo?: number; pageSize?: number } = {}
) => {
  const { pageNo = 1, pageSize = 20 } = pagination;
  return request.get<PageResult<FileListItem>>('fe/file-manager/search', {
    params: { keyword, pageNo, pageSize, ...filter }
  });
};

// 文件列表查询
export const fileList = (data: {
  fileName?: string;
  fileType?: string;
  recycleFlag?: string;
  libraryId?: number;
  fileParentId?: number;
  pageNo?: number;
  pageSize?: number;
}) => {
  return request.post<PageResult<FileListItem>>('fe/file-manager/list', data);
};

// 查询根目录文件（20261005-陈伟华：P1 分页——后端返回 {list,total,pageNo,pageSize}）
export const fileRoot = (recycleFlag = '0', pageNo = 1, pageSize = 20) => {
  return request.get<PageResult<FileListItem>>('fe/file-manager/root', {
    params: { recycleFlag, pageNo, pageSize }
  });
};

// 查询子目录文件（20261005-陈伟华：P1 分页——后端返回 {list,total,pageNo,pageSize}）
// 20261112-chenweihua：parentId 放开 string —— 前端拿到的文件 ID 本来就是字符串
export const fileChildren = (parentId: number | string, recycleFlag = '0', pageNo = 1, pageSize = 20) => {
  return request.get<PageResult<FileListItem>>('fe/file-manager/children', {
    params: { parentId, recycleFlag, pageNo, pageSize }
  });
};

// 20261116-chenweihua：性能优化——深度查询文件夹下所有层级的文档（不含文件夹）。
// 后端单条递归 SQL 一次返回文档数组（非分页结构），替代前端逐文件夹 BFS 调 fileChildren 的请求瀑布
export const fileChildrenDeep = (parentId: number | string, limit = 200) => {
  return request.get<FileListItem[]>('fe/file-manager/children/deep', {
    params: { parentId, limit }
  });
};

// 文件详情（20261112-chenweihua：ID 放开 string|number —— 后端雪花 ID 是字符串，禁止转 number）
export const fileDetail = (fileId: number | string) => {
  return request.get<FileListItem>('fe/file-manager/detail', { params: { fileId } });
};

// 创建文件夹
export const createFolder = (folderName: string, parentId?: number) => {
  return request.post<any>('fe/file-manager/folder/create', null, { params: { folderName, parentId } });
};

// 上传文件
export const fileUpload = (data: FormData) => {
  // 20261126-chenweihua：上传前拦截表单内所有可执行/脚本类文件
  assertUploadableFormData(data);
  return request.post<any>('fe/file-manager/upload', data, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

// ==================== 回收站功能 (20260604-100%对齐旧系统) ====================

// ✅ 20260604-100%对齐：移动到回收站（旧系统参数：{path: string[]}）
export const delToRecycle = (data: { path: string[] }) => {
  return request.post<any>('admin/file_manager_del/delToRecycle', data);
};

// ✅ 20260604-100%对齐：获取回收站列表（旧系统：/admin/file_record_del/getRecycleList）
export const getRecycleList = (params: { pageNo?: number; pageSize?: number }) => {
  return request.get<any>('admin/file_manager_del/getRecycleList', { params });
};

// ✅ 20260604-100%对齐：恢复文件（旧系统参数：{fileId: string[]}）
export const restoreRecycle = (data: { fileId: string[] }) => {
  return request.post<any>('admin/file_manager_del/restoreRecycle', data);
};

// ✅ 20260604-100%对齐：彻底删除（旧系统参数：{fileId: string[]}）
export const deleteRecycle = (data: { fileId: string[] }) => {
  return request.post<any>('admin/file_manager_del/deleteRecycle', data);
};

// 20261115-chenweihua：P0-09 清空回收站走后端全量端点（按用户/管理员全量分批），
// 原实现前端只提交当前页 ID，多页回收站清不干净；旧 admin 兼容口零调用已移除
export const emptyRecycleAll = () => {
  return request.delete<number>('fe/file-manager/recycle/empty');
};

// 移动到回收站（新版参数：fileIds数组）
export const moveToRecycle = (fileIds: number[]) => {
  return request.post<boolean>('fe/file-manager/recycle', fileIds);
};

// ✅ 20260604-100%对齐：还原文件（新版fileIds参数）
export const restoreFromRecycle = (data: { fileId: string[] }) => {
  return request.post<any>('admin/file_manager_del/restoreRecycle', data);
};

// 彻底删除
export const permanentDelete = (fileIds: number[]) => {
  return request.post<boolean>('fe/file-manager/delete', fileIds);
};

// ✅ 20260604-100%对齐：查询回收站列表（旧系统参数格式）
export const recycleList = (params: { pageNo?: number; pageSize?: number }) => {
  return request.get<any>('admin/file_manager_del/getRecycleList', { params });
};

// 移动文件
// 20261111-chenweihua：ID 放开成 string|number —— 后端全局把数字序列化成字符串，
// 前端传回来的 row.id 本来就是 "123"，Number() 转换对雪花 ID 会丢精度、且与
// checked-row-keys 的严格比对不兼容，所以这里按原样提交（后端 Long 参数由 Jackson 直接转换）。
export const moveFile = (fileId: string | number, targetParentId?: string | number) => {
  return request.post<boolean>('fe/file-manager/move', null, { params: { fileId, targetParentId } });
};

// 20261115-chenweihua：P3-10 批量移动（后端单事务，任一失败整体回滚；上限 500）
export const batchMoveFiles = (data: { fileIds: Array<string | number>; targetParentId?: string | number }) => {
  return request.post<boolean>('fe/file-manager/move/batch', data);
};

// 更新文件排序
export const updateSortOrder = (fileId: number, sortOrder: number) => {
  return request.post<boolean>('fe/file/operation/update-sort-order', null, { params: { fileId, sortOrder } });
};

// 重命名文件
export const renameFile = (fileId: number, newName: string) => {
  return request.post<boolean>('fe/file-manager/rename', null, { params: { fileId, newName } });
};

// 查询所有文件夹
export const fileFolders = () => {
  return request.get<FolderItem[]>('fe/file-manager/folders');
};

/**
 * 20261114-chenweihua：侧栏目录树的文件节点（扁平列表）。
 * 与 fileFolders 同一权限口径，前端把两份列表合起来本地构树，展开层级不再发请求。
 */
export const fileTreeFiles = () => {
  return request.get<FolderTreeFile[]>('fe/file-manager/tree-files');
};

// ==================== 文件复制 ====================

/**
 * 20261109-chenweihua：复制文件为独立副本。
 *
 * 流程步骤配置里「在线文档→选择模板」需要把文件管理中的文件**另存一份**：
 * 原文件以后在文件管理里被删除，模板仍然可用。因此后端是真复制字节
 * （不是共享同一份物理文件），返回副本的新文件 ID。
 *
 * @param fileId 源文件 ID
 * @param parentId 副本所在父目录 ID；不传表示放到根目录
 *
 * @returns 副本的新文件 ID。
 *
 * ⚠️ 返回类型是 **string** 而不是 number：后端全局配了 Number→String 序列化器
 * （JacksonConfig 的 NumberAsStringSerializer），`R.ok(newFileId)` 下发的是字符串。
 * 声明成 number 会让调用方拿到"类型上像 number、运行时是 string"的东西。
 */
export const fileCopy = (fileId: number, parentId?: number) => {
  return request.post<string>('fe/file-manager/copy', null, { params: { fileId, parentId } });
};

// ==================== 文件权限 ====================

// 查询文件权限
export const fileAuth = (fileId: number) => {
  return request.get<FileAuthItem[]>('fe/file-manager/auth', { params: { fileId } });
};

// 检查文件权限
export const fileAuthCheck = (fileId: number) => {
  return request.get<Record<string, string>>('fe/file-manager/auth/check', { params: { fileId } });
};

// 20261115-chenweihua：P1-09 批量检查当前用户在多个文件上的权限位（一次请求，消除列表 N+1）
export const fileAuthCheckBatch = (fileIds: Array<number | string>) => {
  return request.post<Record<string, Record<string, string>>>('fe/file-manager/auth/check/batch', fileIds);
};

// 授权文件权限
export const fileAuthGrant = (fileId: number, grants: AuthGrant[]) => {
  return request.post<boolean>('fe/file-manager/auth/grant', grants, { params: { fileId } });
};

// ==================== 文件分享 ====================

// 创建文件分享：后端返回分享码字符串
export const fileShareCreate = (data: ShareCreateParams) => {
  return request.post<string>('fe/file-manager/share/create', data);
};

// 获取分享内容
export const fileShareGet = (shareCode: string, password?: string) => {
  return request.get<ShareDetail>('fe/file-manager/share/get', { params: { shareCode, password } });
};

// 查询我的分享
export const fileShareMy = (pageNo = 1, pageSize = 20) => {
  return request.get<SharePage>('fe/file-manager/share/my', { params: { pageNo, pageSize } });
};

// 查询发给我的分享
export const fileShareToMe = (pageNo = 1, pageSize = 20) => {
  return request.get<SharePage>('fe/file-manager/share/toMe', { params: { pageNo, pageSize } });
};

// 标记分享已读
export const fileShareRead = (shareId: number) => {
  return request.post<boolean>('fe/file-manager/share/read', null, { params: { shareId } });
};

// 删除分享
export const fileShareDelete = (shareCode: string) => {
  return request.post<boolean>('fe/file-manager/share/delete', null, { params: { shareCode } });
};

// ==================== 20261111-chenweihua：外部免登录分享访问 ====================
// 对应后端 FeFileManagerController 的三个 @SaIgnore 端点（/fe/file-manager/share/anon/*）。
// 这三个是「外部分享」链接的落地页专用接口，未登录也能调；准入口径全在服务端
// （分享码有效 + share_type='2' + 已过生效时间 + 提取密码），前端不做任何权限判断，
// 只按返回的 btnDown 决定要不要显示下载按钮。

/**
 * 免登录首屏数据。
 *
 * 设了提取密码而本次没带时返回 `{ needPassword: true }`（不是错误），
 * 页面据此显示密码输入框；密码错才走 error 分支。
 * skipGlobalError：链接无效 / 密码错都是页面内的正常状态，由页面自己渲染提示，不弹红 toast。
 */
export const anonShareInfo = (shareCode: string, password?: string) => {
  return request.get<AnonShareInfo>('fe/file-manager/share/anon/info', {
    params: { shareCode, password },
    skipGlobalError: true
  });
};

/** 免登录展开分享目录的下一层（parentId 不在分享范围内时后端返回业务失败） */
export const anonShareChildren = (shareCode: string, parentId: number | string, password?: string) => {
  return request.get<AnonShareFile[]>('fe/file-manager/share/anon/children', {
    params: { shareCode, parentId, password },
    skipGlobalError: true
  });
};

/** 免登录下载（分享未开放下载或文件不在范围内时后端回 403，由调用方提示） */
export const anonShareDownloadBlob = (shareCode: string, fileId: number | string, password?: string) => {
  return request<Blob>({
    url: 'fe/file-manager/share/anon/download',
    method: 'get',
    params: { shareCode, fileId, password },
    responseType: 'blob',
    skipGlobalError: true
  });
};

// ==================== ✅ 20260604-100%对齐：用户文件记录（API路径与旧系统完全一致） ====================

// ✅ 20260604-100%对齐：获取最近访问文件（修改路径避免冲突）
export const fileRecently = () => {
  return request.get<any>('/admin/file_record/getFileUserRecently');
};

// ✅ 20260604-100%对齐：添加最近访问记录（修改路径避免冲突）
// 20261115-chenweihua：fileId 放开 string —— 雪花 ID 超出 JS 安全整数，Number() 会丢精度，
// 帮文库详情页全程按字符串传（与本文件其它接口的 number|string 口径一致）
export const fileAccessRecord = (fileId: number | string) => {
  return request.get<any>('/admin/file_record/addFileUserRecently', { params: { fileId } });
};

/**
 * 20261115-chenweihua：帮文库【记录-阅读记录】分页。
 * 后端 /admin/file_record/reading：type=1 全量、按最近阅读时间倒序（读过即记录，无次数阈值），
 * 行内带 fileId/fileName/fileType/coverUrl/updateTime 等字段。
 */
export const fileReadingPage = (pageNo = 1, pageSize = 28) => {
  return request.get<{ list: Array<Record<string, any>>; total: number }>('/admin/file_record/reading', {
    params: { pageNo, pageSize }
  });
};

/**
 * 20261115-chenweihua：帮文库【记录-收藏记录】分页。
 * 复用已有 /admin/file_record/favorite（type=3、按收藏时间倒序），行结构与阅读记录一致。
 */
export const fileFavoritePage = (pageNo = 1, pageSize = 28) => {
  return request.get<{ list: Array<Record<string, any>>; total: number }>('/admin/file_record/favorite', {
    params: { pageNo, pageSize }
  });
};

/** 20261115-chenweihua：单个文件的收藏状态（布尔），详情页收藏按钮用，避免拉全量收藏 ID 列表 */
export const fileFavoriteCheck = (fileId: number | string) => {
  return request.get<boolean>('/fe/file-manager/favorite/check', { params: { fileId } });
};

/**
 * 20261026-陈伟华：侧栏各入口的数量（「全部文件(43)」这类展示）。
 * 后端一次返回 7 个计数，避免侧栏首屏并发 7 个请求造成闪烁。
 */
export const fileManagerSidebarCounts = () => {
  return request.get<Record<string, number>>('fe/file/query/sidebar-counts');
};

// ✅ 20260604-100%对齐：获取收藏文件ID列表（用于前端判断是否已收藏）
export const fileFavoriteIds = () => {
  return request.get<Array<number | string>>('/fe/file-manager/favorite/ids');
};

// ✅ 20260604-100%对齐：获取常用文件（旧系统：/admin/file_record/getFileInCommonUse）
export const fileCommonUse = () => {
  return request.get<any>('/admin/file_record/getFileInCommonUse');
};

// ✅ 20260604-100%对齐：添加常用文件（旧系统：/admin/file_record/addFileInCommonUse）
// 参数：fileId, type (type=2 表示常用)
export const fileCommonUseAdd = (fileId: number, type: number = 2) => {
  return request.get<any>('/admin/file_record/addFileInCommonUse', { params: { fileId, type } });
};

// ✅ 20260604-100%对齐：获取常用文件ID列表（用于前端判断是否已添加到常用）
export const fileCommonUseIds = () => {
  return request.get<any>('/admin/file_record/common-use/ids');
};

// ✅ 20260604-100%对齐：获取收藏文件（旧系统：/admin/file_record/getFileInCollect）
export const fileFavorite = () => {
  return request.get<any>('/admin/file_record/getFileInCollect');
};

// ✅ 20260604-100%对齐：添加收藏文件（旧系统：/admin/file_record/addFileInCollect）
// 参数：fileId, type (type=1 表示收藏)
// 20261115-chenweihua：fileId 放开 string（雪花 ID 防精度丢失，理由同 fileAccessRecord）
export const fileFavoriteAdd = (fileId: number | string, type: number = 1) => {
  return request.get<any>('/admin/file_record/addFileInCollect', { params: { fileId, type } });
};

// ✅ 20260604-100%对齐：从收藏移除
export const fileFavoriteRemove = (fileId: number | string) => {
  return request.post<any>('/admin/file_record/favorite/remove', null, { params: { fileId } });
};

// ✅ 20260604-100%对齐：从常用文件移除
export const fileCommonUseRemove = (fileId: number) => {
  return request.post<any>('/admin/file_record/common-use/remove', null, { params: { fileId } });
};

// ==================== 文件预览 ====================

// 生成预览
export const filePreviewGenerate = (filePath: string, fileType: string, fileSuffix: string) => {
  return request.get<FilePreviewInfo>('fe/file-manager/preview/generate', {
    params: { filePath, fileType, fileSuffix }
  });
};

// 获取MIME类型
export const fileMimeType = (fileSuffix: string) => {
  return request.get<string>('fe/file-manager/preview/mime-type', { params: { fileSuffix } });
};

// ==================== 数据类型定义 ====================

export interface FileInfo {
  id: number;
  fileName: string;
  fileSize: number;
  fileType: string;
  fileSuffix: string;
  fileHref: string;
  filePath: string;
  fileParentId: number;
  fileFloor: number;
  fileNum: string;
  recycleFlag: string;
  createTime: string;
  updateTime: string;
}

export interface FileAuth {
  read: string;
  down: string;
  edit: string;
  del: string;
  create: string;
  owner: string;
}

export interface FileShare {
  id: number;
  shareCode: string;
  fileId: number;
  shareType: string;
  password?: string;
  effectiveTime: string;
  expireTime?: string;
  viewCount: number;
  btnDown: string;
  btnEdit: string;
  btnSaveas: string;
}

export interface AsyncTask {
  taskId: string;
  taskType: string;
  taskName: string;
  status: string;
  totalCount: number;
  processedCount: number;
  failedCount: number;
  startTime: string;
  endTime?: string;
  estimatedTime?: number;
}

// ==================== Excel数据处理 ====================
// ✅ 20261002-陈伟华：P1-3 修复——本节 8 处路径前缀 fe/file-manager/excel/*
// 后端真实路由为 /fe/file/excel/*（FileExcelController），原前缀无对应映射全部 404；
// 统一改为 fe/file/excel/*。

// 读取Excel数据
export const excelRead = (params: { filePath: string; sheetIndex?: number; startRow?: number; endRow?: number }) => {
  return request.get<any>('fe/file/excel/read', { params });
};

// 读取Excel子表数据
export const excelReadSubtable = (params: { filePath: string; sheetName: string }) => {
  return request.get<any>('fe/file/excel/read-subtable', { params });
};

// 获取Excel工作表列表
export const excelGetSheets = (params: { filePath: string }) => {
  return request.get<string[]>('fe/file/excel/sheets', { params });
};

// 保存数据选择器
export const excelSaveSelector = (data: {
  selectorName: string;
  filePath: string;
  sheetIndex: number;
  selectedColumns: string[];
}) => {
  return request.post<boolean>('fe/file/excel/data-selector/save', data);
};

// 获取数据选择器列表
export const excelGetSelectorList = () => {
  return request.get<any[]>('fe/file/excel/data-selector/list');
};

// 导出Excel
export const excelExport = (data: { data: any[][]; headers: string[]; fileName: string }) => {
  return request.post<any>('fe/file/excel/export', data);
};

// 根据条件导出Excel
export const excelExportByCondition = (data: {
  filePath: string;
  sheetIndex: number;
  selectedColumns: string[];
  fileName: string;
}) => {
  return request.post<any>('fe/file/excel/export-by-condition', data);
};

// 下载Excel
// 20261004-chenweihua：文件名含 / ? # 时会改写请求路径，编码后再拼 URL
export const excelDownload = (fileName: string) => {
  return request.get(`fe/file/excel/download/${encodeURIComponent(fileName)}`, {
    responseType: 'blob'
  });
};

// ==================== 文库管理 ====================

// ✅ 20260604-100%对齐：创建/编辑文库设置（修改路径避免冲突）
export const librarySettingAdd = (data: {
  haoFileManagerId?: number | string; // 文库ID，编辑时传
  libraryName: string;
  libraryCategory?: string;
  cover?: string;
  title?: string;
  color?: string;
  fontSize?: number;
  titleBackground?: string;
  backgroundColor?: string;
  backgroundImageUrl?: string;
  layout?: string;
  tabNum?: number;
  description?: string;
}) => {
  return request.post<boolean>('admin/file_library/haoFileManagerSetting/add', data);
};

// ✅ 20260604-100%对齐：获取文库设置（修改路径避免冲突）
export const librarySettingGet = (params: { haoFileManagerId: number | string }) => {
  return request.get<any>('admin/file_library/haoFileManagerSetting/queryByhaoFileManagerId', { params });
};

// ✅ 20260604-100%对齐：删除文库设置（修改路径避免冲突）
export const librarySettingDelete = (params: { haoFileManagerId: number | string }) => {
  return request.delete<boolean>(`admin/file_library/haoFileManagerSetting/${params.haoFileManagerId}`);
};

// ✅ 20260604-100%对齐：获取子文件夹列表（修改路径避免冲突）
export const libraryGetChildDirs = (params: { haoFileManagerId: number | string }) => {
  return request.get<{ rows: any[] }>('admin/file_library/getFileChildLevelInfoById', { params });
};

// ✅ 20260604-100%对齐：获取子文件列表（修改路径避免冲突）
export const libraryGetChildFiles = (params: { haoFileManagerId: number | string; columnId?: number | string }) => {
  return request.get<{ rows: any[] }>('admin/file_library/getFileChildLevelFileInfoById', { params });
};

// ✅ 20260604-100%对齐：获取文库完整信息（修改路径避免冲突）
export const libraryGetFullInfo = (data: {
  haoFileManagerId: number | string;
  tabPageSize?: number;
  needCovers?: boolean;
}) => {
  return request.post<any>('admin/file_library/getLibraryFullInfo', data);
};

// ✅ 20260604-100%对齐：文库内搜索文件（修改路径避免冲突）
export const librarySearchFiles = (params: { haoFileManagerId: number | string; fileName: string }) => {
  return request.get<any[]>('admin/file_library/seleteFileChildLevelFileInfoByIdAndName', { params });
};

// 创建文库
export const libraryCreate = (data: { libraryName: string; description?: string }) => {
  return request.post<number>('fe/file/library/create', data);
};

// 查询文库列表
export const libraryList = () => {
  return request.get<any[]>('fe/file/library/list');
};

// 查询文库详情
export const libraryDetail = (params: { libraryId: number }) => {
  return request.get<any>('fe/file/library/detail', { params });
};

// 更新文库
export const libraryUpdate = (data: { libraryId: number; libraryName: string; description?: string }) => {
  return request.put<boolean>('fe/file/library/update', data);
};

// 删除文库
export const libraryDelete = (params: { libraryId: number }) => {
  return request.delete<boolean>('fe/file/library/delete', { params });
};

// 获取文库完整信息
export const libraryFullInfo = (params: { libraryId: number }) => {
  return request.get<any>('fe/file/library/full-info', { params });
};

// 获取所有文库完整信息
export const libraryAllFullInfo = () => {
  return request.get<any[]>('fe/file/library/all-full-info');
};

// 创建栏目
export const columnCreate = (data: { libraryId: number; columnName: string }) => {
  return request.post<number>('fe/file/library/column/create', data);
};

// 查询栏目列表
export const columnList = (params: { libraryId: number }) => {
  return request.get<any[]>('fe/file/library/column/list', { params });
};

// 更新栏目
export const columnUpdate = (data: { columnId: number; columnName: string }) => {
  return request.put<boolean>('fe/file/library/column/update', data);
};

// 删除栏目
export const columnDelete = (params: { columnId: number }) => {
  return request.delete<boolean>('fe/file/library/column/delete', { params });
};

// ==================== 文件完整性检查 ====================
// ✅ 20260604-100%对齐：修改路径为 /admin/file_integrity（避免与 AdminFileManagerController 冲突）

// ✅ 20260604-100%对齐：检查文件完整性
export const integrityCheck = (data: { parentPath?: string }) => {
  return request.post<any>('admin/file_integrity/check', data);
};

// ✅ 20261002-陈伟华：P2-8 修复——library.vue 完整性对话框调用 integrityCheckAll()，
// 原 index.ts 无此导出（仅有 integrityCheck），补全覆盖导出，别名复用同一后端端点。
export const integrityCheckAll = () => {
  return request.post<any>('admin/file_integrity/check', {});
};

// ✅ 20261002-陈伟华：P2-8 修复——library.vue 完整性对话框调用 integrityCleanOrphaned({ days })，
// 补导出，对应后端新增 POST /admin/file_integrity/cleanOrphaned（复用既有 cleanOrphanedRecords 服务）。
export const integrityCleanOrphaned = (data: { days: number }) => {
  return request.post<any>('admin/file_integrity/cleanOrphaned', data);
};

// ✅ 20260604-100%对齐：批量删除缺失文件记录
// ✅ 20261002-陈伟华：P2-8 修复——签名保持 { fileIds } 与后端 /admin/file_integrity/batchDelete 一致；
// library.vue 调用侧由 { missingFileIds } 改为 { fileIds }。
export const integrityDeleteMissing = (data: { fileIds: number[] }) => {
  return request.post<any>('admin/file_integrity/batchDelete', data);
};

// ✅ 20260604-100%对齐：重新生成文件
export const integrityRebuildExcel = (data: { fileId: number }) => {
  return request.post<boolean>('admin/file_integrity/regenerate', data);
};

// ✅ 20260604-100%对齐：重建历史数据
export const integrityRebuildExcelBatch = (data: { fileId: number }) => {
  return request.post<any>('admin/file_integrity/rebuildHistorical', data);
};

// ==================== 物理文件扫描 ====================
// ✅ 20260910-新增：扫描物理文件存在状态

// 扫描物理文件并更新数据库标记
export const scanPhysicalFiles = () => {
  return request.post<FileScanResult>('fe/file-manager/scan-physical-files');
};

// ==================== 分片上传（切片、续点续传） ====================
// ✅ 20260604-100%对齐：使用旧系统API路径 /fe/file/slice/*

// ✅ 20260604-已对齐：秒传验证接口 - 使用旧系统路径
export const sliceQuickUploadCheck = (params: {
  fileName: string;
  fileSize: number;
  fileMd5: string; // ✅ 20260604-已对齐：保持原名
  parentId?: number;
}) => {
  return request.get<any>('fe/file/slice/quick-upload/check', { params });
};

// ✅ 20260604-已对齐：初始化分片上传 - 使用旧系统路径 /fe/file/slice/init
export const sliceInit = (data: {
  fileName: string;
  fileSize: number;
  fileHash: string; // ✅ 20260604-已对齐：改名为 fileHash
  fileSuffix?: string;
  fileType?: string;
  sliceSize: number; // ✅ 20260604-已对齐：改为必填
  chunkTotal: number; // ✅ 20260604-已对齐：添加 chunkTotal
  parentId?: number;
}) => {
  return request.post<any>('fe/file/slice/init', data);
};

// ✅ 20260604-已对齐：上传分片 - 使用旧系统路径
export const sliceUpload = (uploadId: string, sliceIndex: number, file: File) => {
  const formData = new FormData();
  formData.append('uploadId', uploadId);
  formData.append('sliceIndex', String(sliceIndex));
  formData.append('file', file);
  return request.post<any>('fe/file/slice/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

// ✅ 20260604-已对齐：查询已上传分片 - 使用旧系统路径
export const sliceUploaded = (uploadId: string) => {
  return request.get<number[]>('fe/file/slice/uploaded', { params: { uploadId } });
};

// ✅ 20260604-已对齐：合并分片 - 使用旧系统路径
// 20261115-chenweihua：P0-03 后端以 @RequestParam 接收 uploadId/parentId，改用 query 参数（原 JSON body 后端收不到）
export const sliceMerge = (data: { uploadId: string; parentId?: number }) => {
  return request.post<any>('fe/file/slice/merge', null, { params: data });
};

// ✅ 20260604-已对齐：取消上传 - 使用旧系统路径
// 20261115-chenweihua：P0-03 后端以 @RequestParam 接收 uploadId，改用 query 参数
export const sliceCancel = (data: { uploadId: string }) => {
  return request.post<boolean>('fe/file/slice/cancel', null, { params: data });
};

// ==================== 文件历史版本（20261115-chenweihua：P1-01 接线既有版本服务） ====================

// 版本列表（含当前版本），分页带上限
export const fileVersionList = (fileId: number | string, pageNo = 1, pageSize = 20) => {
  return request.get<{ current: any; history: any[]; total: number }>('fe/file/version/list', {
    params: { fileId, pageNo, pageSize }
  });
};

// 回滚到指定历史版本（写操作，后端校验编辑权限）
export const fileVersionRestore = (versionId: number | string) => {
  return request.post<boolean>('fe/file/version/restore', null, { params: { versionId } });
};

// 历史版本下载地址（带鉴权由后端校验，浏览器直接打开需携带 token，故经 blob 下载）
export const fileVersionDownloadUrl = (versionId: number | string) => {
  return `/dev-api/fe/file/version/download?versionId=${encodeURIComponent(String(versionId))}`;
};

// 历史版本内容 blob（带鉴权下载，供前端转 blob: 地址触发保存）
export const fileVersionDownloadBlob = (versionId: number | string) => {
  return request<Blob>({
    url: '/fe/file/version/download',
    method: 'get',
    params: { versionId },
    responseType: 'blob'
  });
};

// ==================== 打包下载（20261115-chenweihua：P1-04 流式 zip，替代逐个直链） ====================

// 批量文件打包 zip（后端流式打包，逐文件鉴权）
export const fileBatchDownloadZip = (fileIds: Array<number | string>) => {
  return request<Blob>({
    url: '/fe/file-manager/download/batch',
    method: 'post',
    data: fileIds,
    responseType: 'blob'
  });
};

// 文件夹递归打包 zip（保留目录层级）
export const fileFolderDownloadZip = (folderId: number | string) => {
  return request<Blob>({
    url: `/fe/file-manager/download/folder/${folderId}`,
    method: 'get',
    responseType: 'blob'
  });
};

// ==================== 存储配额（20261115-chenweihua：P1-03） ====================

// 当前用户配额概览：used/limit/unlimited/percent
export const fileMyQuota = () => {
  return request.get<{ used: number; limit: number; unlimited: boolean; percent: number }>('fe/file-manager/quota');
};

// ==================== 文件评论（20261115-chenweihua：P2-07） ====================

// 评论列表（含回复）
export const fileCommentList = (fileId: number | string) => {
  return request.get<any[]>('fe/file/comment/list', { params: { fileId } });
};

// 发表评论（楼中楼 parentId + @提及 atUsers）
export const fileCommentAdd = (data: {
  fileId: number | string;
  parentId?: number | string;
  content: string;
  atUsers?: string;
}) => {
  return request.post<any>('fe/file/comment/add', data);
};

// 删除评论
export const fileCommentDelete = (commentId: number | string) => {
  return request.post<boolean>('fe/file/comment/delete', null, { params: { commentId } });
};

// ==================== 文件标签字典（20261115-chenweihua：P2-08） ====================

// 标签列表（含颜色）
export const fileTagList = () => {
  return request.get<any[]>('fe/file/tag/list');
};

// 新建标签
export const fileTagCreate = (data: { tagName: string; color?: string }) => {
  return request.post<any>('fe/file/tag/create', data);
};

// 删除标签（管理员）
export const fileTagDelete = (id: number | string) => {
  return request.post<boolean>('fe/file/tag/delete', null, { params: { id } });
};

// ==================== 管理控制台（20261115-chenweihua：P2-12 / P2-10） ====================

// 存储总览（文件数/总大小/文件夹数/用户数 + 容量排行）
export const fileAdminOverview = () => {
  return request.get<any>('fe/file/admin/overview');
};

// 容量排行（按用户）
export const fileAdminCapacity = (limit = 20) => {
  return request.get<any[]>('fe/file/admin/capacity', { params: { limit } });
};

// 异常行为告警（近 1 小时批量删除/下载）
export const fileAdminAlerts = () => {
  return request.get<any[]>('fe/file/admin/alerts');
};

// ==================== 权限继承 ====================

// 设置继承权限
export const inheritApply = (data: { parentId: number }) => {
  return request.post<number>('fe/file/inherit/apply', data);
};

// 移除继承权限
export const inheritRemove = (data: { parentId: number }) => {
  return request.post<number>('fe/file/inherit/remove', data);
};

// 更新继承权限
export const inheritUpdate = (data: { parentId: number }) => {
  return request.post<number>('fe/file/inherit/update', data);
};

// 获取继承链
export const inheritChain = (params: { fileId: number }) => {
  return request.get<number[]>('fe/file/inherit/chain', { params });
};

// 获取最终权限（含继承）
export const inheritFinalPermissions = (params: { fileId: number; targetUserId?: string; targetType?: string }) => {
  return request.get<any>('fe/file/inherit/final-permissions', { params });
};

// 批量设置继承权限
export const inheritBatchApply = (data: { fileIds: number[] }) => {
  return request.post<number>('fe/file/inherit/batch-apply', data);
};

// 清除继承权限
export const inheritClear = (params: { fileId: number }) => {
  return request.delete<number>('fe/file/inherit/clear', { params });
};

// ==================== 文件日志管理 (旧系统兼容API) ====================
// ✅ 20260604-100%对齐：API路径与返回结构与旧系统完全一致
// 旧系统路径：/admin/file_record_log/getFileLog, /admin/file_record_log/getFolderLog
// 旧系统返回：直接返回数组 [{id, fileId, operationUser, operationType, operationDate, operationDetail}, ...]
// 日志类型：1-读取/访问, 2-下载, 3-创建, 4-编辑, 5-更新/权限更新, 6-粘贴/移动, 7-删除
// 默认pageSize: 100（与旧系统一致）

// ✅ 20260604-100%对齐：获取文件夹及子文件日志（支持根目录）
// 旧系统API: GET /admin/file_record_log/getFolderLog
// 旧系统参数: { fileId?: number, type?: number }
// 旧系统返回: 直接返回数组（不分页）
export const getFolderLog = (params: { fileId?: number; type?: number }) => {
  return request.get<any[]>('admin/file_manager_log/getFolderLog', { params });
};

// ✅ 20260604-100%对齐：获取单个文件日志
// 旧系统API: GET /admin/file_record_log/getFileLog
// 旧系统参数: { fileId: number, type: number, pageSize?: number, pageNo?: number }
// 旧系统返回: 直接返回数组（不分页结构）
export const getFileLog = (params: { fileId: number; type: number; pageSize?: number; pageNo?: number }) => {
  return request.get<any[]>('admin/file_manager_log/getFileLog', { params });
};

// ✅ 20260604-已对齐：分页查询日志
export const getLogsPage = (params: { fileId?: number; logType?: number; pageNo?: number; pageSize?: number }) => {
  return request.get<{ rows: any[]; total: number }>('fe/file-manager/log/page', { params });
};

// ✅ 20260604-已对齐：获取日志统计
export const getLogStatistics = (params: { fileId?: number; startTime?: string; endTime?: string }) => {
  return request.get<any>('fe/file-manager/log/statistics', { params });
};

// ✅ 20260604-已对齐：获取热门文件
export const getHotFiles = (params: { limit?: number; startTime?: string; endTime?: string }) => {
  return request.get<any[]>('fe/file-manager/log/hot-files', { params });
};

// ✅ 20260604-已对齐：检查日志读取权限
export const checkLogPermission = (params: { fileId: number }) => {
  return request.get<boolean>('fe/file-manager/log/permission', { params });
};

// ✅ 20260604-已对齐：获取日志类型列表
export const getLogTypes = () => {
  return request.get<Record<number, string>>('fe/file-manager/log/types');
};

// ✅ 20260604-已对齐：添加文件操作日志
export const addFileLog = (data: {
  fileId: number;
  logType: number;
  description?: string;
  ip?: string;
  device?: string;
}) => {
  return request.post<number>('fe/file-manager/log/add', data);
};

// ✅ 20260604-已对齐：标记日志已读
export const markLogAsRead = (params: { logId: number }) => {
  return request.post<boolean>('fe/file-manager/log/mark-read', params);
};

// ✅ 20260604-已对齐：批量标记日志已读
export const batchMarkLogAsRead = (data: { logIds: number[] }) => {
  return request.post<boolean>('fe/file-manager/log/batch-mark-read', data);
};

// ==================== 权限管理 ====================

// ✅ 20260604-100%对齐：获取文件权限信息（旧系统路径完全一致）
// 旧系统路径：/admin/file_auth_manager/getFileInfo
// 参数：fileName(文件路径), permission(权限类型1-7)
// 返回结构：[{ type: 'user', data: [...] }, { type: 'role', data: [...] }, ...]
export const getFileInfo = (params: { fileName: string; permission: number }) => {
  return request.get<Array<{ type: string; data: Array<{ id: number | string; name: string }> }>>(
    'admin/file_auth_manager/getFileInfo',
    { params }
  );
};

// ✅ 20260604-100%对齐：设置用户文件权限（旧系统路径完全一致）
// 旧系统路径：/admin/file_auth_manager/operation
// 参数：fileName, method('add'|'del'), type(固定1), permission(1-7),
//       managerOpers(idList), roleList, deptList, userGradeList, companyGradeList, deptGradeList
export const operation = (data: {
  fileName: string;
  method: 'add' | 'del';
  type: number;
  permission: number;
  managerOpers?: number[];
  roleList?: number[];
  deptList?: number[];
  userGradeList?: number[];
  companyGradeList?: number[];
  deptGradeList?: number[];
}) => {
  return request.post<void>('admin/file_auth_manager/operation', data);
};

// ✅ 20260604-100%对齐：批量设置用户文件权限（旧系统路径完全一致）
// 旧系统路径：/admin/file_auth_manager/batchOperation
// 参数：fileUrl, userLists, roleLists, deptLists, permissions
export const batchOperation = (data: {
  fileUrl: string;
  userLists?: number[];
  roleLists?: number[];
  deptLists?: number[];
  permissions: number[];
}) => {
  return request.post<void>('admin/file_auth_manager/batchOperation', data);
};

// 兼容旧接口：授权
export const grantPermission = (data: {
  fileId: number;
  authType: string;
  targetId: string;
  permission: string;
  granted: boolean;
}) => {
  return request.post<void>('fe/file-manager/auth/grant', data);
};

// 兼容旧接口：批量授权
export const batchGrantPermission = (data: {
  fileId: number;
  authTypes: string[];
  targetIds: string[];
  permissions: string[];
  granted: boolean;
}) => {
  return request.post<void>('fe/file-manager/auth/batch-grant', data);
};

// 兼容旧接口：查询文件权限
export const getFileAuths = (params: { fileId: number }) => {
  return request.get<any[]>('fe/file-manager/auth/list', { params });
};

// 兼容旧接口：检查权限
export const checkAuth = (params: { fileId: number; authType: string; targetId: string; permission: string }) => {
  return request.get<boolean>('fe/file-manager/auth/check', { params });
};

// 兼容旧接口：获取用户最终权限（含继承）
export const getUserFinalPermissions = (params: {
  fileId: number;
  userId?: string;
  roleId?: string;
  deptId?: string;
}) => {
  return request.get<Record<string, boolean>>('fe/file-manager/auth/final-permissions', { params });
};

// 兼容旧接口：获取权限类型列表
export const getAuthTypes = () => {
  return request.get<Record<string, string>>('fe/file-manager/auth/types');
};

// 兼容旧接口：删除文件所有权限
export const deleteFileAuths = (params: { fileId: number }) => {
  return request.delete<number>('fe/file-manager/auth/delete', { params });
};

// ==================== 文库文件管理 (20260604-新增) ====================

// ✅ 20260604-已对齐：文库文件上传
export const libraryFileUpload = (data: FormData) => {
  // 20261126-chenweihua：上传前拦截表单内所有可执行/脚本类文件
  assertUploadableFormData(data);
  return request.post<any>('fe/file/library/upload', data, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

// ✅ 20260604-已对齐：文库文件下载
// ✅ 20261002-陈伟华：P1-7 修复——原 /fe/file-manager/download?fileId= 与后端
// 路径参数端点不匹配（404）；统一改走真实下载端点 /fe/file-manager/download/byId/{fileId}。
// window.location.href 为浏览器直连，不走 axios 拦截器，必须预拼 /dev-api 前缀
// 经 vite proxy rewrite 去前缀转发到后端（与上传 action 同规则），否则 dev 下 404。
export const libraryFileDownload = (fileId: number) => {
  window.location.href = `/dev-api/fe/file-manager/download/byId/${fileId}`;
};

// ✅ 20260604-已对齐：文库内搜索文件
export const libraryFileSearch = (params: {
  libraryId: number;
  fileName: string;
  pageNo?: number;
  pageSize?: number;
}) => {
  return request.get<any[]>('fe/file/library/search', { params });
};

// ✅ 20260604-已对齐：获取文库权限设置
export const libraryAuthList = (params: { libraryId: number }) => {
  return request.get<any[]>('fe/file/library/auth/list', { params });
};

// ✅ 20260604-已对齐：设置文库权限
export const libraryAuthGrant = (data: {
  libraryId: number;
  authType: string;
  targetId: string;
  permission: string;
  granted: boolean;
}) => {
  return request.post<boolean>('fe/file/library/auth/grant', data);
};

// ✅ 20260604-已对齐：批量设置文库权限
export const libraryAuthBatchGrant = (data: {
  libraryId: number;
  authTypes: string[];
  targetIds: string[];
  permissions: string[];
  granted: boolean;
}) => {
  return request.post<boolean>('fe/file/library/auth/batch-grant', data);
};

// ✅ 20260604-已对齐：获取文件预览信息
export const libraryFilePreview = (params: { fileId: number }) => {
  return request.get<any>('fe/file/library/file/preview', { params });
};

// ✅ 20260604-已对齐：删除文库文件
export const libraryFileDelete = (data: { fileIds: number[] }) => {
  return request.delete<number>('fe/file/library/file/delete', { data });
};
