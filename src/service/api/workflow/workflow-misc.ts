/**
 * FlowEngine 工作流杂项 API - Workflow Misc API
 *
 * 后端接口: /workflow/misc, /workflow/model-debug
 * 对应模块十四: 杂项功能 + 模块十五: 模型调试
 *
 * 技术栈: Vue 3 Composition API + TypeScript
 */
import { request } from '@/service/request';

// ==================== 类型定义 ====================

/** 健康检查结果 */
export interface HealthStatus {
  /** 健康状态 (UP/DOWN/DEGRADED) */
  status?: string;
  /** 检查时间 */
  checkTime?: string;
  /** 组件健康状态 */
  components?: Record<string, { status: string; details?: string }>;
  /** 响应时间（毫秒） */
  responseTime?: number;
}

/** 版本信息 */
export interface VersionInfo {
  /** 应用名称 */
  appName?: string;
  /** 应用版本 */
  appVersion?: string;
  /** Spring Boot 版本 */
  springBootVersion?: string;
  /** Java 版本 */
  javaVersion?: string;
  /** Flowable 版本 */
  flowableVersion?: string;
  /** 构建时间 */
  buildTime?: string;
  /** 构建编号 */
  buildNumber?: string;
}

/** 系统配置 */
export interface SystemConfig {
  /** 系统名称 */
  systemName?: string;
  /** 系统描述 */
  description?: string;
  /** 部署模式 */
  deploymentMode?: string;
  /** 时区 */
  timezone?: string;
  /** 语言 */
  locale?: string;
  /** 数据源类型 */
  datasourceType?: string;
  /** 缓存类型 */
  cacheType?: string;
}

/** 环境信息 */
export interface EnvironmentInfo {
  /** 操作系统 */
  os?: string;
  /** 系统架构 */
  osArch?: string;
  /** 系统版本 */
  osVersion?: string;
  /** JVM 名称 */
  jvmName?: string;
  /** JVM 版本 */
  jvmVersion?: string;
  /** JVM 供应商 */
  jvmVendor?: string;
  /** 容器类型 */
  containerType?: string;
  /** 容器版本 */
  containerVersion?: string;
}

/** 模型部署结果 */
export interface ModelDeployResult {
  /** 部署状态 */
  success?: boolean;
  /** 部署ID */
  deploymentId?: string;
  /** 模型ID */
  modelId?: string;
  /** 消息 */
  message?: string;
  /** 部署时间 */
  deployTime?: string;
}

/** 模型验证结果 */
export interface ModelValidationResult {
  /** 是否有效 */
  valid?: boolean;
  /** 错误列表 */
  errors?: Array<{ field: string; message: string }>;
  /** 警告列表 */
  warnings?: string[];
  /** 验证时间 */
  validationTime?: string;
}

/** 模型验证请求 */
export interface ModelValidationRequest {
  /** 模型定义 */
  modelDefinition?: string;
  /** 模型类型 */
  modelType?: string;
}

/** 模型导出结果 */
export interface ModelExportResult {
  /** 导出状态 */
  success?: boolean;
  /** 文件路径 */
  filePath?: string;
  /** 文件名 */
  fileName?: string;
  /** 文件大小 */
  fileSize?: number;
  /** 导出时间 */
  exportTime?: string;
}

/** 模型导入结果 */
export interface ModelImportResult {
  /** 导入状态 */
  success?: boolean;
  /** 模型ID */
  modelId?: string;
  /** 模型名称 */
  modelName?: string;
  /** 消息 */
  message?: string;
  /** 导入时间 */
  importTime?: string;
}

/** 模型导入请求 */
export interface ModelImportRequest {
  /** 文件 */
  file?: File;
  /** 覆盖现有模型 */
  overwrite?: boolean;
}

/** 模型历史记录 */
export interface ModelHistoryEntry {
  /** 版本号 */
  version?: string;
  /** 操作类型 */
  operation?: string;
  /** 操作人 */
  operator?: string;
  /** 操作时间 */
  operateTime?: string;
  /** 变更说明 */
  changeDescription?: string;
}

// ==================== API 函数 ====================

// ==================== 杂项功能 ====================

/**
 * 健康检查
 * GET /workflow/misc/health
 */
export function fetchHealth() {
  return request<HealthStatus>({
    url: '/workflow/misc/health',
    method: 'get'
  });
}

/**
 * 获取版本信息
 * GET /workflow/misc/version
 */
export function fetchVersion() {
  return request<VersionInfo>({
    url: '/workflow/misc/version',
    method: 'get'
  });
}

/**
 * 获取系统配置
 * GET /workflow/misc/config
 */
export function fetchSystemConfig() {
  return request<SystemConfig>({
    url: '/workflow/misc/config',
    method: 'get'
  });
}

/**
 * 获取环境信息
 * GET /workflow/misc/environment
 */
export function fetchEnvironment() {
  return request<EnvironmentInfo>({
    url: '/workflow/misc/environment',
    method: 'get'
  });
}

// ==================== 模型调试 ====================

/**
 * 部署模型
 * GET /workflow/model-debug/deploy/{modelId}
 */
export function deployModel(modelId: string) {
  return request<ModelDeployResult>({
    url: `/workflow/model-debug/deploy/${modelId}`,
    method: 'get'
  });
}

/**
 * 验证模型
 * POST /workflow/model-debug/validate
 */
export function validateModel(data: ModelValidationRequest) {
  return request<ModelValidationResult>({
    url: '/workflow/model-debug/validate',
    method: 'post',
    data
  });
}

/**
 * 导出模型
 * GET /workflow/model-debug/export/{modelId}
 */
export function exportModel(modelId: string) {
  return request<ModelExportResult>({
    url: `/workflow/model-debug/export/${modelId}`,
    method: 'get'
  });
}

/**
 * 导入模型
 * POST /workflow/model-debug/import
 */
export function importModel(data: ModelImportRequest) {
  return request<ModelImportResult>({
    url: '/workflow/model-debug/import',
    method: 'post',
    data
  });
}

/**
 * 获取模型历史
 * GET /workflow/model-debug/history/{modelId}
 */
export function fetchModelHistory(modelId: string) {
  return request<ModelHistoryEntry[]>({
    url: `/workflow/model-debug/history/${modelId}`,
    method: 'get'
  });
}
