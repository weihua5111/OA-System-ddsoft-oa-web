import process from 'node:process';
import { URL, fileURLToPath } from 'node:url';
// 20260903-陈伟华-改名为 .mts 的原因：vite 4.5 启动 dev 时会先用 esbuild 把配置编译为 CJS
//   再用 require() 加载。@vitejs/plugin-vue-jsx@5.x 与 @unocss/vite 是 ESM-only 包，
//   没有 CJS 导出，esbuild 在 externalize-deps 阶段报
//   "ESM file cannot be loaded by require" 直接退出。把 vite.config 改为 .mts 后
//   Vite 走原生 ESM loader，绕开 esbuild 的 CJS 包装，错误消失；构建产物构建逻辑零变化。
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
// 20261102-新增：枚举 element-plus 按需样式子路径用（见 elementPlusStyleDeps）
// 20261120-chenweihua：sort-imports 区分大小写，'F'<'d'，readFileSync 须排在 readdirSync 前；仅调整成员顺序，导入内容不变
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { type Plugin, defineConfig, loadEnv } from 'vite';
import viteCompression from 'vite-plugin-compression';
import { transform } from 'esbuild';
import { setupVitePlugins } from './build/plugins';
import { createCompatProxy, createViteProxy, getBuildTime } from './build/config';

// 20261102-枚举 element-plus 的全部「按需样式」子路径，供 optimizeDeps.include 使用。
//
// 【要解决的问题】unplugin-vue-components 的 ElementPlusResolver 会在 transform 阶段
// 给模板里裸写的 `<el-xxx>` 注入 `import 'element-plus/es/components/xxx/style/css'`
// （见 build/plugins/unplugin.ts:81）。依赖扫描器只看源码里的 import 语句，看不到模板，
// 所以这些子路径全部是运行期才发现的新依赖；Vite 每发现一批就重跑 esbuild 预构建、
// 改写 .vite/deps 产物名与 ?v= 哈希，并强制整页刷新——刷新掐断在途的动态 import，
// 表现为「点菜单没反应 / 停在原页 / 偶发 Failed to fetch dynamically imported module」。
//
// 【为什么不能用 optimizeDeps.include 的 glob】实测（Vite 7.3.7）
// include 写成 ['element-plus/es/**/style/css'] 只命中 47 条，而目录里实际有 118 条——
// Vite 的 include glob 是拿去匹配扫描器已经发现的说明符，不会展开文件系统。
// 剩下 71 条照样在运行期被发现，整页刷新一点没少，等于没修。
// 所以这里直接按已安装的真实目录生成完整清单：element-plus 升级增删组件时自动跟随，
// 不需要人工维护。
//
// 【为什么这段注释用行注释而不是 JSDoc】上文要原样写出 glob 字面量，其中的 `**/`
// 含 `*/`，放在块注释里会提前闭合注释、把后半句当代码解析（esbuild 报
// Unterminated string literal，整份 vite 配置加载失败）。
//
// 【路径为什么这么取】config 文件在项目根，import.meta.url 相对解析即
// <root>/node_modules/element-plus/...，pnpm 的符号链接由 readdirSync/existsSync 自动穿透。
//
// 【失败为什么静默返回空】依赖没装/目录结构变动时，行为退化为「运行期发现」，
// 也就是改造前的样子；宁可慢，不能让 dev 启动直接崩。
function elementPlusStyleDeps(): string[] {
  try {
    const compsDir = fileURLToPath(new URL('node_modules/element-plus/es/components', import.meta.url));
    if (!existsSync(compsDir)) return [];
    return readdirSync(compsDir)
      .filter(name => existsSync(path.join(compsDir, name, 'style/css.mjs')))
      .map(name => `element-plus/es/components/${name}/style/css`);
  } catch {
    return [];
  }
}

/**
 * 低频重型库各自成片：与别的低频库共用一片时，只用到其中一个的页面也会被下载全部。
 * 调用点已确认 id 在 node_modules 内，按包名匹配即可，跨平台路径无需处理斜杠。
 * 独立成函数是为了不让 manualChunks 的分支数超过复杂度门禁。
 */
function lowFrequencyChunk(id: string): string | undefined {
  if (id.includes('@fullcalendar')) return 'fullcalendar';
  if (id.includes('@umoteam')) return 'umo-editor';
  if (id.includes('codemirror')) return 'codemirror';
  // 20261218-chenweihua：会议室 3D 看房用的 three.js（仅 McRoomTour3D 动态 import）单独成片，
  //   不与其它低频库共用一片，避免打开 3D 看房时连带下载无关依赖。
  if (/[\\/]node_modules[\\/]three[\\/]/.test(id)) return 'three';
  return undefined;
}

/**
 * 20261016-安全修复：生产构建移除调试输出。
 *   - console.log/info/debug：可能携带业务数据与内部结构，属信息泄露面；
 *   - debugger：会在线上意外中断排障；
 *   - console.warn/error：保留，作为生产诊断的最小集。
 *
 * 为什么用自定义 renderChunk 插件而不是顶层 esbuild 槽位：
 *   顶层 `esbuild: { pure, drop }` 在最小复现项目里生效，但本工程（多插件 +
 *   worker + 手动分包）下未作用到产物——疑似 Vite 7 多环境架构中环境配置对
 *   顶层 esbuild 槽位的传递问题。自定义插件直接对最终 chunk 做 esbuild 变换，
 *   行为确定、可单次构建验证。
 *
 * 实现要点：
 *   1. minifySyntax 而非 minify——pure 调用移除发生在语法压缩阶段（实测
 *      minifySyntax 即可，保留 vite 已做过的空白压缩与标识符压缩，最小侵入）；
 *   2. 放在压缩插件之前——保证 .gz/.br 压缩的是清理后的代码；
 *   3. sourcemap 开启时跳过——本变换不回传 map，避免打断 map 链；
 *   4. apply: 'build'——不影响 dev 的日志输出。
 */
const dropDebugOutputPlugin = (): Plugin => ({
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
    // 无变化时返回 null，避免无谓的 chunk 重写
    return result.code === code ? null : { code: result.code, map: null };
  }
});

// 20260410-前端优化-构建压缩：gzip 必开（nginx gzip_static 直接消费）；
// brotli 按需开（默认关，官方 nginx 无 ngx_brotli 模块，详见压缩插件处注释）。

// 20260903-陈伟华-ESM 模式下没有 __dirname / __filename，
//   从 import.meta.url 还原当前文件目录，保持下方 fcUtilsAlias 与运行时一致。
// 20261110-chenweihua-更名为 projectRoot：本文件里它只做一件事——拼「项目根下」的绝对路径
//   （下方 4 处 path.resolve）。沿用 __dirname 这个名字会一直撞 eslint 的 no-underscore-dangle，
//   而为一处命名加行级 disable 比改名更容易被后来的人忽略。
const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const buildVersion = (() => {
  try {
    const pkg = JSON.parse(readFileSync(path.resolve(projectRoot, 'package.json'), 'utf-8')) as { version?: string };
    return pkg.version ?? 'unknown';
  } catch {
    return 'unknown';
  }
})();

const buildCommit = (() => {
  if (process.env.BUILD_COMMIT) return process.env.BUILD_COMMIT.slice(0, 12);
  try {
    return execSync('git rev-parse --short HEAD', { cwd: projectRoot }).toString().trim();
  } catch {
    return 'unknown';
  }
})();

const injectBuildFingerprintPlugin = (fingerprint: string): Plugin => ({
  name: 'ddsoft-build-fingerprint',
  transformIndexHtml() {
    return [
      { tag: 'meta', attrs: { name: 'ddsoft-build', content: fingerprint }, injectTo: 'head' as const },
      { tag: 'meta', attrs: { name: 'ddsoft-license', content: 'LicenseRef-SiRuan-Open-1.0' }, injectTo: 'head' as const },
      { tag: 'meta', attrs: { name: 'ddsoft-copyright', content: '广东思软信息科技有限公司' }, injectTo: 'head' as const }
    ];
  }
});

/**
 * 20261017-新增：解析逗号分隔的 dev server Host 白名单（VITE_ALLOWED_HOSTS）。
 *
 * 为什么需要这一项：Vite 只默认放行「所有 IP」与 `localhost` / `*.localhost`，
 * 其他 Host 一律 403 `Blocked request`（DNS rebinding 防护，见 vite 内部
 * isHostAllowedInternal）。因此公网/局域网 IP 访问无需任何配置，**只有自定义
 * 域名访问**必须显式列白名单。
 *
 * `.example.com` 形式原样透传 —— Vite 语义就是「该域及其子域」。默认留空时返回
 * 空数组，与升级前行为完全一致（零风险增量）。
 */
const parseAllowedHosts = (raw: unknown): string[] => {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  return raw
    .split(',')
    .map(host => host.trim())
    .filter(Boolean);
};

