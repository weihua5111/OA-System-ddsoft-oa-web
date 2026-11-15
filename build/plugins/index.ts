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
import { setupAssetFilterGuardPlugin } from './asset-filter-guard';

export function setupVitePlugins(viteEnv: Env.ImportMeta, buildTime: string, mode?: string) {
  const plugins: PluginOption = [
    // 20260913-chenweihua-须靠前：POST /__workspace_loss_log 写盘，避免被代理吞掉
    setupWorkspaceLossLogPlugin(),
    // 20261110-chenweihua：修正 vite 核心插件 vite:asset-import-meta-url 的 code 预过滤正则，
    // 它用 /new\s+URL.+import\.meta\.url/s 在大模块上做 dotAll 回溯，dev 里会抛
    // "Pre-transform error: Maximum call stack size exceeded"（详见 ./asset-filter-guard.ts）
    setupAssetFilterGuardPlugin(),
    vue(),
    vueJsx(),
    setupDevtoolsPlugin(viteEnv),
    setupElegantRouter(),
    ...setupUnplugin(viteEnv),
    progress(),
    // 20261029-安全审计 L-5 / 20261114 审计 H1：透传 CSP 三组白名单变量（详见 ./html.ts）
    setupHtmlPlugin(buildTime, {
      connectExtra: viteEnv.VITE_CSP_CONNECT_EXTRA,
      frameExtra: viteEnv.VITE_CSP_FRAME_EXTRA,
      wsExtra: viteEnv.VITE_CSP_WS_EXTRA,
      // 20261115（审计 H1）：生产默认严格 script-src；仅显式开启才放行 unsafe-eval
      unsafeEval: viteEnv.VITE_CSP_UNSAFE_EVAL,
      frameOrigins: [viteEnv.VITE_KKFILEVIEW_SERVER_URL, viteEnv.VITE_TEABLE_URL].filter(Boolean) as string[],
      mode
    }),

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
    //
    // 20261030-构建提速：分析报告改为**按需生成**（默认关）。
    //
    // 【为什么关】用 `node --cpu-prof` 采了整次构建的 CPU 归因（self-time，不是并发
    //   重叠的插件钩子墙钟时间，后者会把 vite:svg-icons / vite:vue 各虚高到上万秒）：
    //     rollup-plugin-visualizer 自身 323s —— addLinks 216s + module-mapper 85s
    //       + generateBundle 22s，占整次构建 CPU 的 21%；
    //     它为算 gzip/brotli 尺寸把 node:zlib 顶到 78s；
    //     它把「1.9 万模块 × 1426 chunk」的整张引用图常驻内存，连带 GC 涨到 180s（12%）。
    //   三项合计约 1/3 的构建耗时，花在这份只有开发会点开的报告上。
    //
    // 【默认关的副作用】零。visualizer 是纯只读分析插件（只在 generateBundle 里读
    //   bundle 再写一个 html，不改写任何 chunk）—— 产物内容、chunk 划分、.gz/.br
    //   全部不变；CI 侧只校验「dist 里不该有 .stats.html」，不消费报告本身。
    //
    // 【怎么看报告】需要时显式开启（沿用本仓库 BUILD_BROTLI 的按需约定）：
    //   Windows PowerShell： $env:BUILD_ANALYZE='1'; pnpm build
    //   Linux / CI：        BUILD_ANALYZE=1 pnpm build
    ...(process.env.BUILD_ANALYZE === '1'
      ? [
          visualizer({
            filename: 'build-reports/stats.html',
            open: false,
            gzipSize: true,
            brotliSize: true
          })
        ]
      : [])
  ];

  return plugins;
}
