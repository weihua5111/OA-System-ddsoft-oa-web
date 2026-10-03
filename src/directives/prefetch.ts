/**
 * 预加载指令 - prefetch.ts
 *
 * 基于前端性能优化规范 v2.0 第八章实现
 * 提供 v-preload 和 v-prefetch 指令，支持动态 import() 预加载
 * @see D:\20250122\oa\flowengine-reborn\.cursor\rules\08-前端性能优化规范.md
 */

import type { Directive, DirectiveBinding } from 'vue';

/**
 * 预加载资源缓存
 * 使用 Set 避免重复预加载相同的资源
 */
const preloadedResources = new Set<string>();

/**
 * 预加载状态
 */
interface PreloadState {
  timerId: number | null;
}

/**
 * 预加载单个资源（通过 link 标签）
 * 用于预加载静态资源（字体、图片等）
 *
 * @param href 资源路径
 * @param as 资源类型：script/style/font/image/audio/video
 * @param crossorigin 是否跨域
 */
function preloadResource(href: string, as: string, crossorigin = false): void {
  const key = `${as}:${href}`;
  if (preloadedResources.has(key)) return;

  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = as;
  link.href = href;
  if (crossorigin) {
    link.crossOrigin = 'anonymous';
  }

  document.head.appendChild(link);
  preloadedResources.add(key);
}

/**
 * 使用动态 import() 预加载模块
 * 适用于 JavaScript chunk 的预加载
 *
 * @param chunkPath JS 模块路径
 */
async function preloadModule(chunkPath: string): Promise<void> {
  const key = `module:${chunkPath}`;
  if (preloadedResources.has(key)) return;

  try {
    // 使用 dynamic import 进行预加载
    await import(/* @vite-ignore */ chunkPath);
    preloadedResources.add(key);
  } catch (error) {
    console.warn(`[prefetch] Failed to preload module: ${chunkPath}`, error);
  }
}

/**
 * 空闲时预获取（使用 requestIdleCallback）
 * 适用于预加载下一个页面模块，在浏览器空闲时执行
 *
 * @param modulePath 页面模块路径
 * @param timeout 超时时间（ms）
 */
function prefetchOnIdle(modulePath: string, timeout = 2000): void {
  const key = `idle:${modulePath}`;
  if (preloadedResources.has(key)) return;

  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(
      () => {
        prefetchModule(modulePath);
        preloadedResources.add(key);
      },
      { timeout }
    );
  } else {
    // fallback: 使用 setTimeout 延迟 100ms 执行
    setTimeout(() => {
      prefetchModule(modulePath);
      preloadedResources.add(key);
    }, 100);
  }
}

/**
 * 鼠标悬停时触发预加载
 * 适用于用户可能即将点击的元素
 *
 * @param el 目标元素
 * @param binding 指令绑定值
 */
function handleMouseEnter(el: HTMLElement, binding: DirectiveBinding<string>): void {
  const { value, modifiers } = binding;

  if (!value) {
    console.warn('[prefetch] v-preload/v-prefetch requires a value path');
    return;
  }

  // 判断是 prefetch 还是 preload
  if (modifiers.idle) {
    // v-prefetch: 空闲时预获取
    prefetchOnIdle(value);
  } else {
    // v-preload: 立即预加载
    // 根据路径类型判断预加载方式
    if (value.endsWith('.js') || value.endsWith('.ts')) {
      preloadModule(value);
    } else {
      // 其他静态资源使用 link 标签
      const as = value.endsWith('.css') ? 'style' : 'script';
      preloadResource(value, as);
    }
  }
}

// ============================================================
// v-preload 指令 - 鼠标悬停时预加载资源
// ============================================================
export const vPreload: Directive<HTMLElement, string> = {
  /**
   * 元素挂载时绑定鼠标事件
   */
  mounted(el: HTMLElement, binding: DirectiveBinding<string>): void {
    const state: PreloadState = { timerId: null };

    // 使用闭包保存状态
    el._preloadState = state;

    // 添加鼠标悬停事件监听
    el.addEventListener('mouseenter', handlePreload);

    function handlePreload(): void {
      // 防抖：100ms 内重复触发只执行一次
      if (state.timerId !== null) return;

      state.timerId = window.setTimeout(() => {
        handleMouseEnter(el, binding);
        state.timerId = null;
      }, 100); // 100ms 防抖
    }
  },

  /**
   * 元素卸载时清理
   */
  unmounted(el: HTMLElement): void {
    el.removeEventListener('mouseenter', handlePreload);
    delete el._preloadState;
  }
};

// ============================================================
// v-prefetch 指令 - 空闲时预获取下一个页面模块
// ============================================================
export const vPrefetch: Directive<HTMLElement, string> = {
  /**
   * 元素挂载时绑定鼠标事件
   */
  mounted(el: HTMLElement, binding: DirectiveBinding<string>): void {
    // 将 binding 保存到元素上，供事件处理器使用
    el._vPrefetchBinding = binding;
    el.addEventListener('mouseenter', handlePrefetch);
  },

  /**
   * 元素卸载时清理
   */
  unmounted(el: HTMLElement): void {
    el.removeEventListener('mouseenter', handlePrefetch);
    delete el._vPrefetchBinding;
  }
};

/**
 * v-prefetch 事件处理器
 */
function handlePrefetch(event: MouseEvent): void {
  const el = event.currentTarget as HTMLElement;
  const binding = el._vPrefetchBinding as DirectiveBinding<string> | undefined;

  if (binding?.value) {
    prefetchOnIdle(binding.value);
  }
}

// ============================================================
// 类型声明 - 扩展 HTMLElement
// ============================================================
declare module '@vue/runtime-core' {
  interface HTMLElement {
    _preloadState?: PreloadState;
    _vPrefetchBinding?: DirectiveBinding<string>;
  }
}

// ============================================================
// 工具函数 - 批量预加载
// ============================================================

/**
 * 批量预加载资源
 *
 * @param resources 资源路径数组
 * @param type 资源类型
 *
 * @example
 * ```typescript
 * // 批量预加载多个 chunk
 * batchPreload(['/js/chunk-vendor.js', '/js/chunk-element.js'], 'module')
 *
 * // 批量预加载下一个页面的模块
 * batchPrefetch(['/flow/approve', '/flow/history', '/flow/design'])
 * ```
 */
export function batchPreload(resources: string[], type: 'module' | 'static' = 'module'): void {
  resources.forEach(resource => {
    if (type === 'module') {
      preloadModule(resource);
    } else {
      preloadResource(resource, 'script');
    }
  });
}

/**
 * 批量空闲时预获取
 *
 * @param modules 页面模块路径数组
 */
export function batchPrefetch(modules: string[]): void {
  modules.forEach(module => {
    prefetchOnIdle(module);
  });
}

/**
 * 清除预加载缓存
 * 主要用于测试或特殊场景
 */
export function clearPreloadCache(): void {
  preloadedResources.clear();
}

// ============================================================
// 默认导出
// ============================================================
export default {
  vPreload,
  vPrefetch
};
