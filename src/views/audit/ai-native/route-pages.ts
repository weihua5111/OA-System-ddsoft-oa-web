/**
 * 20261228 任务 A：/audit 全页面 AI 原生 —— 路由页面描述器（契约 §3.1 冻结接口）。
 *
 * 职责：
 *  - 对 335 条已注册子路由（含动态参数路由与 workspace / catch-all）+ 44 条旧链接
 *    提供统一页面元数据（标题 / 分组 / 7 大类 / 业务域 / 主语义对象 / 专项 key / 真实指标 /
 *    真实能力 ID）与 4 个固定格式页面级快捷 AI 任务；
 *  - 动态路由按模式匹配并抽取 params，routePath/fullPath 保留实值；
 *  - 未知路径返回安全默认描述器（title=路径），任何输入均不抛异常。
 *
 * 边界（契约 §3.1）：纯 TS，仅 import ../semantic/* 的只读常量与同目录 route-pages.data.ts；
 * 禁止 Vue / router / DOM / store 依赖。能力白名单固化在 data 文件中（与 registry 对齐，
 * 由 node 自测实时比对），避免与 capabilities/read/page.ts 形成 ESM 初始化循环。
 */
import type { AuditObjectType } from '../semantic/objects';
import { listMetrics } from '../semantic/metrics';
import {
  BUILTIN_CAPABILITY_IDS,
  DOMAIN_CAPABILITY_POOLS,
  DOMAIN_CATEGORY_FALLBACK,
  DOMAIN_METRIC_POOLS,
  DOMAIN_RULES,
  FALLBACK_GROUP_RULES,
  GROUP_CATEGORY_TITLE,
  METRIC_FALLBACK,
  NAV_GROUP_BY_PATH,
  OBJECT_CAPABILITY_POOLS,
  OBJECT_METRIC_POOLS,
  REDIRECT_PATTERN_TITLES,
  ROUTE_PATTERN_TITLES
} from './route-pages.data';

/* ============================================================================
 * 契约 §3.1 导出类型（签名/字段逐字对齐，禁止改字段名）
 * ========================================================================== */

export type RoutePageDomain =
  | 'risk'
  | 'control'
  | 'audit'
  | 'remediation'
  | 'special'
  | 'compliance'
  | 'oversight'
  | 'intelligence'
  | 'system'
  | 'report';

export interface RoutePageQuickPrompt {
  id: 'brief' | 'analyze' | 'draft' | 'write';
  /** 中文标签，如「AI 解读本页」「AI 分析本页」「AI 生成草稿」「发起整改任务」 */
  label: string;
  /** 固定格式 prompt，见 buildQuickPrompts（C 的 planner 依赖逐字一致） */
  prompt: string;
}

export interface RoutePageDescriptor {
  /** 匹配到的注册路由 path 模式（不含 /audit/），动态路由形如 'finding/detail/:id' */
  path: string;
  /** 实际请求路径（不含 /audit/，保留动态参数实值），如 'finding/detail/FND-2026-001' */
  routePath: string;
  /** 完整实际路径，以 /audit/ 开头（用于 prompts / 路由动作） */
  fullPath: string;
  /** 中文标题（来自 route meta.title 或 nav title） */
  title: string;
  /** 所属分组（nav group；无则按分类/前缀推导） */
  group: string;
  /** 7 大类中文标题 */
  category: string;
  domain: RoutePageDomain;
  /** 主语义对象类型（可选） */
  objectType?: AuditObjectType;
  /** special/* 专项 key（如 'eng','econ-resp','it','overseas','inv' 等，供专项指标使用） */
  specialKey?: string;
  /** 4~6 个统一指标 key（必须来自 semantic/metrics 的真实 key） */
  metrics: string[];
  /** 推荐能力 ID（现有 44 个 + 新 3 个 audit.page.*） */
  capabilities: string[];
  /** 4 个页面级快捷任务（brief/analyze/draft/write） */
  quickPrompts: RoutePageQuickPrompt[];
  /** 动态参数（:id / :projectId 等实值） */
  params: Record<string, string>;
  /** 透传的 query（字符串化） */
  query: Record<string, string>;
}

/* ============================================================================
 * 白名单与指标/能力选择
 * ========================================================================== */

