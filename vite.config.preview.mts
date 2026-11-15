import process from 'node:process';
import { URL, fileURLToPath } from 'node:url';
// 20261028-陈伟华-Studio 预览轻量入口的独立构建配置（与主 vite.config.mts 并列，互不影响）。
//
// 【解决什么问题】
// /studio/preview/:projectId/:pageId 常被单独发给外部用户。走主 SPA 入口时，
// 访客首屏要背整站骨架（3.2MB 路由表入口 + naive-ui 基座 + 全局 CSS 667KB），
// 而预览页真正的依赖只有 vue/pinia/axios 请求层与 Studio 渲染引擎。
// 本配置以 preview.html + src/main-preview.ts 为入口独立产出一份 dist-preview/，
// nginx 把 /studio/preview/* 指到这里，其余路径仍回落主应用。
//
// 【边界】
// - dev 不使用本配置（pnpm dev 仍是主 SPA，行为零变化）；
// - 主应用生产构建（pnpm build）完全不受影响；
// - 与主应用同域名部署 ⇒ 同源：主应用登录过的用户打开预览页自动带
//   HttpOnly refresh cookie，换发 access token，业务 viewer 的实时接口完整可用；
//   匿名访客按后端登录入口白名单放行。
import path from 'node:path';
import { type Plugin, defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import viteCompression from 'vite-plugin-compression';
import { fileViewerRenderers } from '@file-viewer/vite-plugin';
import { dropDebugOutputPlugin, previewManualChunks } from './build/plugins/drop-debug';
import { resolveConnectSrcValue, resolveFrameSrcValue, resolveScriptSrcExtra } from './build/plugins/html';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** preview.html 的 %VITE_SERVICE_BASE_URL% 预连接占位替换（与主 html 行为对齐） */
const fillPreviewHtmlEnv = (env: Record<string, string>, mode: string): Plugin => ({
  name: 'oa-preview-html-env',
  apply: 'build',
  transformIndexHtml(html) {
    // 20261112-chenweihua：CSP connect-src 收敛与主入口同机制（审计 M14）
    // 20261115（审计 H1）：script-src / frame-src 一并走同一组解析函数。
    // 预览入口面向外部访客且不加载表单设计器，**刻意不传 VITE_CSP_UNSAFE_EVAL**：
    // 即使主应用为设计器放行 unsafe-eval，预览产物仍固定为 script-src 'self'。
    // non-prod（dev/test）仍由 resolveScriptSrcExtra 放行，保证 HMR 可用。
    return html
      .replace(/%([A-Z0-9_]+)%/g, (raw, key: string) => env[key] ?? raw)
      .replaceAll('__CSP_CONNECT_WILDCARD__', resolveConnectSrcValue(env.VITE_CSP_CONNECT_EXTRA))
      .replaceAll('__CSP_FRAME_EXTRA__', resolveFrameSrcValue(env.VITE_CSP_FRAME_EXTRA))
      .replaceAll('__CSP_SCRIPT_EXTRA__', resolveScriptSrcExtra(undefined, mode));
  }
});

/**
 * 构建期泄漏守卫（20261028-chenweihua）。
 * 轻量入口的立身之本是「首屏不背全站骨架」。守卫范围 = 入口 chunk 沿
 * static imports 可达的 chunk 集合 —— viewerRegistry 等业务组件的动态分包
 * 里出现 naive-ui / i18n 是合法的（用到才下载），不计入泄漏。
 * 命中禁止项即构建失败：守卫失效必须显式炸掉，不允许退化成「没人发现」。
 */
const previewLeakGuardPlugin = (): Plugin => {
  // moduleParsed 收集 import 图，命中泄漏时回溯打印链路（定位用）
  const edges = new Map<string, string[]>();
  return {
    name: 'oa-preview-leak-guard',
    apply: 'build',
    enforce: 'post',
    moduleParsed(info) {
      edges.set(
        info.id,
        info.importedIds.filter(id => !id.includes('?vue&type=style'))
      );
    },
    generateBundle(_options, bundle) {
      const forbidden: Array<[RegExp, string]> = [
        [/router[\\/]elegant[\\/]imports/, '整站路由表（router/elegant）'],
        [/store[\\/]modules[\\/]route[\\/]/, 'route store（菜单/动态路由装载）'],
        [/store[\\/]modules[\\/]tab[\\/]/, 'tab store'],
        [/[\\/]naive-ui[\\/]/, 'naive-ui'],
        [/element-plus/, 'element-plus'],
        [/vue-i18n/, 'i18n'],
        [/@tiptap/, 'tiptap 富文本'],
        [/echarts/, 'echarts'],
        [/bpmn/, 'bpmn 工作流'],
        [/deferredBootstrap/, 'EP/FormCreate/Umo 延迟装载'],
        [/[\\/]service[\\/]api[\\/]index/, '全站 API barrel']
      ];

      // 从 html 注入的入口 chunk 出发，沿静态 imports 求可达闭包（BFS）
      const chunks = new Map<string, (typeof bundle)[string] & { type: 'chunk' }>();
      for (const [name, item] of Object.entries(bundle)) {
        if (item.type === 'chunk') chunks.set(name, item);
      }
      const entries = [...chunks.values()].filter(c => c.isEntry);
      const reachable = new Set<string>();
      const queue = entries.map(c => c.fileName);
      while (queue.length) {
        const fileName = queue.shift()!;
        if (!reachable.has(fileName)) {
          reachable.add(fileName);
          const chunk = chunks.get(fileName);
          if (chunk) queue.push(...Object.values(chunk.imports));
        }
      }

      for (const [pattern, label] of forbidden) {
        for (const fileName of reachable) {
          const chunk = chunks.get(fileName);
          const hit = chunk?.moduleIds.find(id => pattern.test(id));
          if (hit) {
            // 回溯泄漏路径：从入口模块沿静态 import 边 BFS 找一条到命中模块的路径，
            // 让「谁把全站骨架拖进首屏」直接可读，不必人工翻依赖图
            const entryId = Object.values(bundle).find(
              item => item.type === 'chunk' && item.isEntry && item.fileName === fileName
            )?.facadeModuleId;
            const leakPath = entryId ? findImportPath(edges, entryId, hit) : null;
            this.error(
              `[preview-leak-guard] 入口静态可达链（${fileName}）泄漏了「${label}」。\n` +
                `  命中模块: ${hit}\n${
                  leakPath ? `  泄漏路径:\n    ${leakPath.join('\n    → ')}\n` : ''
                }  检查 src/main-preview.ts 的静态链、build/preview-stubs alias 与 preview 组件的顶层 import。`
            );
          }
        }
      }
    }
  };
};

/** 静态 import 图上找 from → to 的一条路径（BFS，找不到返回 null） */
function findImportPath(edges: Map<string, string[]>, from: string, to: string): string[] | null {
  const prev = new Map<string, string>();
  const queue = [from];
  const seen = new Set([from]);
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur === to) {
      const pathList = [cur];
      let node = cur;
      while (prev.has(node)) {
        node = prev.get(node)!;
        pathList.unshift(node);
      }
      return pathList.map(p => p.replace(/\\/g, '/').replace(/^.*\/(src|build)\//, '$1/'));
    }
    for (const next of edges.get(cur) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        prev.set(next, cur);
        queue.push(next);
      }
    }
  }
  return null;
}

