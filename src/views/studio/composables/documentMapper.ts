/**
 * 20260916-chenweihua
 * 后端项目/页面记录 ↔ 前端文档模型 的纯函数转换。
 *
 * 依赖：../types、../core/constants
 * 被依赖：composables/useDocumentSession.ts、useDocumentSession.spec.ts
 * 约束：
 *   1. 这里不允许引入 repository / store / vue 的运行时代码 —— 必须保持纯函数，
 *      否则单测就得把请求层一起拖进来。`../repository/types` 只是类型声明，
 *      `import type` 在编译后被完全擦除（前后端记录形状的单一出处，不值得复制一份）。
 *   2. 后端没有的字段（docNo、项目级背景、统计数）只在这里兜底，
 *      改契约先改这里，别让组件层出现「猜默认值」的散落逻辑。
 */

import { MAX_CONTENT_CHARS } from '../core/constants';
import { createCanvas, ensureDocumentCanvasTree } from '../core/canvas';
import { parseLibrary } from '../core/component/library';
import { normalizeGuides } from '../core/guides';
import { normalizePagePreview } from '../core/previewSettings';
import type {
  StudioCanvasRecord,
  StudioFolderRecord,
  StudioPageRecord,
  StudioProjectRecord
} from '../repository/types';
import type {
  CanvasBackground,
  ComponentSchema,
  PageAccessFlags,
  PageContent,
  StudioCanvas,
  StudioDocument,
  StudioFolder,
  StudioPage
} from '../types';

/** 后端时间字符串 → 毫秒时间戳。解析失败给 0：文档模型需要 number，但不参与任何排序 */
function toTimestamp(value: string): number {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * 页面内容反序列化结果（含自愈统计）。
 * 20260918-chenweihua: T21-04 坏数据不白屏。
 */
export interface PageContentParseResult {
  content: PageContent;
  /** JSON 整段损坏 */
  corrupt: boolean;
  /** 因缺 id/type 丢弃的节点数 */
  droppedNodes: number;
}

/** 空视图状态。新页/坏数据共用，保证 view 三个字段永远齐全 */
function emptyView() {
  return { x: 0, y: 0, zoom: 1 };
}

/** 把 content.view 收成合法三元组；缺/坏回落默认，避免 NaN 变换。20260922-chenweihua */
function normalizeView(raw: unknown): { x: number; y: number; zoom: number } {
  if (!raw || typeof raw !== 'object') return emptyView();
  const v = raw as { x?: unknown; y?: unknown; zoom?: unknown };
  const x = typeof v.x === 'number' && Number.isFinite(v.x) ? v.x : 0;
  const y = typeof v.y === 'number' && Number.isFinite(v.y) ? v.y : 0;
  const zoom = typeof v.zoom === 'number' && Number.isFinite(v.zoom) && v.zoom > 0 ? v.zoom : 1;
  return { x, y, zoom };
}

/** 节点最低合法性：有非空 id + type，否则丢弃以免拖垮渲染 */
function isUsableNode(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const node = value as { id?: unknown; type?: unknown };
  return typeof node.id === 'string' && node.id.length > 0 && typeof node.type === 'string' && node.type.length > 0;
}

/**
 * 页面内容反序列化（带自愈统计）。
 * content 是我们自己生成的 JSON，但落库后可能被截断或手工改过。
 * events/variables/preview/workspaceBackground：有则保留，无则不写字段（旧文档读默认、不回写）。20260923-chenweihua
 */
export function parsePageContent(raw: string | null | undefined): PageContentParseResult {
  if (!raw) {
    return {
      content: { nodes: [], comments: [], view: emptyView(), background: null, guides: [] },
      corrupt: false,
      droppedNodes: 0
    };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<PageContent>;
    const rawNodes = Array.isArray(parsed.nodes) ? parsed.nodes : [];
    const nodes = rawNodes.filter(isUsableNode) as PageContent['nodes'];
    const content: PageContent = {
      nodes,
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      view: normalizeView(parsed.view),
      background: parsed.background ?? null,
      guides: normalizeGuides(parsed.guides)
    };
    // 仅当落库里已有数组才挂上，避免给旧页制造空 events/variables 并回写
    if (Array.isArray(parsed.events)) content.events = parsed.events;
    if (Array.isArray(parsed.variables)) content.variables = parsed.variables;
    const preview = normalizePagePreview(parsed.preview);
    if (preview) content.preview = preview;
    if (typeof parsed.workspaceBackground === 'string' && parsed.workspaceBackground.trim()) {
      content.workspaceBackground = parsed.workspaceBackground.trim();
    }
    if (Array.isArray(parsed.breakpoints) && parsed.breakpoints.length > 0) {
      content.breakpoints = parsed.breakpoints as PageContent['breakpoints'];
    }
    if (typeof parsed.activeBreakpointId === 'string' && parsed.activeBreakpointId.trim()) {
      content.activeBreakpointId = parsed.activeBreakpointId.trim();
    }
    return {
      content,
      corrupt: false,
      droppedNodes: rawNodes.length - nodes.length
    };
  } catch {
    // 内容损坏时保留空页而不是抛错：用户还能看到页面结构并重画，比白屏可挽回
    return {
      content: { nodes: [], comments: [], view: emptyView(), background: null, guides: [] },
      corrupt: true,
      droppedNodes: 0
    };
  }
}

/**
 * 页面内容反序列化。
 * content 是我们自己生成的 JSON 字符串，但落库后可能被手工改过或截断，
 * 任何字段缺失都回落到合法默认值 —— 坏数据不能让整页白屏。
 */
export function toPageContent(raw: string | null | undefined): PageContent {
  return parsePageContent(raw).content;
}

/** 画布背景 JSON → 模型；坏数据当 null（继承文档） */
function toCanvasBackground(raw: string | null | undefined): CanvasBackground | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CanvasBackground;
  } catch {
    return null;
  }
}