/** 契约冻结的 3 个页面级能力（任务 B 注册，注册前后均允许出现在推荐列表）。 */
const PAGE_CAPABILITY_IDS = ['audit.page.brief', 'audit.page.analyze', 'audit.page.draft'] as const;

/** 现有 44 个内置能力 + 3 个页面能力（全部为真实注册 ID；与 registry 漂移由自测拦截）。 */
const KNOWN_CAPABILITY_IDS: ReadonlySet<string> = new Set<string>([...BUILTIN_CAPABILITY_IDS, ...PAGE_CAPABILITY_IDS]);

let realMetricKeyCache: Set<string> | null = null;

/** 运行期真实指标 key 白名单；semantic 层异常时使用内置真实 key 兜底，保证描述器不抛错。 */
function getRealMetricKeys(): Set<string> {
  if (realMetricKeyCache) return realMetricKeyCache;
  try {
    realMetricKeyCache = new Set(listMetrics().map(metric => metric.key));
  } catch {
    realMetricKeyCache = new Set(METRIC_FALLBACK);
  }
  return realMetricKeyCache;
}

function pickMetrics(domain: RoutePageDomain, objectType?: AuditObjectType): string[] {
  const preferred = (objectType && OBJECT_METRIC_POOLS[objectType]) || DOMAIN_METRIC_POOLS[domain] || METRIC_FALLBACK;
  const real = getRealMetricKeys();
  const picked: string[] = [];
  const push = (key: string): void => {
    if (picked.length >= 6) return;
    if (real.has(key) && !picked.includes(key)) picked.push(key);
  };
  preferred.forEach(push);
  if (picked.length < 4) METRIC_FALLBACK.forEach(push);
  if (picked.length < 4) Array.from(real).forEach(push); // 极端白名单异常兜底
  return picked.slice(0, 6);
}

function pickCapabilities(domain: RoutePageDomain, objectType?: AuditObjectType): string[] {
  const preferred = (objectType && OBJECT_CAPABILITY_POOLS[objectType]) || DOMAIN_CAPABILITY_POOLS[domain] || [];
  const picked: string[] = [...PAGE_CAPABILITY_IDS];
  for (const id of preferred) {
    if (picked.length >= 7) break;
    if (KNOWN_CAPABILITY_IDS.has(id) && !picked.includes(id)) picked.push(id);
  }
  for (const id of ['audit.overview.get', 'audit.object.search', 'audit.metric.get']) {
    if (picked.length >= 5) break;
    if (KNOWN_CAPABILITY_IDS.has(id) && !picked.includes(id)) picked.push(id);
  }
  return picked;
}

/* ============================================================================
 * 分类 / 分组 / 专项 key
 * ========================================================================== */

function matchPrefixRule<T extends { prefix: string }>(rules: readonly T[], pattern: string): T | undefined {
  let best: T | undefined;
  let bestLen = -1;
  for (const rule of rules) {
    const p = rule.prefix;
    const hit = pattern === p || pattern.startsWith(`${p}/`) || pattern.startsWith(`${p}-`);
    if (hit && p.length > bestLen) {
      best = rule;
      bestLen = p.length;
    }
  }
  return best;
}

function resolveGroup(pattern: string): string {
  const exact = NAV_GROUP_BY_PATH[pattern];
  if (exact) return exact;
  return matchPrefixRule(FALLBACK_GROUP_RULES, pattern)?.group || '工作台';
}

function resolveCategory(group: string, domain: RoutePageDomain): string {
  return GROUP_CATEGORY_TITLE[group] || DOMAIN_CATEGORY_FALLBACK[domain];
}

function resolveSpecialKey(pattern: string): string | undefined {
  if (!pattern.startsWith('special/')) return undefined;
  const key = pattern.slice('special/'.length).split('/')[0];
  return key || undefined;
}

/* ============================================================================
 * 路径规范化 / query 解析 / 动态模式匹配
 * ========================================================================== */

