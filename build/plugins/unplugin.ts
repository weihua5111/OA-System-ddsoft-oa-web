import process from 'node:process';
import path from 'node:path';
import type { Plugin, PluginOption } from 'vite';
import { createSvgIconsPlugin } from 'vite-plugin-svg-icons';
import Icons from 'unplugin-icons/vite';
import IconsResolver from 'unplugin-icons/resolver';
import Components from 'unplugin-vue-components/vite';
import { ElementPlusResolver, NaiveUiResolver } from 'unplugin-vue-components/resolvers';
import { FileSystemIconLoader } from 'unplugin-icons/loaders';

/** vite-plugin-svg-icons 仅有的两个虚拟模块，其余 id 一律不该进它的 load 实现 */
const SVG_ICONS_VIRTUAL_IDS = ['virtual:svg-icons-register', 'virtual:svg-icons-names'];

/**
 * 20261030-chenweihua-修正 vite-plugin-svg-icons@2.0.1 的 load 钩子（每来一个模块就重拼一遍全量雪碧图）。
 *
 * 【现象】pnpm build 十几分钟，进度条长期卡在 82%「Transforms」不动。
 * 【根因】该插件的 load(id) 没有先判断 id 是不是自己的两个虚拟模块，而是**无条件**先执行
 *   `await createModuleCode(...)`（fast-glob 同步扫 132 个 SVG + 逐个 svgo/svg-baker +
 *   拼出整张雪碧图 HTML + 两次全局正则替换），拼完才用 isRegister / isClient 决定返回哪个。
 *   Rollup 对构建图里的**每一个模块**都会调 load —— 于是这份拼雪碧图的活儿被执行上万遍，
 *   99.98% 的结果直接被丢弃。插件自带缓存只省掉「重新解析 SVG」，glob、读盘统计、
 *   字符串拼接与正则替换每遍照做。
 *   dev 不受影响（load 首行 `if (!isBuild && !ssr) return null` 就返回，虚拟模块走
 *   configureServer 的中间件），所以只有打包会被拖成十几分钟。
 * 【耗时实测】插件钩子探针：`vite:svg-icons › load` 单遍 avg ≈ 0.8s、共 19015 次调用。
 *   注意这类钩子表按「每次调用的墙钟时间」累加，并发重叠会严重高估（同一现象：
 *   `vite:vue › transform` 累加出 62404s，显然不可能）—— 加守卫后正式构建仍要 914s，
 *   说明它不在关键路径上，**不是**构建慢的头号原因。真正的归因以 `node --cpu-prof`
 *   的 self-time 为准，第一名是 rollup-plugin-visualizer（见 ../plugins/index.ts 注释）。
 *   守卫照样保留：省掉 1.9 万遍雪碧图重拼 = 省 CPU、内存与 GC 压力，且修的是插件真实缺陷。
 * 【处理】包一层守卫：非上述两个虚拟模块的 id 直接返回 null，交回 Vite 默认加载流程；
 *   两个虚拟模块仍原样调用插件实现。不改插件源码、不做 pnpm patch，
 *   升级插件后守卫依旧成立（只依赖公开的虚拟模块名）。
 * 【副作用】无 —— 雪碧图内容、图标注册、`virtual:svg-icons-names` 导出集均不变。
 */
function withSvgIconsLoadGuard(plugin: Plugin): Plugin {
  const originalLoad = (plugin as { load?: unknown }).load;
  if (typeof originalLoad !== 'function') return plugin;

  (plugin as { load: unknown }).load = function (this: unknown, id: string, ssr?: boolean) {
    if (!SVG_ICONS_VIRTUAL_IDS.some(virtualId => id.endsWith(virtualId))) return null;
    return (originalLoad as (id: string, ssr?: boolean) => unknown).call(this, id, ssr);
  };
  return plugin;
}