/** 回收站时间：ISO / 空格分隔 → 毫秒；垃圾值当 null（当活跃画布） */
function toDeletedAt(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const ts = toTimestamp(raw);
  return ts === 0 ? null : ts;
}

/**
 * 有画布记录时：按 page.canvasId 挂页。
 * 仅「无 canvasId」的页挂到首个活跃画布（迁移兜底）。
 * canvasId 有值但不在本批画布里（常见：画布在回收站，listCanvases 未带回）→ 跳过，勿偷挂，否则刷新后回收站页会并进活跃画布。
 * 无画布记录时：canvases 置空，交给 ensureDocumentCanvasTree 用 pages 包一层。
 * 20260918-chenweihua
 */
function buildCanvasesFromRecords(canvasRecords: StudioCanvasRecord[], pages: StudioPage[]): StudioCanvas[] {
  const byId = new Map<string, StudioPage[]>();
  for (const record of canvasRecords) {
    byId.set(record.id, []);
  }
  const orphans: StudioPage[] = [];
  for (const page of pages) {
    if (page.canvasId) {
      const bucket = byId.get(page.canvasId);
      if (bucket) bucket.push(page);
      // 有 canvasId 但不在本批 → 属回收站/未知画布，不迁入活跃树
    } else {
      orphans.push(page);
    }
  }

  const canvases = canvasRecords
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(record => {
      const owned = byId.get(record.id) ?? [];
      owned.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      const canvas = createCanvas(
        record.canvasName,
        { width: record.width, height: record.height },
        {
          id: record.id,
          sortOrder: record.sortOrder,
          folderId: record.folderId,
          background: toCanvasBackground(record.background),
          pages: owned
        }
      );
      // createCanvas 固定 deletedAt=null；回收站时间从记录覆盖
      canvas.deletedAt = toDeletedAt(record.deletedAt);
      return canvas;
    });

  if (orphans.length > 0) {
    const host = canvases.find(c => c.deletedAt === null) ?? canvases[0];
    if (host) {
      for (const page of orphans) {
        page.canvasId = host.id;
        host.pages.push(page);
      }
      host.pages.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    }
  }

  return canvases;
}