/**
 * 20261017-修复：把 127.x 回环 IP 的访问 302 收敛到 localhost，
 * 让本机多个入口共用同一份登录态。
 *
 * 背景：后端 refresh_token 是 **host-only cookie**（Set-Cookie 不带 Domain，
 * 见 RefreshTokenService#writeCookie），浏览器按「访问时用的主机名」存储与
 * 发送。在 localhost:9527 登录种的 cookie，换 127.0.0.1:9527 访问时不会带上
 * （SameSite=Lax 下 IP 与主机名还互视跨站）⇒ POST /auth/refresh 401
 * ⇒ 前端判定会话失效跳登录页。三者没有共同父域，前端无法让一个 cookie 跨
 * 主机名共享，只能把入口收敛到同一个规范主机名。
 *
 * 边界（改前必读）：
 *   - 仅 IPv4 回环段 127.0.0.0/8；局域网 IP（真机联调）**不跳** —— 跳过去
 *     真机连不上 localhost，且那是用户显式 VITE_DEV_HOST 的场景；
 *   - 仅未显式配置 VITE_DEV_HOST 时启用，显式配置时完全尊重用户选择；
 *   - 保留端口/路径/query，只换主机名；WebSocket 升级不走 HTTP 中间件，
 *     HMR 不受影响（页面跳转后 HMR 客户端连的就是 localhost）。
 *   - host 必须是 '127.0.0.1'（默认值）：Windows 上 'localhost' 只绑 ::1，
 *     收不到 IPv4 请求，跳转也就无从发生（见 server.host 处注释）。
 */
const createLoopbackRedirectPlugin = (devHostExplicit: boolean): Plugin => ({
  name: 'oa-redirect-loopback-ip',
  apply: 'serve',
  configureServer(server) {
    if (devHostExplicit) return;
    server.middlewares.use((req, res, next) => {
      const hostHeader = req.headers.host || '';
      const hostname = hostHeader.split(':')[0];
      // 仅 IPv4 回环段（127.0.0.1 ~ 127.255.255.255）
      if (!/^127(\.\d{1,3}){3}$/.test(hostname)) {
        next();
        return;
      }
      const port = hostHeader.includes(':') ? hostHeader.split(':')[1] : '';
      const location = `http://localhost${port ? `:${port}` : ''}${req.url || '/'}`;
      res.writeHead(302, { Location: location });
      res.end();
    });
  }
});

/**
 * 20261110-chenweihua：开发服务在 IPv4 回环之外补绑 IPv6 回环 [::1]。
 *
 * 【要解决的问题】server.host 固定 '127.0.0.1'（只监听 IPv4），而访问入口的规范
 * 主机名是 `localhost`（上方跳转插件刻意把 127.x 收敛到它），Windows 上
 * `localhost` 优先解析出 `::1`。`[::1]:9527` 无监听时这条 SYN 得不到任何应答
 * （改前实测 `curl -6 [::1]:9527` 挂 2.05s、code=000，netstat 堆二十余条 SynSent），
 * 于是每条**新建连接**都要先等 IPv6 回落才连上 IPv4。代价按连接数而非请求数计，
 * 页面启动正是建连峰值（HTTP/1.1 同源只有 6 条连接、IM 的 WebSocket/SSE 长期占着
 * 槽位），回落耗时串起来后尾部请求顶穿 request 层 10s 超时，前端据此报「连不上后台
 * 服务」—— 后台其实是通的：直连 8083 单发 3~90ms、10 并发 ≤60ms。
 *
 * 【本修复的边界】只消掉建连回落，不消掉 dev 进程自身的排队。补绑后同机实测 connect
 * 阶段 3~16ms（改前 2.05s），但走 9527 的单发请求仍是 0.1~2.3s、静态模块 0.14~0.97s
 * —— 差额在 dev 进程排队（本机 vite 常驻 0.8 核，另有 IDE 与多个 AI 进程合计占掉
 * 8 核里的 4.6 核）。页面启动时模块转换与接口请求共用同一个事件循环，负载高时照样
 * 可能顶穿 10s；那是本机负载问题，别再往 IPv6 方向找。
 *
 * 【为什么用伴生 server 而不是改 host】Vite 的 server.host 只能填一个值：填
 * 'localhost' 在 Windows 上只绑 ::1、IPv4 反而失联（跳转插件依赖 127.0.0.1，见其
 * 注释）；填 '0.0.0.0'/'::' 会把开发服务暴露到全部网卡，与 20261017 的回环收紧
 * 策略冲突。Node 允许同一进程在同一端口的不同地址上分别监听（本机实测可共存），
 * 故保持 127.0.0.1 不动，另起一个只绑 `::1` 的 server，把 request / upgrade 原样
 * 转交给 Vite 自己的监听器（连带转发 upgrade，HMR 的 WebSocket 走 IPv6 才不断）。
 * 两个地址仍都是回环，不新增任何对外暴露面。
 *
 * 边界：仅在 dev server 实际以 IPv4 族监听时补绑（VITE_DEV_HOST 配成 IPv6/双栈地
 * 址时 ::1 已被覆盖，再绑会 EADDRINUSE）；中间件模式无自有 httpServer，直接跳过。
 */
const createLoopbackV6Plugin = (): Plugin => ({
  name: 'oa-dev-bind-loopback-v6',
  apply: 'serve',
  configureServer(server) {
    const viteServer = server.httpServer;
    if (!viteServer) return;

    const bindIpv6Loopback = () => {
      const address = viteServer.address();
      if (!address || typeof address === 'string' || address.family !== 'IPv4') return;

      // Vite 的 httpServer 在 https 下是 https.Server，转发的入参仍是 http 基类，
      // 这里按 http.Server 收口，避免联合类型上 emit 的重载不匹配
      const target = viteServer as http.Server;
      const forwardRequest = (req: http.IncomingMessage, res: http.ServerResponse) => {
        target.emit('request', req, res);
      };
      const httpsOptions = server.config.server.https;
      const loopbackV6: http.Server =
        httpsOptions && typeof httpsOptions === 'object'
          ? https.createServer(httpsOptions, forwardRequest)
          : http.createServer(forwardRequest);

      loopbackV6.on('upgrade', (req, socket, head) => target.emit('upgrade', req, socket, head));
      loopbackV6.on('error', error => {
        // 补绑失败不影响开发（IPv4 照常服务），只是 localhost 的连接回落耗时照旧，提示出来便于排查
        server.config.logger.warn(`IPv6 回环 [::1]:${address.port} 补绑失败：${error.message}`);
      });
      loopbackV6.listen({ host: '::1', port: address.port });
      viteServer.once('close', () => loopbackV6.close());
    };

    if (viteServer.listening) bindIpv6Loopback();
    else viteServer.once('listening', bindIpv6Loopback);
  }
});

/**
 * 20261215-chenweihua：dev 下 src 内纯 TS 模块变更一律整页刷新。
 *
 * 【症状】画布反复出现「The requested module '/src/utils/format.ts' does not provide an
 * export named 'formatCellTime'」，但直接 curl 那个 URL 拿到的模块是新的、导出齐全 ——
 * 服务端没错，错在浏览器「已经执行过的那份模块实例」。
 *
 * 【成因】同一个文档里，一个模块 URL 只对应模块表中的一个实例。Vite 只在「依赖的
 * lastHMRTimestamp 比引用方自己的还新」时才给 import 描述符追加 ?t= 让浏览器换新 URL；
 * 而批量改动习惯上是先补公共模块、再改各个调用方，时间戳顺序正好相反（依赖更旧），
 * ?t= 就加不上。此时调用方若是首次加载（画布业务组件是拖上画布才懒加载的，页面早已
 * 启动），它拿到的新代码 import 的仍是不带时间戳的老 URL，浏览器复用旧实例，
 * ESM 链接阶段直接抛 SyntaxError。改动涉及的文件越多、页面开得越久，命中率越高。
 *
 * 【为什么是整页刷新】模块表随文档一起重建，是这类不一致唯一的彻底解法，局部 HMR
 * 恰好绕不过它。.vue 仍走原有快速热更新（组件有自有边界，不存在导出缺失问题），
 * 只有 .ts/.tsx 这类没有热更新边界的公共模块变更才刷新，代价是一次页面重载。
 *
 * 【边界】modules 为空说明这个文件不在浏览器模块表里，本就不存在旧实例，不必打扰页面。
 *
 * 【为什么只发 full-reload，却把这次更新交回默认流程（return undefined）】
 * 服务端模块图的失效只发生在默认流程里（vite/dist/node/chunks/config.js 的 updateModules
 * 调 moduleGraph.invalidateModule）。若这里 return []，modules 变空，updateModules 根本不会
 * 被执行，服务端仍缓存着变更前那份 transformResult —— 浏览器重建完文档再请求同一个 URL，
 * 拿到的还是旧代码，整页刷新就白做了（配合下方的限频重载，最坏是反复刷新仍报错）。
 * full-reload 消息在此处先入队，客户端按序处理，后续局部更新不影响结果。
 */
