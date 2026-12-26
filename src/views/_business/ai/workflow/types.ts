/**
 * 工作流 Studio 节点与画布数据模型。20261223-chenweihua：
 * 规范化后端稀疏 config 为全字段结构，保留画布坐标、节点说明与便签；负责模板与自动布局。
 */
import type {
  AiWorkflowBranchConfig,
  AiWorkflowConfig,
  AiWorkflowEdge,
  AiWorkflowGraph,
  AiWorkflowNode,
  AiWorkflowNote
} from '@/types/api/ai';

export interface EditorBranch {
  id: string;
  condition: string;
  target: string;
  isDefault: boolean;
}

export interface EditorNodeConfig {
  nexts: string[];
  branches: EditorBranch[];
  prompt: string;
  promptId: string;
  promptVersion: number;
  modelId: string;
  temperature: number;
  maxTokens: number;
  code: string;
  args: Record<string, unknown>;
  kbIds: string[];
  query: string;
  topK: number;
  expr: string;
  template: string;
  assignName: string;
  assignValue: string;
  approvalTitle: string;
  approvalSummary: string;
  description: string;
  skillId: string;
  inputsText: string;
  pageAction: string;
  pageActionPayload: string;
  subWorkflowId: string;
  httpUrl: string;
  httpMethod: string;
  httpHeaders: string;
  httpBody: string;
  mcpUrl: string;
  mcpTool: string;
  mcpArgs: Record<string, unknown>;
  writeKbId: string;
  writeTitle: string;
  writeContent: string;
  interactionMode: string;
  optionsText: string;
  fieldsText: string;
  loopItems: string;
  loopMax: number;
  aggregateName: string;
  aggregateValues: string;
  aggregateMode: string;
  aggregateSeparator: string;
  listExpr: string;
  listFilter: string;
  listSort: string;
  listLimit: number;
  listSelect: string;
  codeLang: string;
  fileInputExpr: string;
  fileOutputName: string;
  fileOutputFormat: string;
  fileOutputContent: string;
  extractMode: string;
  sourceExpr: string;
  outputName: string;
  // 用户要求的通用节点配置
  outputAlias: string;
  retryEnabled: boolean;
  retryMaxAttempts: number;
  retryBackoffMs: number;
  errorStrategy: string;
  errorFallbackNodeId: string;
  errorDefaultOutput: string;
  timeoutMs: number;
  modelOperation: string;
  mediaInput: string;
  voice: string;
  systemPrompt: string;
  userPrompt: string;
  promptMode: string;
  messages: unknown[];
  contextVariables: string[];
  modelParams: Record<string, unknown>;
  outputFormat: string;
  structuredOutput: boolean;
  strictJsonSchema: boolean;
  schemaRepairRetries: number;
  outputSchema: unknown[];
  visionEnabled: boolean;
  visionInputs: string[];
  memoryEnabled: boolean;
  memoryWindowSize: number;
  agentTools: string[];
  maxToolIterations: number;
  maxRequestTimeMs: number;
  mappingNote: string;
  credentialRef: string;
  similarityThreshold: number;
  searchMode: string;
  rerankEnabled: boolean;
  evidencePolicy: string;
  metadataFilters: unknown[];
  metadataFilterLogic: string;
  contextWindowChunks: number;
  queryRewriteEnabled: boolean;
  maxRewriteQueries: number;
  queryRewriteModelId: string;
  conditionLogic: string;
  conditionGroups: unknown[];
  defaultRoute: string;
  assignOperator: string;
  assignOperations: unknown[];
  approvalTimeoutSeconds: number;
  approverMode: string;
  approverUsers: string[];
  approverRoles: string[];
  allowRunnerApprove: boolean;
  approvalOnTimeout: string;
  notifyWebhookFormat: string;
  notifyWebhookUrl: string;
  notifyWebhookSecret: string;
  directAnswer: boolean;
  continueAfterAnswer: boolean;
  skillVersionId: string;
  skillMode: string;
  scriptPath: string;
  environmentId: string;
  skillInputs: Record<string, string>;
  skillPrompt: string;
  maxIterations: number;
  fieldSchema: unknown[];
  interactionType: string;
  interactionTitle: string;
  interactionMessage: string;
  interactionComponent: string;
  interactionFields: unknown[];
  interactionOptions: unknown[];
  interactionActions: unknown[];
  protectedAction: string;
  dataExpression: string;
  presentationMode: string;
  interactionBlocking: boolean;
  interactionReadonly: boolean;
  renderSchema: Record<string, unknown>;
  pageActionTitle: string;
  pageKey: string;
  pageProjectCode: string;
  pageRoutePattern: string;
  pageActionConfirm: boolean;
  pageActionArgs: Record<string, unknown>;
  pageActionMetadata: Record<string, unknown>;
  subWorkflowVersion: string;
  subInputsText: string;
  allowPause: boolean;
  httpQueryParams: string;
  httpBodyType: string;
  httpTimeoutMs: number;
  httpCredentialRef: string;
  httpRetryNonIdempotent: boolean;
  mcpServerRef: string;
  mcpCredentialRef: string;
  mcpTimeoutMs: number;
  mcpRetryNonIdempotent: boolean;
  writeTags: string[];
  writeMode: string;
  intentStrategy: string;
  confidenceThreshold: number;
  intentPrompt: string;
  intentClasses: unknown[];
  loopMode: string;
  loopParallelism: number;
  loopErrorMode: string;
  breakConditions: unknown[];
  breakLogic: string;
  loopVariables: unknown[];
  loopItemAlias: string;
  loopIndexAlias: string;
  loopOutputAlias: string;
  loopBodyOutput: string;
  loopBodyEntry: string;
  loopBodyExit: string;
  loopBodyNodeIds: string[];
  parallelMode: string;
  parallelItemsExpr: string;
  parallelItemAlias: string;
  parallelIndexAlias: string;
  parallelMaxItems: number;
  parallelJoinNodeId: string;
  parallelMaxConcurrency: number;
  parallelFailureMode: string;
  aggregateItems: unknown[];
  aggregateTemplate: string;
  listOperations: unknown[];
  codeInputs: Record<string, unknown>;
  codeOutputs: Record<string, unknown>;
  codeTimeoutMs: number;
  codeExecutionMode: string;
  executorProvider: string;
  objective: string;
  pluginProcess: boolean;
  fileInputFileName: string;
  extractFormat: string;
  extractFields: unknown[];
  extractMaxChars: number;
  paramMode: string;
  paramSystemPrompt: string;
  paramUserPrompt: string;
}

export function isBranchType(type: string): boolean {
  return type === 'CONDITION' || type === 'INTENT';
}

export interface EditorNode {
  id: string;
  type: string;
  name: string;
  x: number;
  y: number;
  config: EditorNodeConfig;
}