/**
 * toDocument 的入参收拢对象。
 * 20261001-chenweihua: 由 5 位置参数改为 Options 对象，满足 max-params=3。
 */
export interface ToDocumentOptions {
  /** 页面记录（列表壳/详情混合，缺 content 自动转壳页） */
  pageRecords: StudioPageRecord[];
  /** 画布记录；缺省时仍走「pages 包默认画布」升格 */
  canvasRecords?: StudioCanvasRecord[];
  /** 文件夹记录（文档 17 C9） */
  folderRecords?: StudioFolderRecord[];
  /** 可选：收集坏数据自愈统计（T21-04） */
  heal?: DocumentHealStats;
}

/** 页面记录 → StudioPage[]（列表壳/详情混合，含坏数据自愈）。20261001-chenweihua */
function buildPagesFromRecords(pageRecords: StudioPageRecord[], heal?: DocumentHealStats): StudioPage[] {
  return pageRecords.map((record, index) => {
    // 列表壳无 content → stub；详情有 content → 完整页。20260924-chenweihua
    if (record.content === undefined || record.content === null || record.content === '') {
      return pageStubFromMeta(record, index);
    }
    return pageFromRecord(record, index, heal);
  });
}

/** 文件夹记录 → 模型（按 sortOrder 排序）。20261001-chenweihua */
function buildFoldersFromRecords(folderRecords: StudioFolderRecord[]): StudioFolder[] {
  return folderRecords
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(record => ({
      id: record.id,
      name: record.folderName,
      sortOrder: record.sortOrder
    }));
}

/** 画布级非画布底色：从 libraryJson map 灌回各 canvas。20260923-chenweihua */
function applyCanvasWorkspaceBackground(canvases: StudioCanvas[], canvasBgMap?: Record<string, string>): void {
  if (!canvasBgMap) return;
  for (const canvas of canvases) {
    const color = canvasBgMap[canvas.id];
    if (color) canvas.workspaceBackground = color;
  }
}

/**
 * 页 → libraryJson.pageFlags 的一项；三项全空返回 undefined（不落库）。
 * 20261216-chenweihua
 */
export function toPageFlagEntry(page: StudioPage): PageAccessFlags | undefined {
  if (!page.hidden && !page.locked && !page.accessHash) return undefined;
  return {
    ...(page.hidden === true ? { hidden: true } : {}),
    ...(page.locked === true ? { locked: true } : {}),
    ...(page.accessHash ? { accessHash: page.accessHash } : {})
  };
}

/**
 * 扁平页列表 → pageId → 标记映射；无标记返回 undefined（序列化时不写字段）。
 * 认 value.pages 而非 canvas 树：老文档的 canvas 树由 ensureDocumentCanvasTree 现造，
 * pages 才是两端共用的同一批对象引用。20261216-chenweihua
 */
export function collectPageFlags(pages: StudioPage[]): Record<string, PageAccessFlags> | undefined {
  let out: Record<string, PageAccessFlags> | null = null;
  for (const page of pages) {
    const entry = toPageFlagEntry(page);
    if (entry) (out ??= {})[page.id] = entry;
  }
  return out ?? undefined;
}

/**
 * libraryJson.pageFlags → 灌回页对象（隐藏/锁定/口令）。
 * 页记录本身没有这些列，只能从项目库回来；缺键不动（页对象默认 undefined）。20261216-chenweihua
 */
function applyPageFlags(pages: StudioPage[], flags?: Record<string, PageAccessFlags>): void {
  if (!flags) return;
  for (const page of pages) {
    const flag = flags[page.id];
    if (!flag) continue;
    if (flag.hidden) page.hidden = true;
    if (flag.locked) page.locked = true;
    if (flag.accessHash) page.accessHash = flag.accessHash;
  }
}

