/**
 * STUDIO-AI-03-WP1：UI Document v2 Schema 文件定位与加载（单一真源驱动校验）。
 *
 * 解析优先级（与 STUDIO-AI-01 Catalog 路径习惯一致）：
 *   1. 显式入参 schemaPath；
 *   2. 环境变量 STUDIO_UI_DOC_V2_SCHEMA_PATH；
 *   3. 同级后端仓库相对路径 ../ddsoft-oa-service/spec/studio/ui-document-v2.schema.json。
 *
 * 显式路径 / 环境变量指向不存在的文件时直接抛出 UiDocumentSchemaLoadError，不静默回退。
 * 读取失败、JSON 损坏、根不是对象同样抛出该错误（含实际路径与原因）。
 *
 * 20261227-chenweihua
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { createUiDocumentSchemaLoadError } from './errors';
import type { JsonSchemaObject } from './jsonSchema';
import { UI_DOCUMENT_SCHEMA_ENV } from './types';

/** 相对前端仓库根的后端契约路径（Windows / POSIX 均适用） */
export const UI_DOCUMENT_SCHEMA_RELATIVE = '../ddsoft-oa-service/spec/studio/ui-document-v2.schema.json';

/** 解析前端仓库根目录：优先从 cwd 向上找锚点（Vitest/Vite 下 import.meta.url 非 file:），否则按模块位置回退 */
function resolveFrontendRepoRoot(): string {
  let cursor = process.cwd();
  for (let depth = 0; depth < 10; depth += 1) {
    if (
      existsSync(path.join(cursor, 'package.json')) &&
      existsSync(path.join(cursor, 'src/views/studio/types/schema.ts'))
    ) {
      return cursor;
    }
    const parent = path.dirname(cursor);
    if (parent === cursor) break;
    cursor = parent;
  }
  const rawUrl = import.meta.url;
  if (typeof rawUrl === 'string' && rawUrl.startsWith('file:')) {
    return path.resolve(fileURLToPath(new URL('../../../../..', rawUrl)));
  }
  return process.cwd();
}

/** 前端仓库根目录 */
export const FRONTEND_REPO_ROOT = resolveFrontendRepoRoot();

/** 默认 Schema 路径（同级后端仓库 spec/studio/ui-document-v2.schema.json） */
export const DEFAULT_UI_DOCUMENT_SCHEMA_PATH = path.resolve(FRONTEND_REPO_ROOT, UI_DOCUMENT_SCHEMA_RELATIVE);

/** 解析最终使用的 Schema 路径（不检查文件是否存在） */
export function resolveUiDocumentSchemaPath(overridePath?: string): string {
  const explicit = overridePath?.trim();
  if (explicit) return path.resolve(process.cwd(), explicit);
  const fromEnv = process.env[UI_DOCUMENT_SCHEMA_ENV]?.trim();
  if (fromEnv) return path.resolve(process.cwd(), fromEnv);
  return DEFAULT_UI_DOCUMENT_SCHEMA_PATH;
}

const schemaCache = new Map<string, JsonSchemaObject>();

/** 清空 Schema 缓存（测试 / Schema 文件热更新用） */
export function clearUiDocumentSchemaCache(): void {
  schemaCache.clear();
}

/**
 * 读取并解析 UI Document v2 Schema。
 * 同一绝对路径解析成功后缓存；失败不缓存。
 */
export function loadUiDocumentSchema(options?: { schemaPath?: string; forceReload?: boolean }): JsonSchemaObject {
  const resolvedPath = resolveUiDocumentSchemaPath(options?.schemaPath);
  if (options?.forceReload !== true) {
    const cached = schemaCache.get(resolvedPath);
    if (cached) return cached;
  }
  if (!existsSync(resolvedPath)) {
    throw createUiDocumentSchemaLoadError(
      `UI Document v2 Schema 文件不存在: ${resolvedPath}（可用环境变量 ${UI_DOCUMENT_SCHEMA_ENV} 或 schemaPath 覆盖）`,
      resolvedPath,
      'ENOENT'
    );
  }
  let raw: string;
  try {
    raw = readFileSync(resolvedPath, 'utf8');
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw createUiDocumentSchemaLoadError(
      `UI Document v2 Schema 文件读取失败: ${resolvedPath}（${detail}）`,
      resolvedPath,
      detail
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw createUiDocumentSchemaLoadError(
      `UI Document v2 Schema 不是合法 JSON: ${resolvedPath}（${detail}）`,
      resolvedPath,
      detail
    );
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw createUiDocumentSchemaLoadError(
      `UI Document v2 Schema 根必须是 JSON 对象: ${resolvedPath}`,
      resolvedPath,
      'invalid root'
    );
  }
  const schema = parsed as JsonSchemaObject;
  schemaCache.set(resolvedPath, schema);
  return schema;
}