export function setupUnplugin(viteEnv: Env.ImportMeta) {
  const { VITE_ICON_PREFIX, VITE_ICON_LOCAL_PREFIX } = viteEnv;

  const localIconPath = path.join(process.cwd(), 'src/assets/svg-icon');

  /** The name of the local icon collection */
  const collectionName = VITE_ICON_LOCAL_PREFIX.replace(`${VITE_ICON_PREFIX}-`, '');

  const plugins: PluginOption[] = [
    Icons({
      compiler: 'vue3',
      customCollections: {
        [collectionName]: FileSystemIconLoader(localIconPath, svg =>
          svg.replace(/^<svg\s/, '<svg width="1em" height="1em" ')
        )
      },
      scale: 1,
      defaultClass: 'inline-block'
    }),
    Components({
      dts: 'src/typings/components.d.ts',
      // 20261103-chenweihua-把 dts 固定成「只增不减」，消除 dev 与 build 两种跑法互相改写同一个被跟踪文件的口径冲突。
      //
      // 【现象】同一个受 git 跟踪的 src/typings/components.d.ts，两种跑法下内容完全不同：
      //   pnpm build 跑完 = 147 个组件（naive-ui / element-plus 的大头全没了）
      //   pnpm dev   跑完 = 217 个组件（dev 实际访问过的页面用到什么就多出什么）
      //   两者互相覆盖 ⇒ 跑一次 build 就把工作区改脏，跑一次 dev 又改回来；
      //   fresh clone 的 typecheck 基线也跟着漂移（11290 vs 11280 条既有错误，差的是全局组件声明）。
      //
      // 【根因】unplugin-vue-components 的 dts 内容是「按当前进程 transform 过的文件」重算的，
      //   而两种跑法对「保留还是裁剪已有内容」用了两套相反的规则：
      //     build（不启 dev server）走 constructor 的 _removeUnused = (syncMode !== 'append') ⇒ 裁剪；
      //     dev（configureServer → setupViteServer）走 _removeUnused = (syncMode === 'overwrite') ⇒ 合并。
      //   谁最后跑谁说了算，文件就在两种内容之间来回跳。
      //
      // 【处理】syncMode: 'append' ⇒ _removeUnused 恒为 false，dev 与 build 都只做「按名合并」，
      //   文件单调增长、永不裁剪。提交一份「全量超集」之后，任何跑法都不会再改写它，
      //   工作区保持干净，fresh clone 的 typecheck 基线也与本地一致。
      //
      // 【代价】被删掉的组件声明会留在文件里（只增不减）。dts 是全局组件声明表，
      //   多余的一条声明不会产生类型错误，只是噪音；相比「跑一次 build 就丢掉一半声明」，
      //   这个代价小得多。
      syncMode: 'append',
      types: [{ from: 'vue-router', names: ['RouterLink', 'RouterView'] }],
      resolvers: [
        NaiveUiResolver(),
        // 2026-09-16 chenweihua：按需引入须优先于 ElementPlusResolver，否则仍会落到原版（要点确定）
        (name: string) => {
          if (name === 'ElColorPicker') {
            return {
              name: 'default',
              from: '@/views/design/components/LiveElColorPicker.vue'
            };
          }
        },
        ElementPlusResolver(),
        IconsResolver({
          customCollections: [collectionName],
          componentPrefix: VITE_ICON_PREFIX,
          // 移除 material-symbols：该集合图标 id 自带 ':'（如 material-symbols:add），
          // 生成的类型名 IconMaterialSymbols:add 不是合法 TS 标识符，会让 components.d.ts 无法通过 typecheck；
          // 且项目内未使用任何 IconMaterialSymbols:* 组件，去掉不影响功能。
          enabledCollections: ['uil', 'ant-design', 'gridicons', collectionName],
          // 仅解析显式命名的图标组件，避免把设计器里手动注册的 IconMinus/IconRight 误判为 ~icons/*
          strict: true
        })
      ],
      // 20260903-excludeNames 消除组件命名冲突告警
      excludeNames: ['TableRowCheckAlert', 'DebounceButton', 'PdfViewer', 'UserSelector']
    }),
    withSvgIconsLoadGuard(
      createSvgIconsPlugin({
        iconDirs: [localIconPath],
        symbolId: `${VITE_ICON_LOCAL_PREFIX}-[dir]-[name]`,
        inject: 'body-last',
        customDomId: '__SVG_ICON_LOCAL__'
      })
    )
  ];

  return plugins;
}