export default defineConfig(configEnv => {
  const viteEnv = loadEnv(configEnv.mode, process.cwd()) as unknown as Env.ImportMeta;

  return {
    // 默认 '/'：预览页 URL 主应用与轻量入口共用同一形状（nginx 按路径分流，产物前缀无关）
    base: '/',
    // 与主 vite.config.mts 同款 scss 变量注入：预览的动态 viewer 链（业务组件按需分包）
    // 会触达 views/design 等模块的 <style lang="scss">，缺这两份 @use 会编译失败。
    // 注入本身不增加首屏体积 —— scss 只被真正引到它的组件 chunk 消费。
    css: {
      preprocessorOptions: {
        scss: {
          api: 'modern',
          additionalData: [
            `@use "@/assets/styles/design/_design-vars.scss" as *;`,
            `@use "@/styles/scss/global.scss" as *;`
          ].join('\n')
        }
      }
    },
    // public 静态资源必须保留源目录：动态 viewer 链上有代码直接引
    // '/png/xxx.svg' 这类 public 绝对路径（文件管理器图标等），publicDir:false
    // 会让 Rollup 解析失败。158MB 的拷贝只影响构建时长，产物由同步脚本按需并入。
    publicDir: path.resolve(__dirname, 'public'),
    resolve: {
      alias: [
        // ⚠️ 顺序敏感：Vite 别名按数组顺序首个命中。轻量替身必须排在通用 '@'
        // 之前 —— 否则 '@/store/modules/theme' 先被 '@' 前缀替换成真实路径，
        // 正则别名永远轮不到（20261028 实测踩坑：theme 替身不生效、整站路由表泄漏）。
        // 轻量替身：切断 theme store → auth store → service/api → router 整表的重依赖链。
        // 必须用整串正则：字符串别名是前缀匹配，会把 '@/store/modules/auth/shared'
        // 也吞进 stub 目录（该子模块本身很轻，保持真实实现）。
        {
          find: /^@\/store\/modules\/theme$/,
          replacement: fileURLToPath(new URL('./build/preview-stubs/theme-store.ts', import.meta.url))
        },
        {
          find: /^@\/store\/modules\/auth$/,
          replacement: fileURLToPath(new URL('./build/preview-stubs/auth-store.ts', import.meta.url))
        },
        // '@/router' 替身：真模块静态引守卫链 → route store → 483 条视图 import。
        // 业务 viewer 经 useRouterPush 摸到 router 单例时，绝不能把整张路由表带进构建。
        // 注入真实例见 main-preview.ts 的 registerPreviewRouter。
        {
          find: /^@\/router$/,
          replacement: fileURLToPath(new URL('./build/preview-stubs/router.ts', import.meta.url))
        },
        { find: '~', replacement: fileURLToPath(new URL('./', import.meta.url)) },
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
        // 与主配置同一套浏览器端 shim（完整理由见 vite.config.mts 同段注释）：
        // 预览动态链上的文件预览引擎（@open-file-viewer → emf-converter 等）会静态
        // 触达这些 Node/原生包，构建期必须指向空实现，否则 Rollup 解析 require('https')
        // 之类直接中断整包构建。
        { find: /^stream$/, replacement: path.resolve(__dirname, 'build/shims/stream.js') },
        { find: /^stream\/web$/, replacement: path.resolve(__dirname, 'build/shims/stream.js') },
        { find: /^stream\/consumers$/, replacement: path.resolve(__dirname, 'build/shims/stream.js') },
        { find: /^@napi-rs\/canvas$/, replacement: path.resolve(__dirname, 'build/shims/napi-canvas.js') },
        { find: /^xlsx$/, replacement: path.resolve(__dirname, 'build/shims/sheetjs.js') }
      ]
    },
    // fileViewerRenderers 只做「提供虚拟模块」：DeptFileViewer 的 import 能被解析。
    // copyAssets:false —— renderer 的 worker/wasm 资产（/vendor/pdf 等）由主应用
    // dist 提供；预览产物与主应用并站部署（见 sync-preview-dist.mjs），运行期同源可达。
    plugins: [
      vue(),
      vueJsx(),
      fileViewerRenderers({ copyAssets: false, inject: false }),
      fillPreviewHtmlEnv(viteEnv as unknown as Record<string, string>, configEnv.mode),
      dropDebugOutputPlugin(),
      previewLeakGuardPlugin(),
      viteCompression({
        algorithm: 'gzip',
        ext: '.gz',
        threshold: 8192,
        deleteOriginFile: false
      })
    ],
    define: {
      BUILD_TIME: JSON.stringify(new Date().toISOString())
    },
    build: {
      outDir: 'dist-preview',
      // 刻意不空目录：整目录 rm 会触发构建工具链的批量删除护栏而中断构建。
      // assets 文件名带内容 hash，重复构建只是新旧并存；发布前手动清一次即可
      // （或由 CI 用各自的清理机制）。
      emptyOutDir: false,
      reportCompressedSize: false,
      chunkSizeWarningLimit: 800,
      sourcemap: false,
      minify: 'esbuild',
      rollupOptions: {
        input: {
          preview: path.resolve(__dirname, 'preview.html')
        },
        output: {
          manualChunks: previewManualChunks
        }
      }
    }
  };
});
