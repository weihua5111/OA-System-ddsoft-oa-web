import { defineConfig } from '@soybeanjs/eslint-config';
import pluginAuthPerms from './eslint/plugin-auth-perms.mjs';
import pluginVHtmlSanitize from './eslint/plugin-v-html-sanitize.mjs';

export default defineConfig(
  { vue: true, unocss: true },
  // public/ 是原样拷贝的静态资源目录，其中 umoteam-editor-external/libs 存放 echarts、katex、
  // mammoth 等第三方构建产物（单文件最大 3.3 MB，且多为非 *.min.* 命名，逃过了默认的压缩文件
  // 忽略规则）。这些文件不参与编译，让 ESLint 解析它们会占用绝大部分耗时却毫无产出，
  // 因此整目录排除——此前全项目 `eslint .` 长时间无进展即由此引起。
  //
  // form-create-src/ 是把 @form-create/designer 内联进仓库的第三方源码（未安装该 npm 包），
  // 同样必须整目录排除，且这是「防损坏」而非「省耗时」：
  // vue/valid-next-tick 会把 form-create 自有 API 调用 data.dragForm.api.nextTick(cb)
  // 误判为「nextTick 被当作函数值使用」，其 autofix 是在调用位置零宽插入 '()'，
  // eslint --fix 多轮 fix pass 会逐轮累加，产出
  //   nextTick()()()()()()()()()()(cb)
  // —— 首个空参调用把 undefined 传进 bus.$once，运行即在浏览器抛出
  //   TypeError: Cannot set properties of undefined (setting '_once')。
  // pre-commit 的 lint-staged 会对暂存文件跑 `eslint --fix`，故不排除就会在每次提交时复发。
  { ignores: ['**/public/**', 'src/views/FormCreate/form-create-src/**'] },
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
      'vue/no-setup-props-reactivity-loss': 'warn',
      // 本项目是 Vue 3（vue ^3.5.45）。`v-model:arg`（如 NInput 的 v-model:value）是 Vue 3 合法语法，
      // 而 vue/no-v-model-argument 是 Vue 2 规则（「v-model 不得带参数」），由 soybean 预设误套到 Vue 3，
      // 全仓产生 7249 条纯误报（20261116 实测，样本 src/components/AppSelectorModal.vue:198 v-model:value）。
      // 关闭它不掩盖任何真实缺陷——该规则在 Vue 3 下无有效语义。其余 Vue 2 预设误报规则见
      // docs/20261116-存量类型与Lint错误消减报告.md §五，需预设级修复。
      'vue/no-v-model-argument': 'off'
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
  },
  {
    // === 按钮权限硬编码拦截（见 docs/20261015-按钮权限开发规范.md §3.3）===
    // 禁止 hasAuth('a:b:c') / v-auth="'a:b:c'" 这类字面量：权限码必须来自页面目录的
    // perms.ts 常量，否则 scripts/scan-perms.mjs 无法把权限点归属到路由，授权树上也不会
    // 出现该按钮的勾选项。
    //
    // 只需 files 限定、无 ignores 等于「全项目生效」太激进（存量有 134 处字面量），
    // 因此只覆盖「应当遵循新规范」的目录，存量迁移时逐个目录从下方豁免清单里移除即可 ——
    // 豁免清单收敛到空 = 迁移完成。豁免清单与 scripts/perms-whitelist.json 保持同步。
    files: ['src/views/**/*.{ts,vue}'],
    ignores: [
      // ===== 存量白名单（迁移完成一个删一个）=====
      'src/views/_common/system/system_temp_migrate/**',
      'src/views/_common/demo/**',
      'src/views/_common/monitor/**',
      'src/views/_business/cms/**',
      'src/views/_business/tool/**',
      'src/views/_business/app-classify/**',
      'src/views/_business/system-design/**'
    ],
    plugins: {
      // 本地插件：模板节点必须经 defineTemplateBodyVisitor 才能被规则访问（见插件文件头注释）
      'auth-perms': pluginAuthPerms
    },
    rules: {
      // script 里的 hasAuth('a:b:c')：esquery 对脚本节点工作正常，用内置规则即可
      'no-restricted-syntax': [
        'error',
        {
          selector: String.raw`CallExpression[callee.name=/^(hasAuth|has)$/] > Literal[value=/^[\w-]+:[\w.-]+:[\w.-]+$/]`,
          message:
            '禁止硬编码权限码字面量。请在页面目录的 perms.ts 声明常量后引用，如 hasAuth(USER_PERMS.add.code)。见 docs/20261015-按钮权限开发规范.md'
        }
      ],
      // 模板里的 v-auth="'a:b:c'"：内置 no-restricted-syntax 访问不到模板节点，用本地插件
      'auth-perms/no-literal-perm-in-v-auth': 'error'
    }
  },
  {
    // === v-html 消毒门禁（见 docs/20261016-前端安全审计报告.md 问题 2 / 3）===
    // 富文本输出是本项目的头号 XSS 汇点。2026-10-16 已把汇点统一收敛到
    // sanitizeRichTextHtml，这里用门禁维持收敛结果：新增的裸 v-html 直接报错。
    // 与内置的 vue/no-v-html 不同，本规则只拦「未消毒」的写法，已包消毒器的放行。
    files: ['src/**/*.vue'],
    plugins: {
      'v-html-sanitize': pluginVHtmlSanitize
    },
    rules: {
      'v-html-sanitize/require-sanitized-v-html': 'error'
    }
  }
);
