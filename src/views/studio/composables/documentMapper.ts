/**
 * 20260916-chenweihua
 * 后端项目/页面记录 ↔ 前端文档模型 的纯函数转换。
 *
 * 依赖：../types、../core/constants
 * 被依赖：composables/useDocumentSession.ts、useDocumentSession.spec.ts
 * 约束：
 *   1. 这里不允许引入 repository / store / vue 的**运行时**代码 —— 必须保持纯函数，
 *      否则单测就得把请求层一起拖进来。`../repository/types` 只是类型声明，
 *      `import type` 在编译后被完全擦除（前后端记录形状的单一出处，不值得复制一份）。
 *   2. 后端没有的字段（docNo、项目级背景、统计数）只在这里兜底，
 *      改契约先改这里，别让组件层出现「猜默认值」的散落逻辑。
 */

import { MAX_CONTENT_CHARS } from '../core/constants';
import { ensureDocumentCanvasTree } from '../core/canvas';
import { normalizeGuides } from '../core/guides';
import type { StudioPageRecord, StudioProjectRecord } from '../repository/types';
import type { PageContent, StudioDocument, StudioPage } from '../types';

/** 后端时间字符串 → 毫秒时间戳。解析失败给 0：文档模型需要 number，但不参与任何排序 */
function toTimestamp(value: string): number {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/** 空视图状态。新页/坏数据共用，保证 view 三个字段永远齐全 */
function emptyView() {
  return { x: 0, y: 0, zoom: 1 };
}

/**
 * 页面内容反序列化。
 * content 是我们自己生成的 JSON 字符串，但落库后可能被手工改过或截断，
 * 任何字段缺失都回落到合法默认值 —— 坏数据不能让整页白屏。
 */
export function toPageContent(raw: string | null | undefined): PageContent {
  if (!raw) {
    return { nodes: [], comments: [], view: emptyView(), background: null, guides: [] };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<PageContent>;
    return {
      nodes: Array.isArray(parsed.nodes) ? parsed.nodes : [],
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      view: parsed.view ?? emptyView(),
      background: parsed.background ?? null,
      guides: normalizeGuides(parsed.guides)
    };
  } catch {
    // 内容损坏时保留空页而不是抛错：用户还能看到页面结构并重画，比白屏可挽回
    return { nodes: [], comments: [], view: emptyView(), background: null, guides: [] };
  }
}

/**
 * 项目 + 页面记录 → 前端文档模型。
 * 单独导出给单测：这里是契约转换的核心，字段对错只能靠用例守住。
 */
export function toDocument(project: StudioProjectRecord, pageRecords: StudioPageRecord[]): StudioDocument {
  const pages: StudioPage[] = pageRecords.map((record, index) => {
    const content = toPageContent(record.content);
    return {
      id: record.id,
      // 后端尚未回传 canvasId 时先空串，ensureDocumentCanvasTree 会包进默认画布
      canvasId: record.canvasId ?? '',
      name: record.pageName,
      sortOrder: record.sortOrder ?? index,
      components: content.nodes,
      comments: content.comments,
      view: content.view,
      background: content.background,
      guides: content.guides ?? []
    };
  });

  const doc: StudioDocument = {
    id: project.id,
    // 后端项目模型没有业务编号字段（文档 08 §7.4 契约缺口），先留空，别在组件层猜
    docNo: '',
    name: project.projectName,
    // 后端 projectType 只是文档的「起始倾向」，不是能力门禁：
    // 设计 / 原型 / 白板在前端是融合的（见 route.ts 说明），任何人都能往白板里拖设计组件、反过来也成立。
    // 因此 proto 与 design 归到同一个模式，whiteboard 单独保留仅用于默认背景与首屏素材分类
    mode: project.projectType === 'whiteboard' ? 'whiteboard' : 'design',
    width: project.canvasWidth,
    height: project.canvasHeight,
    // 项目级背景暂无落库字段，none 表示不画背景
    background: { type: 'none' },
    canvases: [],
    currentCanvasId: '',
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

/** 页面 → 落库 JSON。超限在这里先拦，提示比后端的通用报错可读 */
export function serializePage(page: StudioPage): string {
  const content: PageContent = {
    nodes: page.components,
    comments: page.comments,
    view: page.view,
    background: page.background,
    guides: page.guides ?? []
  };
  const json = JSON.stringify(content);
  if (json.length > MAX_CONTENT_CHARS) {
    // 后端 StudioPageApplicationService 是同一上限；长度口径一致（都按 UTF-16 码元计）
    throw new Error(`页面「${page.name}」内容 ${json.length} 字符，超过上限 ${MAX_CONTENT_CHARS}，请拆分页面`);
  }
  return json;
}
