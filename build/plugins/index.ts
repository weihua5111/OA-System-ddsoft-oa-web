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
    // 20261012-chenweihua：inject 必须关掉。
    // 该选项默认 true，会把虚拟模块 virtual:file-viewer-renderers 作为
    // <script type="module"> 注入进 index.html 的入口 —— 也就是全站每一个页面
    // 的首屏都要下载整套 renderer（实测 @file-viewer 系列 67 个文件 3929KB，
    // 编辑器/工作台这类整页没有文件可点的页面同样照单全收）。
    // 关闭后由真正用到 Flyfish 的 DeptFileViewer.vue 自己 import 这个虚拟模块
    // （见该文件顶部注释），全局注册行为不变，只是从「全站首屏」收窄到
    // 「按需加载预览引擎时」，功能零差异、首屏省掉这 3.9MB。
    fileViewerRenderers({
      copyAssets: true,
      inject: false
    }),

    // 20260409-架构优化-构建分析插件（生产构建时生成 bundle 分析报告）
    //
    // 20261025-部署实践修正：报告**移出 dist/**。
    //   原来输出到 dist/.stats.html，这个文件有 10.38MB（rollup visualizer 的
    //   treemap 内联了全量模块元数据），而 dist 是要被 COPY 进 Docker 镜像、
    //   当成静态资源对外提供的目录 —— 于是这份「给开发看的分析报告」
    //   被原样打进了生产镜像，10MB 白占空间，线上还多一个没人访问的 URL。
    //   移到仓库根的 build-reports/ 后：报告照样能看（路径见下方注释），
    //   但 dist 里只剩真正要发给浏览器的文件。
    //   看报告：pnpm build 后打开 build-reports/stats.html
    visualizer({
      filename: 'build-reports/stats.html',
      open: false,
      gzipSize: true,
      brotliSize: true
    })
  ];

  return plugins;
}
