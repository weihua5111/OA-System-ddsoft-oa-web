/**
 * Studio 数据契约（与后端实体一一对应）
 *
 * 20260916-chenweihua: 有一个必须先说清的后端事实 ——
 * `flowengine-server` 的 `application.yml` 打开了
 * `spring.jackson.serialization.write-numbers-as-strings: true`，
 * 且 `JacksonConfig` 还额外注册了全局 Number→String 序列化器（双保险，覆盖不走该属性的中间件）。
 *
 * 结果是：**后端 JSON 里的数字全部是字符串**，包括雪花 ID、revision、总数、宽高、排序号。
 * 如果前端直接当 number 用，会出现「revision 12 + 1 = 121」这类静默错算 —— 类型检查也拦不住，
 * 因为它们在 TS 里都会被标成期望的类型。
 *
 * 因此本目录的约定是：**归一化只发生在 remote 层**（`remote/wireNormalize.ts` 的 `toNumber` /
 * `normalize*`；`httpStudioRepository` 调用并 re-export）。类型定义对外一律声明为 number /
 * string，业务代码拿到手就是干净的。契约单测见 `wireNormalize.spec.ts`（P2-T38-02 / D20.14）。
 * 20260923-chenweihua
 */

/** 项目类型：设计 / 原型 / 白板，与后端 `StudioProjectApplicationService` 的校验白名单一致 */
export type StudioProjectType = 'design' | 'proto' | 'whiteboard';

/** 布尔语义的标记位，后端统一用字符 0/1 存储与传输（不是 boolean） */
export type Flag = '0' | '1';

/** 项目记录（对应 `studio_project`） */
export interface StudioProjectRecord {
  id: string;
  projectName: string;
  projectType: StudioProjectType;
  description: string | null;
  canvasWidth: number;
  canvasHeight: number;
  coverUrl: string | null;
  starred: Flag;
  status: Flag;
  /** 乐观锁版本号，每次保存自增；保存时须回传，成功后用响应值覆盖本地值 */
  revision: number;
  /**
   * 项目级组件库 JSON（M10）：`{ defs, sets, tokens }`。
   * 本地与远程均读写；关系表 API 见 studioComponentHttp / studioTokenHttp。
   * 20260919-chenweihua
   */
  libraryJson?: string | null;
  createBy: string;
  createTime: string;
  updateBy: string;
  updateTime: string;
  /**
   * 该项目的页面数，列表接口随行带回来（20261002-chenweihua）。
   * 单条读取的项目详情不带这个字段，归一化时给 0。
   */
  pageCount: number;
}

/** 页面记录（对应 `studio_page`） */
export interface StudioPageRecord {
  /** 页面独立 id（与画布 / 项目 id 不共用） */
  id: string;
  projectId: string;
  /**
   * 归属画布（页→画布从属）。
   * 本地仓储读写保证非空；旧库/HTTP 迁移期可能缺省，装载时由 mapper 挂到活跃画布。
   */
  canvasId?: string | null;
  pageName: string;
  sortOrder: number;
  width: number;
  height: number;
  /** 画布背景配置的 JSON 字符串 */
  background: string | null;
  /**
   * 页面内容快照的 JSON 字符串。
   * 列表接口刻意不返回该字段（单页可达数 MB），因此这里是可选的：
   * 只有详情接口拿到的对象才有值。
   */
  content?: string | null;
  revision: number;
  /** ISO 时间；非空表示回收站。20260922-chenweihua */
  deletedAt: string | null;
  createBy: string;
  createTime: string;
  updateBy: string;
  updateTime: string;
}

/** 画布记录（对应 `studio_canvas`，文档 17 N1 / N3） */
export interface StudioCanvasRecord {
  id: string;
  projectId: string;
  canvasName: string;
  sortOrder: number;
  folderId: string | null;
  width: number;
  height: number;
  background: string | null;
  /** ISO 时间；非空表示回收站 */
  deletedAt: string | null;
  revision: number;
  createBy: string;
  createTime: string;
  updateBy: string;
  updateTime: string;
}

/** 画布文件夹记录（对应 `studio_folder`，文档 17 C9） */
export interface StudioFolderRecord {
  id: string;
  projectId: string;
  folderName: string;
  sortOrder: number;
  createBy: string;
  createTime: string;
  updateBy: string;
  updateTime: string;
}

/** 项目分页查询参数 */
export interface StudioProjectQuery {
  pageNum: number;
  pageSize: number;
  projectName?: string;
  projectType?: StudioProjectType;
  starred?: Flag;
}

