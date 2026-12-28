/**
 * STUDIO-AI-03-WP1：UI Document v2 协议类型与校验结果结构。
 *
 * 真源：后端契约 `spec/studio/ui-document-v2.schema.json`（同一份 Schema 同时驱动
 * 前端校验器与后续后端 Java 校验器）；本文件只声明与 Schema 对齐的 TS 类型，
 * 不复制一份字段约束规则。
 *
 * 约束：
 *   1. v2 的 nodes / comments / view / background / guides / preview / workspaceBackground /
 *      breakpoints / activeBreakpointId 全部沿用既有 `types/schema.ts` 的 PageContent 口径；
 *   2. v2 新增 dataSources / variables / events / theme 四个顶层域，分别与既有
 *      libraryJson.dataSources / studio_variable / studio_event / tokenCollections+textStyles 对齐；
 *   3. 本模块不引入平行存储，映射函数见 `mapping.ts`。
 *
 * 20261227-chenweihua
 */

import type { DesignBreakpoint } from '../../types/breakpoints';
import type { DataSource } from '../../types/datasource';
import type { StudioEvent, VariableDef } from '../../types/event';
import type { CanvasBackground } from '../../types/paint';
import type { CommentPin, ComponentSchema, Guide, PagePreviewSettings, ViewState } from '../../types/schema';
import type { TextStyleDef } from '../../types/textStyle';
import type { TokenCollection } from '../../types/token';
import type { JsonSchemaObject } from './jsonSchema';

/** v2 文档版本常量；Schema 根 `version` 使用 const 锁定为 "2.0" */
export const UI_DOCUMENT_VERSION = '2.0' as const;
export type UiDocumentVersion = typeof UI_DOCUMENT_VERSION;

/** Schema 路径覆盖环境变量（测试 / CI 用） */
export const UI_DOCUMENT_SCHEMA_ENV = 'STUDIO_UI_DOC_V2_SCHEMA_PATH';

/** 默认主题模式：与既有 token 模式约定一致（浅色 / 深色） */
export type UiDocumentColorScheme = 'light' | 'dark' | 'auto';

/**
 * 主题域：只引用既有 Design Token / 文本样式，不新建平行 token 体系。
 * - mode：当前 TokenCollection.modes[].id（通常 light / dark）；
 * - tokenCollectionIds：引用 libraryJson.tokens[].id（TokenCollection）；
 * - textStyleIds：引用 libraryJson.textStyles[].id（TextStyleDef）；
 * - tokens：语义别名 → 既有 token 名称/id 的映射，只存映射不存 token 值本体。
 */
export interface UiDocumentTheme {
  mode: string;
  colorScheme?: UiDocumentColorScheme;
  tokenCollectionIds?: string[];
  textStyleIds?: string[];
  tokens?: Record<string, string>;
}

/** 可选元信息（不参与节点/域语义校验） */
export interface UiDocumentMeta {
  source?: string;
  name?: string;
  pageId?: string;
  projectId?: string;
  createdAt?: string;
  generator?: string;
  upgradedFrom?: string;
  [key: string]: unknown;
}

/** UI Document v2 文档（root） */
export interface UiDocumentV2 {
  version: UiDocumentVersion;
  meta?: UiDocumentMeta;
  nodes: ComponentSchema[];
  comments?: CommentPin[];
  view?: ViewState;
  background?: CanvasBackground | null;
  guides?: Guide[];
  preview?: PagePreviewSettings;
  workspaceBackground?: string;
  breakpoints?: DesignBreakpoint[];
  activeBreakpointId?: string;
  dataSources: DataSource[];
  variables: VariableDef[];
  events: StudioEvent[];
  theme: UiDocumentTheme;
}

/**
 * v1 页面内容形状（studio_page.content 的旧形态）：`{nodes:[...], comments?, view?, background?, guides?}`，
 * 另兼容既有 PageContent 可选字段（events/variables/preview/workspaceBackground/breakpoints 等）。
 * `dataSources/theme/meta` 仅在「保留 v2 字段的 v1 兼容输出」中出现，同样可被 readDocument 读取并还原。
 */
