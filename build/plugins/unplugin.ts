import process from 'node:process';
import path from 'node:path';
import type { PluginOption } from 'vite';
import { createSvgIconsPlugin } from 'vite-plugin-svg-icons';
import Icons from 'unplugin-icons/vite';
import IconsResolver from 'unplugin-icons/resolver';
import Components from 'unplugin-vue-components/vite';
import { ElementPlusResolver, NaiveUiResolver } from 'unplugin-vue-components/resolvers';
import { FileSystemIconLoader } from 'unplugin-icons/loaders';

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
    createSvgIconsPlugin({
      iconDirs: [localIconPath],
      symbolId: `${VITE_ICON_LOCAL_PREFIX}-[dir]-[name]`,
      inject: 'body-last',
      customDomId: '__SVG_ICON_LOCAL__'
    })
  ];

  return plugins;
}
