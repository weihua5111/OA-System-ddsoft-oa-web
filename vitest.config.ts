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
    exclude: ['node_modules/**', 'dist/**', '**/*.md'],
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
      ],
      // 20261013-chenweihua：按测试分层策略调整（规范 §4.7 / §5.4）。
      // 逻辑层（store / composables / hooks / utils / api / service）维持 100%；
      // UI 层（views / components）改为轻量测试、不再卡 100% —— 原配法会让 UI 层
      // 新代码被 100% 拦下，逼出「为凑覆盖率写无意义断言」的假测试。
      // 全局 thresholds 一并去掉：它作用于 include 的全部 src/**/*.{ts,vue}，
      // 留着等于把 views/components 重新拉回 100%，与分层策略自相矛盾。
      thresholds: {
        each: {
          'src/store/**': { lines: 100, functions: 100, branches: 100, statements: 100 },
          'src/composables/**': { lines: 100, functions: 100, branches: 100, statements: 100 },
          'src/hooks/**': { lines: 100, functions: 100, branches: 100, statements: 100 },
          'src/utils/**': { lines: 100, functions: 100, branches: 100, statements: 100 },
          'src/api/**': { lines: 100, functions: 100, branches: 100, statements: 100 },
          'src/service/**': { lines: 100, functions: 100, branches: 100, statements: 100 }
        }
      }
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
