import process from 'node:process';
import type { PluginOption } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import progress from 'vite-plugin-progress';
import { visualizer } from 'rollup-plugin-visualizer';
import UnoCSS from '@unocss/vite';
import { setupElegantRouter } from './router';
import { setupUnplugin } from './unplugin';
import { setupHtmlPlugin } from './html';
import { setupDevtoolsPlugin } from './devtools';

export function setupVitePlugins(viteEnv: Env.ImportMeta, buildTime: string) {
  const plugins: PluginOption = [
    vue(),
    vueJsx(),
    setupDevtoolsPlugin(viteEnv),
    setupElegantRouter(),
    ...setupUnplugin(viteEnv),
    progress(),
    setupHtmlPlugin(buildTime),

    // 20260818-UnoCSS 图标引擎：自动加载 uno.config.ts 配置，提供 'uno.css' 虚拟模块
    UnoCSS(),

    // 20260409-架构优化-构建分析插件（生产构建时生成 bundle 分析报告）
    visualizer({
      filename: 'dist/.stats.html',
      open: false,
      gzipSize: true,
      brotliSize: true
    })
  ];

  return plugins;
}