export interface EditorNote {
  id: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export const NODE_WIDTH = 210;
export const NODE_HEIGHT = 96;

export function emptyConfig(): EditorNodeConfig {
  return {
    nexts: [],
    branches: [],
    prompt: '',
    promptId: '',
    promptVersion: 0,
    modelId: '',
    temperature: 0.7,
    maxTokens: 1500,
    code: '',
    args: {},
    kbIds: [],
    query: '{{input}}',
    topK: 4,
    expr: "{{input}} contains '关键词'",
    template: '{{last}}',
    assignName: 'result',
    assignValue: '{{last}}',
    approvalTitle: '人工确认',
    approvalSummary: '{{last}}',
    description: '',
    skillId: '',
    inputsText: '{{input}}',
    pageAction: '',
    pageActionPayload: '{}',
    subWorkflowId: '',
    httpUrl: '',
    httpMethod: 'GET',
    httpHeaders: '',
    httpBody: '',
    mcpUrl: '',
    mcpTool: '',
    mcpArgs: {},
    writeKbId: '',
    writeTitle: '工作流写入文档',
    writeContent: '{{last}}',
    interactionMode: 'present',
    optionsText: '',
    fieldsText: '',
    loopItems: '{{last}}',
    loopMax: 20,
    aggregateName: 'result',
    aggregateValues: '{{last}}',
    aggregateMode: 'list',
    aggregateSeparator: '\\n',
    listExpr: '{{last}}',
    listFilter: '',
    listSort: '',
    listLimit: 0,
    listSelect: '',
    codeLang: 'expression',
    fileInputExpr: '{{input}}',
    fileOutputName: 'output.txt',
    fileOutputFormat: 'txt',
    fileOutputContent: '{{last}}',
    extractMode: 'auto',
    sourceExpr: '{{input}}',
    outputName: '',
    outputAlias: '',
    retryEnabled: false,
    retryMaxAttempts: 2,
    retryBackoffMs: 500,
    errorStrategy: 'TERMINATE',
    errorFallbackNodeId: '',
    errorDefaultOutput: '',
    timeoutMs: 0,
    modelOperation: '',
    mediaInput: '',
    voice: '',
    systemPrompt: '',
    userPrompt: '{{input}}',
    promptMode: 'simple',
    messages: [],
    contextVariables: ['input', 'last'],
    modelParams: {},
    outputFormat: 'text',
    structuredOutput: false,
    strictJsonSchema: true,
    schemaRepairRetries: 1,
    outputSchema: [],
    visionEnabled: false,
    visionInputs: [],
    memoryEnabled: false,
    memoryWindowSize: 10,
    agentTools: [],
    maxToolIterations: 3,
    maxRequestTimeMs: 30000,
    mappingNote: '',
    credentialRef: '',
    similarityThreshold: 0,
    searchMode: '',
    rerankEnabled: false,
    evidencePolicy: 'REQUIRED',
    metadataFilters: [],
    metadataFilterLogic: 'AND',
    contextWindowChunks: 0,
    queryRewriteEnabled: false,
    maxRewriteQueries: 3,
    queryRewriteModelId: '',
    conditionLogic: 'AND',
    conditionGroups: [],
    defaultRoute: 'else',
    assignOperator: 'set',
    assignOperations: [],
    approvalTimeoutSeconds: 86400,
    approverMode: 'RUNNER',
    approverUsers: [],
    approverRoles: [],
    allowRunnerApprove: true,
    approvalOnTimeout: 'fail',
    notifyWebhookFormat: '',
    notifyWebhookUrl: '',
    notifyWebhookSecret: '',
    directAnswer: false,
    continueAfterAnswer: false,
    skillVersionId: '',
    skillMode: 'AI',
    scriptPath: '',
    environmentId: '',
    skillInputs: {},
    skillPrompt: '',
    maxIterations: 3,
    fieldSchema: [],
    interactionType: 'PRESENT_OUTPUT',
    interactionTitle: '',
    interactionMessage: '',
    interactionComponent: 'CARD',
    interactionFields: [],
    interactionOptions: [],
    interactionActions: [],
    protectedAction: '',
    dataExpression: '{{last}}',
    presentationMode: 'card_only',
    interactionBlocking: false,
    interactionReadonly: true,
    renderSchema: {},
    pageActionTitle: '页面动作',
    pageKey: '',
    pageProjectCode: '',
    pageRoutePattern: '',
    pageActionConfirm: true,
    pageActionArgs: {},
    pageActionMetadata: {},
    subWorkflowVersion: '',
    subInputsText: '',
    allowPause: false,
    httpQueryParams: '',
    httpBodyType: 'json',
    httpTimeoutMs: 30000,
    httpCredentialRef: '',
    httpRetryNonIdempotent: false,
    mcpServerRef: '',
    mcpCredentialRef: '',
    mcpTimeoutMs: 30000,
    mcpRetryNonIdempotent: false,
    writeTags: [],
    writeMode: 'publish',
    intentStrategy: 'HYBRID',
    confidenceThreshold: 0.7,
    intentPrompt: '',
    intentClasses: [],
    loopMode: 'FOREACH',
    loopParallelism: 1,
    loopErrorMode: 'TERMINATE',
    breakConditions: [],
    breakLogic: 'AND',
    loopVariables: [],
    loopItemAlias: 'item',
    loopIndexAlias: 'index',
    loopOutputAlias: 'loop_results',
    loopBodyOutput: 'lastOutput',
    loopBodyEntry: '',
    loopBodyExit: '',
    loopBodyNodeIds: [],
    parallelMode: 'STATIC',
    parallelItemsExpr: '',
    parallelItemAlias: 'item',
    parallelIndexAlias: 'index',
    parallelMaxItems: 32,
    parallelJoinNodeId: '',
    parallelMaxConcurrency: 4,
    parallelFailureMode: 'FAIL_FAST',
    aggregateItems: [],
    aggregateTemplate: '',
    listOperations: [],
    codeInputs: {},
    codeOutputs: {},
    codeTimeoutMs: 10000,
    codeExecutionMode: 'LIGHT',
    executorProvider: '',
    objective: '',
    pluginProcess: false,
    fileInputFileName: '',
    extractFormat: 'text',
    extractFields: [],
    extractMaxChars: 20000,
    paramMode: 'expression',
    paramSystemPrompt: '',
    paramUserPrompt: ''
  };
}

function pickArgs(c: Record<string, unknown>): Record<string, unknown> {
  const value = c.args;
  return value && typeof value === 'object' && !Array.isArray(value) ? { ...(value as Record<string, unknown>) } : {};
}

function pickArgsKey(c: Record<string, unknown>, key: string): Record<string, unknown> {
  return pickArgs({ args: c[key] });
}

function pickIds(c: Record<string, unknown>): string[] {
  if (Array.isArray(c.kbIds)) return c.kbIds.map(String);
  if (Array.isArray(c.knowledgeBaseIds)) return c.knowledgeBaseIds.map(String);
  return [];
}

function pickStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.map(item => String(item ?? '').trim()).filter(Boolean)));
}

