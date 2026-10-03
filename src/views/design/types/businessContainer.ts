/**
 * 业务容器类型定义 - 统一导出入口（Barrel）
 * @description 高性能设计：使用轻量级接口，避免深层嵌套
 *
 * 拆分说明（20260429）：
 * - businessContainer.types.ts: 枚举 + 基础类型
 * - businessContainer.config.ts: 所有接口定义
 * - businessContainer.defaults.ts: 默认值 + 工厂函数
 * - 本文件: 统一导出入口（兼容旧导入路径）
 *
 * ⚠️ 注意：
 * - 旧导入路径 '@/views/design/types/businessContainer' 命中本文件
 * - 新目录 'businessContainer/index.ts' 作为实际拆分入口
 * - 本文件仅做转发，不包含任何实现代码
 */

// ✅ 统一从目录入口转发，保持所有旧导入路径兼容
export * from './businessContainer/index';
