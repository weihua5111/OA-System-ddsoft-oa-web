/**
 * 全局指令注册入口。
 *
 * 目前只注册 v-auth（按钮级权限，见 docs/20261015-按钮权限开发规范.md）。
 * 注意：src/directives/prefetch.ts 定义过 v-preload/v-prefetch，但从未被注册进 app，
 *      属历史死代码（无任何调用点），这里不复用该文件以免把未验证的指令一起放出来。
 */

import type { App } from 'vue';
import { vAuth } from './auth';

export function setupDirectives(app: App) {
  app.directive('auth', vAuth);
}

export { vAuth };