function normalizeBranches(
  raw: unknown,
  fallback: { expr: string; trueNext: string; falseNext: string }
): EditorBranch[] {
  const list: EditorBranch[] = [];
  if (Array.isArray(raw)) {
    raw.forEach((item, index) => {
      if (!item || typeof item !== 'object') return;
      const rec = item as Record<string, unknown>;
      const target = String(rec.target ?? '').trim();
      if (!target) return;
      list.push({
        id: String(rec.id || `br_${index + 1}`),
        condition: String(rec.condition ?? ''),
        target,
        isDefault: Boolean(rec.isDefault)
      });
    });
  }
  if (list.length) return list;
  if (fallback.trueNext) {
    list.push({ id: 'br_1', condition: fallback.expr || '', target: fallback.trueNext, isDefault: false });
  }
  if (fallback.falseNext) {
    list.push({ id: 'br_2', condition: '', target: fallback.falseNext, isDefault: true });
  }
  return list;
}

function applyEdgesToNodes(nodes: EditorNode[], edges: AiWorkflowEdge[]): void {
  const byId = new Map(nodes.map(n => [n.id, n]));
  for (const node of nodes) {
    node.config.nexts = [];
    node.config.branches = [];
  }
  edges.forEach((edge, index) => {
    const source = byId.get(edge?.source);
    if (!source || !edge?.target) return;
    if (isBranchType(source.type)) {
      source.config.branches.push({
        id: edge.id || `br_${index + 1}`,
        condition: edge.condition || '',
        target: edge.target,
        isDefault: Boolean(edge.isDefault)
      });
    } else if (!source.config.nexts.includes(edge.target)) {
      source.config.nexts.push(edge.target);
    }
  });
}

export function nextBranchId(branches: EditorBranch[]): string {
  const used = new Set(branches.map(b => b.id));
  let i = 1;
  while (used.has(`br_${i}`)) i += 1;
  return `br_${i}`;
}

export function nodeTargets(node: EditorNode): string[] {
  if (node.type === 'END') return [];
  if (isBranchType(node.type)) return node.config.branches.map(b => b.target).filter(Boolean);
  return node.config.nexts.filter(Boolean);
}

export function pickStr(c: Record<string, unknown>, key: string, fallback = ''): string {
  const value = c[key];
  return typeof value === 'string' ? value : fallback;
}

function pickNumberValue(value: unknown, fallback: number): number {
  const n = Number(value);
  return value !== '' && value !== null && value !== undefined && Number.isFinite(n) ? n : fallback;
}

function pickBoolValue(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 1 || value === '1') return true;
  if (value === 'false' || value === 0 || value === '0') return false;
  return fallback;
}

function pickRecord(value: unknown, fallback: Record<string, unknown>): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? { ...(value as Record<string, unknown>) }
    : { ...fallback };
}

function pickStringArray(value: unknown, fallback: string[]): string[] {
  if (Array.isArray(value)) return value.map(item => String(item ?? '').trim()).filter(Boolean);
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed.map(item => String(item ?? '').trim()).filter(Boolean);
      } catch {
        // 按行拆分
      }
    }
    return trimmed
      .split(/\r?\n/)
      .map(item => item.trim())
      .filter(Boolean);
  }
  return [...fallback];
}

function pickUnknownArray(value: unknown, fallback: unknown[]): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // 保留默认值
    }
  }
  return [...fallback];
}

const STRING_ARRAY_KEYS = new Set<string>([
  'contextVariables',
  'visionInputs',
  'agentTools',
  'approverUsers',
  'approverRoles',
  'kbIds',
  'nexts',
  'writeTags',
  'loopBodyNodeIds'
]);

function coerceFieldValue(key: string, fallback: unknown, value: unknown): unknown {
  if (Array.isArray(fallback)) {
    return STRING_ARRAY_KEYS.has(key)
      ? pickStringArray(value, fallback as string[])
      : pickUnknownArray(value, fallback as unknown[]);
  }
  if (typeof fallback === 'number') return pickNumberValue(value, fallback);
  if (typeof fallback === 'boolean') return pickBoolValue(value, fallback);
  if (fallback && typeof fallback === 'object') return pickRecord(value, fallback as Record<string, unknown>);
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  return fallback;
}

function buildEditorConfig(c: Record<string, unknown>): EditorNodeConfig {
  const base = emptyConfig();
  const out = base as unknown as Record<string, unknown>;
  for (const key of Object.keys(base)) {
    const value = c[key];
    if (key !== 'branches' && value !== undefined && value !== null) {
      out[key] = coerceFieldValue(key, out[key], value);
    }
  }
  return out as unknown as EditorNodeConfig;
}

function firstNonEmpty(...values: string[]): string {
  return values.find(item => item.length > 0) || '';
}

function applyLegacyAliases(c: Record<string, unknown>, config: EditorNodeConfig): void {
  config.expr = pickStr(c, 'expr', config.expr);
  config.assignName = firstNonEmpty(pickStr(c, 'assignName'), pickStr(c, 'name'), config.assignName);
  config.assignValue = firstNonEmpty(pickStr(c, 'assignValue'), pickStr(c, 'value'), config.assignValue);
  config.approvalTitle = firstNonEmpty(pickStr(c, 'approvalTitle'), pickStr(c, 'title'), config.approvalTitle);
  config.approvalSummary = firstNonEmpty(pickStr(c, 'approvalSummary'), pickStr(c, 'summary'), config.approvalSummary);
  config.sourceExpr = firstNonEmpty(pickStr(c, 'sourceExpr'), pickStr(c, 'source'), config.sourceExpr);
  config.writeKbId = firstNonEmpty(pickStr(c, 'writeKbId'), c.kbId ? String(c.kbId) : '', config.writeKbId);
  config.args = pickArgs(c);
  config.mcpArgs = pickArgsKey(c, 'mcpArgs');
  config.kbIds = pickIds(c);
  config.outputAlias = firstNonEmpty(pickStr(c, 'outputAlias'), pickStr(c, 'outputName'), config.outputAlias);
  config.outputName = firstNonEmpty(pickStr(c, 'outputName'), config.outputAlias);
}

function restoreNumericDefaults(c: Record<string, unknown>, config: EditorNodeConfig): void {
  const defaults = emptyConfig();
  if (!floatValid(c, 'topK')) config.topK = defaults.topK;
  if (!floatValid(c, 'maxTokens')) config.maxTokens = defaults.maxTokens;
  if (!floatValid(c, 'promptVersion')) config.promptVersion = 0;
  if (!floatValid(c, 'temperature')) config.temperature = defaults.temperature;
  if (!floatValid(c, 'loopMax')) config.loopMax = defaults.loopMax;
}

