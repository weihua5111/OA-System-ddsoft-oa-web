import path from 'node:path';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    vue(),
    // 20261030-chenweihua：custom-svg-icon 靠构建期虚拟模块 virtual:svg-icons-names 判断「裸名有没有
    // 对应本地雪碧图」。该模块由 vite-plugin-svg-icons 生成，而单测只挂了 @vitejs/plugin-vue，
    // 不兜住的话 import 直接解析失败（Failed to resolve import）。这里补一个空实现：
    // 单测关心的是渲染分支，雪碧图本体由 jsdom 之外的 body 注入，不参与断言。
    {
      name: 'stub-svg-icons-names',
      enforce: 'pre' as const,
      resolveId(id: string) {
        return id === 'virtual:svg-icons-names' ? '\0virtual:svg-icons-names' : null;
      },
      load(id: string) {
        return id === '\0virtual:svg-icons-names' ? 'export default []' : null;
      }
    }
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/vitest-setup.ts'],
    deps: {
      virtual: {
        pptxgenjs: path.resolve(__dirname, 'src/__mocks__/pptxgenjs.ts'),
        mammoth: path.resolve(__dirname, 'src/__mocks__/mammoth.ts')
      }
    },
    include: ['src/**/*.{test,spec}.{ts,tsx,vue}', 'src/test/**/*.{ts,tsx,vue}', 'tests/**/*.{test,spec}.{ts,tsx,vue}'],
    // 20261203-chenweihua：include 里那条 `src/test/**/*.{ts,tsx,vue}` 是无后缀约束的宽口径，
    // 会把 src/test 下的**非用例文件**也当测试收集，实跑（`npx vitest run src`）报
    // `Error: No test suite found in file ...`，白搭 4 个红文件；第 5 个更隐蔽：
    //   · src/test/setup.ts            —— Vue TestUtils 全局垫片，无人 import，真正的 setup 是 setupFiles 里的 tests/vitest-setup.ts
    //   · src/test/types.ts / src/test/performance/types.ts —— 纯类型与常量
    //   · src/test/performance/performance-monitor.ts —— 被测的工具模块本身
    //   · src/test/performance/index.ts —— 纯 re-export barrel，`export {...} from './benchmark'`
    //     会让 benchmark.ts 里的 describe 在本文件再注册一次，同一批用例跑两遍
    // 这里用显式 exclude 而不是收紧 include：`src/test` 下还有 `*.test.vue.ts` 这种双后缀文件名
    // （ProcessTable.test.vue.ts / FormFieldAttriLink.test.vue.ts），改成 `*.{test,spec}.*` 会连它们一起漏掉。
    exclude: [
      'node_modules/**',
      'dist/**',
      '**/*.md',
      'src/test/setup.ts',
      'src/test/types.ts',
      'src/test/performance/index.ts',
      'src/test/performance/types.ts',
      'src/test/performance/performance-monitor.ts'
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      reportsDirectory: './coverage',
      tempDirectory: './coverage/.tmp-vitest',
      include: ['src/**/*.{ts,vue}'],
      exclude: [
        'src/**/*.d.ts',
        'src/**/*.interface.ts',
        'src/types/**/*',
        'src/enums/**/*',
        'src/locales/**/*',
        'src/config/**/*',
        'src/views/login/**/*'
      ]
      // 20261013-chenweihua：按测试分层策略调整（规范 §4.7 / §5.4）。
      // 逻辑层（store / composables / hooks / utils / api / service）维持 100%；
      // UI 层（views / components）改为轻量测试、不再卡 100% —— 原配法会让 UI 层
      // 新代码被 100% 拦下，逼出「为凑覆盖率写无意义断言」的假测试。
      // 全局 thresholds 一并去掉：它作用于 include 的全部 src/**/*.{ts,vue}，
      // 留着等于把 views/components 重新拉回 100%，与分层策略自相矛盾。
      //
      // 20261203 更正（此段勿再当「已生效门禁」读）：上面那批「按目录 100%」原写作
      // `thresholds: { each: { 'src/store/**': {...} } }`，实测在 Vitest 里是死配置——
      // 目录 glob 阈值必须直接挂在 thresholds 下（`thresholds: { 'src/store/**': { lines: 100 } }`），
      // `each` 这层包裹 Vitest 不识别。A/B 取证（同一 spec、同一 include）：
      // `--coverage.thresholds.branches=100` 报 "Coverage for branches (74.14%) does not meet
      // global threshold (100%)"；`--coverage.thresholds.each.branches=100` 无任何报错。
      // 也就是说逻辑层的 100% 门禁从未拦住过任何一次提交，本次仅如实标注、不改行为。
      //
      // 要恢复门禁就把下面六个目录 glob 直接写进 thresholds，目标值沿用原配
      // lines/functions/branches/statements = 100：
      //   src/store/** · src/composables/** · src/hooks/** · src/utils/** · src/api/** · src/service/**
      // 开之前先跑全量 `pnpm test:coverage` 量一次缺口：直接打开很可能当场把 CI 卡红
      // （例如 src/utils/safeEvaluator.ts 单跑 branches 仅 74.14%），是否启用由负责人拍板。
    },
    pool: 'forks',
    poolOptions: {
      forks: {
        // 20261010-chenweihua-这里曾为隔离 routes.spec.ts 的循环依赖 flaky 改为 false，现已恢复 true。
        // 背景：src/views/okr/__tests__/routes.spec.ts 冷启动时偶发
        // `getRoutePath is not a function`（builtin.ts 顶层调 getRoutePath 与
        // elegant/transform.ts 构成 ESM 循环依赖）。曾用 singleFork: false 让每个
        // spec 独立进程来规避，但那等于**拿全仓测试性能换一个 spec 的稳定性**，不划算。
        // 目前 builtin.ts 已把那处顶层求值改为惰性（getRootRedirectHomePath），
        // 故恢复原配置。若该flaky 复现，根治方向见 builtin.ts 注释里记的真实依赖环
        // （store/app → @/router → router/index 顶层建router → builtin → imports → base-layout）。
        singleFork: true
      }
    },
    testTimeout: 10000,
    hookTimeout: 10000
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '#': path.resolve(__dirname, 'src/types')
    }
  },
  server: {
    port: 5173,
    host: true
  }
});
