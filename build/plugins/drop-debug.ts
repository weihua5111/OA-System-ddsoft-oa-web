import process from 'node:process';
import type { Plugin } from 'vite';
import { transform } from 'esbuild';

/**
 * 生产构建移除调试输出（console.log/info/debug 与 debugger）。
 * 20261028-chenweihua：从 vite.config.mts 的内联实现搬来，供主构建与
 * 预览轻量构建（vite.config.preview.mts）共用同一份清理逻辑。
 * 完整理由（为什么用 renderChunk 而不是顶层 esbuild 槽位、为什么跳过 sourcemap）
 * 见 vite.config.mts 原注释 —— 改动时两处行为都要核对，勿只改一边。
 */
export const dropDebugOutputPlugin = (): Plugin => ({
  name: 'oa-drop-debug-output',
  apply: 'build',
  enforce: 'post',
  async renderChunk(code, _chunk, options) {
    if (options.sourcemap) return null;
    const result = await transform(code, {
      loader: 'js',
      minifySyntax: true,
      drop: ['debugger'],
      pure: ['console.log', 'console.info', 'console.debug']
    });
    return result.code === code ? null : { code: result.code, map: null };
  }
});

/**
 * 预览轻量构建的分包函数。
 * 20261028-chenweihua：与主构建 vite.config.mts 的 manualChunks 同口径的三条关键规则
 * （cjs-helpers 断环 / vue 生态合并 / pinia·vue-router 归 vue），其余依赖交给 Rollup 自动分。
 * 轻量产物没有 naive-ui / element-plus / echarts 等重依赖（依赖图里根本不出现，
 * 相应分支不会命中），保留判断只为口径一致、便于将来依赖变化时对照。
 */
export function previewManualChunks(id: string): string | undefined {
  // 主构建踩过的生产级坑（TDZ 循环依赖）：CJS 互操作辅助函数必须独占无依赖分片，
  // 完整理由见 vite.config.mts 同段注释。
  if (id.startsWith('\0commonjsHelpers.js')) return 'cjs-helpers';

  if (!id.includes('node_modules')) return undefined;

  if (/[\\/]node_modules[\\/](vue|vue-router|pinia)[\\/]/.test(id)) return 'vue';
  if (/[\\/]node_modules[\\/]@vue[\\/]/.test(id)) return 'vue';
  if (/[\\/]node_modules[\\/](naive-ui|vueuc|vooks|seemly|treemate|evtd|vdirs|css-render)[\\/]/.test(id)) {
    return 'naive-ui';
  }
  return undefined;
}
