import { defineConfig } from '@soybeanjs/eslint-config';

export default defineConfig(
  { vue: true, unocss: true },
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

      // 新增规则 - Vue 组件行数约束
      // 20260825-修复：原配置的 script/style/comment 选项不存在导致 eslint 启动即报错。
      // 选项映射：script 300 + style 200 → code 300（取脚本约束值），comment 100 → comments 100
      'vue/max-len': ['error', { template: 400, code: 300, comments: 100, ignorePattern: '^template|^script|^style' }],
      'vue/singleline-html-element-content-newline': 'warn',
      'vue/html-self-closing': ['warn', { html: { void: 'always', normal: 'never', component: 'always' }, svg: 'always', math: 'always' }],
      // 20260825-修复：移除 '@typescript-eslint/no-unused-vars' 覆盖——本对象无 files 限定、对全部文件生效，
      // 而 @typescript-eslint 插件仅在 ts/vue 文件作用域注册，导致 eslint 启动即报 "could not find plugin"。
      // soybean 内置规则已含等价配置（error + varsIgnorePattern/argsIgnorePattern '^_'），删除后行为不变。
      'vue/define-macros-order': ['error', { order: ['defineProps', 'defineEmits'] }],
      // 20260825-修复：规则名不存在（正确名称为 no-setup-props-reactivity-loss），原配置导致 eslint 启动即报错
      'vue/no-setup-props-reactivity-loss': 'warn',
      // 20260825-修复：typescript-eslint 8 与 typescript 4.9.5 的 AST 兼容性问题导致该规则
      // 在解析 defineProps 泛型等语法时内部 TypeError 崩溃（AppConfig.vue:144 等），关闭以恢复 lint 可用；
      // 纯风格规则（prefer type-imports），关闭不影响正确性。升级 TS 5.x 后可恢复。
      '@typescript-eslint/consistent-type-imports': 'off'
    }
  }
);
