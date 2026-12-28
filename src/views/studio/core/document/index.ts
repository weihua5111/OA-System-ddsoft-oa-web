/**
 * STUDIO-AI-03-WP1：UI Document v2 协议模块统一出口。
 *
 * 消费方（后续后端映射 / 前端工作台 / WP2 后端 Java 校验器对照）只从本 barrel 引入：
 *   - Schema 驱动校验：loadUiDocumentSchema / validateUiDocument / validateJsonSchema；
 *   - v1 升级与读取：upgradeDocumentV1 / readDocument / compile；
 *   - 保存兼容与往返：decompile / toV1Compat / writeDocument / writeDocumentV2；
 *   - 域模型与既有存储映射：theme.ts、mapping.ts（variables↔studio_variable、events↔studio_event、
 *     dataSources↔libraryJson.dataSources、theme↔tokenCollections/textStyles）。
 *
 * 20261227-chenweihua
 */

export type {
  UiDocumentColorScheme,
  UiDocumentDecompileOptions,
  UiDocumentIssue,
  UiDocumentIssueSeverity,
  UiDocumentLibraryContext,
  UiDocumentMeta,
  UiDocumentReadResult,
  UiDocumentTheme,
  UiDocumentV1,
  UiDocumentV2,
  UiDocumentValidateOptions,
  UiDocumentValidationSummary,
  UiDocumentVersion
} from './types';
export { UI_DOCUMENT_SCHEMA_ENV, UI_DOCUMENT_VERSION } from './types';

export {
  compile,
  decompile,
  readDocument,
  serializeDocumentV2,
  toV1Compat,
  upgradeDocumentV1,
  validateUiDocument,
  writeDocument,
  writeDocumentV2
} from './document';
export type { UiDocumentWriteOptions } from './document';

export { childPath, jsonEquals, validateJsonSchema } from './jsonSchema';
export type { JsonSchema, JsonSchemaIssue, JsonSchemaObject, JsonSchemaValidateOptions } from './jsonSchema';

export { validateUiDocumentRules } from './rules';

export {
  DEFAULT_THEME_MODE,
  createDefaultTheme,
  isUiDocumentColorScheme,
  normalizeTheme,
  resolveThemeTextStyles,
  resolveThemeTokenAlias,
  resolveThemeTokenCollections
} from './theme';

export {
  DEFAULT_STUDIO_CATALOG_PATH,
  STUDIO_CATALOG_ENV,
  STUDIO_CATALOG_RELATIVE,
  clearStudioCatalogCache,
  loadStudioCatalogIndex,
  resolveStudioCatalogPath
} from './catalogIndex';
export type { UiCatalogIndex } from './catalogIndex';

export {
  DEFAULT_UI_DOCUMENT_SCHEMA_PATH,
  FRONTEND_REPO_ROOT,
  UI_DOCUMENT_SCHEMA_RELATIVE,
  clearUiDocumentSchemaCache,
  loadUiDocumentSchema,
  resolveUiDocumentSchemaPath
} from './uiDocumentSchema';

export {
  createUiDocumentSchemaLoadError,
  createUiDocumentValidationError,
  isUiDocumentSchemaLoadError,
  isUiDocumentValidationError
} from './errors';
export type { UiDocumentSchemaLoadError, UiDocumentValidationError } from './errors';

export {
  attachDataSourcesToLibraryJson,
  documentEventsToStudioRecords,
  documentVariablesToStudioRecords,
  extractDataSourcesFromLibraryJson,
  libraryContextFromComponentLibrary,
  parseVariableValue,
  stringifyVariableValue,
  studioEventToRecord,
  studioRecordToEvent,
  studioRecordToVariableDef,
  variableDefToStudioRecord
} from './mapping';
export type { StudioEventRecordContext, StudioRecordContext } from './mapping';