function normalizeNode(raw: AiWorkflowNode, index = 0): EditorNode {
  const c = (raw.config || {}) as Record<string, unknown>;
  const rawRecord = raw as unknown as Record<string, unknown>;
  const rx = Number(rawRecord.x);
  const ry = Number(rawRecord.y);
  const x = Number.isFinite(rx) && rx !== 0 ? rx : 80 + (index % 3) * 280;
  const y = Number.isFinite(ry) && ry !== 0 ? ry : 80 + Math.floor(index / 3) * 150;
  const type = String(raw.type || '').toUpperCase();
  const config = buildEditorConfig(c);
  config.nexts = pickStringList(c.nexts).concat(
    pickStr(c, 'next') && !pickStringList(c.nexts).includes(pickStr(c, 'next')) ? [pickStr(c, 'next')] : []
  );
  config.branches = normalizeBranches(c.branches, {
    expr: pickStr(c, 'expr'),
    trueNext: pickStr(c, 'trueNext'),
    falseNext: pickStr(c, 'falseNext')
  });
  applyLegacyAliases(c, config);
  restoreNumericDefaults(c, config);
  return { id: raw.id, type, name: raw.name || type, x, y, config };
}

function floatValid(c: Record<string, unknown>, key: string): boolean {
  const value = c[key];
  return value !== undefined && value !== null && value !== '' && Number.isFinite(Number(value));
}

export function normalizeGraph(graph: AiWorkflowGraph | null | undefined): EditorNode[] {
  const nodes = graph?.nodes;
  if (!Array.isArray(nodes)) return [];
  const list = nodes.map((n, i) => normalizeNode(n, i));
  const edges = Array.isArray(graph?.edges) ? graph.edges.filter(e => e && e.source && e.target) : [];
  if (edges.length) applyEdgesToNodes(list, edges);
  return list;
}

export function normalizeNotes(graph: AiWorkflowGraph | null | undefined): EditorNote[] {
  const notes = graph?.notes;
  if (!Array.isArray(notes)) return [];
  return notes
    .filter((n): n is AiWorkflowNote => Boolean(n && typeof n === 'object' && typeof n.id === 'string'))
    .map((n, i) => ({
      id: n.id || `note_${i + 1}`,
      text: typeof n.text === 'string' ? n.text : '',
      x: Number.isFinite(Number(n.x)) ? Number(n.x) : 80,
      y: Number.isFinite(Number(n.y)) ? Number(n.y) : 80,
      width: Number(n.width) > 80 ? Number(n.width) : 220,
      height: Number(n.height) > 60 ? Number(n.height) : 120
    }));
}

function buildBranchEdges(n: EditorNode, edges: AiWorkflowEdge[], c: AiWorkflowConfig & Record<string, unknown>): void {
  const cfg = n.config;
  const branches: AiWorkflowBranchConfig[] = cfg.branches
    .filter(b => b.target)
    .map((b, index) => ({
      id: b.id || `br_${index + 1}`,
      condition: b.isDefault ? undefined : b.condition.trim() || undefined,
      target: b.target,
      isDefault: b.isDefault || undefined
    }));
  c.branches = branches;
  if (n.type === 'CONDITION') {
    const trueBranch = cfg.branches.find(b => b.target && !b.isDefault);
    const defaultBranch = cfg.branches.find(b => b.target && b.isDefault);
    c.expr = trueBranch?.condition.trim() || cfg.expr;
    c.trueNext = trueBranch?.target || '';
    c.falseNext = defaultBranch?.target || '';
  }
  branches.forEach((b, index) => {
    edges.push({
      id: b.id || `br_${index + 1}`,
      source: n.id,
      target: b.target,
      condition: b.condition,
      isDefault: b.isDefault,
      label: b.isDefault ? '默认' : b.condition
    });
  });
}

function buildNodeConfig(n: EditorNode, edges: AiWorkflowEdge[]): Record<string, unknown> {
  const c: Record<string, unknown> = {};
  const cfg = n.config;
  if (isBranchType(n.type)) {
    buildBranchEdges(n, edges, c);
  } else if (n.type !== 'END') {
    const nexts = cfg.nexts.filter(Boolean);
    c.next = nexts[0] || '';
    c.nexts = nexts;
    nexts.forEach(target => {
      edges.push({ id: `e|${n.id}|out|${target}`, source: n.id, target });
    });
  }
  if (cfg.description.trim()) c.description = cfg.description.trim();
  putCommonConfig(cfg, c);
  putBaseConfig(n.type, cfg, c);
  putExtraConfig(n.type, cfg, c);
  return c;
}

function putCommonConfig(cfg: EditorNodeConfig, c: Record<string, unknown>): void {
  c.retryEnabled = cfg.retryEnabled;
  c.retryMaxAttempts = cfg.retryMaxAttempts;
  c.retryBackoffMs = cfg.retryBackoffMs;
  c.errorStrategy = cfg.errorStrategy;
  c.errorFallbackNodeId = cfg.errorFallbackNodeId;
  c.errorDefaultOutput = cfg.errorDefaultOutput;
  c.timeoutMs = cfg.timeoutMs;
  const alias = cfg.outputAlias || cfg.outputName;
  if (alias) c.outputAlias = alias;
}

function putBaseConfig(type: string, cfg: EditorNodeConfig, c: Record<string, unknown>): void {
  if (type === 'LLM') {
    putModelConfig(cfg, c);
    putLlmConfig(cfg, c);
  } else if (type === 'TOOL') {
    c.code = cfg.code;
    c.args = cfg.args;
    c.maxRequestTimeMs = cfg.maxRequestTimeMs;
    c.mappingNote = cfg.mappingNote;
    c.credentialRef = cfg.credentialRef;
  } else if (type === 'KNOWLEDGE') {
    c.kbIds = cfg.kbIds;
    c.query = cfg.query;
    c.topK = cfg.topK;
    c.similarityThreshold = cfg.similarityThreshold;
    c.searchMode = cfg.searchMode;
    c.rerankEnabled = cfg.rerankEnabled;
    c.evidencePolicy = cfg.evidencePolicy;
    c.metadataFilters = cfg.metadataFilters;
    c.metadataFilterLogic = cfg.metadataFilterLogic;
    c.contextWindowChunks = cfg.contextWindowChunks;
    c.queryRewriteEnabled = cfg.queryRewriteEnabled;
    c.maxRewriteQueries = cfg.maxRewriteQueries;
    c.queryRewriteModelId = cfg.queryRewriteModelId;
  } else if (type === 'ASSIGN') {
    c.name = cfg.assignName;
    c.value = cfg.assignValue;
    c.assignOperator = cfg.assignOperator;
    c.assignOperations = cfg.assignOperations;
  } else if (type === 'APPROVAL') {
    c.title = cfg.approvalTitle;
    c.summary = cfg.approvalSummary;
    c.approvalTimeoutSeconds = cfg.approvalTimeoutSeconds;
    c.approverMode = cfg.approverMode;
    c.approverUsers = cfg.approverUsers;
    c.approverRoles = cfg.approverRoles;
    c.allowRunnerApprove = cfg.allowRunnerApprove;
    c.approvalOnTimeout = cfg.approvalOnTimeout;
    c.notifyWebhookFormat = cfg.notifyWebhookFormat;
    c.notifyWebhookUrl = cfg.notifyWebhookUrl;
    c.notifyWebhookSecret = cfg.notifyWebhookSecret;
  } else if (type === 'ANSWER') {
    c.template = cfg.template;
    c.directAnswer = cfg.directAnswer;
    c.continueAfterAnswer = cfg.continueAfterAnswer;
  } else if (type === 'CONDITION') {
    c.conditionLogic = cfg.conditionLogic;
    c.conditionGroups = cfg.conditionGroups;
    c.defaultRoute = cfg.defaultRoute || 'else';
  } else if (type === 'END') {
    if (cfg.template) c.template = cfg.template;
  }
}