const createStaleModuleReloadPlugin = (): Plugin => ({
  name: 'oa-dev-stale-module-reload',
  apply: 'serve',
  handleHotUpdate({ file, server, modules }) {
    const rel = path.relative(projectRoot, file).replace(/\\/g, '/');
    // 非 src 下的 TS（含 .vue 的附属脚本、虚拟模块、node_modules）交回默认流程
    if (!rel.startsWith('src/') || !/\.tsx?$/.test(rel) || modules.length === 0) return undefined;
    server.hot.send({ type: 'full-reload', path: '*' });
    server.config.logger.info(`[oa-dev] ${rel} 变更 → 整页刷新（防止浏览器复用变更前的模块实例）`);
    return undefined;
  }
});

// pnpm 传递依赖：@form-create/utils lib/ 子路径没有 exports 字段，Vite 无法解析
const fcUtilsLib = path.resolve(projectRoot, 'node_modules/@form-create/utils/lib');
const fcUtilsAlias = {};
[
  'type',
  'json',
  'tocase',
  'toline',
  'toarray',
  'deepextend',
  'extend',
  'unique',
  'debounce',
  'mitt',
  'mergeprops',
  'slot',
  'modify',
  'deepset',
  'todate',
  'tostring',
  'topromise'
].forEach(mod => {
  fcUtilsAlias[`@form-create/utils/lib/${mod}`] = path.join(fcUtilsLib, `${mod}.js`);
});

// 20261002-陈伟华-Node 内置 stream（含 web / consumers 子路径）的浏览器端空实现，
//   由下方 resolve.alias 以正则精确匹配挂载，完整理由见 build/shims/stream.js。
const streamShim = path.resolve(projectRoot, 'build/shims/stream.js');

// 20261005-陈伟华-@napi-rs/canvas 的浏览器端空 shim：@open-file-viewer/core →
//   emf-converter 在 Node 侧动态 import 它渲染 EMF/WMF，浏览器环境（存在 document /
//   OffscreenCanvas）根本不会执行该 import；Rollup 构建期静态追踪到这个动态 import
//   时却会解析该包并因内部 require('https') 报
//   "Failed to resolve entry for package https" 中断整站构建。
//   指向空 shim 后构建期不再解析原生模块，运行期不受影响，完整理由见 build/shims/napi-canvas.js。
const napiCanvasShim = path.resolve(projectRoot, 'build/shims/napi-canvas.js');

// 20261017-xlsx（SheetJS）的浏览器端空 shim：该版本带原型污染与 ReDoS 且官方无修复版，
//   自有代码已全部迁移 exceljs，剩 @open-file-viewer/core 的 office 插件仍动态
//   import("xlsx") 解析用户上传的电子表格；其格式选路已在 OpenFileViewerAdapter 与
//   resolve-file-url 双门禁处拦截，风险格式不会进入 OFV 渲染链路。
//   指向空 shim 后 Rollup 不再把 SheetJS 0.18.5 打进产物（约 430KB 漏洞代码归零），
//   运行期本就不触达，完整理由见 build/shims/sheetjs.js。
const sheetjsShim = path.resolve(projectRoot, 'build/shims/sheetjs.js');

// 20261111-chenweihua：环境变量回退放在模块级，避免把分支计入 defineConfig
// 回调的圈复杂度（该回调已贴近规则上限，多一个分支即触发 lint error）
const oaOfficeDevUrl = process.env.OA_OFFICE_DEV_URL || 'http://127.0.0.1:8760';

/**
 * 20261203-开源就绪度审计 [M-15]：裸 clone（没有 .env）时给出可执行的报错，而不是一个看不懂的 TypeError。
 *
 * 【现象】只有 .env.example / .env.prod.example 入库，`git clone && pnpm install && pnpm build`
 *   会死在配置加载阶段：`TypeError: Cannot read properties of undefined (reading 'replace')`，
 *   栈顶指向 build/plugins/unplugin.ts 里对 VITE_ICON_LOCAL_PREFIX 的无条件 .replace()。
 *   报错离原因隔了三层（loadEnv 返回空对象 → viteEnv 该键 undefined → 插件初始化崩），
 *   新人基本不可能据此想到「少了一个不入库的文件」。
 * 【处理】把这两项（即当前唯一会让配置加载直接崩掉的键）提前校验，报错文本直接给出动作。
 * 【边界】只拦「会让构建起不来」的键，不把所有 VITE_* 都做成必填 —— 那些缺了只是功能降级
 *   （代理地址回退 localhost、图标走远程兜底），拦下来反而挡住合法的精简配置。
 *   .env 里有这两项时本函数零影响，构建行为与产物完全不变。
 * 【为什么写成模块级函数】见上方 20261111 注释：defineConfig 回调已贴近 complexity 上限，
 *   在这里加 if 分支会触发 lint error，抽成函数调用则不计入回调圈复杂度。
 */
function assertRequiredEnv(viteEnv: Env.ImportMeta) {
  const env = viteEnv as unknown as Record<string, string | undefined>;
  const missing = ['VITE_ICON_PREFIX', 'VITE_ICON_LOCAL_PREFIX'].filter(key => !env[key]);
  if (missing.length > 0) {
    throw new Error(
      `[vite.config] 缺少必需的环境变量 ${missing.join('、')}。` +
        '本仓库不入库 .env（内含部署地址），首次使用请先执行 `cp .env.example .env`' +
        '（Windows：`copy .env.example .env`）；生产构建另需 `cp .env.prod.example .env.prod`。'
    );
  }
}

