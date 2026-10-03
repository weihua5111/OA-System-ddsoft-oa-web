/**
 * 20260629-陈伟华-Umo Editor Vue plugin 引导文件
 *
 * 为什么要单独抽出这个文件：
 * 1. main.ts 用动态 import() 加载，避免设计器以外的页面（登录/首页）拉 ~ 几百 KB 的 umo-editor dist。
 * 2. 把 useUmoEditor plugin 安装逻辑单独维护，便于将来升级 Umo 版本时只改一个文件。
 * 3. 这里用命名 export `installUmoPlugin`，main.ts 拿到后用 `app.use(useUmoEditor, defaultOptions)` 完成注入。
 *
 * 不直接 import 在 main.ts 的原因：
 * - main.ts 是首屏文件，会被所有页面引用，这里写 import '@umoteam/editor' 会无条件拉编辑器。
 * - 我们的设计器模块也用了类似方式懒加载（main.ts 内"按路由懒加载"的注释）。
 */

import type { App } from 'vue';
import { useUmoEditor } from '@umoteam/editor';

/**
 * 在 Vue app 上注册 Umo Editor 运行时。
 *
 * @param app Vue 3 应用实例（main.ts 里 createApp() 的返回值）
 */
export function installUmoPlugin(app: App): void {
  try {
    // 20260629-陈伟华-defaultOptions 是空对象，全局 UmoEditor 用我们 FcUmoEditor 里传的 options.
    // 如果后续要做"全局强制某些配置（比如统一水印、统一菜单）"，在这里扩展 defaultOptions 即可。
    app.use(useUmoEditor, {});
  } catch (e) {
    // 20260629-陈伟华-不应该 reach 这里（useUmoEditor 本身 try/catch），但保险起见 capture
    console.error('[installUmoPlugin] Umo Editor plugin 安装失败：', e);
  }
}

export default {
  installUmoPlugin
};