function putLlmConfig(cfg: EditorNodeConfig, c: Record<string, unknown>): void {
  c.prompt = cfg.prompt;
  c.systemPrompt = cfg.systemPrompt;
  c.userPrompt = cfg.userPrompt;
  c.promptMode = cfg.promptMode;
  c.messages = cfg.messages;
  c.contextVariables = cfg.contextVariables;
  c.modelParams = cfg.modelParams;
  c.outputFormat = cfg.outputFormat;
  c.structuredOutput = cfg.structuredOutput;
  c.strictJsonSchema = cfg.strictJsonSchema;
  c.schemaRepairRetries = cfg.schemaRepairRetries;
  c.outputSchema = cfg.outputSchema;
  c.modelOperation = cfg.modelOperation;
  c.mediaInput = cfg.mediaInput;
  c.voice = cfg.voice;
  c.visionEnabled = cfg.visionEnabled;
  c.visionInputs = cfg.visionInputs;
  c.memoryEnabled = cfg.memoryEnabled;
  c.memoryWindowSize = cfg.memoryWindowSize;
  c.agentTools = cfg.agentTools;
  c.maxToolIterations = cfg.maxToolIterations;
  if (cfg.promptId) {
    c.promptId = cfg.promptId;
    if (cfg.promptVersion > 0) c.promptVersion = cfg.promptVersion;
  }
}

export interface EditorConversationVariable {
  name: string;
  type: string;
  reducer: string;
  defaultValue: string;
  description: string;
}

const CONVERSATION_REDUCERS = ['LAST_WRITE', 'APPEND', 'SUM', 'MAX', 'MIN', 'MERGE'] as const;

export interface WorkflowGraphExtras {
  env?: Record<string, string>;
  conversationVariables?: EditorConversationVariable[];
}

export function normalizeEnv(graph: AiWorkflowGraph | null | undefined): Record<string, string> {
  const env = graph?.env;
  const out: Record<string, string> = {};
  if (!env || typeof env !== 'object') return out;
  for (const [key, value] of Object.entries(env)) {
    if (key.trim()) out[key] = value === null || value === undefined ? '' : String(value);
  }
  return out;
}

export function normalizeConversationVariables(
  graph: AiWorkflowGraph | null | undefined
): EditorConversationVariable[] {
  const list = graph?.conversationVariables;
  if (!Array.isArray(list)) return [];
  return list.map(item => {
    const rawReducer = String(item?.reducer || 'LAST_WRITE').toUpperCase();
    const reducer = (CONVERSATION_REDUCERS as readonly string[]).includes(rawReducer) ? rawReducer : 'LAST_WRITE';
    return {
      name: String(item?.name || ''),
      type: String(item?.type || 'string'),
      reducer,
      defaultValue:
        item?.defaultValue === null || item?.defaultValue === undefined ? '' : String(item.defaultValue),
      description: String(item?.description || '')
    };
  });
}

/** 转回后端 graph 结构：按节点类型裁剪 config，同步生成顶层 edges，并保留画布坐标与便签 */
export function toGraph(
  nodes: EditorNode[],
  notes: EditorNote[] = [],
  extras: WorkflowGraphExtras = {}
): AiWorkflowGraph {
  const edges: AiWorkflowEdge[] = [];
  const graph: AiWorkflowGraph = {
    nodes: nodes.map(n => {
      const raw: Record<string, unknown> = {
        id: n.id,
        type: n.type,
        name: n.name,
        x: n.x,
        y: n.y,
        config: buildNodeConfig(n, edges)
      };
      return raw as unknown as AiWorkflowNode;
    }),
    edges
  };
  if (notes.length) {
    graph.notes = notes.map(note => ({
      id: note.id,
      text: note.text,
      x: note.x,
      y: note.y,
      width: note.width,
      height: note.height
    }));
  }
  const envEntries = Object.entries(extras.env || {}).filter(([key]) => key.trim());
  if (envEntries.length) {
    graph.env = Object.fromEntries(envEntries.map(([key, value]) => [key.trim(), String(value ?? '')]));
  }
  const convVars = (extras.conversationVariables || []).filter(item => item.name.trim());
  if (convVars.length) {
    graph.conversationVariables = convVars.map(item => ({
      name: item.name.trim(),
      type: item.type || 'string',
      reducer: item.reducer || 'LAST_WRITE',
      defaultValue: item.defaultValue,
      description: item.description || undefined
    }));
  }
  return graph;
}

function putModelConfig(cfg: EditorNodeConfig, c: Record<string, unknown>): void {
  if (cfg.modelId) c.modelId = cfg.modelId;
  c.temperature = cfg.temperature;
  c.maxTokens = cfg.maxTokens;
}

type ConfigWriter = (cfg: EditorNodeConfig, c: Record<string, unknown>) => void;

