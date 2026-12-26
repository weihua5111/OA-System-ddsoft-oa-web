/** 支持结构化编辑的 JSON 字段键集合。20261230-chenweihua */
export const STRUCTURED_KEYS = new Set<string>([
  'messages',
  'outputSchema',
  'conditionGroups',
  'fieldSchema',
  'extractFields',
  'interactionFields',
  'intentClasses',
  'listOperations',
  'assignOperations',
  'metadataFilters',
  'breakConditions',
  'loopVariables',
  'aggregateItems',
  'skillInputs',
  'pageActionArgs',
  'mcpArgs',
  'modelParams',
  'codeInputs'
]);

export function hasStructuredEditor(key: string): boolean {
  return STRUCTURED_KEYS.has(key);
}