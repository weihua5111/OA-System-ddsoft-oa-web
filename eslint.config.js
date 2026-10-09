import { defineConfig } from '@soybeanjs/eslint-config';

export default defineConfig(
  { vue: true, unocss: true },
  // public/ 是原样拷贝的静态资源目录，其中 umoteam-editor-external/libs 存放 echarts、katex、
  // mammoth 等第三方构建产物（单文件最大 3.3 MB，且多为非 *.min.* 命名，逃过了默认的压缩文件
  // 忽略规则）。这些文件不参与编译，让 ESLint 解析它们会占用绝大部分耗时却毫无产出，
  // 因此整目录排除——此前全项目 `eslint .` 长时间无进展即由此引起。
  { ignores: ['**/public/**'] },
  {
    rules: {
      'vue/multi-word-component-names': [
        'warn',
        {
          ignores: ['index', 'App', 'Register', '[id]', '[url]']
        }
      ],
      'vue/component-name-in-template-casing': [
        'warn',
        'PascalCase',
        {
          registeredComponentsOnly: false,
          ignores: ['/^icon-/']
        }
      ],
      'unocss/order-attributify': 'off',

      // vue/max-len 的选项键是 code/comments/template，旧配置误用 script/style/comment
      // 会让 ESLint 启动即报「键不存在」。script 300 + style 200 合并取脚本约束值 300，
      // comment 100 映射到 comments 100。
      'vue/max-len': ['error', { template: 400, code: 300, comments: 100, ignorePattern: '^template|^script|^style' }],
      'vue/singleline-html-element-content-newline': 'warn',
      'vue/html-self-closing': [
        'warn',
        { html: { void: 'always', normal: 'never', component: 'always' }, svg: 'always', math: 'always' }
      ],
      // 本配置块没有 files 限定，会对全部文件生效；而 @typescript-eslint 插件只在 ts/vue 作用域
      // 注册，在此覆盖其规则会让 ESLint 启动即报「could not find plugin」。
      // soybean 内置规则已含等价配置（error + varsIgnorePattern/argsIgnorePattern '^_'），故不重复声明。
      'vue/define-macros-order': ['error', { order: ['defineProps', 'defineEmits'] }],
      'vue/no-setup-props-reactivity-loss': 'warn'
      // 曾一度关闭 '@typescript-eslint/consistent-type-imports'，属误诊。真因是项目遗留的
      // @typescript-eslint/* ^5.62.0 直接依赖与 soybean 自带的 8.x 形成「v8 插件 × v5 parser」
      // AST 错配（v5 对无 extends 的接口产出 extends: undefined）。
      // 已将直接依赖对齐 ^8.46.4（装至 8.58.0），规则恢复默认启用。
    }
  },
  {
    // 单测里循环体内的 await 是「按顺序点按钮」，不是「循环跑异步任务」。
    // UI 测试的每一步都依赖上一步渲染完成（点下一步要等弹层出现、点确认要等校验通过），
    // 并发执行会让断言在 DOM 尚未更新时读取，表现为随机的假失败。
    // 这条规则针对的是生产代码里「循环内串行 await」的性能问题，对测试没有该语义，
    // 故只对单测目录关闭，不放宽 src。
    files: ['tests/**/*.{ts,tsx}'],
    rules: {
      'no-await-in-loop': 'off'
    }
  }
);