/**
 * libraryJson → StudioDocument 的 library 字段（有才挂，避免旧文档读默认、不回写）。
 * 20261001-chenweihua: 从 toDocument 拆出，降低主函数圈复杂度。
 */
function buildLibraryFields(library: ReturnType<typeof parseLibrary>) {
  return {
    componentDefs: library.defs,
    componentSets: library.sets,
    tokenCollections: library.tokens,
    ...(library.variables?.length ? { variables: library.variables } : {}),
    ...(library.dataSources?.length ? { dataSources: library.dataSources } : {}),
    ...(library.textStyles?.length ? { textStyles: library.textStyles } : {}),
    ...(library.workspaceBackground ? { workspaceBackground: library.workspaceBackground } : {})
  };
}

/**
 * 项目 + 页面记录（+ 可选画布 / 文件夹）→ 前端文档模型。
 * 单独导出给单测：这里是契约转换的核心，字段对错只能靠用例守住。
 * 20260918-chenweihua: 第三参为画布列表；缺省时仍走「pages 包默认画布」升格。
 * 20260918-chenweihua: 第四参为文件夹列表（文档 17 C9）。
 * 20260918-chenweihua: 第五参可选，收集坏数据自愈统计（T21-04）。
 * 20261001-chenweihua: 尾四参收拢为 options（P11，满足 max-params=3）。
 */
export interface DocumentHealStats {
  /** content JSON 整段损坏的页数 */
  corruptPages: number;
  /** 因缺 id/type 丢弃的节点总数 */
  droppedNodes: number;
}

export function createHealStats(): DocumentHealStats {
  return { corruptPages: 0, droppedNodes: 0 };
}

/**
 * 列表壳页：无 content，打开时不解析大 JSON。
 * contentReady=false，切页 / 空闲时再 hydrate。20260924-chenweihua（D19.14）
 */
export function pageStubFromMeta(record: StudioPageRecord, index = 0): StudioPage {
  return {
    id: record.id,
    canvasId: record.canvasId ?? '',
    name: record.pageName,
    sortOrder: record.sortOrder ?? index,
    components: [],
    comments: [],
    view: { x: 0, y: 0, zoom: 1 },
    background: null,
    guides: [],
    contentReady: false
  };
}

/**
 * 详情记录 → 完整页（含 content 解析与自愈计数）。
 * 20260924-chenweihua（D19.14）
 */
export function pageFromRecord(record: StudioPageRecord, index = 0, heal?: DocumentHealStats): StudioPage {
  const parsed = parsePageContent(record.content);
  if (heal) {
    if (parsed.corrupt) heal.corruptPages += 1;
    heal.droppedNodes += parsed.droppedNodes;
  }
  const content = parsed.content;
  const page: StudioPage = {
    id: record.id,
    canvasId: record.canvasId ?? '',
    name: record.pageName,
    sortOrder: record.sortOrder ?? index,
    components: content.nodes,
    comments: content.comments,
    view: content.view,
    background: content.background,
    guides: content.guides ?? [],
    deletedAt: toDeletedAt(record.deletedAt),
    contentReady: true
  };
  if (content.events) page.events = content.events;
  if (content.variables) page.variables = content.variables;
  if (content.preview) page.preview = content.preview;
  if (content.workspaceBackground) page.workspaceBackground = content.workspaceBackground;
  if (content.breakpoints?.length) page.breakpoints = content.breakpoints;
  if (content.activeBreakpointId) page.activeBreakpointId = content.activeBreakpointId;
  return page;
}

/**
 * 把详情 content 写进已有页壳（保 id/canvasId/name/sortOrder）。
 * 返回 false 表示页不存在。20260924-chenweihua（D19.14）
 */