/** 项目分页结果（后端 TableDataInfo 形态） */
export interface StudioProjectPageResult {
  total: number;
  rows: StudioProjectRecord[];
}

/** 新建项目入参 */
export interface StudioProjectCreate {
  projectName: string;
  projectType: StudioProjectType;
  description?: string;
  canvasWidth?: number;
  canvasHeight?: number;
}

/** 更新项目入参：`revision` 必填，后端用它做乐观锁 */
export interface StudioProjectUpdate {
  id: string;
  revision: number;
  projectName?: string;
  description?: string;
  coverUrl?: string;
  canvasWidth?: number;
  canvasHeight?: number;
  /** 项目级组件库 JSON；本地与远程 updateProject 均写入 */
  libraryJson?: string | null;
}

/** 新建页面入参（`sortOrder` 由服务端/本地分配，不要传） */
export interface StudioPageCreate {
  projectId: string;
  /**
   * 页面名。留空则后端按 DEFAULT_PAGE_NAME 兜底 —— 默认文案的真相源只在后端，
   * 前端只在「新建页面」这类需要编号的动作里给建议名（与 canvasName 同一口径）。
   */
  pageName?: string;
  /** 归属画布；本地仓储必填，缺省拒绝新建 */
  canvasId?: string;
  width?: number;
  height?: number;
}

/** 新建画布入参 */
export interface StudioCanvasCreate {
  projectId: string;
  canvasName?: string;
  width?: number;
  height?: number;
  sortOrder?: number;
}

/** 新建文件夹入参（文档 17 C9） */
export interface StudioFolderCreate {
  projectId: string;
  folderName?: string;
  sortOrder?: number;
}

/** 更新文件夹入参 */
export interface StudioFolderUpdate {
  id: string;
  folderName?: string;
  sortOrder?: number;
}

/** 更新画布入参：`revision` 必填 */
export interface StudioCanvasUpdate {
  id: string;
  revision: number;
  canvasName?: string;
  width?: number;
  height?: number;
  background?: string;
  sortOrder?: number;
}

/** 画布排序项 */
export interface StudioCanvasOrderItem {
  id: string;
  sortOrder: number;
}

/** 保存页面入参：`revision` 必填 */
export interface StudioPageSave {
  id: string;
  revision: number;
  pageName?: string;
  width?: number;
  height?: number;
  background?: string;
  content?: string;
  /** 改挂画布时必填有效 canvasId；本地仓储拒绝空串与跨项目 */
  canvasId?: string;
}

/**
 * 页面按 id 差分保存入参（方案 (b)）。
 * 只传新增/变更的完整节点（已 omitRuntimeEvents 去掉 node.events）与被删节点 id，
 * 服务端按 id 合入、走乐观锁；缺省/失败由调用方回退整页 PUT（savePage）。
 * 20261006-chenweihua
 */
export interface StudioPagePatch {
  id: string;
  revision: number;
  /** 新增 + 字段有变的完整节点（ComponentSchema[]，JSON 中 key 为 nodes） */
  upserts: unknown[];
  /** 被删除的节点 id */
  deletes: string[];
  /** 可选视口 {x,y,zoom}：视口有变时携带，不传则顶层 view 原样保留。20261006-chenweihua */
  view?: { x: number; y: number; zoom: number };
}

/** 页面排序项 */
export interface StudioPageOrderItem {
  id: string;
  sortOrder: number;
}

/**
 * 预览一次拉齐包（P2-T29-02）。pages 含 content。
 * 20260923-chenweihua
 * 20261008-chenweihua：移除 etag 字段——后端不再做 304 协商缓存，由 Caffeine 统一缓存。
 */
export interface StudioPreviewBundle {
  project: StudioProjectRecord;
  pages: StudioPageRecord[];
  canvases: StudioCanvasRecord[];
  folders: StudioFolderRecord[];
}

/**
 * 预览保鲜指纹（GET /studio/project/{id}/preview-fingerprint）。
 * 20261028-chenweihua：浏览器端持久缓存（IndexedDB）的协商依据 ——
 * 指纹一致 ⇒ 本地缓存的 bundle 就是最新数据，直接渲染；
 * 不一致 ⇒ 重拉完整 bundle。projectId 与 revision 都按字符串/数字原样透出。
 */
export interface StudioPreviewFingerprint {
  projectId: string;
  projectRevision: number;
  /** 32 位 MD5；服务端实时聚合，绝不缓存 */
  fingerprint: string;
}