export default defineConfig(configEnv => {
  const viteEnv = loadEnv(configEnv.mode, process.cwd()) as unknown as Env.ImportMeta;

  assertRequiredEnv(viteEnv);

  const buildTime = getBuildTime();
  const buildFingerprint = `${buildVersion}-${buildCommit}-${buildTime}`;

  const enableProxy = configEnv.command === 'serve' && !configEnv.isPreview;

  // 20260327-陈伟华-合并主应用与兼容后端代理配置
  // 前端代理配置（从 VITE_SERVICE_BASE_URL 读取）
  const appProxy = createViteProxy(viteEnv, enableProxy) || {};
  // 兼容代理：/flowhost、/admin、/config、/oauth、/sso、/resource 等
  // 20261125：来源是老设计器配置，路径本身仍被工作流等模块使用，故保留
  const compatProxy = createCompatProxy(
    viteEnv.VITE_SERVICE_BASE_URL || 'http://localhost:8083',
    viteEnv.VITE_SSO_URL || ''
  );
  const mergedProxy = { ...appProxy, ...compatProxy };

  // 20260816-陈伟华-统一附件上传：为静态资源路径添加代理
  // 后端 WebMvcConfig 已将这些路径映射到文件存储根目录，开发模式下需要代理转发
  if (enableProxy) {
    const backendUrl = viteEnv.VITE_SERVICE_BASE_URL || 'http://localhost:8083';
    // 静态资源模块列表（与后端 WebMvcConfig 保持一致）
    // /image 例外：前端 public/image/ 下的静态图片（touxiang.svg、n.svg 等）由 Vite
    //   默认 public serve 直接返回，不走代理；生产环境部署时把 dist/image/ 同步到静态服务器即可
    // /filemanager / /im / /workflow 等模块是运行时上传到后端文件存储系统的文件，
    //   必须代理到后端 ResourceHandler 才能返回
    // 20261027-chenweihua-appfa TabBar 图标存旧 userfiles 语义（compat FileUploadServer
    // → {file.upload.path}/userfiles/**，后端 FaWebMvcConfig 已映射 /userfiles/**），
    // PC 配置页上传回显与 appfa 消费同源，代理名单必须含它。
    const staticModules = [
      '/userfiles',
      '/filemanager',
      '/im',
      '/workflow',
      '/avatar',
      '/pdf',
      '/carousel',
      '/form',
      '/onlineform',
      '/community',
      '/personnel',
      '/app',
      '/wiki',
      '/meeting',
      '/oaproject',
      '/ebook',
      '/newscollect',
      '/questionnaire',
      '/vote',
      '/home',
      '/panel',
      '/report',
      '/library',
      '/attendance',
      '/cms',
      '/note',
      '/common'
    ];

    // 20260816-陈伟华-修复地址栏直接访问前端路由报 No static resource：
    // Vite 代理的字符串 key 是“前缀匹配”，如 '/app' 会命中 '/app-admin'、'/im' 会命中 '/im/im' 等前端路由，
    // 导致直接访问这些页面时被误转发到后端而报错。
    // 通过 bypass 只放行“真实文件”请求（上传文件 URL 形如 /{module}/{yyyy-MM}/xxx.png，末段必带扩展名），
    // 其余无扩展名的路径视为前端 SPA 路由，跳过代理并交给 Vite html fallback 渲染 index.html。
    const staticFileBypass = (req: { url?: string }) => {
      const pathname = (req.url ?? '').split('?')[0];
      const lastSegment = pathname.split('/').pop() ?? '';
      // 末段带文件扩展名 → 后端静态资源，正常代理（返回 undefined 表示继续代理）
      if (/\.[A-Za-z0-9]+$/.test(lastSegment)) return undefined;
      // 无扩展名 → 前端 SPA 路由，返回请求 URL 放行给 Vite html fallback
      return req.url;
    };

    staticModules.forEach(module => {
      mergedProxy[module] = {
        target: backendUrl,
        changeOrigin: true,
        bypass: staticFileBypass
        // 不重写路径，保持与后端 WebMvcConfig 中的静态资源映射一致
      };
    });
  }

  // 20260513-IM WebSocket 代理配置
  // 20260513-修复：使用 /ws-im-native 路径，避免与 SockJS 的 /ws-im 冲突
  const wsUrl = viteEnv.VITE_WEBSOCKET_URL || viteEnv.VITE_SERVICE_BASE_URL || 'http://localhost:8083';
  if (enableProxy) {
    mergedProxy['/ws-im-native'] = {
      target: wsUrl,
      changeOrigin: true,
      ws: true
    };
    // Redis Web CLI WebSocket 代理
    mergedProxy['/ws-redis'] = {
      target: wsUrl,
      changeOrigin: true,
      ws: true
    };
    mergedProxy['/studio/collab'] = {
      target: wsUrl,
      changeOrigin: true,
      ws: true
    };
  }

  // Iconify 图标 API 代理（解决 api.unisvg.com 国内无法访问的问题）
  if (enableProxy) {
    mergedProxy['/iconify-api'] = {
      target: 'https://api.iconify.design',
      changeOrigin: true,
      // 形参不能叫 path：会遮蔽顶部的 node:path 模块（@typescript-eslint/no-shadow），
      // 本文件后面若有人在这段配置里用 path.join 就会拿到字符串而不是模块。
      rewrite: urlPath => urlPath.replace(/^\/iconify-api/, '')
    };
  }

  // 20261025-chenweihua-OnlyOffice Document Server 代理。
  //
  // 【⚠️ 20261026-chenweihua：三条规则缺一不可，且必须 changeOrigin: false】
  //
  // 【为什么 changeOrigin 必须为 false】
  //   DS 对编辑器页面会 302 到「版本化路径」，而 Location 里的主机取自**请求的 Host 头**：
  //     GET /web-apps/apps/documenteditor/main/index.html
  //     → 302 Location: http://<请求的 Host>/10.0.0-<hash>/web-apps/apps/documenteditor/main/index.html
  //   若把 Host 改写成 DS 的地址（changeOrigin: true），302 就跳到 DS 的源 ⇒ 编辑器 iframe 跨源：
  //     ① CSP 的 frame-src 'self' 直接拦掉；
  //     ② DS 的 api.js 用「script[src] 推算的源」做 postMessage 的 origin 校验，
  //        iframe 实际在 DS 的源、校验用的却是本站的源 ⇒ 对不上
  //        ⇒ 编辑器回给页面的消息（含 onDocumentReady / onError）全被丢弃
  //        ⇒ 表现是「一直显示正在打开文档…，且控制台一条报错都没有」。
  //   保留原始 Host（localhost:9527）时，302 留在本站的源 ⇒ iframe 与父页同源 ⇒ 一切正常。
  //
  // 【三条规则分别覆盖什么】
  //   ① /onlyofficeds      —— SDK（api.js）与编辑器页面的入口；
  //                          X-Forwarded-Prefix 让 DS 生成的 302 也留在 /onlyofficeds/ 下。
  //   ② /10.0.0-<hash>/... —— DS 的「版本化路径」：编辑器页面、静态资源，
  //                          以及**与 docservice 的 WebSocket**（实测路径形如
  //                          /10.0.0-<hash>/doc/<key>/c/，状态码 101）。
  //   ③ docservice 动态路径 —— /coauthoring、/cache 等在**源根**，
  //                          因为 DS 的 nginx 不会把 X-Forwarded-Prefix 转给 docservice
  //                          （它只在自己发 302 时用这个变量）。
  //                          注意 /info 不能整段代理（OA 应用自己有 /info/* 路由），
  //                          只代理 /info/info.json 这一个文件。
  //
  // 【生产环境】nginx 的等价规则见
  //   oa-web/deploy/templates/default.conf.template 的「OnlyOffice」一段，
  //   以及 oa-service/docs/20261025-OnlyOffice-DS部署指南.md 第 4.5 / 5 节。
  if (enableProxy) {
    const onlyOfficeUrl = viteEnv.VITE_ONLYOFFICE_URL || 'http://localhost:8078';
    // ① SDK 与编辑器入口
    mergedProxy['/onlyofficeds'] = {
      target: onlyOfficeUrl,
      // 必须 false：保留原始 Host，DS 的 302 才会留在本站的源上（详见上方注释）
      changeOrigin: false,
      // 编辑器与 docservice 之间是 WebSocket，必须开 ws 转发
      ws: true,
      headers: {
        // 让 DS 生成的 302（版本化路径）也留在 /onlyofficeds/ 前缀下
        'X-Forwarded-Prefix': '/onlyofficeds'
      },
      // 参数名不用 path：顶层已 import path from 'node:path'，同名会触发 no-shadow
      rewrite: subPath => subPath.replace(/^\/onlyofficeds/, '')
    };
    // ② DS 的版本化路径（含编辑器页面、静态资源、docservice 的 WebSocket）
    mergedProxy['^/\\d+\\.\\d+\\.\\d+-[^/]+'] = {
      target: onlyOfficeUrl,
      changeOrigin: false,
      ws: true
    };
    // ③ docservice 的动态路径（在源根）
    for (const dsPath of [
      '/coauthoring',
      '/cache',
      '/internal',
      '/meta',
      '/ai-proxy',
      '/document_editor_service_worker.js',
      // 只代理这一个文件：OA 应用自己有 /info/* 路由，整段代理会把它盖掉
      '/info/info.json'
    ]) {
      mergedProxy[dsPath] = {
        target: onlyOfficeUrl,
        changeOrigin: false,
        ws: true
      };
    }
  }

  // 20261026-陈伟华-mini-office dev 代理：iframe 同源挂载点。
  // 打开链路的免登依赖同源（HttpOnly refresh cookie 在 9527 源上可见），
  // 因此 dev 下把 /mini-office 前缀整体转发到 mini-office 自己的 vite（127.0.0.1:1420，
  // 其 base 同为 /mini-office/，前缀原样保留即可）。生产由 nginx 直接托管
  // dist 产物到 /mini-office/ 子路径，不需要本代理。
  if (enableProxy) {
    mergedProxy['/mini-office'] = {
      target: process.env.MINI_OFFICE_DEV_URL || 'http://127.0.0.1:1420',
      changeOrigin: true,
      ws: true
    };

    // 20261111-chenweihua：oa-office 静态产物 dev 代理。
    // 【为什么保留 /oa-office 前缀】页面里的资源都是 ../common/ 相对路径，
    // 去掉前缀后这些请求不再命中本代理，会落到主应用路由 404。前缀映射到
    // 静态服务器的 /public 目录（serve.py 以仓库根为 folder 启动）即可，
    // 浏览器视角仍是 9527 同源，HttpOnly refresh cookie 才可见。
    mergedProxy['/oa-office'] = {
      target: oaOfficeDevUrl,
      changeOrigin: true,
      rewrite: (p: string) => p.replace(/^\/oa-office/, '/public')
    };
  }

  return {
    base: viteEnv.VITE_BASE_URL,
    resolve: {
      // 20261002-陈伟华-这里刻意用数组形式（而不是对象），因为对象形式的字符串键 `stream`
      //   会连带命中 `stream/web`、`stream/consumers`（@rollup/plugin-alias 的字符串匹配是
      //   「相等 或 以 stream/ 开头」），拼出 build/shims/stream.js/web 这种路径，
      //   会让依赖预构建直接报 "Cannot read file" 而整体失败。用正则才能精确到整串。
      alias: [
        { find: '~', replacement: fileURLToPath(new URL('./', import.meta.url)) },
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
        // 20261002-陈伟华-Node 内置 stream 及其子路径的浏览器端空实现（完整理由见 build/shims/stream.js）。
        //   来源：jszip 的 browser 字段把 "readable-stream" 映射到自己的
        //   lib/readable-stream-browser.js，而那个文件只有一行 require("stream")，
        //   指望打包器提供 shim（webpack4 有、Vite 没有）。Vite 于是把它变成
        //   browser-external 桩，访问任意属性都打印一条 externalized 告警刷屏控制台。
        //   浏览器端引用它的 jszip（探 Readable）、iconv-lite（探 Transform）、
        //   xz-decompress（探 stream/web.TransformStream）全是能力探测，
        //   拿不到值时走的分支本来就是浏览器正确答案，所以三个入口共用同一份空 shim。
        //   注意：resolve.alias 在依赖预构建（esbuildDepPlugin）的解析链里排在
        //   Node builtin 外部化之前，所以 dev 预构建与生产构建都会命中此处。
        { find: /^stream$/, replacement: streamShim },
        { find: /^stream\/web$/, replacement: streamShim },
        { find: /^stream\/consumers$/, replacement: streamShim },
        // 20261005-陈伟华-@napi-rs/canvas 浏览器端空 shim：@open-file-viewer/core →
        //   emf-converter 仅 Node 侧动态 import 它（浏览器有 OffscreenCanvas/document 时
        //   直接返回 null 不执行该 import），Rollup 静态追踪动态 import 仍会解析并转换
        //   其 CJS 代码，命中内部 require('https') 报
        //   "Failed to resolve entry for package https" 中断整站构建。alias 到空 shim
        //   后：构建期不再解析原生模块；运行期浏览器分支本就不触达，无任何行为变化。
        { find: /^@napi-rs\/canvas$/, replacement: napiCanvasShim },
        // 20261017-xlsx（SheetJS 0.18.5，无修复版漏洞）构建期剥离：自有代码已全部
        //   迁移 exceljs，OFV office 插件对该格式的动态 import 被文件预览双门禁
        //   拦截不会执行；alias 到空 shim 使 Rollup 不再将其打入产物。
        { find: /^xlsx$/, replacement: sheetjsShim },
        ...Object.entries(fcUtilsAlias).map(([find, replacement]) => ({ find, replacement }))
      ]
    },
    css: {
      preprocessorOptions: {
        scss: {
          api: 'modern',
          additionalData: [
            // 全局样式
            `@use "@/styles/scss/global.scss" as *;`
          ].join('\n')
        }
      }
    },
    plugins: [
      injectBuildFingerprintPlugin(buildFingerprint),
      // 20261017-修复：本机 127.x 访问收敛到 localhost（共用登录态，详见插件注释）。
      // 放在最前：configureServer 中间件按注册顺序匹配，先注册先拦截。
      createLoopbackRedirectPlugin(Boolean(viteEnv.VITE_DEV_HOST)),
      // 20261110-chenweihua：补绑 [::1]，消掉 localhost 先试 IPv6 失败再回落 IPv4
      // 的建连开销（页面启动成批 10s 超时的代价来源之一，见插件注释）。
      createLoopbackV6Plugin(),
      // 20261215-chenweihua：src 下 .ts 变更改为整页刷新，杜绝「模块没有导出 X」这类
      // 浏览器复用旧模块实例导致的链接报错（成因见插件注释）。
      createStaleModuleReloadPlugin(),
      ...setupVitePlugins(viteEnv, buildTime, configEnv.mode),

      // 20261016-安全修复：生产构建移除调试输出（须在压缩插件之前，
      // 保证 .gz/.br 压缩的是清理后的代码）
      dropDebugOutputPlugin(),

      // 20260410-前端优化-构建压缩插件（仅生产构建生效）
      viteCompression({
        algorithm: 'gzip',
        ext: '.gz',
        threshold: 8192, // 8KB 以上的文件才生成 .gz
        deleteOriginFile: false // 保留原始文件
      }),
      // 20261025-部署实践修正：brotli 改为**按需开启**（默认关）。
      //
      // 【为什么默认关】官方 nginx:alpine 镜像**不编译 ngx_brotli 模块**，
      //   nginx 认识不了 `brotli_static on;` 指令，.br 文件无人能消费。
      //   但 vite-plugin-compression 每次构建照样会生成 522 个 .br（实测 16.6MB），
      //   这些字节会跟着 dist 一起 COPY 进 Docker 镜像 —— 纯纯的死重。
      //
      // 【什么时候才该开】部署在**支持 brotli 的网关后面**时：
      //   Cloudflare / 阿里云 CDN / 自编译了 ngx_brotli 的 nginx / OpenResty。
      //   这时浏览器会带 Accept-Encoding: br，网关直接吐 .br，比 gzip 再小 15~20%。
      //
      // 【怎么开】构建前设环境变量（默认值为「关」，开箱即用不产 .br）：
      //   Windows PowerShell： $env:BUILD_BROTLI='1'; pnpm build
      //   Linux / CI：        BUILD_BROTLI=1 pnpm build
      //   开了之后，**对应的服务端也要能消费 .br**（见上），否则和不开一样是死重。
      ...(process.env.BUILD_BROTLI === '1'
        ? [
            viteCompression({
              algorithm: 'brotliCompress',
              ext: '.br',
              threshold: 8192,
              deleteOriginFile: false
            })
          ]
        : [])
    ],
    define: {
      BUILD_TIME: JSON.stringify(buildTime),
      // 20261116：构建指纹全局常量，供"关于"弹窗 / 诊断面板读取
      __DDSOFT_BUILD__: JSON.stringify(buildFingerprint)
    },
    server: {
      // 20261017 安全加固：默认只监听回环地址，开发实例不再对整网段开放。
      //
      // 原先固定 0.0.0.0，办公网/咖啡厅网络下同网段任何人都能打开你的开发实例，
      // 而它常持有真实登录态，且代理（含 /ws-redis 的 Redis Web CLI）无任何鉴权 ——
      // 等于把后端与 Redis 的操作入口暴露给同网段的陌生人。
      //
      // 需要真机/局域网联调时显式开启，用完记得关掉：
      //   .env.local 里写 VITE_DEV_HOST=0.0.0.0 后重启 dev server
      // 开着时请配合防火墙白名单，不要长期对整网段开放。
      //
      // ⚠️ 为什么默认值是 '127.0.0.1' 而不是 'localhost'（20261017 踩坑回填）：
      // Windows 上 Node 监听 'localhost' 只绑 ::1（IPv6 socket V6ONLY 默认 true，
      // 实测），127.0.0.1 直连不可达；且后端 refresh_token 是 host-only cookie
      // （Set-Cookie 不带 Domain，见 RefreshTokenService#writeCookie），浏览器按
      // 「访问主机名」存发 —— localhost 与 127.0.0.1 各是一个入口、各一份登录态，
      // 换着访问就会 POST /auth/refresh 401 掉登录。
      // 最终方案（host 值 + 上方 createLoopbackRedirectPlugin / createLoopbackV6Plugin 配合）：
      //   1. host 固定 '127.0.0.1' —— IPv4 回环一定可达；IPv6 回环 [::1] 由
      //      createLoopbackV6Plugin 补绑。原先只绑 IPv4，而 `localhost` 在 Windows
      //      上优先解析出 ::1，该地址无人应答，每条新建连接都要先等回落：改前实测
      //      `curl -6 [::1]:9527` 挂 2.05s 无响应，补绑后同一请求 connect 阶段
      //      3~16ms。回落代价按「新建连接数」计，页面启动正是建连峰值。见插件注释。
      //   2. 插件把 127.x 的请求 302 收敛到 localhost —— 地址栏统一到规范主机名，
      //      cookie 始终种在 localhost 域，本机敲 IP 也不掉登录；
      //   3. 局域网 IP 不收敛（真机联调需要），该入口首次需单独登录一次。
      host: viteEnv.VITE_DEV_HOST || '127.0.0.1',
      // 20261017-新增：自定义域名的 Host 白名单（默认空 = 行为不变）。
      // 公网 IP 访问无需此项（Vite 默认放行所有 IP），仅域名访问需要；
      // 还要后端 CORS_ALLOWED_ORIGINS 放行同一来源，否则接口 403。
      allowedHosts: parseAllowedHosts(viteEnv.VITE_ALLOWED_HOSTS),
      port: 9527,
      // 20261006-chenweihua：端口被占用时直接失败，不静默递增到 9528。
      // 静默递增有两个害处：一是浏览器 Origin 变成新端口，而后端 CORS 白名单按 9527 配，
      // 于是该实例所有请求被判非法跨域（登录报 403 Invalid CORS request），
      // 而同机器上跑在 9527 的另一个实例完全正常 —— 极难定位，容易误判成代码坏了；
      // 二是 URL 变了，浏览器标签、历史记录、书签、别人的访问链接全都对不上。
      strictPort: true,
      open: true,
      proxy: enableProxy ? mergedProxy : undefined,
      // 【2026-08-25 性能优化 P0-A】移除全局 'Cache-Control: no-store'（2026-08-08 引入）：
      // no-store 会让浏览器丢弃所有 dev 资源缓存（含 node_modules/.vite 预构建产物），
      // 新会话/新标签页首次打开时全部重新下载，是"开发模式首次访问慢"的最大嫌疑。
      // 移除后由 Vite 默认策略接管：
      //   - 预构建依赖（/node_modules/.vite/*）：强缓存（304/max-age），刷新秒开；
      //   - 源码模块：自动 no-cache，改动即生效，HMR 不受影响。
      // 注：若历史上出现"改了代码刷新仍见旧内容"，再退化为"仅对 /node_modules/.vite/ 放行缓存"
      // 的精细方案（见 docs/20260817-前端首次访问性能优化方案.md P0-A），而不是一刀切 no-store。
      headers: {
        'X-Content-Type-Options': 'nosniff'
      },
      fs: {
        // 20261019-安全收紧（对应审计报告「vite fs.strict」项）：原为
        //   strict: false, allow: ['..']
        // 已逐项核实**仓库内没有任何东西需要它**：
        //   1. src 内全部 ../../.. 相对导入都在 src 树内，无一条越出项目根；
        //   2. 4 个 resolve.alias 目标全在项目内：'~'→项目根、'@'→src、
        //      build/shims/{stream,napi-canvas,sheetjs}.js、node_modules/@form-create/utils/lib
        //      （含 pnpm 的 node_modules/.pnpm，同样在根下）。
        //
        // 为什么原来那个口子比看上去大：Vite ≥4 的 isFileServingAllowed 先判
        // `if (!config.server.fs.strict) return true`，strict:false 时**直接放行任意文件**，
        // allow 列表根本没被读取。也就是说 allow:['..'] 是摆设，真正的开口是 strict:false，
        // 而本仓库的上级目录 D:\dev 正好放着 oa-service（含 db/public.fixed.sql 等敏感文件）。
        //
        // allow: ['.'] 为什么显式写：Vite 的 allow 默认值是 [searchForWorkspaceRoot(root)]，
        // 它会向上找 pnpm-workspace.yaml / lerna.json / 带 workspaces 的 package.json。
        // 本机 D:\dev 下这些都没有，所以默认值恰好等于项目根；但哪天有人在上层放了
        // workspace 标记，开口就会静默涨回去。写死 '.' 让范围不依赖那段探测逻辑。
        // '.' 按 root 解析，即只允许项目根及其子目录 —— 上面 4 个 alias 目标全在范围内。
        strict: true,
        allow: ['.']
      },
      // 【2026-09-12 修复】使用轮询模式避免文件锁定问题（EBUSY: resource busy or locked）
      // 某些文件（如 FoxitDingbats.pfb）可能被其他进程占用，导致原生文件监视失败
      watch: {
        usePolling: true,
        // 20260913-性能优化：降低轮询间隔，提升HMR响应速度
        // 20261110-chenweihua：100 → 500。100 这个值在本机从来没生效过 —— 一轮 stat
        //   就要 360ms（见下方实测），到点时上一轮还没跑完，实际发现延迟早已是 360ms+，
        //   把间隔调到 500 不会让改动变得更难被发现，只是让 watcher 不再连续吃满
        //   libuv 线程池（默认 4 线程，Vite 读模块文件用的也是它）。
        interval: 500,
        // 20261102-性能修复：**只收敛轮询范围，不动 usePolling/interval**（EBUSY 修复保持原样）。
        // 【问题】usePolling 是按周期 stat 被监视的**每一**个文件，Vite 默认监视整个 root，
        //   于是这份配置的轮询集里混进了三块与 HMR 完全无关的东西：
        //     · public/     644 个文件、150.7MB（vendor/pdf/standard_fonts 等，含 EBUSY 的 FoxitDingbats.pfb）
        //     · node_modules/ pnpm 的 .pnpm 实链，还带着 pdfjs-dist_tmp_* 这类半解压临时目录
        //     · dist/       上一次构建产物，同样是那份 pfb 的副本
        //   100ms 一轮 stat 上这些巨型目录 ⇒ CPU 被 watcher 抢走，而 Vite 的 transform
        //   是单进程串行的 ⇒ 打开一个页面时几百个模块请求排队。实测压测中排在后面的
        //   模块要等 38~50 秒才拿到响应，这就是「点开页面卡一分钟」的前端侧放大因素。
        // 【为什么 ignore public 是安全的】public 下的文件不在模块图里，Vite 不会因它触发 HMR，
        //   改完靠手动刷新即可，不损失任何能力。下面这批目录同理。
        //
        // 【20261102 那句「interval 只作用在 src 这 5071 个文件上」是错的，按实测更正】
        // Vite 监视的是整个 root，root 下散着的都与 HMR 无关却照样每轮 stat：
        //   tests 3,913、Axure 原型目录「TEM013 - …」1,834、.vite 632、docs 466、
        //   .i18n-tmp 118，另有 doc/scripts/deploy/eslint/logs/test-results/build-reports/
        //   .idea/.cursor/.qoder-cn/.workbuddy 等零散目录 —— 合计约 12,460 个文件。
        // 本机单文件 statSync 实测 29µs（杀软实时扫描下的量级）：10,628 个文件一轮 308ms，
        // 全量即约 360ms 纯 stat。100ms 的间隔于是永远追不上，watcher 变成**长期独占
        // libuv 线程池**（默认 4 线程；Vite 读模块文件用的也是它）⇒ 打开页面时模块转换
        // 与接口转发一起排队。实测佐证：页面静置（只剩 HMR/IM 长连接）时 dev 进程稳定
        // 吃 0.70 核。
        // 【本次只做两件事】① ignore 掉与模块图无关的目录；② interval 500（理由见上）。
        // src / packages / build 必须留着：前两者在浏览器模块图里，build 是 vite.config 的
        // 依赖，改它要靠监视触发重启。关掉 usePolling 能把这笔成本彻底省掉，但原生 watch
        // 在本机是否可靠（2026-09-12 的 EBUSY）得单独验证，不与本次混在一起。
        // 【src 与 tests 无引用的依据】grep src/ 全量：无一处 import/相对路径指向 tests/、
        //   docs/、原型目录；import.meta.glob 只用在 @/theme 与 /src/assets 两处。
        //   新增此类「根目录下的素材/文档目录」时，顺手加进这个名单。
        ignored: [
          '**/node_modules/**',
          '**/dist/**',
          '**/public/**',
          '**/.git/**',
          '**/coverage/**',
          '**/tests/**',
          '**/docs/**',
          '**/doc/**',
          '**/scripts/**',
          '**/deploy/**',
          '**/eslint/**',
          '**/logs/**',
          '**/test-results/**',
          '**/build-reports/**',
          '**/.vite/**',
          '**/.i18n-tmp/**',
          '**/.idea/**',
          '**/.cursor/**',
          '**/.qoder-cn/**',
          '**/.workbuddy/**',
          '**/.work/**',
          '**/.codegraph/**',
          // Axure 原型素材（目录名含空格与括号，未纳入版本管理），1,834 个文件
          '**/TEM013*/**'
        ]
      },
      // 20260425-性能优化-warmup：启动时预先打包关键依赖，避免首次请求时的依赖冷启动延迟
      warmup: {
        clientFiles: [
          './src/main.ts',
          './src/App.vue',
          './src/router/index.ts',
          './src/store/index.ts',
          './src/plugins/assets.ts',
          './src/locales/index.ts',
          './src/router/elegant/imports.ts',
          './src/router/guard/route.ts',
          // 预加载 Studio 编辑器入口。
          // Studio 的深链（/studio/editor/:projectId）经常是直接贴地址或刷新进来的，
          // dev 下每个源文件都要现转译，冷启动首访的耗时几乎全花在「逐个发现依赖」上；
          // warmup 会在 server.listen 期间就把这条静态依赖链转完并存进模块图。
          // 代价是 dev 启动慢一点，收益只有这一次支付，不影响生产构建。
          './src/views/studio/editor/index.vue',
          // 20261027：预览深链（/studio/preview/:projectId/:pageId）同样是贴地址进来的。
          // 之前只预热了编辑器，预览入口要靠首访现转译 —— 实测首访要逐条转译 200+ 个
          // studio 模块（含 CanvasDom / DomNode / 事件桥），约 1 秒。两个入口共享
          // CanvasDom 等公共依赖，多预热这一条基本不增加启动开销。
          './src/views/studio/preview/index.vue',
          // 20261102：流程定义页（菜单「流程定义」→ /workflow/workflow/definition）。
          // 实测它的**静态**依赖闭包有 291 个模块（src 需现转译 206 + 预构建产物 54），
          // 单是 index.vue 自身一次 transform 就要 2.3s（源码 42KB → 产物 113KB），
          // dev 下首开的全部耗时都花在「逐个发现并转译」上；warmup 把这条链在
          // server.listen 期间转完存进模块图，代价只是启动略慢，生产构建不受影响。
          // 与上方 studio 两个入口同理：菜单点击/深链进来的页面不该让用户付冷启动。
          './src/views/_business/workflow/workflow/definition/index.vue',
          // 20261120-chenweihua：登录后默认首页（/wecom/workbench，routeHome 缺省值）。
          // 主体 wecom-workbench.vue 2500+ 行，dev 下首访要现转译它和它的依赖链，
          // 是「登录后第一个页面慢」的主要来源；与上方 studio/流程定义同一处理，
          // server.listen 期间预转译存进模块图。壳页（workbench/index.vue）只有几行，
          // 预热重组件即覆盖其绝大部分依赖；/wecom 壳页静态引用同一组件，同样受益。
          './src/views/wecom/components/wecom-workbench.vue'
        ]
      }
    },
    optimizeDeps: {
      // 【2026-08-08 性能优化】扫描更多入口文件中的深层依赖，避免首次请求时遗漏预构建
      // 注意：FormCreate/form-create-src 不在这里扫描！否则 Vite 会把它依赖的 Element Plus 一并预打包。
      // FormCreate 模块只在设计器路由异步加载，它的依赖链（Element Plus 等）由 Vite 在运行时按需构建。
      entries: [
        './src/main.ts',
        './src/router/elegant/imports.ts',
        './src/plugins/index.ts',
        './src/store/index.ts',
        './src/locales/index.ts'
      ],
      include: [
        // 【20261102-chenweihua：撤销 2026-08-08 的「Element Plus 移出 include」，恢复显式预构建】
        // 原注释的理由是「登录页/普通业务页完全不下载 Element Plus（节省 ~1MB prebundle）」，
        // 这个前提是错的：optimizeDeps.include 只决定**何时打包**，不决定浏览器**是否下载**。
        // 预构建产物只有被某个模块真正 import 时才会被请求，include 里的包不会增加任何首屏下载量。
        // 【真实的代价是什么】把 element-plus 排除在 include 之外后，它变成「运行期依赖发现」：
        //   1. esbuild 重跑预构建会改写 .vite/deps 的产物名与 ?v= 哈希，Vite 随即**强制整页 reload**；
        //   2. reload 掐断在途的动态 import（表现为「点了菜单没反应 / 停在原页 / 偶发
        //      Failed to fetch dynamically imported module」），并把路由守卫从头再跑一遍
        //      （static 模式还要重新 await initUserInfo + 默认菜单），一次点击被放大成整站冷启动。
        // 【为什么这里的量特别大】element-plus 的按需样式是 `element-plus/es/components/*/style/css`
        // 这类**子路径**，由 unplugin-vue-components 的 ElementPlusResolver 在 transform 阶段注入
        // （见 build/plugins/unplugin.ts:81）。依赖扫描器只看源码里的 import 语句，
        // 模板里裸写的 `<el-xxx>` 它根本看不见 ⇒ 每个新用到的 el 组件都是一次「新发现」
        // ⇒ 一次重预构建 ⇒ 一次整页刷新，逐个叠加。
        // 【实测证据】node_modules/.vite/deps/_metadata.json 的 optimized 里存在 element-plus、
        // element-plus/es、2 个 locale 与 **57 条** element-plus/es/components/*/style/css，
        // 而 include 中并没有它们 ⇒ 全部由运行期追加。
        // 【触发页面】业务页并不只有设计器：src/views/_business/workflow/workflow/definition/index.vue
        // （流程定义）静态引入了 selectors 桶文件，其中 4 个选择器 `import { ElMessage } from 'element-plus'`，
        // 于是「流程定义」这种普通业务页首开也会撞上重预构建。
        'element-plus',
        'element-plus/es',
        // 按需样式子路径：用 elementPlusStyleDeps() 从已安装目录枚举**全部** 118 条，
        // 不能用 glob —— glob 只匹配扫描器已发现的说明符，实测仅命中 47 条，
        // 漏掉的 71 条照样运行期发现 ⇒ 重预构建 ⇒ 整页刷新，等于没修（详见该函数注释）。
        ...elementPlusStyleDeps(),
        // locale 同样是子路径导入（src 里 setupI18n 处显式 import），一并前置避免运行期发现
        'element-plus/dist/locale/zh-cn.mjs',
        'element-plus/dist/locale/en.mjs',
        '@element-plus/icons-vue',
        // Vue 生态核心
        'vue',
        'vue-router',
        'pinia',
        'vue-i18n',
        '@vueuse/core',
        // Naive UI 生态
        'naive-ui',
        'vueuc',
        'vooks',
        'date-fns',
        'date-fns-tz',
        'evtd',
        'seemly',
        'vdirs',
        'css-render',
        'treemate',
        '@vicons/ionicons5',
        '@vicons/antd',
        '@icon-park/vue-next',
        // 工作流引擎
        'bpmn-js',
        'bpmn-js-properties-panel',
        '@bpmn-io/properties-panel',
        'diagram-js',
        'min-dash',
        // 【2026-08-25 性能优化 P0-B】补全懒加载路由链上的重型依赖（均为本项目 package.json 实际安装项），
        // 避免"首次访问对应页面"才触发 esbuild 即时预构建（200~500ms 延迟，严重时整页 reload）。
        // 代价仅是 dev server 启动预打包时间略增，不增加首屏下载量（生产构建不受影响）。
        // 注意：
        //  1) 方案文档建议清单中的 fullcalendar / @smallwei/avue / json-editor-vue 本项目未安装；
        //     @umoteam/editor 现已安装（见 src/views/FormCreate/component/umoEditorBootstrap.ts），写入下方 optimizeDeps.include，
        //     dev 启动阶段完成 esbuild 预打包，杜绝首次访问设计器时临机构建的半截缓存触发 500 (net::ERR_ABORTED)。
        //  2) Element Plus 已于 20261102 恢复纳入 include（见上方撤销说明），P0-B 清单不再需要为它做特殊处理；
        //  3) pdfjs-dist 的 worker 通过 new URL(..., import.meta.url) 资产管道加载，
        //     不走预构建，纳入 include 不影响 worker。
        // 图表
        'echarts',
        // 富文本 tiptap 全家桶（prosemirror-* 为其传递依赖，会一并预构建）
        '@tiptap/vue-3',
        '@tiptap/starter-kit',
        '@tiptap/extension-highlight',
        '@tiptap/extension-image',
        '@tiptap/extension-link',
        '@tiptap/extension-placeholder',
        '@tiptap/extension-table',
        '@tiptap/extension-table-cell',
        '@tiptap/extension-table-header',
        '@tiptap/extension-table-row',
        '@tiptap/extension-text-align',
        '@tiptap/extension-underline',
        // 代码高亮 / 编辑器
        'highlight.js',
        'codemirror',
        // Canvas 设计器
        'fabric',
        // 文档处理
        'docx',
        'jspdf',
        'jspdf-autotable',
        // 20261017：xlsx（SheetJS）存在无修复版 CVE，已换为 exceljs 读写
        'exceljs',
        'pdfjs-dist',
        // Umo Editor 富文本（src/views/FormCreate/component/umoEditorBootstrap.ts 懒加载）。
        // 显式写入 optimizeDeps.include，dev 启动阶段就完成 esbuild 预打包（写完整 .vite/deps 文件），
        // 杜绝浏览器首次请求时才触发 optimize deps 产生半截缓存，导致 GET 500 (net::ERR_ABORTED)。
        '@umoteam/editor',
        // 【2026-10-01 chenweihua】open-file-viewer（@open-file-viewer/*）只在文件预览组件里懒加载
        // （见 src/components/file-viewer/OpenFileViewerAdapter.vue、prefetch-engines.ts），
        // 既不在上面的 entries 扫描范围内，也没写进 include，于是浏览器首次预取时才被 Vite 发现，
        // 触发运行期二次 esbuild 预构建；预构建一改写产物名与 ?v= 哈希，页面上正在请求的
        // /node_modules/.vite/deps/open-file-viewer_core.js?v=<旧哈希> 就直接拿到
        // 504 (Outdated Optimize Dep) 报错，且优化中途失败时不会落盘、控制台会反复报同一条。
        // 处理方式与上方 @umoteam/editor 保持一致：显式声明，dev 启动阶段打包完，
        // 运行期不再有二次优化，也就没有半截缓存。注意 OpenFileViewerAdapter 里
        // '@open-file-viewer/core/style.css' 是子路径导出，走 CSS 管道，不受此处影响。
        '@open-file-viewer/core',
        '@open-file-viewer/vue',
        // RevoGrid（部门管理表格用）是动态 import 的重型懒加载依赖，必须显式 include：
        // 否则浏览器首次发起 import 时 Vite 才现场二次预构建，改写产物名与 ?v= 哈希后，
        // 正在请求的旧 URL 直接 504 (Outdated Optimize Dep)，表现为表格偶发白屏。
        // 只需写入口包，其内部 Stencil 渲染分包是运行期静态 import，Vite 顺依赖图能扫到。
        '@revolist/vue3-datagrid'
        // 注：camunda-bpmn-moddle 虽在 package.json 中，但 src 中零引用（仅注释提及）
        // 且该包无 main/module/exports 入口，纳入 include 会导致 dev server 启动失败，故不加入。
      ],
      // 【2026-10-01 chenweihua】排除原生/Node 专用依赖，避免 esbuild 预构建整体失败。
      // 背景：@open-file-viewer/core 依赖 emf-converter，后者把 @napi-rs/canvas 声明为
      // 「可选 peer 依赖」（只在 Node 侧把 EMF 转成位图时用）。pnpm 已在根目录装上该包，
      // 于是 esbuild 顺着 require 链真去打包它，撞上两个硬错误：
      //   1) No loader is configured for ".node" files  —— 原生 .node 二进制无法被 esbuild 处理；
      //   2) Failed to resolve entry for package "https" —— 其 load-image.js 里 require('https')。
      // 而 Vite 的依赖预构建是「全有全无」：任一依赖报错即整份预构建被跳过，
      // 已改写产物的 ?v= 哈希与 _metadata.json 对不上，页面请求优化产物就会拿到
      // 504 (Outdated Optimize Dep)（即本次报错）。
      // exclude 会被 esbuildDepPlugin 当作 external（见 vite 源码 external = optimizeDeps.exclude），
      // esbuild 不再解析/读取该包，问题根除；该包只在 Node 分支被调用，浏览器运行期不会真正执行。
      exclude: ['@napi-rs/canvas']
    },
    preview: {
      port: 9725
    },
    // 20261016-安全修复：worker 产物的调试输出清理。
    // 背景：Vite 7 多环境架构下，`new Worker(new URL(...))` 的 worker 产物走
    //   独立的 worker.plugins 管道（默认 () => []），主 plugins 数组里的
    //   dropDebugOutputPlugin 不参与 worker 打包——pptx.worker / pdf /
    //   office 等 worker chunk 的 console.log 会原样进入产物。
    // 这里把同一插件显式注入 worker 管道；插件为幂等纯变换（无变化即返回
    //   null），对 worker 的输出格式无影响。
    // 20261126-chenweihua：worker 输出格式显式置为 es。主构建开启 manualChunks
    //   代码分包后，Rollup 不再支持 iife/umd 格式的 worker chunk（报
    //   "Invalid value iife for option worker.format - UMD and IIFE output formats
    //   are not supported for code-splitting builds"）；项目内 bool.worker.ts 本就
    //   以 { type: 'module' } 加载，统一用 ESM worker。
    worker: {
      format: 'es',
      plugins: () => [dropDebugOutputPlugin()]
    },
    build: {
      reportCompressedSize: false,

      // 20240429-大组件优化：增加 chunk 大小警告阈值，支持大型组件
      // 20260822-性能优化：阈值从 2000 调回 1000。
      // 2000KB 会掩盖真实的大 chunk 问题；1000KB 既能容纳合理的大型依赖，
      // 又能让异常膨胀的 chunk 重新暴露在构建日志中，便于持续治理。
      chunkSizeWarningLimit: 1000,
      // 20260424-性能优化：开发环境禁用 sourcemap，加速编译；生产环境按环境变量控制
      sourcemap: configEnv.command === 'build' && viteEnv.VITE_SOURCE_MAP === 'Y',
      commonjsOptions: {
        ignoreTryCatch: false
        // 20261005-陈伟华-@napi-rs/canvas 曾在下方 exclude 用字符串 '@napi-rs/canvas' 排除，
        //   实测不生效：@rollup/plugin-commonjs 的 exclude 按绝对路径/glob 匹配，
        //   命中不了 pnpm 物理路径 node_modules/.pnpm/@napi-rs+canvas@*，Rollup 仍解析该包报
        //   "Failed to resolve entry for package https"。
        //   真正解法是上方 resolve.alias 把 /^@napi-rs\/canvas$/ 指向空 shim
        //   （build/shims/napi-canvas.js），构建期不再解析原生模块，浏览器运行期也不受影响。
      },
      // 20260409-架构优化-代码分割：大型依赖单独分包，减少首屏加载体积
      // 20260822-性能优化：对象式 manualChunks 升级为函数式。
      // 原因：对象式只能声明入口包名，库的传递依赖（如 echarts 的 zrender、
      // bpmn-js 的 diagram-js/min-dash、naive-ui 的 vueuc/vooks/css-render、
      // tiptap 的 prosemirror-*）会被 Rollup 自动拆分，散落在公共 vendor 里，
      // 多个页面可能重复加载；函数式按实际模块路径归组，一个库一个完整 chunk，
      // 且只有真正进入依赖图的库才会生成 chunk。
      rollupOptions: {
        // 20261124-chenweihua：legal.html 为许可文件查看器独立入口（新标签 pdf.js 渲染，
        // 不经过应用路由/登录守卫），须声明 rollup input，否则构建产物不输出该页
        input: {
          main: fileURLToPath(new URL('./index.html', import.meta.url)),
          legal: fileURLToPath(new URL('./legal.html', import.meta.url))
        },
        output: {
          manualChunks(id) {
            // 20261025-chenweihua-Docker 部署实测发现的生产级崩溃，先于 node_modules 判断：
            // Vite 的 CommonJS 插件把「CJS 互操作辅助函数」放在虚拟模块 \0commonjsHelpers.js
            // （见 vite/dist/node/chunks/config.js 的 HELPERS_ID），它被**所有** CJS 依赖共用
            // （@babel/parser、element-plus、lodash-es 一类）。
            //
            // 问题：Rollup 分片时把这个共享虚拟模块塞进了某一个业务分片（实测落在 element-plus 分片），
            // 于是其它分片只能**跨分片 import** 它，而那个分片又 import 回来 → 形成 chunk 级循环依赖：
            //     vue 分片 → element-plus 分片 → naive-ui 分片 → vue 分片
            // 浏览器端表现：加载即抛
            //     ReferenceError: Cannot access 'Z' before initialization
            // （TDZ：辅助函数所在的 vue 分片里 const 还没初始化完，就被 naive-ui 的模块体调用）
            // 页面停在「正在加载应用」，静态资源全部 200 —— 极难定位，看起来像部署坏了，其实是打包分片坏了。
            //
            // 处理：把辅助函数单独放进一个**没有任何依赖**的小分片，切断这个环。
            // 该模块 id 以 \0 开头（虚拟模块），不含 node_modules，所以必须放在上面的 node_modules 判断之前。
            if (id.startsWith('\0commonjsHelpers.js')) return 'cjs-helpers';

            // 20261120-chenweihua：Vite 自身的运行期助手（\0vite/preload-helper.js 等）同样必须独立成片。
            // 原因：它不含 node_modules，原来走「交给 Rollup 自动分配」，实测被并进了 office 分片
            // （jspdf/exceljs 那一组，1.34MB）。而入口的动态 import 包装需要静态 import 这个助手，
            // 于是 office 分片成了首屏静态依赖，index.html 会直接 modulepreload 整个文档处理分片。
            if (id.startsWith('\0vite/')) return 'vite-helpers';

            if (!id.includes('node_modules')) return undefined;

            // 20261120-chenweihua：入口静态使用的中小型共享依赖独立成片（必须早于下面的重分包判断）。
            // 这些库本身不大，但都是 element-plus / tiptap / office 等重分片的传递依赖，
            // 未显式分组时 Rollup 会把它们并进那些重分片；而入口（store / layout / utils / App.vue）
            // 静态用到其中符号（dayjs 语言包、@vueuse 的 useEventListener/useStorage、
            // crypto-js 的 Crypto、highlight.js 的代码高亮、sortablejs），于是整个重分片变成
            // 首屏静态依赖，被 index.html modulepreload 提前全量下载 —— 实测因此多预取了
            // element-plus 1.07MB、tiptap 1.05MB、office 1.34MB、vendor-codemirror 0.59MB。
            // 显式成片后首屏只多几十 KB，这些重分片回到「页面真正用到才下载」。
            if (
              /[\\/]node_modules[\\/](dayjs|@vueuse|lodash-es|sortablejs|crypto-js|highlight\.js|lowlight)[\\/]/.test(
                id
              )
            ) {
              return 'vendor-shared';
            }

            // Vue 核心（含官方 @vue/* 运行时子包）
            if (/[\\/]node_modules[\\/](vue|vue-router|pinia)[\\/]/.test(id)) return 'vue';
            if (/[\\/]node_modules[\\/]@vue[\\/]/.test(id)) return 'vue';
            // 国际化
            if (/[\\/]node_modules[\\/]vue-i18n[\\/]/.test(id)) return 'vue-i18n';
            // Naive UI 及其运行时依赖（整体作为基座 UI，随首屏加载一次即可）
            if (/[\\/]node_modules[\\/](naive-ui|vueuc|vooks|seemly|treemate|evtd|vdirs|css-render)[\\/]/.test(id)) {
              return 'naive-ui';
            }
            // Element Plus（20260822 起已延迟到 mount 后后台加载，独立 chunk 便于缓存）
            if (/[\\/]node_modules[\\/](element-plus|@element-plus)[\\/]/.test(id)) return 'element-plus';
            // 图表：echarts 内核 + zrender 渲染引擎
            if (/[\\/]node_modules[\\/](echarts|zrender)[\\/]/.test(id)) return 'echarts';
            // 富文本 tiptap + prosemirror 全家桶
            if (/[\\/]node_modules[\\/]@tiptap[\\/]/.test(id)) return 'tiptap';
            if (/[\\/]node_modules[\\/]prosemirror-/.test(id)) return 'tiptap';
            // 工作流引擎及其渲染底座（按需加载）
            if (/[\\/]node_modules[\\/](bpmn-js|diagram-js|min-dash|min-dom)[\\/]/.test(id)) return 'bpmn';
            if (/[\\/]node_modules[\\/]@bpmn-io[\\/]/.test(id)) return 'bpmn';
            // Canvas 设计器（设计器模块专用）
            if (/[\\/]node_modules[\\/]fabric[\\/]/.test(id)) return 'fabric';
            // 文档处理
            if (/[\\/]node_modules[\\/]pdfjs-dist[\\/]/.test(id)) return 'pdf';
            if (/[\\/]node_modules[\\/](docx|jspdf|jspdf-autotable|exceljs)[\\/]/.test(id)) return 'office';

            // 其余依赖交给 Rollup 自动分包（低频重型库先各自成片）
            return lowFrequencyChunk(id);
          }
        }
      },
      // 20260409-架构优化-构建产物压缩（gzip）
      minify: 'esbuild'
    }
  };
});