export function applyPageRecordContent(page: StudioPage, record: StudioPageRecord, heal?: DocumentHealStats): void {
  const hydrated = pageFromRecord(record, page.sortOrder ?? 0, heal);
  page.components = hydrated.components;
  page.comments = hydrated.comments;
  page.view = hydrated.view;
  page.background = hydrated.background;
  page.guides = hydrated.guides;
  page.events = hydrated.events;
  page.variables = hydrated.variables;
  page.preview = hydrated.preview;
  page.workspaceBackground = hydrated.workspaceBackground;
  page.breakpoints = hydrated.breakpoints;
  page.activeBreakpointId = hydrated.activeBreakpointId;
  page.contentReady = true;
  // 名称以服务端为准（列表与详情可能短暂不一致）
  if (record.pageName?.trim()) page.name = record.pageName.trim();
}

export function toDocument(project: StudioProjectRecord, options: ToDocumentOptions): StudioDocument {
  const { pageRecords, canvasRecords = [], folderRecords = [], heal } = options;
  const pages = buildPagesFromRecords(pageRecords, heal);
  const canvases = canvasRecords.length > 0 ? buildCanvasesFromRecords(canvasRecords, pages) : [];
  const firstActive = canvases.find(c => c.deletedAt === null) ?? canvases[0];
  const folders = buildFoldersFromRecords(folderRecords);
  const library = parseLibrary(project.libraryJson);
  // 画布级非画布底色：从 libraryJson map 灌回各 canvas。20260923-chenweihua
  applyCanvasWorkspaceBackground(canvases, library.canvasWorkspaceBackground);
  // 页级隐藏/锁定/口令标记随项目库回来（studio_page 无对应列）。20261216-chenweihua
  applyPageFlags(pages, library.pageFlags);

  const doc: StudioDocument = {
    id: project.id,
    // 后端项目模型没有业务编号字段（文档 08 §7.4 契约缺口），恒留空。
    // StudioDocument.docNo 已标 @deprecated（生产无读取点）；真要补编号得先加列 + 接口。20261006-chenweihua
    docNo: '',
    name: project.projectName,
    // 后端 projectType 只是文档的「起始倾向」，不是能力门禁：
    // 设计 / 原型 / 白板在前端是融合的（见 route.ts 说明），任何人都能往白板里拖设计组件、反过来也成立。
    // 因此 proto 与 design 归到同一个模式，whiteboard 单独保留仅用于默认背景与首屏素材分类
    mode: project.projectType === 'whiteboard' ? 'whiteboard' : 'design',
    width: firstActive?.width ?? project.canvasWidth,
    height: firstActive?.height ?? project.canvasHeight,
    // 项目/文档级画板背景随 libraryJson 落库（「全部页」写入的那一层）；无则 none。
    // 20261006-chenweihua：此前写死 none，导致「全部页」改的背景刷新即丢。
    background: library.background ?? { type: 'none' },
    canvases,
    folders,
    // 全局运行期变量 / 数据源 / 文本样式 / 非画布底色随 libraryJson；无则不写字段
    ...buildLibraryFields(library),
    currentCanvasId: firstActive?.id ?? '',
    pages,
    currentPageId: pages[0]?.id ?? '',
    thumbnail: project.coverUrl ?? '',
    starred: project.starred === '1',
    ownerId: project.createBy || null,
    pageCount: pages.length,
    componentCount: pages.reduce((sum, page) => sum + page.components.length, 0),
    createdAt: toTimestamp(project.createTime),
    updatedAt: toTimestamp(project.updateTime)
  };

  return ensureDocumentCanvasTree(doc);
}
/**
 * 页面 → PageContent 对象（尚未 stringify）。
 * 供同步/异步序列化共用。20260923-chenweihua（P2-T38-01）
 */