export interface UiDocumentV1 {
  nodes?: ComponentSchema[];
  comments?: CommentPin[];
  view?: ViewState;
  background?: CanvasBackground | null;
  guides?: Guide[];
  events?: StudioEvent[];
  variables?: VariableDef[];
  preview?: PagePreviewSettings;
  workspaceBackground?: string;
  breakpoints?: DesignBreakpoint[];
  activeBreakpointId?: string;
  dataSources?: DataSource[];
  theme?: UiDocumentTheme;
  meta?: UiDocumentMeta;
  [key: string]: unknown;
}

/** 校验问题级别 */
export type UiDocumentIssueSeverity = 'error' | 'warning';

/**
 * 结构化校验问题：错误码 + JSON 路径 + 可读信息 + 级别。
 * - code=SCHEMA_VIOLATION 时 keyword 给出触发的 JSON Schema 关键字（type/required/oneOf/...）；
 * - 其余 code 为 Schema 无法表达的规则（见 rules.ts）。
 */
export interface UiDocumentIssue {
  code: string;
  path: string;
  message: string;
  severity: UiDocumentIssueSeverity;
  keyword?: string;
}

/** 校验选项 */
export interface UiDocumentValidateOptions {
  /** 覆盖 Schema 路径（优先于环境变量 STUDIO_UI_DOC_V2_SCHEMA_PATH 与默认相对路径） */
  schemaPath?: string;
  /** 预加载的 Schema 对象（浏览器/无文件系统场景可直接注入，免读盘） */
  schema?: JsonSchemaObject;
  /**
   * Catalog 对齐策略：
   * - tolerant（默认）：node.type 不在 Catalog 快照 → warning（容忍 AI-02 新增类型 / 快照暂时滞后）；
   * - strict：不在 Catalog → error（CI / 生成结果强校验用）；
   * - off：跳过 Catalog 检查。
   * props 的未知键 / 类型不符始终为 warning（Catalog propsSchema 由默认 props 推导，可能滞后）。
   */
  catalogPolicy?: 'tolerant' | 'strict' | 'off';
  /** 覆盖 Catalog 快照路径（默认同级后端仓库 spec/studio/catalog/v1/catalog.json，支持 STUDIO_CATALOG_PATH） */
  catalogPath?: string;
  /** 预加载 Catalog 类型集合（测试/无文件系统注入） */
  catalogTypes?: ReadonlySet<string>;
  /** 预加载 Catalog props 字段类型表：type → (propName → 类型名) */
  catalogProps?: ReadonlyMap<string, ReadonlyMap<string, string>>;
  /** 引用类软规则升级为 error：连线端点悬空、事件动作引用未知变量 id（默认 warning） */
  strictReferences?: boolean;
  /** 既有项目库上下文（tokenCollections / textStyles）；提供时校验 theme 与 tokenBindings 引用存在性 */
  library?: UiDocumentLibraryContext | null;
  /** 单次校验最多返回的问题数（默认 200） */
  maxIssues?: number;
}

/** 既有项目库上下文：与 ComponentLibrary 的 tokens / textStyles 对齐（只做引用检查，不改库） */
export interface UiDocumentLibraryContext {
  tokenCollections?: TokenCollection[];
  textStyles?: TextStyleDef[];
}

/** v2 校验摘要 */
export interface UiDocumentValidationSummary {
  ok: boolean;
  errors: UiDocumentIssue[];
  warnings: UiDocumentIssue[];
  issues: UiDocumentIssue[];
}

/** readDocument / upgradeDocumentV1 / compile 的返回：结构化错误，不抛异常（Schema 加载失败除外） */
export type UiDocumentReadResult =
  | {
      ok: true;
      document: UiDocumentV2;
      upgradedFrom: 'v1' | 'v2';
      errors: UiDocumentIssue[];
      warnings: UiDocumentIssue[];
      issues: UiDocumentIssue[];
    }
  | {
      ok: false;
      document: null;
      upgradedFrom: 'v1' | 'v2' | null;
      errors: UiDocumentIssue[];
      warnings: UiDocumentIssue[];
      issues: UiDocumentIssue[];
    };

/** v1 兼容输出选项 */
export interface UiDocumentDecompileOptions {
  /**
   * true = 同时保留 v2 额外字段（dataSources / theme / meta）作为 v1 根上的附加键：
   * 旧读取链路（documentMapper.parsePageContent）只取已知键、不受影响，新链路可无损 readDocument 还原；
   * false（默认）= 纯 v1 形态（dataSources / theme 按约定降级丢弃，不写入旧内容）。
   */
  preserveV2Fields?: boolean;
}
