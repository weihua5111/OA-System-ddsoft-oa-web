/**
 * STUDIO-AI-03-WP1：结构化错误工厂（Schema 加载失败 / 写入前校验失败）。
 *
 * 用带 name 与附加字段的 Error 代替自定义类，避免与项目的 max-classes 规则冲突，
 * 仍可通过 name / 类型守卫精确区分。
 *
 * 20261227-chenweihua
 */

import type { UiDocumentIssue } from './types';

/** Schema 文件读取/解析失败（路径不存在、JSON 损坏、根不是对象） */
export interface UiDocumentSchemaLoadError extends Error {
  name: 'UiDocumentSchemaLoadError';
  /** 实际尝试读取的 Schema 绝对路径 */
  schemaPath: string;
  /** 底层原因摘要（ENOENT / JSON 解析错误等） */
  detail: string;
}

export function createUiDocumentSchemaLoadError(
  message: string,
  schemaPath: string,
  detail: string
): UiDocumentSchemaLoadError {
  const error = new Error(message) as UiDocumentSchemaLoadError;
  error.name = 'UiDocumentSchemaLoadError';
  error.schemaPath = schemaPath;
  error.detail = detail;
  return error;
}

export function isUiDocumentSchemaLoadError(value: unknown): value is UiDocumentSchemaLoadError {
  return (
    value instanceof Error &&
    (value as { name?: unknown }).name === 'UiDocumentSchemaLoadError' &&
    typeof (value as { schemaPath?: unknown }).schemaPath === 'string'
  );
}

/** writeDocument / writeDocumentV2 / serializeDocumentV2 发现文档不合法时抛出 */
export interface UiDocumentValidationError extends Error {
  name: 'UiDocumentValidationError';
  issues: UiDocumentIssue[];
}

export function createUiDocumentValidationError(issues: UiDocumentIssue[]): UiDocumentValidationError {
  const first = issues[0];
  const suffix = first ? `：${first.path} ${first.message}${issues.length > 1 ? ` 等 ${issues.length} 项` : ''}` : '';
  const error = new Error(`UI Document v2 校验未通过${suffix}`) as UiDocumentValidationError;
  error.name = 'UiDocumentValidationError';
  error.issues = issues;
  return error;
}

export function isUiDocumentValidationError(value: unknown): value is UiDocumentValidationError {
  return (
    value instanceof Error &&
    (value as { name?: unknown }).name === 'UiDocumentValidationError' &&
    Array.isArray((value as { issues?: unknown }).issues)
  );
}