function parseQueryString(queryString: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!queryString) return result;
  for (const pair of queryString.split('&')) {
    if (pair) {
      const eq = pair.indexOf('=');
      const rawKey = eq >= 0 ? pair.slice(0, eq) : pair;
      const rawValue = eq >= 0 ? pair.slice(eq + 1) : '';
      try {
        const key = decodeURIComponent(rawKey.replace(/\+/g, ' '));
        const value = decodeURIComponent(rawValue.replace(/\+/g, ' '));
        if (key) result[key] = value;
      } catch {
        if (rawKey) result[rawKey] = rawValue; // 非法百分号编码保留原始串，不抛异常
      }
    }
  }
  return result;
}

/** 去掉 origin、/audit 前缀、hash、query 与首尾斜杠；空路径回退 dashboard。 */
function normalizeInput(input: string): { routePath: string; embeddedQuery: Record<string, string> } {
  let raw = String(input ?? '').trim();
  if (!raw) return { routePath: 'dashboard', embeddedQuery: {} };
  raw = raw.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+/i, '');
  if (raw.startsWith('/audit/')) raw = raw.slice('/audit/'.length);
  else if (raw === '/audit') raw = '';
  const hashIndex = raw.indexOf('#');
  if (hashIndex >= 0) raw = raw.slice(0, hashIndex);
  let queryString = '';
  const queryIndex = raw.indexOf('?');
  if (queryIndex >= 0) {
    queryString = raw.slice(queryIndex + 1);
    raw = raw.slice(0, queryIndex);
  }
  raw = raw.replace(/^\/+/, '').replace(/\/+$/, '');
  if (!raw) raw = 'dashboard';
  return { routePath: raw, embeddedQuery: parseQueryString(queryString) };
}

interface PatternMatch {
  pattern: string;
  params: Record<string, string>;
  score: number;
  catchAll: boolean;
}

function isCatchAllPattern(pattern: string): boolean {
  return pattern.split('/').some(seg => seg.startsWith(':pathMatch'));
}

function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * 动态模式匹配：段数一致 + 静态段逐字相等；:param 段捕获任意非空值。
 * 静态段越多得分越高，确保 rcm/list 优先于 rcm/:id；catch-all 仅兜底。
 */
/** 逐段匹配非 catch-all 模式：静态段逐字相等，:param 段捕获非空值；失败返回 null。 */
function matchStaticSegments(
  patternSegments: readonly string[],
  segments: readonly string[]
): { params: Record<string, string>; staticCount: number } | null {
  const params: Record<string, string> = {};
  let staticCount = 0;
  for (let i = 0; i < patternSegments.length; i += 1) {
    const patternSegment = patternSegments[i];
    const actualSegment = segments[i];
    if (patternSegment.startsWith(':')) {
      const name = patternSegment.slice(1).split(/[()?]/)[0];
      if (!actualSegment) return null;
      params[name] = decodeSegment(actualSegment);
    } else if (patternSegment === actualSegment) {
      staticCount += 1;
    } else {
      return null;
    }
  }
  return { params, staticCount };
}

function matchRoutePattern(routePath: string, patterns: readonly string[]): PatternMatch | null {
  const segments = routePath.split('/').filter(seg => seg.length > 0);
  let best: PatternMatch | null = null;
  for (const pattern of patterns) {
    const patternSegments = pattern.split('/');
    if (isCatchAllPattern(pattern)) {
      if (patternSegments.length === 1 && segments.length > 0) {
        const candidate: PatternMatch = {
          pattern,
          params: { pathMatch: segments.join('/') },
          score: 0,
          catchAll: true
        };
        if (!best || candidate.score > best.score) best = candidate;
      }
    } else if (patternSegments.length === segments.length) {
      const matched = matchStaticSegments(patternSegments, segments);
      if (matched) {
        const candidate: PatternMatch = {
          pattern,
          params: matched.params,
          score: matched.staticCount * 100 + patternSegments.length,
          catchAll: false
        };
        if (!best || candidate.score > best.score) best = candidate;
      }
    }
  }
  return best;
}

/* ============================================================================
 * 固定格式快捷 prompt（契约 §3.1，C 的 planner 依赖逐字一致，禁止改格式）
 * ========================================================================== */

