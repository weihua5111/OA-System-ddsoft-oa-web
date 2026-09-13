import process from 'node:process';
import type { PluginOption } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import progress from 'vite-plugin-progress';
import UnoCSS from '@unocss/vite';
import { visualizer } from 'rollup-plugin-visualizer';
import { fileViewerRenderers } from '@file-viewer/vite-plugin';
import { setupElegantRouter } from './router';
import { setupUnplugin } from './unplugin';
import { setupHtmlPlugin } from './html';
import { setupDevtoolsPlugin } from './devtools';
import { setupWorkspaceLossLogPlugin } from './workspace-loss-log';

export function setupVitePlugins(viteEnv: Env.ImportMeta, buildTime: string) {
  const plugins: PluginOption = [
    // 20260913-chenweihua-须靠前：POST /__workspace_loss_log 写盘，避免被代理吞掉
    setupWorkspaceLossLogPlugin(),
    vue(),
    vueJsx(),
    setupDevtoolsPlugin(viteEnv),
    setupElegantRouter(),
    ...setupUnplugin(viteEnv),
    progress(),
    setupHtmlPlugin(buildTime),

    // 20260818-UnoCSS 图标引擎：自动加载 uno.config.ts 配置，提供 'uno.css' 虚拟模块
    UnoCSS(),

    // 20260912-部门文件预览：Flyfish File Viewer 自动发现 preset-office 并拷贝 Worker/WASM
    fileViewerRenderers({
      copyAssets: true
    }),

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