const EXTRA_WRITERS: Record<string, ConfigWriter> = {
  SKILL: (cfg, c) => {
    c.skillId = cfg.skillId;
    c.skillVersionId = cfg.skillVersionId;
    c.skillMode = cfg.skillMode;
    c.scriptPath = cfg.scriptPath;
    c.environmentId = cfg.environmentId;
    c.inputsText = cfg.inputsText;
    c.skillInputs = cfg.skillInputs;
    c.skillPrompt = cfg.skillPrompt;
    c.maxIterations = cfg.maxIterations;
    putModelConfig(cfg, c);
  },
  USER_INPUT: (cfg, c) => {
    c.fieldsText = cfg.fieldsText;
    c.fieldSchema = cfg.fieldSchema;
    c.outputName = cfg.outputAlias || cfg.outputName;
  },
  INTERACTION: (cfg, c) => {
    c.interactionType = cfg.interactionType;
    c.interactionTitle = cfg.interactionTitle;
    c.interactionMessage = cfg.interactionMessage;
    c.interactionComponent = cfg.interactionComponent;
    c.interactionFields = cfg.interactionFields;
    c.interactionOptions = cfg.interactionOptions;
    c.interactionActions = cfg.interactionActions;
    c.protectedAction = cfg.protectedAction;
    c.dataExpression = cfg.dataExpression;
    c.presentationMode = cfg.presentationMode;
    c.interactionBlocking = cfg.interactionBlocking;
    c.interactionReadonly = cfg.interactionReadonly;
    c.renderSchema = cfg.renderSchema;
    c.interactionMode = cfg.interactionMode;
    c.template = cfg.template;
    c.optionsText = cfg.optionsText;
    c.fieldsText = cfg.fieldsText;
    c.outputName = cfg.outputAlias || cfg.outputName;
  },
  INTENT: (cfg, c) => {
    c.source = cfg.sourceExpr;
    c.intentStrategy = cfg.intentStrategy;
    c.confidenceThreshold = cfg.confidenceThreshold;
    c.intentPrompt = cfg.intentPrompt;
    c.intentClasses = cfg.intentClasses;
    c.modelParams = cfg.modelParams;
    putModelConfig(cfg, c);
  },
  PAGE_ACTION: (cfg, c) => putFlowExtra('PAGE_ACTION', cfg, c),
  SUB_WORKFLOW: (cfg, c) => putFlowExtra('SUB_WORKFLOW', cfg, c),
  KNOWLEDGE_WRITE: (cfg, c) => putFlowExtra('KNOWLEDGE_WRITE', cfg, c),
  LOOP: (cfg, c) => putFlowExtra('LOOP', cfg, c),
  PARALLEL: (cfg, c) => putParallelExtra(cfg, c),
  HTTP_REQUEST: (cfg, c) => putHttpExtra('HTTP_REQUEST', cfg, c),
  MCP_CALL: (cfg, c) => putHttpExtra('MCP_CALL', cfg, c),
  VARIABLE_AGGREGATE: (cfg, c) => putDataExtra('VARIABLE_AGGREGATE', cfg, c),
  LIST_PROCESS: (cfg, c) => putDataExtra('LIST_PROCESS', cfg, c),
  CODE: (cfg, c) => putDataExtra('CODE', cfg, c),
  TEMPLATE_TRANSFORM: (cfg, c) => putDataExtra('TEMPLATE_TRANSFORM', cfg, c),
  FILE_INPUT: (cfg, c) => putFileExtra('FILE_INPUT', cfg, c),
  FILE_OUTPUT: (cfg, c) => putFileExtra('FILE_OUTPUT', cfg, c),
  DOCUMENT_EXTRACT: (cfg, c) => putFileExtra('DOCUMENT_EXTRACT', cfg, c),
  PARAM_EXTRACT: (cfg, c) => putFileExtra('PARAM_EXTRACT', cfg, c)
};

function putExtraConfig(type: string, cfg: EditorNodeConfig, c: Record<string, unknown>): void {
  EXTRA_WRITERS[type]?.(cfg, c);
}

function putFlowExtra(type: string, cfg: EditorNodeConfig, c: Record<string, unknown>): void {
  if (type === 'PAGE_ACTION') {
    c.pageAction = cfg.pageAction;
    c.pageActionPayload = cfg.pageActionPayload;
    c.pageActionTitle = cfg.pageActionTitle;
    c.pageKey = cfg.pageKey;
    c.pageProjectCode = cfg.pageProjectCode;
    c.pageRoutePattern = cfg.pageRoutePattern;
    c.pageActionConfirm = cfg.pageActionConfirm;
    c.pageActionArgs = cfg.pageActionArgs;
    c.pageActionMetadata = cfg.pageActionMetadata;
  } else if (type === 'SUB_WORKFLOW') {
    c.subWorkflowId = cfg.subWorkflowId;
    c.subWorkflowVersion = cfg.subWorkflowVersion;
    c.inputsText = cfg.inputsText;
    c.subInputsText = cfg.subInputsText;
    c.allowPause = cfg.allowPause;
    c.outputName = cfg.outputAlias || cfg.outputName;
  } else if (type === 'KNOWLEDGE_WRITE') {
    c.kbId = cfg.writeKbId;
    c.writeTitle = cfg.writeTitle;
    c.writeContent = cfg.writeContent;
    c.writeTags = cfg.writeTags;
    c.writeMode = cfg.writeMode;
  } else if (type === 'LOOP') {
    c.loopMode = cfg.loopMode;
    c.loopItems = cfg.loopItems;
    c.loopMax = cfg.loopMax;
    c.loopParallelism = cfg.loopParallelism;
    c.loopErrorMode = cfg.loopErrorMode;
    c.breakConditions = cfg.breakConditions;
    c.breakLogic = cfg.breakLogic;
    c.loopVariables = cfg.loopVariables;
    c.loopItemAlias = cfg.loopItemAlias;
    c.loopIndexAlias = cfg.loopIndexAlias;
    c.loopOutputAlias = cfg.loopOutputAlias;
    c.loopBodyOutput = cfg.loopBodyOutput;
    c.loopBodyEntry = cfg.loopBodyEntry;
    c.loopBodyExit = cfg.loopBodyExit;
    c.loopBodyNodeIds = cfg.loopBodyNodeIds;
    c.subWorkflowId = cfg.subWorkflowId;
  }
}

function putParallelExtra(cfg: EditorNodeConfig, c: Record<string, unknown>): void {
  c.parallelMode = cfg.parallelMode;
  c.parallelItemsExpr = cfg.parallelItemsExpr;
  c.parallelItemAlias = cfg.parallelItemAlias;
  c.parallelIndexAlias = cfg.parallelIndexAlias;
  c.parallelMaxItems = cfg.parallelMaxItems;
  c.parallelJoinNodeId = cfg.parallelJoinNodeId;
  c.parallelMaxConcurrency = cfg.parallelMaxConcurrency;
  c.parallelFailureMode = cfg.parallelFailureMode;
}

