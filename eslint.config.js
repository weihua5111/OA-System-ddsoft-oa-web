import { defineConfig } from '@soybeanjs/eslint-config';
import pluginVue from 'eslint-plugin-vue';
import pluginAuthPerms from './eslint/plugin-auth-perms.mjs';
import pluginVHtmlSanitize from './eslint/plugin-v-html-sanitize.mjs';

/**
 * === Vue 3 预设修正（2026-11-16 / 2026-11-20 实测）===
 *
 * 根因：@soybeanjs/eslint-config@1.7.5 在 `version === 3` 时取 eslint-plugin-vue 的
 * `['essential', 'strongly-recommended', 'recommended']`，但 eslint-plugin-vue 从 v9 起
 * 把 Vue 3 预设改名为 `['vue3-essential', 'vue3-strongly-recommended', 'vue3-recommended']`——
 * 旧名在 v9 里是**纯 Vue 2 预设**。结果 Vue 3 项目被套上 Vue 2 规则：
 *
 *   vue/no-v-model-argument        「v-model 不得带参数」——但 Vue 3 的 v-model:value 合法
 *   vue/no-multiple-template-root   「模板只能单根」——但 Vue 3 支持多根片段
 *   vue/no-v-for-template-key       key 不得放 template——但 Vue 3 正是要求放 template
 *   vue/no-custom-modifiers-on-v-model / vue/valid-model-definition / vue/valid-v-bind-sync
 *                                  均为 Vue 2 语义（.sync 等在 Vue 3 已废弃）
 *
 * 实测误报 7249+ 条（样本 src/components/AppSelectorModal.vue:198 `v-model:value`），
 * 且 Vue 3 专属的 30 条规则（no-deprecated-* 系列、require-explicit-emits、valid-v-is 等）
 * 完全没生效。soybean 上游最新版仍是 1.7.5（npm 无修复版），故本地按插件 v9 的实际命名做预设级修正。
 *
 * 顺序：本块必须排在 soybean 预设之后（覆盖 Vue 2 预设）、排在下方项目自有 rules 块之前
 * （项目对 vue/max-len、multi-word-component-names 等的调优值仍以项目块为准）。
 */
const vue3PresetRules = {
  ...pluginVue.configs['vue3-essential'].rules,
  ...pluginVue.configs['vue3-strongly-recommended'].rules,
  ...pluginVue.configs['vue3-recommended'].rules
};

