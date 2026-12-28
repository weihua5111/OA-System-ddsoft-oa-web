/**
 * 20261227：AUDIT AI-NATIVE 4.0 W1 语义层统一出口（§2.2 semantic/）。
 * 纯 TS 模块聚合：对象目录、Schema 校验、统一指标、引用与深链工具。
 * 禁止在此引入 Vue / router / store / DOM（§2.2 强制边界）。
 */
export * from './objects';
export * from './schemas';
export * from './metrics';
export * from './links';
// R1（20261228）：统一只读数据适配层（demo-data.json / def-eval / csa / std 纯 JSON 口径）
export * from './sources';

/**
 * 语义层契约版本，与 v1.1 规范对齐：
 * docs/ai-native/specs/AUDIT AI-NATIVE 4.0 —— 内控·风控·审计·合规一体化前端 AI 原生规范与验收标准.md
 * （v1.1 已更换规范文件名，旧短名文件已删除；版本码 AUDIT-AI-NATIVE-4.0 按附录 B.1 保持稳定）
 */
export const AUDIT_SEMANTIC_VERSION = 'AUDIT-AI-NATIVE-4.0';
