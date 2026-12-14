import process from 'node:process';
import type { Plugin } from 'vite';
import { transform } from 'esbuild';

/**
 * 生产构建移除调试输出（console.log/info/debug 与 debugger）。
 * 20261028-chenweihua：从 vite.config.mts 的内联实现搬来。
 * 20261214：轻量预览入口已整体删除，本插件现在只有主构建一个消费方。
 * 完整理由（为什么用 renderChunk 而不是顶层 esbuild 槽位、为什么跳过 sourcemap）
 * 见 vite.config.mts 原注释。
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