/** 仅存在于 Vue 2 预设、在 Vue 3 下无有效语义（部分在 plugin-vue v9 已 deprecated） */
const vue2OnlyRules = [
  'vue/no-custom-modifiers-on-v-model',
  'vue/no-multiple-template-root',
  'vue/no-v-for-template-key',
  'vue/no-v-model-argument',
  'vue/valid-model-definition',
  'vue/valid-v-bind-sync'
];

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
    // Vue 3 预设修正块：覆盖 soybean 套上的 Vue 2 预设，并补上 Vue 3 专属规则。
    files: ['**/*.vue'],
    plugins: { vue: pluginVue },
    rules: {
      ...vue3PresetRules,
      // vue3-essential 给的是 "error"（无选项），而该规则默认 vueVersion:2
      // （RESERVED: v2 含 class/style/is/slot/slot-scope，v3 只有 key/ref），
      // 故必须显式给 vueVersion:3，否则 Vue 3 项目仍按 Vue 2 保留名误报。
      'vue/no-reserved-props': ['error', { vueVersion: 3 }],
      // vue/no-deprecated-filter 在本项目 100% 误报：该规则只认模板里的 Vue2 过滤器管道
      // （VFilterSequenceExpression），而 vue-eslint-parser 解析不了模板表达式里的 TypeScript
      // 语法，`x as string | null` 这类联合类型断言会被误解析成过滤器管道 ⇒ 全仓 12 条告警
      // （如 CrmReportFilter.vue:63、CascadeFilePreviewModal.vue:1033、ContractPerformanceTab.vue:863），
      // 而仓库内并不存在任何真实的 Vue 2 filter 用法。
      // 若日后确需引入 filters，先把模板里的 TS 联合类型断言移到 script，再把本规则放开。
      'vue/no-deprecated-filter': 'off',
      ...Object.fromEntries(vue2OnlyRules.map(rule => [rule, 'off']))
    }
  },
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

      // === 空值比较：eqeqeq 与 no-eq-null 冲突修正（2026-12-14）===
      // soybean 同时开了 eqeqeq(always) 与 no-eq-null(error)，两者对 `x == null` 的判定互斥：
      // 前者要求 ===，后者禁止 == null。但 `x == null` 是本项目（以及全前端）判断
      // 「null 或 undefined」的唯一简洁写法，改成 `x === null` 会漏掉 undefined ——
      // 属于**改变运行时语义**，正是 §20261116 报告里点名"不宜 mass --fix"的项。
      // 因此按 airbnb 的通行口径：eqeqeq 放开 null（null: 'ignore'，只允许 `== null` 这一种），
      // 并把与之冲突的 no-eq-null 关闭；`== 0`、`== '0'`、`== false` 等其余宽松比较仍然报错。
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-eq-null': 'off'
      // Vue 2 预设误报（vue/no-v-model-argument 等 6 条）已在上方「Vue 3 预设修正块」统一处理，
      // 详见该块注释与 docs/20261116-存量类型与Lint错误消减报告.md §五。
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
  },
  {
    // === Studio 画布：结构性风格规则的域内降级（2026-12-14）===
    // 依据 docs/20261116-存量类型与Lint错误消减报告.md §结论：
    //   「风格/偏好规则（no-plusplus / no-continue / max-params / complexity / max-depth）
    //     量大且多为 legacy 风格，建议先评估规则合理性（部分可降 warn 或按域豁免），
    //     不宜跨活跃域 mass --fix」。
    // Studio 是这类冲突最集中的域：canvas / geom / engine 里的循环与坐标计算本来就是
    // 「早退 + 多入参 + 单函数高分支」的写法，为了消警告把它们拆成 guard 闭包、参数对象、
    // 十几个小函数，只会把热路径（拖拽、吸附、重绘）摊薄，属于纯粹的负收益改动。
    // 故这里按域**关闭**这 8 条纯风格规则：该域存量约 1 万条命中，若降为 warn，提交钩子
    // 的输出会被淹没，反而看不见真正要修的错误；规则合理性的评估结论已沉淀在上述报告里。
    // 业务逻辑与运行时行为零改动；真实缺陷类规则（未使用变量、循环内串行 await 等）仍在
    // 默认 error 级按条清零。
    files: ['src/views/studio/**/*.{ts,vue}'],
    rules: {
      'no-continue': 'off',
      'max-params': 'off',
      complexity: 'off',
      'max-depth': 'off',
      'no-nested-ternary': 'off',
      'no-plusplus': 'off',
      // `void promise` 是标记「有意不等待」的惯用写法，改成裸调用反而会触发 no-floating-promises
      'no-void': 'off',
      // 画布几何/像素运算里的位运算是刻意的（>>1 取半、& 取整、| 0 截断），不可替换为 Math.*
      'no-bitwise': 'off',
      // 变量/函数「先用后定义」按 airbnb / typescript-eslint 的通行口径只查类，不查变量与函数：
      // - 变量：studio 的 ref/computed 常被声明在消费它的闭包之后（闭包由事件回调触发，晚于初始化），
      //   运行期不存在 TDZ 问题；为迁就声明顺序重排 800 行的画布组件，收益为零、回归风险不小。
      // - 函数：`function` 声明会被提升，模块内 A 调 B、B 调 A 是常态（如 actions ↔ runtime），
      //   强行按定义顺序排列反而把相关逻辑拆散。
      // classes 仍是 error —— 类不提升，才是真正会踩到「尚未赋值」的形态。
      '@typescript-eslint/no-use-before-define': [
        'error',
        { functions: false, classes: true, variables: false, allowNamedExports: false }
      ]
    }
  }
);
