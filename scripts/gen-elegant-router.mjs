#!/usr/bin/env node
/**
 * 真正触发 elegant-router 生成。
 *
 * 为什么需要它
 * ------------
 * package.json 里原来的 `gen-route` 调的是 `sa gen-route`，而那个命令来自
 * @sa/scripts/src/commands/router.ts —— 它**不是**路由生成器，是个「新建空白页面」的
 * 脚手架：提示输入路由名（默认值就是 demo-route_child），然后在 src/views/ 下建一个
 * `index.vue` / `[param].vue` 桩文件。全程不碰 elegant-router。
 * 所以每次 `pnpm gen-route` 都会：
 *   1. 弹出交互提示（必须应答，否则卡住）；
 *   2. 留下一个没人要的 src/views/demo-route/ 目录；
 *   3. 而 CustomRouteKey 一个字都不变。
 *
 * 真正的生成在 Vite 插件里（@elegant-router/vue）：
 *   class pe { constructor(){ ... this.generate(); } }   ← 构造即生成
 *   vite: { apply: 'serve' }
 * 即：**只要 vite 配置被加载一次就会重新生成**。用 middlewareMode 起一个不监听端口的
 * dev server，加载完配置立刻关掉即可 —— 不需要真的跑起来，也不需要完整 build。
 */

import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const server = await createServer({
  configFile: fileURLToPath(new URL('../vite.config.mts', import.meta.url)),
  server: { middlewareMode: true },
  logLevel: 'warn'
});

await server.close();
// 插件在 configResolved 里挂了 setupFSWatcher（chokidar），它会一直持有事件循环，
// 导致 node 生成完也不退出。文件此时已全部落盘，直接结束进程。
process.exit(0);