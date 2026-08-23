import VueDevtools from 'vite-plugin-vue-devtools';

export function setupDevtoolsPlugin(viteEnv: Env.ImportMeta) {
  // 20260327-陈伟华-临时禁用：vite-plugin-vue-devtools@8.0.5 需要 vite@^6，不兼容当前 vite@4.5.14
  // return VueDevtools({ ... });
  return null;
}