function putHttpExtra(type: string, cfg: EditorNodeConfig, c: Record<string, unknown>): void {
  if (type === 'HTTP_REQUEST') {
    c.httpUrl = cfg.httpUrl;
    c.httpMethod = cfg.httpMethod;
    c.httpHeaders = cfg.httpHeaders;
    c.httpQueryParams = cfg.httpQueryParams;
    c.httpBody = cfg.httpBody;
    c.httpBodyType = cfg.httpBodyType;
    c.httpTimeoutMs = cfg.httpTimeoutMs;
    c.httpCredentialRef = cfg.httpCredentialRef;
    c.httpRetryNonIdempotent = cfg.httpRetryNonIdempotent;
  } else {
    c.mcpUrl = cfg.mcpUrl;
    c.mcpServerRef = cfg.mcpServerRef;
    c.mcpTool = cfg.mcpTool;
    c.mcpArgs = cfg.mcpArgs;
    c.mcpCredentialRef = cfg.mcpCredentialRef;
    c.mcpTimeoutMs = cfg.mcpTimeoutMs;
    c.mcpRetryNonIdempotent = cfg.mcpRetryNonIdempotent;
    c.httpHeaders = cfg.httpHeaders;
  }
}

function putDataExtra(type: string, cfg: EditorNodeConfig, c: Record<string, unknown>): void {
  if (type === 'VARIABLE_AGGREGATE') {
    c.aggregateName = cfg.aggregateName;
    c.aggregateValues = cfg.aggregateValues;
    c.aggregateMode = cfg.aggregateMode;
    c.aggregateSeparator = cfg.aggregateSeparator;
    c.aggregateItems = cfg.aggregateItems;
    c.aggregateTemplate = cfg.aggregateTemplate;
  } else if (type === 'LIST_PROCESS') {
    c.listExpr = cfg.listExpr;
    c.listFilter = cfg.listFilter;
    c.listSort = cfg.listSort;
    c.listLimit = cfg.listLimit;
    c.listSelect = cfg.listSelect;
    c.listOperations = cfg.listOperations;
  } else if (type === 'CODE') {
    c.code = cfg.code;
    c.codeLang = cfg.codeLang;
    c.codeInputs = cfg.codeInputs;
    c.codeOutputs = cfg.codeOutputs;
    c.codeTimeoutMs = cfg.codeTimeoutMs;
    c.codeExecutionMode = cfg.codeExecutionMode;
    c.executorProvider = cfg.executorProvider;
    c.objective = cfg.objective;
    c.pluginProcess = cfg.pluginProcess;
    c.environmentId = cfg.environmentId;
  } else {
    c.template = cfg.template;
  }
}

function putFileExtra(type: string, cfg: EditorNodeConfig, c: Record<string, unknown>): void {
  if (type === 'FILE_INPUT') {
    c.fileInputExpr = cfg.fileInputExpr;
    c.fileInputFileName = cfg.fileInputFileName;
    c.outputName = cfg.outputAlias || cfg.outputName;
  } else if (type === 'FILE_OUTPUT') {
    c.fileOutputName = cfg.fileOutputName;
    c.fileOutputFormat = cfg.fileOutputFormat;
    c.fileOutputContent = cfg.fileOutputContent;
  } else if (type === 'DOCUMENT_EXTRACT') {
    c.sourceExpr = cfg.sourceExpr;
    c.extractMode = cfg.extractMode;
    c.fieldsText = cfg.fieldsText;
    c.extractFields = cfg.extractFields;
    c.extractFormat = cfg.extractFormat;
    c.extractMaxChars = cfg.extractMaxChars;
    c.outputName = cfg.outputAlias || cfg.outputName;
  } else {
    c.sourceExpr = cfg.sourceExpr;
    c.extractMode = cfg.extractMode;
    c.fieldsText = cfg.fieldsText;
    c.extractFields = cfg.extractFields;
    c.outputName = cfg.outputAlias || cfg.outputName;
    c.paramMode = cfg.paramMode;
    c.paramSystemPrompt = cfg.paramSystemPrompt;
    c.paramUserPrompt = cfg.paramUserPrompt;
    c.modelParams = cfg.modelParams;
    putModelConfig(cfg, c);
  }
}

export function newId(type: string, nodes: EditorNode[]): string {
  const prefix = type.toLowerCase();
  const used = new Set(nodes.map(n => n.id));
  let i = 1;
  while (used.has(`${prefix}_${i}`)) i += 1;
  return `${prefix}_${i}`;
}

export function defaultNodeName(type: string): string {
  const map: Record<string, string> = {
    START: '开始',
    LLM: '大模型',
    TOOL: '调用工具',
    KNOWLEDGE: '知识检索',
    CONDITION: '条件判断',
    ASSIGN: '变量赋值',
    APPROVAL: '人工确认',
    ANSWER: '输出回复',
    END: '结束',
    SKILL: 'Skill 技能',
    USER_INPUT: '用户输入',
    INTERACTION: '交互节点',
    PAGE_ACTION: '页面动作',
    SUB_WORKFLOW: '子流程',
    HTTP_REQUEST: '接口请求',
    MCP_CALL: 'MCP 调用',
    KNOWLEDGE_WRITE: '知识写入',
    INTENT: '意图分类',
    LOOP: '循环控制',
    PARALLEL: '并行分支',
    VARIABLE_AGGREGATE: '变量聚合',
    LIST_PROCESS: '列表处理',
    CODE: '代码',
    FILE_INPUT: '文件输入',
    FILE_OUTPUT: '文件输出',
    DOCUMENT_EXTRACT: '文档抽取',
    PARAM_EXTRACT: '参数提取',
    TEMPLATE_TRANSFORM: '模板转换'
  };
  return map[type] || type;
}

export function createNode(type: string, nodes: EditorNode[], pos?: { x: number; y: number }): EditorNode {
  const index = nodes.length;
  const node: EditorNode = {
    id: newId(type, nodes),
    type,
    name: defaultNodeName(type),
    x: pos?.x ?? 80 + (index % 4) * 280,
    y: pos?.y ?? 80 + Math.floor(index / 4) * 150,
    config: emptyConfig()
  };
  if (type === 'LLM') node.config.prompt = '请基于以下输入完成任务：\n{{input}}';
  if (type === 'CONDITION') node.config.expr = "{{input}} contains '关键词'";
  if (type === 'APPROVAL') node.config.approvalSummary = '{{last}}';
  if (type === 'ANSWER') node.config.template = '{{last}}';
  if (type === 'INTENT') {
    node.config.branches = [{ id: 'br_1', condition: '咨询', target: '', isDefault: true }];
    node.config.sourceExpr = '{{input}}';
  }
  if (type === 'TEMPLATE_TRANSFORM') node.config.template = '{{last}}';
  if (type === 'LIST_PROCESS') node.config.listExpr = '{{last}}';
  if (type === 'VARIABLE_AGGREGATE') node.config.aggregateValues = '{{last}}';
  return node;
}

export function blankWorkflowGraph(): AiWorkflowGraph {
  return {
    nodes: [
      {
        id: 'start',
        type: 'START',
        name: '开始',
        x: 80,
        y: 170,
        config: { next: 'answer' }
      } as unknown as AiWorkflowNode,
      {
        id: 'answer',
        type: 'ANSWER',
        name: '输出回复',
        x: 390,
        y: 170,
        config: { template: '{{input}}' }
      } as unknown as AiWorkflowNode
    ]
  };
}

