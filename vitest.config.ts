import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
import path from 'path';

export default defineConfig({
  plugins: [vue()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/vitest-setup.ts'],
    deps: {
      virtual: {
        'pptxgenjs': path.resolve(__dirname, 'src/__mocks__/pptxgenjs.ts'),
        'mammoth': path.resolve(__dirname, 'src/__mocks__/mammoth.ts'),
      }
    },
    include: [
      'src/**/*.{test,spec}.{ts,tsx,vue}',
      'src/test/**/*.{ts,tsx,vue}',
      'tests/**/*.{test,spec}.{ts,tsx,vue}'
    ],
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
        'src/views/login/**/*',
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
          'src/service/**': { lines: 100, functions: 100, branches: 100, statements: 100 },
        },
      },
    },
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
    testTimeout: 10000,
    hookTimeout: 10000,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '#': path.resolve(__dirname, 'src/types'),
    },
  },
  server: {
    port: 5173,
    host: true,
  },
});