export function buildPageContent(page: StudioPage, options?: { omitRuntimeEvents?: boolean }): PageContent {
  const content: PageContent = {
    nodes: page.components,
    comments: page.comments,
    view: page.view,
    background: page.background,
    guides: page.guides ?? []
  };
  // 有才写：避免旧页首次保存被补上空事件/变量/预览
  if (!options?.omitRuntimeEvents) {
    if (page.events) content.events = page.events;
    if (page.variables) content.variables = page.variables;
  } else if (page.components.some(hasNodeEvents)) {
    // 节点事件也要从 content 树摘掉：否则 omit 页级仍把节点 events 双写进 JSON
    content.nodes = stripNodeEvents(page.components);
  }
  if (page.preview) content.preview = page.preview;
  if (page.workspaceBackground) content.workspaceBackground = page.workspaceBackground;
  if (page.breakpoints?.length) content.breakpoints = page.breakpoints;
  if (page.activeBreakpointId) content.activeBreakpointId = page.activeBreakpointId;
  return content;
}

function assertContentLength(json: string, pageName: string): string {
  if (json.length > MAX_CONTENT_CHARS) {
    // 后端 StudioPageApplicationService 是同一上限；长度口径一致（都按 UTF-16 码元计）
    throw new Error(`页面「${pageName}」内容 ${json.length} 字符，超过上限 ${MAX_CONTENT_CHARS}，请拆分页面`);
  }
  return json;
}

/**
 * 页面 → 落库 JSON。超限在这里先拦，提示比后端的通用报错可读。
 * @param options.omitRuntimeEvents 独立表已接管时省略 events/variables，避免双写。20260923-chenweihua
 */
export function serializePage(page: StudioPage, options?: { omitRuntimeEvents?: boolean }): string {
  return assertContentLength(JSON.stringify(buildPageContent(page, options)), page.name);
}

/**
 * 页面 → 落库 JSON（异步签名，内部同步执行）。
 *
 * 20261007-chenweihua：原实现在组件数 ≥ SERIALIZE_WORKER_THRESHOLD 时把 stringify 交给
 * 常驻 Worker，已由量尺实测证伪并停用（`20261006-Studio性能与架构优化方案.md` §7.8 三）：
 * postMessage 要在主线程先付一次整页对象图的深拷贝，按真实桶载荷（2 519 806 字符）实测
 * `structuredClone` 6.7 ms + Worker 往返 64.5 ms，而主线程直接 stringify 只有 9.3 ms ——
 * 主线程阻塞没变小（约 10 ms vs 9.3 ms），墙上反而多 55 ms。故一律走主线程。
 *
 * 保留 async 签名：调用方（保存链路）本就 await，改签名收益为零、改动面却会扩散。
 * 小页仍与 `serializePage` 结果逐字一致（有单测锁住）。
 */
export async function serializePageAsync(page: StudioPage, options?: { omitRuntimeEvents?: boolean }): Promise<string> {
  return serializePage(page, options);
}

/**
 * 兼容历史/外部导入的嵌套节点 JSON：规范模型是 parentId 扁平结构（见 types/schema.ts
 * ComponentSchema），children 仅可能出现在反序列化的旧内容里，故在本文件内做本地扩展。
 */
type ComponentSchemaTreeNode = ComponentSchema & { children?: ComponentSchemaTreeNode[] };

function asTreeNode(node: ComponentSchema): ComponentSchemaTreeNode {
  return node as ComponentSchemaTreeNode;
}

function hasNodeEvents(node: ComponentSchema): boolean {
  if (node.events?.length) return true;
  return Boolean(asTreeNode(node).children?.some(hasNodeEvents));
}

/** 深拷贝节点树并去掉 events，不改内存里的活对象 */
function stripNodeEvents(nodes: ComponentSchema[]): ComponentSchema[] {
  return nodes.map(node => {
    const next: ComponentSchemaTreeNode = { ...node };
    delete next.events;
    const children = asTreeNode(node).children;
    if (children?.length) next.children = stripNodeEvents(children);
    return next;
  });
}
