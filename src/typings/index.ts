/**
 * 统一类型声明入口
 * @description 将所有 .d.ts 文件统一导出，便于按需导入
 * @date 2026-04-09
 */
export * from './app';
export * from './common';
export * from './global';
export * from './naive-ui';
export * from './router';
export * from './storage';
export * from './union-key';
export * from './vite-env';
export * from './bpmn-js';

// API 模块（按业务模块）
export * from './api/api';
export * from './api/auth';
export * from './api/route';
export * from './api/demo';
export * from './api/system';
export * from './api/monitor';
export * from './api/cms';
export * from './api/menu-admin';
export * from './api/onlineform';
export * from './api/personal-setting';
export * from './api/tool';

// 自动生成文件（不直接 re-export，避免覆盖）
// components.d.ts - unplugin-vue-components 全局组件
// auto-imports.d.ts - unplugin-auto-import 自动导入
// elegant-router.d.ts - elegant-router 自动路由