function relaxDepth(
  node: EditorNode,
  ctx: { depth: Map<string, number>; nodeCount: number; targetsOf: (n: EditorNode) => string[] }
): boolean {
  const current = ctx.depth.get(node.id);
  if (current === undefined) return false;
  let changed = false;
  for (const target of ctx.targetsOf(node)) {
    const nextDepth = Math.min(current + 1, ctx.nodeCount);
    const shouldUpdate = target !== node.id && (ctx.depth.get(target) ?? -1) < nextDepth;
    if (shouldUpdate) {
      ctx.depth.set(target, nextDepth);
      changed = true;
    }
  }
  return changed;
}

/** 自动整理布局：按最长路径分层，同层垂直排布，分支更清晰 */
export function autoLayout(nodes: EditorNode[]): EditorNode[] {
  if (!nodes.length) return nodes;
  const byId = new Map(nodes.map(n => [n.id, n]));
  const depth = new Map<string, number>();
  const start = nodes.find(n => n.type === 'START');
  if (start) depth.set(start.id, 0);
  const targetsOf = (n: EditorNode): string[] => nodeTargets(n).filter(id => byId.has(id));
  const context = { depth, nodeCount: nodes.length, targetsOf };
  for (let round = 0; round < nodes.length; round += 1) {
    let changed = false;
    for (const node of nodes) {
      if (relaxDepth(node, context)) changed = true;
    }
    if (!changed) break;
  }
  const columns = new Map<number, EditorNode[]>();
  for (const node of nodes) {
    const level = depth.get(node.id) ?? 0;
    const list = columns.get(level) || [];
    list.push(node);
    columns.set(level, list);
  }
  const levels = Array.from(columns.keys()).sort((a, b) => a - b);
  const maxRows = Math.max(...levels.map(level => columns.get(level)?.length || 1));
  const rowGap = 152;
  const placed = new Map<string, { x: number; y: number }>();
  for (const level of levels) {
    const list = (columns.get(level) || []).slice().sort((a, b) => a.y - b.y || a.name.localeCompare(b.name));
    const startY = 80 + Math.max(0, ((maxRows - list.length) * rowGap) / 2);
    list.forEach((node, row) => {
      placed.set(node.id, { x: 80 + level * 290, y: Math.round(startY + row * rowGap) });
    });
  }
  return nodes.map(node => ({ ...node, ...(placed.get(node.id) || { x: node.x, y: node.y }) }));
}

interface TemplateNodeInput {
  id: string;
  type: string;
  name: string;
  x: number;
  y: number;
  config: Record<string, unknown>;
}

function tplNode(input: TemplateNodeInput): AiWorkflowNode {
  return { ...input } as unknown as AiWorkflowNode;
}

/** 内置工作流模板：知识问答、条件分流、工具 + 人工确认 */
export function workflowTemplate(key: 'kb' | 'branch' | 'approval'): {
  name: string;
  description: string;
  graph: AiWorkflowGraph;
} {
  if (key === 'kb') {
    return {
      name: '知识库问答助手',
      description: '先检索知识库，再由大模型依据资料回答并附来源',
      graph: {
        nodes: [
          tplNode({ id: 'start', type: 'START', name: '开始', x: 60, y: 180, config: { next: 'knowledge' } }),
          tplNode({
            id: 'knowledge',
            type: 'KNOWLEDGE',
            name: '知识检索',
            x: 340,
            y: 180,
            config: { kbIds: [], query: '{{input}}', topK: 4, next: 'llm' }
          }),
          tplNode({
            id: 'llm',
            type: 'LLM',
            name: '生成回答',
            x: 620,
            y: 180,
            config: {
              prompt:
                '你是企业知识助手。请严格依据以下资料回答问题，并注明引用文档名；资料不足时明确说明。\n\n资料：\n{{knowledge}}\n\n问题：{{input}}',
              temperature: 0.3,
              maxTokens: 1500,
              next: 'answer'
            }
          }),
          tplNode({ id: 'answer', type: 'ANSWER', name: '输出回复', x: 900, y: 180, config: { template: '{{last}}' } })
        ]
      }
    };
  }
  if (key === 'branch') {
    return {
      name: '条件分流工单',
      description: '按关键词判断走加急处理或常规回复',
      graph: {
        nodes: [
          tplNode({ id: 'start', type: 'START', name: '开始', x: 60, y: 220, config: { next: 'cond' } }),
          tplNode({
            id: 'cond',
            type: 'CONDITION',
            name: '是否加急',
            x: 330,
            y: 210,
            config: { expr: "{{input}} contains '加急'", trueNext: 'urgent', falseNext: 'normal' }
          }),
          tplNode({
            id: 'urgent',
            type: 'LLM',
            name: '加急处理',
            x: 620,
            y: 90,
            config: {
              prompt: '用户反馈加急事项：{{input}}。请给出 3 条立即处理步骤，并提醒值班负责人。',
              next: 'answer'
            }
          }),
          tplNode({
            id: 'normal',
            type: 'LLM',
            name: '常规处理',
            x: 620,
            y: 330,
            config: { prompt: '用户反馈：{{input}}。请按常规流程给出处理建议。', next: 'answer' }
          }),
          tplNode({ id: 'answer', type: 'ANSWER', name: '输出回复', x: 910, y: 210, config: { template: '{{last}}' } })
        ]
      }
    };
  }
  return {
    name: '工具调用 + 人工确认',
    description: '调用查询工具后暂停等待人工确认，再输出最终回复',
    graph: {
      nodes: [
        tplNode({ id: 'start', type: 'START', name: '开始', x: 60, y: 190, config: { next: 'assign' } }),
        tplNode({
          id: 'assign',
          type: 'ASSIGN',
          name: '整理输入',
          x: 330,
          y: 190,
          config: { name: 'topic', value: '{{input}}', next: 'llm' }
        }),
        tplNode({
          id: 'llm',
          type: 'LLM',
          name: '生成方案',
          x: 600,
          y: 190,
          config: { prompt: '请针对“{{topic}}”给出可执行的办理方案。', next: 'approval' }
        }),
        tplNode({
          id: 'approval',
          type: 'APPROVAL',
          name: '人工确认',
          x: 870,
          y: 190,
          config: { title: '确认执行方案', summary: '{{last}}', next: 'answer' }
        }),
        tplNode({ id: 'answer', type: 'ANSWER', name: '输出回复', x: 1140, y: 190, config: { template: '{{last}}' } })
      ]
    }
  };
}

export function newNoteId(notes: EditorNote[]): string {
  const used = new Set(notes.map(n => n.id));
  let i = 1;
  while (used.has(`note_${i}`)) i += 1;
  return `note_${i}`;
}

