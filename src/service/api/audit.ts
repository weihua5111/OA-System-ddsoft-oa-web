/**
 * 20261225-chenweihua：内控审计子系统 API 出口（规范位置：src/service/api/audit.ts）。
 * 实现放在 src/views/audit/api.ts（与演示内存库 demo/store 同目录，便于双轨切换）；
 * 此处仅做统一转出，供外部模块或全局调用方引用。
 */
export { auditApi, default } from '@/views/audit/api';
export type * from '@/views/audit/types';