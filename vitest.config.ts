import path from 'node:path';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [vue()],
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
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100,
        each: {
          'src/store/**': { lines: 100, functions: 100, branches: 100, statements: 100 },
          'src/composables/**': { lines: 100, functions: 100, branches: 100, statements: 100 },
          'src/hooks/**': { lines: 100, functions: 100, branches: 100, statements: 100 },
          'src/utils/**': { lines: 100, functions: 100, branches: 100, statements: 100 },
          'src/views/**': { lines: 100, functions: 100, branches: 100, statements: 100 },
          'src/components/**': { lines: 100, functions: 100, branches: 100, statements: 100 },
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
