/**
 * 20260914-chenweihua-布局容器主区目标解析
 * 意图：站内路由（如 /wecom/workbench）走同应用组件嵌入（同登录、高性能）；
 * 外链 / 设计页预览仍走 iframe；禁止把站内路径误当成设计页 id。
 */
import type { Component } from 'vue';
import type { RouteLocationNormalizedLoaded, Router } from 'vue-router';
import type { LayoutMainOpenMode } from '@/views/design/types/businessContainer';

export type LayoutMainKind = 'empty' | 'appEmbed' | 'iframe';

export interface LayoutMainResolved {
  kind: LayoutMainKind;
  /** appEmbed：规范化后的站内 path（含 query） */
  appPath?: string;
  /** iframe 完整地址 */
  iframeSrc?: string;
}

function toDesignPreview(id: string): string {
  return `${window.location.origin}/design/preview/${encodeURIComponent(id)}`;
}

/** 抽设计页 id；非法则空。兼容 /design/preview/:id 与 ?id= */
export function asDesignPageId(s: string): string {
  const raw = (s || '').trim();
  if (!raw) return '';
  // path 形态：.../design/preview/xxx
  const pathHit = raw.match(/\/design\/preview\/([^/?#]+)/);
  if (pathHit?.[1]) {
    const id = decodeURIComponent(pathHit[1]).trim();
    if (id && !id.includes('://')) return id;
  }
  const id = raw
    .replace(/^.*[?&]id=/, '')
    .split('&')[0]
    .trim();
  if (!id || id.includes('/') || id.includes('://')) return '';
  return id;
}

/**
 * 规范化菜单 URL：补前导 /、去掉裸 hash 前缀；外链原样返回
 */
export function normalizeMenuTarget(raw: string): string {
  let t = (raw || '').trim();
  if (!t) return '';
  if (/^https?:\/\//i.test(t) || t.startsWith('//')) return t;
  if (t.startsWith('#')) t = t.slice(1).trim();
  if (!t) return '';
  if (!t.startsWith('/')) t = `/${t}`;
  return t;
}

function toAbsoluteSameOrigin(pathOrUrl: string): string {
  const t = (pathOrUrl || '').trim();
  if (!t) return '';
  if (/^https?:\/\//i.test(t)) return t;
  if (t.startsWith('//')) return `${window.location.protocol}${t}`;
  const path = t.startsWith('/') ? t : `/${t}`;
  return `${window.location.origin}${path}`;
}

function isNotFoundRoute(resolved: {
  name?: string | symbol | null;
  matched: { name?: string | symbol | null }[];
}): boolean {
  if (resolved.name === 'not-found') return true;
  return resolved.matched.some(m => m.name === 'not-found');
}

/** 是否可解析为已注册站内路由（非 404） */
export function canEmbedAppRoute(router: Router, pathWithQuery: string): boolean {
  const path = normalizeMenuTarget(pathWithQuery);
  if (!path || path.startsWith('//') || /^https?:\/\//i.test(path)) return false;
  // 设计预览路径仍用 iframe，避免嵌套编辑器
  if (path === '/design' || path.startsWith('/design/')) return false;
  try {
    const r = router.resolve(path);
    if (!r.matched.length || isNotFoundRoute(r)) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * 20260915-chenweihua-多层 layout+叶子 的路由只嵌叶子会丢外壳且 useRoute 仍是外层预览路由，
 * 主区会停在上一页；此类走同源 iframe 按真实 URL 打开。
 */
export function isNestedAppRoute(router: Router, pathWithQuery: string): boolean {
  const path = normalizeMenuTarget(pathWithQuery);
  if (!path) return false;
  try {
    const r = router.resolve(path);
    if (!r.matched.length || isNotFoundRoute(r)) return false;
    const withView = r.matched.filter((m: { components?: Record<string, unknown> | null }) =>
      Boolean(m.components?.default)
    );
    return withView.length >= 2;
  } catch {
    return false;
  }
}

/**
 * 解析主区打开目标
 */
export function resolveLayoutMainTarget(raw: string, mode: LayoutMainOpenMode, router: Router): LayoutMainResolved {
  const t0 = (raw || '').trim();
  if (!t0) return { kind: 'empty' };

  if (mode === 'designPage') {
    const id = asDesignPageId(t0);
    return id ? { kind: 'iframe', iframeSrc: toDesignPreview(id) } : { kind: 'empty' };
  }

  // 外链
  if (/^https?:\/\//i.test(t0) || t0.startsWith('//')) {
    return { kind: 'iframe', iframeSrc: toAbsoluteSameOrigin(t0) };
  }

  const path = normalizeMenuTarget(t0);

  if (mode === 'iframe') {
    // 纯设计页 id
    if (/^\d+$/.test(t0) || (!t0.includes('/') && !t0.includes('.') && !t0.startsWith('/'))) {
      const id = asDesignPageId(t0);
      return id ? { kind: 'iframe', iframeSrc: toDesignPreview(id) } : { kind: 'empty' };
    }
    return { kind: 'iframe', iframeSrc: toAbsoluteSameOrigin(path) };
  }

  // auto：站内已注册路由 → 同应用嵌入；嵌套路由 / 其余按 iframe 或设计页
  if (canEmbedAppRoute(router, path)) {
    if (isNestedAppRoute(router, path)) {
      return { kind: 'iframe', iframeSrc: toAbsoluteSameOrigin(path) };
    }
    return { kind: 'appEmbed', appPath: path };
  }

  if (path.startsWith('/design/') || path === '/design') {
    return { kind: 'iframe', iframeSrc: toAbsoluteSameOrigin(path) };
  }

  // 无斜杠片段：当设计页 id
  if (!t0.includes('/') && !t0.includes('.')) {
    const id = asDesignPageId(t0);
    return id ? { kind: 'iframe', iframeSrc: toDesignPreview(id) } : { kind: 'empty' };
  }

  // 未注册站内路径：仍同源 iframe（兼容未进路由表的入口），绝对地址避免相对解析错误
  return { kind: 'iframe', iframeSrc: toAbsoluteSameOrigin(path) };
}

/**
 * 加载路由叶子视图组件（去掉 layout.base 外壳，只嵌业务页）
 */
export async function loadRouteLeafComponent(router: Router, pathWithQuery: string): Promise<Component | null> {
  const path = normalizeMenuTarget(pathWithQuery);
  if (!path) return null;
  let resolved: RouteLocationNormalizedLoaded | ReturnType<Router['resolve']>;
  try {
    resolved = router.resolve(path);
  } catch {
    return null;
  }
  if (!resolved.matched.length || isNotFoundRoute(resolved)) return null;

  for (let i = resolved.matched.length - 1; i >= 0; i -= 1) {
    const raw = resolved.matched[i]?.components?.default as unknown;
    if (!raw) continue;
    if (typeof raw === 'function') {
      try {
        const mod = await (raw as () => Promise<any>)();
        return (mod?.default ?? mod) as Component;
      } catch (e) {
        console.error('[LayoutMain] 加载路由组件失败', path, e);
        return null;
      }
    }
    return raw as Component;
  }
  return null;
}
