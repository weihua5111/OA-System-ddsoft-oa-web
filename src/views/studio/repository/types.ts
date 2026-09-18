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
 * 因此本目录的约定是：**归一化只发生在 remote 实现里**（见 `remote/httpStudioRepository.ts` 的
 * `toNumber`），类型定义对外一律声明为 number / string，业务代码拿到手就是干净的。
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
  createBy: string;
  createTime: string;
  updateBy: string;
  updateTime: string;
}

/** 页面记录（对应 `studio_page`） */
export interface StudioPageRecord {
  id: string;
  projectId: string;
  /** 归属画布；旧库/旧接口可能缺省 */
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
  createBy: string;
  createTime: string;
  updateBy: string;
  updateTime: string;
}

/** 画布记录（对应 `studio_canvas`，文档 17 N1） */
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
}

/** 新建页面入参（`sortOrder` 由服务端分配，不要传） */
export interface StudioPageCreate {
  projectId: string;
  pageName: string;
  /** 归属画布；缺省时后端可不填（迁移期） */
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
  canvasId?: string;
}

/** 页面排序项 */
export interface StudioPageOrderItem {
  id: string;
  sortOrder: number;
}

/**
 * Studio 仓储接口
 *
 * 20260916-chenweihua: 只走后端（R3 决策），因此只有一个实现 `HttpStudioRepository`。
 * 仍然抽接口，是因为编辑器核心算法（布局 / 布尔 / 参考线）要能在单测里跑，
 * 不能每次都依赖后端；将来若要加「本地草稿兜底」，加一个实现即可，业务代码不动。
 *
 * 当前只覆盖 M3 要打通的「项目 + 页面」链路（首屏列表与编辑器保存循环都只用到这两块）。
 * 组件 / 组件集 / 变量 / 版本 / 评论 / 素材的读写，在后端接口已被前端真正消费的里程碑（M5/M10/M11）
 * 接入时再补 —— 提前写出来只会成为没有调用方的死代码。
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
  countProjectPages(projectId: string): Promise<number>;

  // ---------- 页面 ----------
  listPages(projectId: string): Promise<StudioPageRecord[]>;
  getPage(id: string): Promise<StudioPageRecord>;
  /** @returns 新页面 ID */
  createPage(data: StudioPageCreate): Promise<string>;
  /** @returns 保存后的新 revision */
  savePage(data: StudioPageSave): Promise<number>;
  updatePageOrder(orders: StudioPageOrderItem[]): Promise<void>;
  deletePages(ids: string[]): Promise<void>;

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
