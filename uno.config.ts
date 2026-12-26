import path from 'node:path';
import process from 'node:process';
import { defineConfig } from '@unocss/vite';
import { type Arrayable, type SafeListContext, symbols } from '@unocss/core';
import transformerDirectives from '@unocss/transformer-directives';
import transformerVariantGroup from '@unocss/transformer-variant-group';
import presetWind3 from '@unocss/preset-wind3';
import presetIcons from '@unocss/preset-icons';
import type { Theme } from '@unocss/preset-uno';
import { presetSoybeanAdmin } from '@sa/uno-preset';
import { FileSystemIconLoader } from '@iconify/utils/lib/loader/node-loaders';
import { themeVars } from './src/theme/vars';
import { safelist } from './uno.safelist';
// 20260822-性能优化：移除了 14 个 @iconify-json/*\/icons.json 的顶层同步 import。
// 这些完整图标集合计约数十 MB，旧写法在 dev/build 启动时全部同步读入内存，
// 严重拖慢冷启动与构建；现改为下方 presetIcons collections 里的异步加载器，
// 只有真正被用到的图标集才会被按需读取（UnoCSS 支持函数式 collection）。

export default defineConfig<Theme>({
  content: {
    pipeline: {
      // 20260822-性能优化：扩大类名扫描排除范围。
      // 仓库根的 coverage/（约 129MB 的 HTML 覆盖率报告）、tests/、scripts/、target/
      // 等目录不含有效工具类，却会参与 UnoCSS 内容提取：
      //   - 拖慢 dev 冷启动与构建；
      //   - 还可能从覆盖率 HTML 里提取出“假类名”，生成无意义的 CSS。
      // 注意：不排除 packages/（@sa/* 组件源码需要扫描），
      // 也不写 'docs'/'test' 这类宽泛词（会误伤 src/docs、src/test）。
      exclude: ['node_modules', 'dist', 'coverage', 'tests', 'scripts-check', 'scripts', 'target', '\\.md$']
    }
  },
  // uno.safelist 显式标注为 (string | RegExp)[]，当前版本配置类型仅声明 string/函数；
  // 运行时原样透传（UnoCSS 实际支持 RegExp 条目），这里仅做编译期类型适配，不改变数组内容。
  safelist: safelist as unknown as (string | ((context: SafeListContext<Theme>) => Arrayable<string>))[],
  theme: {
    ...themeVars,
    fontFamily: {
      // 20261126-chenweihua：工具类 font-sans / font-mono 统一走全局 CSS 变量，
      // 不再沿用 presetWind3 默认栈里点名的 Consolas/Menlo/Monaco/Courier New 等商业等宽。
      sans: 'var(--font-sans)',
      mono: 'var(--font-mono)'
    },
    fontSize: {
      'icon-xs': '0.875rem',
      'icon-small': '1rem',
      icon: '1.125rem',
      'icon-large': '1.5rem',
      'icon-xl': '2rem'
    }
  },
  // macOS layered shadows — the 0.5px hairline spread gives edges definition
  // without a visible border. This is the signature of the Apple look.
  rules: [
    /**
     * 20261104 chenweihua
     * 修复 NInput 上的宽度工具类失效：Naive 注入的是 .n-input:not(.n-input--autosize){width:100%}，
     * :not() 内的类同样计权重，所以它是 (0,2,0)，而 UnoCSS 生成的 .w-200px 只有 (0,1,0)，
     * 结果全项目写在 NInput 根元素上的 w-NNNpx 一律被顶掉、输入框撑满父容器（menu-type 搜索框实测 1172px）。
     * 这里接管 w-NNNpx 这个原子：原选择器 .w-NNNpx 原样保留（其它元素行为完全不变），
     * 额外并集一条带 .n-input 前缀的复合选择器，权重 (0,3,0) 稳压 Naive，并沿用它的 autosize 排除条件。
     * 注：CSS 取不到别的规则里的声明值，只能靠选择器提权，没法在 global.css 里单独兜住。
     */
    [
      /^w-(\d+)px$/,
      ([, d]) => ({
        width: `${d}px`,
        [symbols.selector]: (selector: string) => `${selector},.n-input${selector}:not(.n-input--autosize)`
      })
    ],
    ['mac-shadow-card', { 'box-shadow': '0 0 0 0.5px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.06)' }],
    ['mac-shadow-pop', { 'box-shadow': '0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 4px 16px rgba(0, 0, 0, 0.1)' }],
    [
      'mac-shadow-window',
      {
        'box-shadow':
          '0 0 0 0.5px rgba(0, 0, 0, 0.1), 0 2px 8px rgba(0, 0, 0, 0.08), 0 8px 30px rgba(0, 0, 0, 0.14), 0 24px 60px rgba(0, 0, 0, 0.08)'
      }
    ]
  ],
  shortcuts: {
    // Upgraded from `rd-8px shadow-sm` — same radius, layered macOS shadow
    'card-wrapper': 'rd-8px mac-shadow-card',
    // Vibrancy for sidebars / toolbars / floating panels (pair with a translucent bg)
    'mac-vibrancy': 'backdrop-blur-20 backdrop-saturate-180',
    // Floating panel: window radius + vibrancy + heavy layered shadow
    'mac-panel': 'rd-12px mac-vibrancy mac-shadow-window',
    // <kbd> hint box for shortcut display
    'mac-kbd': 'inline-flex items-center rounded-4px px-6px py-2px text-11px'
  },
  transformers: [transformerDirectives(), transformerVariantGroup()],
  presets: [
    presetWind3({ dark: 'class' }),
    presetSoybeanAdmin(),
    presetIcons({
      scale: 1,
      extraProperties: {
        display: 'inline-block'
      },
      warn: true,
      // 20260818-显式传递 @iconify-json/* 图标集合（避免自动发现失败）
      // 20260822-性能优化：由“顶层同步 import 完整 JSON”改为“异步加载器”。
      // UnoCSS 支持函数式 collection：首次使用某图标集时才读取对应 JSON，
      // dev/build 启动不再一次性载入数十 MB 的图标数据。
      collections: {
        carbon: () => import('@iconify-json/carbon/icons.json').then(m => m.default),
        'material-symbols': () => import('@iconify-json/material-symbols/icons.json').then(m => m.default),
        'material-icon-theme': () => import('@iconify-json/material-icon-theme/icons.json').then(m => m.default),
        'ant-design': () => import('@iconify-json/ant-design/icons.json').then(m => m.default),
        ic: () => import('@iconify-json/ic/icons.json').then(m => m.default),
        mdi: () => import('@iconify-json/mdi/icons.json').then(m => m.default),
        uil: () => import('@iconify-json/uil/icons.json').then(m => m.default),
        quill: () => import('@iconify-json/quill/icons.json').then(m => m.default),
        hugeicons: () => import('@iconify-json/hugeicons/icons.json').then(m => m.default),
        gridicons: () => import('@iconify-json/gridicons/icons.json').then(m => m.default),
        'simple-icons': () => import('@iconify-json/simple-icons/icons.json').then(m => m.default),
        lucide: () => import('@iconify-json/lucide/icons.json').then(m => m.default),
        fluent: () => import('@iconify-json/fluent/icons.json').then(m => m.default),
        tabler: () => import('@iconify-json/tabler/icons.json').then(m => m.default),
        // 20261030-chenweihua：社区（投票/微博/问答/采集）页面用 i-icon-park-outline-* 类名图标，
        // 而该集合既没装 @iconify-json 包、也没在这里登记，presetIcons 的 collections 是显式白名单，
        // 于是整集匹配不到 → 构建时刷出几十条 failed to load icon 告警、图标也不显示。
        // 注意：注释里不要出现完整的「i-集合-图标」整词，UnoCSS 会把注释当源码扫描并当成类名。
        'icon-park-outline': () => import('@iconify-json/icon-park-outline/icons.json').then(m => m.default),
        // 本地 SVG 图标集合（从 src/assets/svg-icon 目录加载）
        local: FileSystemIconLoader(path.resolve(process.cwd(), 'src/assets/svg-icon'), svg =>
          svg.replace(/^<svg\s/, '<svg width="1em" height="1em" ')
        )
      }
    })
  ]
});