function buildQuickPrompts(fullPath: string): RoutePageQuickPrompt[] {
  return [
    { id: 'brief', label: 'AI 解读本页', prompt: `【本页解读】${fullPath}` },
    { id: 'analyze', label: 'AI 分析本页', prompt: `【本页分析】${fullPath}` },
    { id: 'draft', label: 'AI 生成草稿', prompt: `【本页草稿】${fullPath}` },
    { id: 'write', label: '发起整改任务', prompt: '给未闭环高风险问题生成整改建议并发起整改任务' }
  ];
}

/* ============================================================================
 * 主入口
 * ========================================================================== */

const REGISTERED_PATTERNS: string[] = Object.keys(ROUTE_PATTERN_TITLES);
const MATCH_PATTERNS: string[] = [...REGISTERED_PATTERNS, ...Object.keys(REDIRECT_PATTERN_TITLES)];

/** 已覆盖的注册 path 模式（含动态模式与 workspace）；供验收脚本对齐 335 条路由。 */
export function listRoutePagePatterns(): string[] {
  return [...REGISTERED_PATTERNS];
}

interface BuildDescriptorOptions {
  query: Record<string, string>;
  params: Record<string, string>;
  matchedPattern?: string;
}

function buildDescriptor(routePath: string, fullPath: string, options: BuildDescriptorOptions): RoutePageDescriptor {
  const { query, params, matchedPattern } = options;
  const pattern = matchedPattern || routePath;
  const title =
    (matchedPattern && (ROUTE_PATTERN_TITLES[matchedPattern] || REDIRECT_PATTERN_TITLES[matchedPattern])) || routePath;
  const domainRule = matchPrefixRule(DOMAIN_RULES, pattern);
  const domain = (domainRule?.domain as RoutePageDomain | undefined) || 'system';
  const objectType = domainRule?.objectType as AuditObjectType | undefined;
  const specialKey = resolveSpecialKey(pattern);
  const group = resolveGroup(pattern);
  return {
    path: pattern,
    routePath,
    fullPath,
    title,
    group,
    category: resolveCategory(group, domain),
    domain,
    ...(objectType ? { objectType } : {}),
    ...(specialKey ? { specialKey } : {}),
    metrics: pickMetrics(domain, objectType),
    capabilities: pickCapabilities(domain, objectType),
    quickPrompts: buildQuickPrompts(fullPath),
    params,
    query
  };
}

/**
 * 解析任意 /audit 路径为页面描述器。
 * @param routePath 实际路径，可含 /audit/ 前缀、query、hash 与动态实值
 * @param query 额外透传 query（字符串化），优先级高于路径内嵌 query
 */
export function resolveRoutePage(routePath: string, query?: Record<string, string>): RoutePageDescriptor {
  try {
    const normalized = normalizeInput(routePath);
    const finalQuery: Record<string, string> = { ...normalized.embeddedQuery, ...(query || {}) };
    const actualPath = normalized.routePath;
    const fullPath = `/audit/${actualPath}`;
    const match = matchRoutePattern(actualPath, MATCH_PATTERNS);

    // 完全未知路径（仅命中 catch-all 或无任何匹配）：安全默认描述器，title=路径，不抛异常。
    if (!match || match.catchAll) {
      const descriptor = buildDescriptor(actualPath, fullPath, {
        query: finalQuery,
        params: match?.params || {},
        matchedPattern: match?.catchAll ? match.pattern : undefined
      });
      // 契约：未知路径 title 直接使用实际路径（覆盖 catch-all 路由自身的“页面未找到”标题）。
      descriptor.title = actualPath;
      return descriptor;
    }
    return buildDescriptor(actualPath, fullPath, {
      query: finalQuery,
      params: match.params,
      matchedPattern: match.pattern
    });
  } catch {
    // 最后防线：任何意外输入都返回可渲染的安全描述器，绝不向调用方抛异常。
    const safePath =
      String(routePath || '')
        .replace(/^\/audit\//, '')
        .split('?')[0] || 'dashboard';
    const safeFull = `/audit/${safePath}`;
    return {
      path: safePath,
      routePath: safePath,
      fullPath: safeFull,
      title: safePath,
      group: '工作台',
      category: '体系与配置',
      domain: 'system',
      metrics: pickMetrics('system'),
      capabilities: pickCapabilities('system'),
      quickPrompts: buildQuickPrompts(safeFull),
      params: {},
      query: { ...(query || {}) }
    };
  }
}