/**
 * Studio 仓储接口
 *
 * 20260916-chenweihua: 抽接口便于单测。
 * 20260920-chenweihua: 默认走 HTTP（`httpStudioRepository`）。
 * 20261002-chenweihua: 本地实现已整体移除，接口只留 HTTP 一种落地；
 * 保留接口本身是为了让调用方依赖抽象、单测可注入替身。
 *
 * 当前覆盖项目 / 页面 / 画布 / 文件夹链路。
 */
export interface StudioRepository {
  // ---------- 项目 ----------
  listProjects(query: StudioProjectQuery): Promise<StudioProjectPageResult>;
  getProject(id: string): Promise<StudioProjectRecord>;
  /** @returns 新项目 ID */
  createProject(data: StudioProjectCreate): Promise<string>;
  /** @returns 保存后的新 revision（必须用它覆盖本地值，否则第二次保存必冲突） */
  updateProject(data: StudioProjectUpdate): Promise<number>;
  deleteProjects(ids: string[]): Promise<void>;
  toggleProjectStar(id: string, starred: Flag): Promise<void>;

  /**
   * 预览冷路径一次拉齐（含全页 content）。P2-T29-02。
   * 20261008-chenweihua：不再使用 If-None-Match/304——缓存移到后端 Caffeine
   * （保存时 @CacheEvict 失效），前端始终从后台读最新数据。
   */
  getPreviewBundle(projectId: string): Promise<StudioPreviewBundle>;

  /**
   * 预览保鲜指纹（20261028-chenweihua）。几百字节，服务端实时聚合不缓存。
   * 供 previewPersistCache 协商：一致用本地缓存秒开，不一致重拉 bundle。
   */
  getPreviewFingerprint(projectId: string): Promise<StudioPreviewFingerprint>;

  // ---------- 页面 ----------
  listPages(projectId: string): Promise<StudioPageRecord[]>;
  getPage(id: string): Promise<StudioPageRecord>;
  /** @returns 新页面 ID */
  createPage(data: StudioPageCreate): Promise<string>;
  /** @returns 保存后的新 revision */
  savePage(data: StudioPageSave): Promise<number>;
  /**
   * 页面按 id 差分保存（方案 (b)）。返回新 revision（乐观锁 +1）。
   * 仅当差分发到可靠且非全量时走此路径；失败/存疑由调用方回退整页 PUT（savePage）。
   * 20261006-chenweihua
   */
  savePagePatch(data: StudioPagePatch): Promise<number>;
  updatePageOrder(orders: StudioPageOrderItem[]): Promise<void>;
  /** 软删进回收站 */
  deletePages(ids: string[]): Promise<void>;
  /** 回收站页面列表。20260922-chenweihua */
  listTrashPages(projectId: string): Promise<StudioPageRecord[]>;
  /** 从回收站恢复页面 */
  restorePages(ids: string[]): Promise<void>;
  /** 回收站彻底删除页面 */
  purgePages(ids: string[]): Promise<void>;

  // ---------- 画布（文档 17 N1 / N3）----------
  listCanvases(projectId: string): Promise<StudioCanvasRecord[]>;
  /** 回收站画布列表 */
  listTrashCanvases(projectId: string): Promise<StudioCanvasRecord[]>;
  getCanvas(id: string): Promise<StudioCanvasRecord>;
  createCanvas(data: StudioCanvasCreate): Promise<string>;
  /** @returns 新 revision */
  updateCanvas(data: StudioCanvasUpdate): Promise<number>;
  updateCanvasOrder(orders: StudioCanvasOrderItem[]): Promise<void>;
  /** 软删进回收站 */
  deleteCanvases(ids: string[]): Promise<void>;
  /** 从回收站恢复 */
  restoreCanvases(ids: string[]): Promise<void>;
  /** 回收站彻底删除 */
  purgeCanvases(ids: string[]): Promise<void>;
  /** 画布移入/移出文件夹；folderId=null 回根 */
  assignCanvasFolder(canvasId: string, folderId: string | null): Promise<void>;

  // ---------- 文件夹（文档 17 C9）----------
  listFolders(projectId: string): Promise<StudioFolderRecord[]>;
  getFolder(id: string): Promise<StudioFolderRecord>;
  createFolder(data: StudioFolderCreate): Promise<string>;
  updateFolder(data: StudioFolderUpdate): Promise<void>;
  deleteFolders(ids: string[]): Promise<void>;
}
