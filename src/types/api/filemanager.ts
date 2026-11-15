/**
 * 20261005-陈伟华-filemanager 接口契约类型
 *
 * 背景：src/service/api/filemanager/index.ts 此前 89 处`request.<any>`，
 *   返回结构全靠调用方记忆，改后端字段不会有编译错误，类型安全形同虚设。
 *
 * 范围：只治API 层（按约定不动前端组件内的 any）。
 *
 * 两点口径说明：
 * 1. 后端列表接口返回 Map<String,Object>，字段由 SQL 的 AS 别名决定，
 *    这里逐字段对齐 FeFileManagerMapper.xml 的 select 列表；
 * 2. 后端统一响应体是 {code,msg,data}，但 request 层已解包 data，
 *    因此这里的类型就是「解包后」的业务载荷，不再套一层 R。
 */

/** 分页结果：与后端 findFileList / findRootFiles 返回的 Map 键一一对应 */
export interface PageResult<T> {
  list: T[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/**
 * 文件列表项
 * 字段对齐 FeFileManagerMapper.xml 的 selectFileList / selectRootFiles 列清单。
 * 除 id / fileName 等必有字段外，其余字段按后端可空处理统一标可选——
 * 后端大量字段允许 NULL，标必填会在调用处产生大量假报错。
 */
export interface FileListItem {
  id: number;
  fileName: string;
  fileSize?: number | null;
  /** folder=文件夹，dir=文库栏目，其余为具体文件类型 */
  fileType?: string;
  fileSuffix?: string;
  fileHref?: string;
  filePath?: string;
  fileParentId?: number | null;
  /** 首屏封面图地址（后端上传后异步生成，≤30KB） */
  coverUrl?: string | null;
  fileFloor?: number | null;
  fileParentPath?: string | null;
  versionNum?: number | null;
  fileNum?: string;
  /** 仅目录列表接口返回：直属本目录的文件数（不含子目录），其余接口为空 */
  fileCount?: number;
  libraryFlag?: string;
  libraryId?: number | null;
  description?: string;
  tags?: string;
  browseCount?: number | null;
  download?: number | null;
  file_exists?: number | null;
  file_exists_check_time?: string;
  createBy?: string;
  createTime?: string;
  updateTime?: string;
}

/**
 * 文件夹列表项：文件列表项的子集，语义上只取目录相关字段。
 *
 * 「每个目录下有多少文件」不再由后端附带：侧栏改为拿 /tree-files 的扁平文件列表
 * 在本地归组统计（见 SideNav 的 directFileCounts），因此这里没有 fileCount。
 */
export type FolderItem = Pick<FileListItem, 'id' | 'fileName' | 'fileParentId' | 'fileFloor'> &
  Partial<Pick<FileListItem, 'fileType' | 'createTime'>>;

/**
 * 目录树文件节点：/fe/file-manager/tree-files 的最小投影。
 * 侧栏构树只关心「挂在哪个目录下 + 用什么图标」，因此后端不返回 fileHref/fileSize 等大字段。
 */
export type FolderTreeFile = Pick<FileListItem, 'id' | 'fileName'> &
  Partial<Pick<FileListItem, 'fileParentId' | 'fileType'>>;

/** 权限位：后端以 '0' / '1' 字符串存储，不是布尔 */
export type AuthFlag = '0' | '1';

/** 文件授权记录：对齐 fe_file_manager_auth 的权限位列 */
export interface FileAuthItem {
  fileId?: number;
  authType?: string;
  authObjId?: string;
  authObjName?: string;
  authObjType?: string;
  readAuth?: AuthFlag;
  downAuth?: AuthFlag;
  editAuth?: AuthFlag;
  delAuth?: AuthFlag;
  createAuth?: AuthFlag;
  ownerAuth?: AuthFlag;
  // 20261115-chenweihua：P1-12 后端 /auth 返回 inheritFlag/loggerAuth，补齐契约（继承 UI 判定打断用）
  loggerAuth?: AuthFlag;
  inheritFlag?: AuthFlag;
}

/** 授权入参：授权接口的请求体 */
export interface AuthGrant {
  authObjId: string;
  authObjName?: string;
  authObjType?: string;
  readAuth?: AuthFlag;
  downAuth?: AuthFlag;
  editAuth?: AuthFlag;
  delAuth?: AuthFlag;
  createAuth?: AuthFlag;
}

/** 分享记录：对齐 fe_file_manager_share 列表接口返回字段 */
export interface ShareItem {
  id: number;
  shareCode: string;
  fileId?: number;
  fileName?: string;
  shareType?: string;
  /** 后端已改 BCrypt 存储，列表接口不再回传明文口令 */
  effectiveTime?: string;
  expireTime?: string;
  viewCount?: number | null;
  btnDown?: AuthFlag;
  btnEdit?: AuthFlag;
  btnSaveas?: AuthFlag;
  /**
   * 20261027-chenweihua：以下字段来自后端 SQL 的真实列名
   * （FeFileManagerShareMapper.xml 的 selectMyShareList / selectToMeShareList），
   * 上面那几个驼峰字段在这两个 SQL 里**根本没查出来**（值恒为 undefined）。
   * 业务侧要显示文件名 / 分享人 / 分享时间，用的是这一组。
   */
  /** 文件名（SQL 别名 share_name） */
  shareName?: string;
  /** 文件类型（SQL 别名 share_type_icon） */
  shareTypeIcon?: string;
  /** 分享范围 */
  shareRange?: string;
  /** 分享人姓名（只有「发给我的」这一路有） */
  fromUserName?: string;
  /** 分享时间 */
  createTime?: string;
  /** 分享人 id */
  createBy?: string;
  /** 是否已读（read_flag = '0' 为未读；只有「发给我的」这一路有） */
  readFlag?: string;
}

/**
 * 分享列表分页结果
 *
 * 注意：后端 findMyShareList / findToMeShareList 只返回 list / pageNo / pageSize，
 * **没有 total**（分享总量未做 count 查询）。因此这里不用 PageResult，
 * 避免调用方误以为total 可用于分页控件而拿到 undefined。
 */
export interface SharePage {
  list: ShareItem[];
  pageNo: number;
  pageSize: number;
  /**
   * 发给我的分享中的未读条数（全量统计，不受当前页影响）。
   * 由后端 countUnReadToMeShare 按 read_flag='0' 统计。
   * 仅「分享给我的」接口返回，「我分享的」接口无此字段。
   */
  unReadCount?: number;
  /** 是否存在未读分享，等价于 unReadCount > 0 */
  hasUnRead?: boolean;
}

/** 分享指定的接收人 */
export interface ShareUser {
  userId: number | string;
  userName?: string;
  /**
   * 20261111-chenweihua：接收人主体类型，对齐后端 FeShareUserDTO.userType。
   * 服务端为空时按 'user' 落库（FeFileAuthShareService 里有兜底），
   * 这里显式传值是为了以后能选部门/角色时不必再改类型定义。
   */
  userType?: string;
}

/**
 * 创建分享的入参
 * 字段对齐后端 FeFileShareDTO：fileId / fileIds 二者其一，
 * btnDown / btnEdit / btnSaveas 是分享页可执行的操作开关（'0' / '1'）。
 */
export interface ShareCreateParams {
  fileId?: number;
  fileIds?: number[];
  shareType?: string;
  shareRange?: string;
  password?: string;
  effectiveTime?: string;
  expireTime?: string;
  btnDown?: AuthFlag;
  btnEdit?: AuthFlag;
  btnSaveas?: AuthFlag;
  shareUsers?: ShareUser[];
  shareValue?: string;
}

/** 分享详情：口令校验通过后返回，附带被分享的文件信息 */
export interface ShareDetail {
  shareCode?: string;
  fileName?: string;
  fileSize?: number | null;
  fileHref?: string;
  /** 是否需要口令：false 表示该分享无口令 */
  needPassword?: boolean;
}

/**
 * 20261111-chenweihua：免登录分享（外部分享链接落地页）的返回项
 * 对应后端 /fe/file-manager/share/anon/{info,children} 的两段 SQL：
 * 只回展示与展开所需的列，**不含 fileHref / filePath**（访客不需要服务端物理路径），
 * 下载一律按 id 走 /share/anon/download，由服务端做分享范围校验。
 */
export interface AnonShareFile {
  id: number | string;
  fileName?: string;
  fileSize?: number | null;
  /** dir / folder 视为目录，可继续展开；其余为文件 */
  fileType?: string;
  fileSuffix?: string;
  /** 目录下的条目数：>0 才允许展开（后端已给出，避免点开空目录再报错） */
  fileNum?: number | null;
  /** 仅 children 返回，用于面包屑 */
  fileParentId?: number | string | null;
  createTime?: string;
}

/** GET /share/anon/info 的返回：needPassword=true 时其余字段都没有 */
export interface AnonShareInfo {
  needPassword: boolean;
  /** 分享者是否开放下载：'1' 才显示下载按钮 */
  btnDown?: AuthFlag;
  /** 分享者是否开放编辑（当前落地页只做「看列表 + 下载」，此字段留作展示说明） */
  btnEdit?: AuthFlag;
  effectiveTime?: string | null;
  expireTime?: string | null;
  files?: AnonShareFile[];
}

/** 文件预览信息 */
export interface FilePreviewInfo {
  previewUrl?: string;
  fileType?: string;
  fileSuffix?: string;
  /** kkFileView 未启用时为 false，前端据此走下载降级 */
  kkEnabled?: boolean;
  message?: string;
}

/**
 * 扫描物理文件的结果统计
 * 字段名对齐 FeFileManagerEnhancedService.scanPhysicalFiles 的返回 Map
 */
export interface FileScanResult {
  totalFiles: number;
  existingFiles: number;
  missingFiles: number;
  errorFiles: number;
  operator?: string;
  scanTime?: string;
}
