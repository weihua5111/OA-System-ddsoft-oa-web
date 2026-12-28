/**
 * 视觉复刻（图片 / 网址）前端类型、配置归一化、输入校验、阶段推导与错误映射。
 * 字段依据后端 StudioAiVisionController / StudioAiUrlController / VisionRunResult / UrlRunResult 的实际返回。
 * 20261228-chenweihua STUDIO-FE-09
 */

export type VisualCloneKind = 'image' | 'url';

/** 审阅修改映射：key 形如 section:<id>:role / child:<id>:text / block:<blockId>，value 为用户编辑后的文本 */
export type VisualEditMap = Record<string, string>;

export const VISUAL_VIEWPORTS = [1440, 768, 390] as const;
export const VISUAL_INSTRUCTION_MAX = 2000;
export const VISUAL_EDIT_TEXT_MAX = 300;

export interface VisionConfig {
  enabled: boolean;
  globalEnabled: boolean;
  tenantId: string;
  noticeRequired: boolean;
  noticeText: string;
  providerDescription: string;
  allowedFormats: string[];
  rejectedFormats: string[];
  maxBytes: number;
  maxPixels: number;
  maxDimension: number;
  viewports: number[];
  metadataStripping: boolean;
  exifStripping: boolean;
  managedAsset: boolean;
  ocrMode: string;
  omniparser: string;
}

export interface UrlConfig {
  enabled: boolean;
  globalEnabled: boolean;
  tenantId: string;
  allowedSchemes: string[];
  allowedPorts: number[];
  blockPrivateNetworks: boolean;
  internalAllowlistConfigured: boolean;
  domainAllowlistConfigured: boolean;
  robotsRespected: boolean;
  readOnly: boolean;
  methodsAllowed: string[];
  noCredentialFill: boolean;
  noExternalHotlink: boolean;
  externalAssetPolicy: string;
  modes: string[];
  vlmEnrichEnabled: boolean;
  viewports: number[];
  diffMaxRounds: number;
  noticeText: string;
  loginHint: string;
}

export interface VisionAssetView {
  assetId: string;
  projectId: string;
  assetName: string;
  format: string;
  mimeType: string;
  fileSize: number;
  width: number;
  height: number;
  sha256: string;
  exifStripped: boolean;
  metadataStripped: boolean;
  virusScanStatus: string;
  status: string;
}

export interface VisionUploadResult {
  asset: VisionAssetView;
  reused: boolean;
  assetId: string;
}

export interface SirChildEditable {
  id: string;
  catalogType: string;
  text: string;
  confidence: number | null;
  children: SirChildEditable[];
}

export interface SirSectionEditable {
  id: string;
  role: string;
  confidence: number | null;
  children: SirChildEditable[];
}

export interface SirDocumentView {
  sirVersion: string;
  source: string;
  pageTitle: string;
  archetype: string;
  sections: SirSectionEditable[];
  tokens: Record<string, unknown>;
}

export interface VisualMappingUnmapped {
  elementId: string;
  catalogType: string;
  reason: string;
  suggestion: string;
}

export interface VisualMappingSummary {
  totalElements: number;
  mappedElements: number;
  mappingCoverage: number;
  typeCounts: Record<string, number>;
  unmapped: VisualMappingUnmapped[];
}

export interface VisualDiffRound {
  round: number;
  ssim: number;
  delta: number;
  pixelDiffRatio: number;
  patchedNodeIds: string[];
  accepted: boolean;
  renderMethod: string;
  worstTiles: string[];
}

export interface VisualDiffSummary {
  initialSsim: number;
  finalSsim: number;
  rounds: number;
  converged: boolean;
  stabilized: boolean;
  stopReason: string;
  roundRecords: VisualDiffRound[];
  renderMethod: string;
  renderPlaywrightUsed: boolean;
  renderOk: boolean;
  renderMetadata: Record<string, unknown> | null;
}

export interface VisualRunResult {
  runId: string;
  status: string;
  errorCode: string;
  assetId: string;
  requestedUrl: string;
  finalUrl: string;
  modelKey: string;
  endpoint: string;
  model: string;
  mode: string;
  degraded: boolean;
  latencyMs: number;
  nodeCount: number;
  compileRepairRounds: number;
  compileRepaired: boolean;
  perception: Record<string, unknown>;
  usage: Record<string, unknown>;
  mapping: VisualMappingSummary | null;
  diff: VisualDiffSummary | null;
  multiViewport: Record<string, unknown> | null;
  fidelity: Record<string, unknown> | null;
  fidelityJudge: Record<string, unknown> | null;
  sir: SirDocumentView | null;
  draftId: string;
  previewToken: string;
}

export interface VisualRunDetail {
  runId: string;
  status: string;
  errorCode: string;
  modelKey: string;
  cancellable: boolean;
  requestSummary: Record<string, unknown> | null;
  resultSummary: Record<string, unknown> | null;
  fidelity: Record<string, unknown> | null;
}

export interface VisualErrorInfo {
  code: string;
  message: string;
  userMessage: string;
  retryable: boolean;
  degraded: boolean;
  degradedHint: string;
}

export type VisualStageState = 'pending' | 'active' | 'done' | 'blocked' | 'failed';
export type VisualStageKey = 'parse' | 'sir' | 'mapping' | 'diff' | 'draft';

export interface VisualStageView {
  key: VisualStageKey;
  label: string;
  state: VisualStageState;
  detail: string;
}

export interface VisualBlockItem {
  id: string;
  label: string;
  type: string;
  kind: 'mapped' | 'unmapped' | 'patched';
  detail: string;
}

export interface ImageFileMeta {
  name: string;
  type: string;
  size: number;
}

export interface ImageValidationResult {
  ok: boolean;
  code: string;
  message: string;
  format: string;
  needsCompression: boolean;
}

export interface UrlValidationResult {
  ok: boolean;
  normalized: string;
  code: string;
  message: string;
  hint: string;
}

export interface VisualCloneRequest {
  instruction?: string;
  projectId?: string;
  pageId?: string;
  generateDraftPreview?: boolean;
  multiViewport?: boolean;
  sessionId?: string;
}

export interface VisionCloneRequest extends VisualCloneRequest {
  assetId: string;
}

export interface UrlCloneRequest extends VisualCloneRequest {
  url: string;
}

export interface UrlCancelResult {
  runId: string;
  cancelled: boolean;
  status: string;
  note: string;
}

const DEFAULT_NOTICE_TEXT =
  '图片将送平台配置的视觉模型识别；仅支持 PNG/JPEG/WebP（拒绝 SVG），上传前会剥离 EXIF/元数据并做安全扫描。';
const DEFAULT_URL_NOTICE =
  '仅抓取公开或已授权的 http/https 页面；服务端以只读 GET 渲染并遵守 robots.txt，不代填凭据、不提交表单；外部图片/图标以占位替换，不热链外网。';
const DEFAULT_URL_LOGIN_HINT = '目标页面需要登录时返回 URL_AUTH_REQUIRED，不代填凭据，请改用上传截图方式。';

export const DEFAULT_VISION_CONFIG: VisionConfig = {
  enabled: true,
  globalEnabled: true,
  tenantId: '',
  noticeRequired: true,
  noticeText: DEFAULT_NOTICE_TEXT,
  providerDescription: '',
  allowedFormats: ['PNG', 'JPEG', 'WEBP'],
  rejectedFormats: ['SVG'],
  maxBytes: 10 * 1024 * 1024,
  maxPixels: 40_000_000,
  maxDimension: 12000,
  viewports: [1440, 768, 390],
  metadataStripping: true,
  exifStripping: true,
  managedAsset: true,
  ocrMode: '',
  omniparser: ''
};

export const DEFAULT_URL_CONFIG: UrlConfig = {
  enabled: true,
  globalEnabled: true,
  tenantId: '',
  allowedSchemes: ['http', 'https'],
  allowedPorts: [],
  blockPrivateNetworks: true,
  internalAllowlistConfigured: false,
  domainAllowlistConfigured: false,
  robotsRespected: true,
  readOnly: true,
  methodsAllowed: ['GET'],
  noCredentialFill: true,
  noExternalHotlink: true,
  externalAssetPolicy: 'placeholder-no-hotlink',
  modes: ['DOM_PLUS_VLM', 'DOM_ONLY'],
  vlmEnrichEnabled: true,
  viewports: [1440, 768, 390],
  diffMaxRounds: 3,
  noticeText: DEFAULT_URL_NOTICE,
  loginHint: DEFAULT_URL_LOGIN_HINT
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function textOf(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function boolOf(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function numOf(value: unknown, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

function stringList(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return fallback;
  const list = value.map(item => textOf(item)).filter(Boolean);
  return list.length > 0 ? list : fallback;
}

function numberList(value: unknown, fallback: number[]): number[] {
  if (!Array.isArray(value)) return fallback;
  const list = value
    .map(item => (typeof item === 'number' ? item : Number(item)))
    .filter(item => Number.isFinite(item) && item > 0);
  return list.length > 0 ? list : fallback;
}

/** 归一化 GET /studio/ai/vision/config（缺字段回落后端默认常量） */
export function normalizeVisionConfig(raw: unknown): VisionConfig {
  const record = asRecord(raw) ?? {};
  const formats = stringList(record.allowedFormats, DEFAULT_VISION_CONFIG.allowedFormats).map(item =>
    item.toUpperCase()
  );
  return {
    enabled: boolOf(record.enabled, DEFAULT_VISION_CONFIG.enabled),
    globalEnabled: boolOf(record.globalEnabled, DEFAULT_VISION_CONFIG.globalEnabled),
    tenantId: textOf(record.tenantId),
    noticeRequired: boolOf(record.noticeRequired, true),
    noticeText: textOf(record.noticeText) || DEFAULT_NOTICE_TEXT,
    providerDescription: textOf(record.providerDescription),
    allowedFormats: formats,
    rejectedFormats: stringList(record.rejectedFormats, DEFAULT_VISION_CONFIG.rejectedFormats).map(item =>
      item.toUpperCase()
    ),
    maxBytes: numOf(record.maxBytes, DEFAULT_VISION_CONFIG.maxBytes),
    maxPixels: numOf(record.maxPixels, DEFAULT_VISION_CONFIG.maxPixels),
    maxDimension: numOf(record.maxDimension, DEFAULT_VISION_CONFIG.maxDimension),
    viewports: numberList(record.viewports, DEFAULT_VISION_CONFIG.viewports),
    metadataStripping: boolOf(record.metadataStripping, true),
    exifStripping: boolOf(record.exifStripping, true),
    managedAsset: boolOf(record.managedAsset, true),
    ocrMode: textOf(record.ocrMode),
    omniparser: textOf(record.omniparser)
  };
}

/** 归一化 GET /studio/ai/url/config */
export function normalizeUrlConfig(raw: unknown): UrlConfig {
  const record = asRecord(raw) ?? {};
  return {
    enabled: boolOf(record.enabled, DEFAULT_URL_CONFIG.enabled),
    globalEnabled: boolOf(record.globalEnabled, DEFAULT_URL_CONFIG.globalEnabled),
    tenantId: textOf(record.tenantId),
    allowedSchemes: stringList(record.allowedSchemes, DEFAULT_URL_CONFIG.allowedSchemes).map(item =>
      item.toLowerCase()
    ),
    allowedPorts: Array.isArray(record.allowedPorts)
      ? record.allowedPorts
          .map(item => (typeof item === 'number' ? item : Number(item)))
          .filter(item => Number.isFinite(item) && item > 0)
      : [],
    blockPrivateNetworks: boolOf(record.blockPrivateNetworks, true),
    internalAllowlistConfigured: boolOf(record.internalAllowlistConfigured, false),
    domainAllowlistConfigured: boolOf(record.domainAllowlistConfigured, false),
    robotsRespected: boolOf(record.robotsRespected, true),
    readOnly: boolOf(record.readOnly, true),
    methodsAllowed: stringList(record.methodsAllowed, DEFAULT_URL_CONFIG.methodsAllowed),
    noCredentialFill: boolOf(record.noCredentialFill, true),
    noExternalHotlink: boolOf(record.noExternalHotlink, true),
    externalAssetPolicy: textOf(record.externalAssetPolicy) || DEFAULT_URL_CONFIG.externalAssetPolicy,
    modes: stringList(record.modes, DEFAULT_URL_CONFIG.modes),
    vlmEnrichEnabled: boolOf(record.vlmEnrichEnabled, true),
    viewports: numberList(record.viewports, DEFAULT_URL_CONFIG.viewports),
    diffMaxRounds: Number.isFinite(Number(record.diffMaxRounds))
      ? Math.max(0, Math.min(3, Number(record.diffMaxRounds)))
      : DEFAULT_URL_CONFIG.diffMaxRounds,
    noticeText: textOf(record.noticeText) || DEFAULT_URL_NOTICE,
    loginHint: textOf(record.loginHint) || DEFAULT_URL_LOGIN_HINT
  };
}

function normalizeAsset(raw: unknown): VisionAssetView {
  const record = asRecord(raw) ?? {};
  return {
    assetId: textOf(record.assetId),
    projectId: textOf(record.projectId),
    assetName: textOf(record.assetName),
    format: textOf(record.format).toUpperCase(),
    mimeType: textOf(record.mimeType),
    fileSize: Number(record.fileSize) || 0,
    width: Number(record.width) || 0,
    height: Number(record.height) || 0,
    sha256: textOf(record.sha256),
    exifStripped: record.exifStripped === true,
    metadataStripped: record.metadataStripped === true,
    virusScanStatus: textOf(record.virusScanStatus),
    status: textOf(record.status)
  };
}

/** 归一化 POST /studio/ai/vision/upload 与 /upload/paste 返回 { asset, requestSummary } */
export function normalizeUploadResult(raw: unknown): VisionUploadResult {
  const record = asRecord(raw) ?? {};
  const asset = normalizeAsset(record.asset);
  const summary = asRecord(record.requestSummary) ?? {};
  return {
    asset,
    reused: summary.reused === true,
    assetId: asset.assetId || textOf(summary.assetId)
  };
}

function normalizeSirChild(raw: unknown): SirChildEditable | null {
  const record = asRecord(raw);
  if (!record) return null;
  const id = textOf(record.id);
  if (!id) return null;
  const childrenRaw = Array.isArray(record.children) ? record.children : [];
  const children = childrenRaw.map(normalizeSirChild).filter((item): item is SirChildEditable => Boolean(item));
  return {
    id,
    catalogType: textOf(record.catalogType) || 'unknown',
    text: textOf(record.text),
    confidence: typeof record.confidence === 'number' ? record.confidence : null,
    children
  };
}

/** 归一化 SIR 文档（仅当后端返回 sir 时使用；缺失返回 null） */
export function normalizeSirDocument(raw: unknown): SirDocumentView | null {
  const record = asRecord(raw);
  if (!record) return null;
  const sectionsRaw = Array.isArray(record.sections) ? record.sections : [];
  const sections: SirSectionEditable[] = [];
  for (const item of sectionsRaw) {
    const section = asRecord(item);
    if (!section) continue;
    const id = textOf(section.id);
    if (!id) continue;
    const childrenRaw = Array.isArray(section.children) ? section.children : [];
    const children = childrenRaw.map(normalizeSirChild).filter((child): child is SirChildEditable => Boolean(child));
    sections.push({
      id,
      role: textOf(section.role) || 'section',
      confidence: typeof section.confidence === 'number' ? section.confidence : null,
      children
    });
  }
  const page = asRecord(record.page) ?? {};
  const source = asRecord(record.source) ?? {};
  return {
    sirVersion: textOf(record.sirVersion) || '1.0',
    source: textOf(source.type) || textOf(record.source),
    pageTitle: textOf(page.title),
    archetype: textOf(page.archetype),
    sections,
    tokens: asRecord(record.tokens) ?? {}
  };
}

function normalizeMapping(raw: unknown): VisualMappingSummary | null {
  const record = asRecord(raw);
  if (!record) return null;
  const typeCountsRaw = asRecord(record.typeCounts) ?? {};
  const typeCounts: Record<string, number> = {};
  for (const [key, value] of Object.entries(typeCountsRaw)) {
    const num = Number(value);
    if (Number.isFinite(num)) typeCounts[key] = num;
  }
  const unmappedRaw = Array.isArray(record.unmapped) ? record.unmapped : [];
  const unmapped: VisualMappingUnmapped[] = unmappedRaw
    .map(item => asRecord(item))
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map(item => ({
      elementId: textOf(item.elementId),
      catalogType: textOf(item.catalogType),
      reason: textOf(item.reason),
      suggestion: textOf(item.suggestion)
    }));
  return {
    totalElements: Number(record.totalElements) || 0,
    mappedElements: Number(record.mappedElements) || 0,
    mappingCoverage: Number(record.mappingCoverage) || 0,
    typeCounts,
    unmapped
  };
}

function normalizeDiff(raw: unknown): VisualDiffSummary | null {
  const record = asRecord(raw);
  if (!record) return null;
  const roundsRaw = Array.isArray(record.roundRecords) ? record.roundRecords : [];
  const roundRecords: VisualDiffRound[] = roundsRaw
    .map(item => asRecord(item))
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map(item => ({
      round: Number(item.round) || 0,
      ssim: Number(item.ssim) || 0,
      delta: Number(item.delta) || 0,
      pixelDiffRatio: Number(item.pixelDiffRatio) || 0,
      patchedNodeIds: Array.isArray(item.patchedNodeIds)
        ? item.patchedNodeIds.map(id => textOf(id)).filter(Boolean)
        : [],
      accepted: item.accepted === true,
      renderMethod: textOf(item.renderMethod),
      worstTiles: Array.isArray(item.worstTiles) ? item.worstTiles.map(tile => textOf(tile)).filter(Boolean) : []
    }));
  return {
    initialSsim: Number(record.initialSsim) || 0,
    finalSsim: Number(record.finalSsim) || 0,
    rounds: Number(record.rounds) || 0,
    converged: record.converged === true,
    stabilized: record.stabilized === true,
    stopReason: textOf(record.stopReason),
    roundRecords,
    renderMethod: textOf(record.renderMethod),
    renderPlaywrightUsed: record.renderPlaywrightUsed === true,
    renderOk: record.renderOk !== false,
    renderMetadata: asRecord(record.renderMetadata)
  };
}

function readDraftId(record: Record<string, unknown>): string {
  const direct = textOf(record.draftId);
  if (direct) return direct;
  const draft = asRecord(record.draft);
  if (draft && textOf(draft.draftId)) return textOf(draft.draftId);
  const preview = asRecord(record.preview);
  if (preview && textOf(preview.draftId)) return textOf(preview.draftId);
  return '';
}

function readPreviewToken(record: Record<string, unknown>): string {
  const direct = textOf(record.previewToken);
  if (direct) return direct;
  const preview = asRecord(record.preview);
  if (preview) {
    return textOf(preview.previewToken) || textOf(preview.token);
  }
  return '';
}

/** 归一化 POST /studio/ai/vision/clone 与 /studio/ai/url/clone 返回（两者字段并集） */
export function normalizeVisualRunResult(raw: unknown): VisualRunResult {
  const record = asRecord(raw) ?? {};
  return {
    runId: textOf(record.runId),
    status: (textOf(record.status) || 'SUCCEEDED').toUpperCase(),
    errorCode: textOf(record.errorCode),
    assetId: textOf(record.assetId),
    requestedUrl: textOf(record.requestedUrl),
    finalUrl: textOf(record.finalUrl),
    modelKey: textOf(record.modelKey),
    endpoint: textOf(record.endpoint),
    model: textOf(record.model),
    mode: textOf(record.mode).toUpperCase(),
    degraded: record.degraded === true,
    latencyMs: Number(record.latencyMs) || 0,
    nodeCount: Number(record.nodeCount) || 0,
    compileRepairRounds: Number(record.compileRepairRounds) || 0,
    compileRepaired: record.compileRepaired === true,
    perception: asRecord(record.perception) ?? {},
    usage: asRecord(record.usage) ?? {},
    mapping: normalizeMapping(record.mapping),
    diff: normalizeDiff(record.diff),
    multiViewport: asRecord(record.multiViewport),
    fidelity: asRecord(record.fidelity),
    fidelityJudge: asRecord(record.fidelityJudge),
    sir: normalizeSirDocument(record.sir),
    draftId: readDraftId(record),
    previewToken: readPreviewToken(record)
  };
}

/** 归一化 GET /studio/ai/vision/runs/{id} 与 /studio/ai/url/runs/{id} 详情 */
export function normalizeVisualRunDetail(raw: unknown): VisualRunDetail {
  const record = asRecord(raw) ?? {};
  return {
    runId: textOf(record.runId),
    status: textOf(record.status).toUpperCase(),
    errorCode: textOf(record.errorCode),
    modelKey: textOf(record.modelKey),
    cancellable: record.cancellable === true,
    requestSummary: asRecord(record.requestSummary),
    resultSummary: asRecord(record.resultSummary),
    fidelity: asRecord(record.fidelity)
  };
}

interface ErrorMeta {
  hint: string;
  retryable: boolean;
  degraded: boolean;
  degradedHint: string;
}

const VISUAL_ERROR_META: Record<string, ErrorMeta> = {
  VISION_BAD_REQUEST: { hint: '视觉请求参数不合法', retryable: false, degraded: false, degradedHint: '' },
  VISION_NOTICE_REQUIRED: {
    hint: '上传前需确认已阅读图片外发告知',
    retryable: false,
    degraded: false,
    degradedHint: ''
  },
  VISION_TENANT_DISABLED: {
    hint: '当前租户已关闭图片外发视觉识别',
    retryable: false,
    degraded: false,
    degradedHint: ''
  },
  VISION_EMPTY_FILE: { hint: '图片为空或无法读取', retryable: false, degraded: false, degradedHint: '' },
  VISION_TOO_LARGE: { hint: '图片超过大小上限，请压缩后重试', retryable: false, degraded: false, degradedHint: '' },
  VISION_UNSUPPORTED_TYPE: {
    hint: '仅支持 PNG / JPEG / WebP 图片',
    retryable: false,
    degraded: false,
    degradedHint: ''
  },
  VISION_SVG_REJECTED: {
    hint: '出于安全考虑不支持 SVG 图片，请转为 PNG 后重试',
    retryable: false,
    degraded: false,
    degradedHint: ''
  },
  VISION_TOO_MANY_PIXELS: {
    hint: '图片像素超过上限，请压缩或缩小后重试',
    retryable: false,
    degraded: false,
    degradedHint: ''
  },
  VISION_CORRUPT_IMAGE: { hint: '图片损坏或格式无法识别', retryable: false, degraded: false, degradedHint: '' },
  VISION_VIRUS_DETECTED: {
    hint: '图片未通过安全扫描，已拒绝上传',
    retryable: false,
    degraded: false,
    degradedHint: ''
  },
  VISION_ASSET_NOT_FOUND: { hint: '参考图资产不存在或无权访问', retryable: false, degraded: false, degradedHint: '' },
  VISION_RUN_NOT_FOUND: { hint: '运行记录不存在或无权访问', retryable: false, degraded: false, degradedHint: '' },
  VISION_FORBIDDEN: { hint: '当前用户无权执行视觉复刻', retryable: false, degraded: false, degradedHint: '' },
  MODEL_CAPABILITY_UNAVAILABLE: {
    hint: '平台视觉模型不可用：网址复刻可改用结构模式（DOM_ONLY），图片复刻需检查模型配置后重试',
    retryable: true,
    degraded: true,
    degradedHint: '视觉模型不可用：网址复刻可走结构模式（DOM_ONLY）并如实标注降级；图片复刻无法降级。'
  },
  MODEL_TRUNCATED: { hint: '模型输出被截断，请精简指令后重试', retryable: true, degraded: false, degradedHint: '' },
  OCR_UNAVAILABLE: {
    hint: 'OCR 不可用，已降级为视觉模型文本抽取并记录',
    retryable: true,
    degraded: true,
    degradedHint: 'OCR 不可用时后端降级为视觉模型文本抽取，结果可能不完整。'
  },
  RENDER_FAILED: { hint: '渲染失败，视觉 diff 未完成', retryable: true, degraded: false, degradedHint: '' },
  SIR_INVALID_JSON: { hint: 'SIR 结构不合法，复刻失败', retryable: true, degraded: false, degradedHint: '' },
  VALIDATION_FAILED: { hint: '生成结果未通过严格校验', retryable: true, degraded: false, degradedHint: '' },
  UNSAFE_OUTPUT: { hint: '生成内容未通过安全校验', retryable: false, degraded: false, degradedHint: '' },
  VISION_INTERNAL_ERROR: { hint: '视觉复刻服务内部错误', retryable: true, degraded: false, degradedHint: '' },
  URL_BAD_REQUEST: { hint: '网址请求参数不合法', retryable: false, degraded: false, degradedHint: '' },
  URL_TENANT_DISABLED: {
    hint: '当前租户已关闭网址抓取与网页复刻',
    retryable: false,
    degraded: false,
    degradedHint: ''
  },
  URL_INVALID_URL: { hint: '网址格式不合法', retryable: false, degraded: false, degradedHint: '' },
  URL_SCHEME_NOT_ALLOWED: {
    hint: '仅支持 http / https 协议',
    retryable: false,
    degraded: false,
    degradedHint: ''
  },
  URL_USERINFO_NOT_ALLOWED: {
    hint: '网址不能包含用户名或密码（服务端不代填凭据）',
    retryable: false,
    degraded: false,
    degradedHint: ''
  },
  URL_INVALID_HOST: { hint: '网址主机名不合法', retryable: false, degraded: false, degradedHint: '' },
  URL_HOST_NOT_PUBLIC: { hint: '仅允许抓取公网主机', retryable: false, degraded: false, degradedHint: '' },
  URL_PORT_NOT_ALLOWED: { hint: '网址端口不在允许列表内', retryable: false, degraded: false, degradedHint: '' },
  URL_DOMAIN_NOT_ALLOWED: { hint: '目标域名不在允许列表内', retryable: false, degraded: false, degradedHint: '' },
  URL_BLOCKED_PRIVATE_ADDRESS: {
    hint: '内网 / 本机 / 元数据地址已被拦截，请输入公网页面地址',
    retryable: false,
    degraded: false,
    degradedHint: ''
  },
  URL_DNS_FAILED: { hint: '域名解析失败', retryable: true, degraded: false, degradedHint: '' },
  URL_ROBOTS_DISALLOWED: {
    hint: '目标站点 robots.txt 不允许抓取',
    retryable: false,
    degraded: false,
    degradedHint: ''
  },
  URL_TOO_MANY_REDIRECTS: { hint: '重定向次数超过上限', retryable: false, degraded: false, degradedHint: '' },
  URL_HTTP_STATUS: { hint: '目标页面返回错误状态码', retryable: true, degraded: false, degradedHint: '' },
  URL_AUTH_REQUIRED: {
    hint: '目标页面需要登录，服务端不代填凭据，不提交表单；请改用上传截图方式生成页面',
    retryable: false,
    degraded: false,
    degradedHint: ''
  },
  URL_DOWNLOAD_BLOCKED: { hint: '目标为下载类响应，已禁止抓取', retryable: false, degraded: false, degradedHint: '' },
  URL_UNSUPPORTED_CONTENT_TYPE: {
    hint: '目标内容不是可复刻的 HTML 页面',
    retryable: false,
    degraded: false,
    degradedHint: ''
  },
  URL_RESPONSE_TOO_LARGE: { hint: '目标页面响应超过大小上限', retryable: false, degraded: false, degradedHint: '' },
  URL_TIMEOUT: { hint: '抓取超时，请稍后重试', retryable: true, degraded: false, degradedHint: '' },
  URL_NETWORK_ERROR: { hint: '抓取网络错误', retryable: true, degraded: false, degradedHint: '' },
  URL_CAPTURE_FAILED: { hint: '页面抓取失败', retryable: true, degraded: false, degradedHint: '' },
  URL_BROWSER_UNAVAILABLE: {
    hint: '服务端抓取浏览器不可用，无法完成网页复刻',
    retryable: true,
    degraded: false,
    degradedHint: ''
  },
  URL_SCRIPT_MISSING: { hint: '服务端抓取脚本缺失', retryable: false, degraded: false, degradedHint: '' },
  URL_CANCELLED: { hint: '网址复刻运行已取消', retryable: true, degraded: false, degradedHint: '' },
  URL_BUSY: { hint: '抓取并发已达上限，请稍后重试', retryable: true, degraded: false, degradedHint: '' },
  URL_RUN_NOT_FOUND: { hint: '运行记录不存在或无权访问', retryable: false, degraded: false, degradedHint: '' },
  URL_INTERNAL_ERROR: { hint: '网址复刻服务内部错误', retryable: true, degraded: false, degradedHint: '' },
  NETWORK_ERROR: { hint: '网络或服务异常，请检查网络后重试', retryable: true, degraded: false, degradedHint: '' },
  HTTP_401: { hint: '登录状态已失效，请重新登录后重试', retryable: false, degraded: false, degradedHint: '' },
  HTTP_403: { hint: '当前用户无权访问该接口', retryable: false, degraded: false, degradedHint: '' },
  HTTP_404: { hint: '接口不存在', retryable: false, degraded: false, degradedHint: '' },
  HTTP_500: { hint: '后端服务异常，请稍后重试', retryable: true, degraded: false, degradedHint: '' },
  HTTP_502: { hint: '网关不可用，请稍后重试', retryable: true, degraded: false, degradedHint: '' },
  HTTP_503: { hint: '服务暂不可用，请稍后重试', retryable: true, degraded: false, degradedHint: '' },
  HTTP_504: { hint: '网关超时，请稍后重试', retryable: true, degraded: false, degradedHint: '' },
  VISUAL_REQUEST_FAILED: { hint: '视觉复刻请求失败', retryable: true, degraded: false, degradedHint: '' },
  VISUAL_EDIT_INVALID: { hint: '审阅修改未通过本地校验', retryable: false, degraded: false, degradedHint: '' }
};

/** 错误映射：保留后端原始 code/message，并补充面向用户的说明与降级提示 */
export function mapVisualError(
  codeInput: string | null | undefined,
  rawMessage?: string | null,
  retryableInput?: boolean,
  degradedInput?: boolean
): VisualErrorInfo {
  const code = textOf(codeInput) || 'VISUAL_REQUEST_FAILED';
  const meta = VISUAL_ERROR_META[code] ?? {
    hint: code.startsWith('URL_') ? '网址复刻失败' : '视觉复刻失败',
    retryable: true,
    degraded: false,
    degradedHint: ''
  };
  const message = textOf(rawMessage);
  const userMessage = message && message !== meta.hint ? `${meta.hint}：${message}` : meta.hint;
  const retryable = typeof retryableInput === 'boolean' ? retryableInput : meta.retryable;
  return {
    code,
    message,
    userMessage,
    retryable,
    degraded: degradedInput === true || meta.degraded,
    degradedHint: meta.degradedHint
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

/** 前端图片预校验（以 GET /studio/ai/vision/config 的限制为准；最终安全校验仍在后端） */
export function validateImageFile(meta: ImageFileMeta, config: VisionConfig): ImageValidationResult {
  const name = textOf(meta.name).toLowerCase();
  const mime = textOf(meta.type).toLowerCase();
  const rawFormat = detectFormat(mime, name);
  if (mime.includes('svg') || name.endsWith('.svg')) {
    return {
      ok: false,
      code: 'VISION_SVG_REJECTED',
      message: '出于安全考虑不支持 SVG 图片，请转为 PNG 后重试',
      format: 'SVG',
      needsCompression: false
    };
  }
  if (rawFormat === '') {
    return {
      ok: false,
      code: 'VISION_UNSUPPORTED_TYPE',
      message: '仅支持 PNG / JPEG / WebP 图片',
      format: '',
      needsCompression: false
    };
  }
  const allowed = config.allowedFormats.map(item => item.toUpperCase());
  if (!allowed.includes(rawFormat)) {
    return {
      ok: false,
      code: 'VISION_UNSUPPORTED_TYPE',
      message: `仅支持 ${allowed.join(' / ')} 图片（当前为 ${rawFormat}）`,
      format: rawFormat,
      needsCompression: false
    };
  }
  if (!Number.isFinite(meta.size) || meta.size <= 0) {
    return {
      ok: false,
      code: 'VISION_EMPTY_FILE',
      message: '图片为空或无法读取',
      format: rawFormat,
      needsCompression: false
    };
  }
  if (meta.size > config.maxBytes) {
    return {
      ok: false,
      code: 'VISION_TOO_LARGE',
      message: `图片大小 ${formatBytes(meta.size)} 超过上限 ${formatBytes(config.maxBytes)}，请压缩后重试`,
      format: rawFormat,
      needsCompression: true
    };
  }
  return { ok: true, code: '', message: '', format: rawFormat, needsCompression: false };
}

function detectFormat(mime: string, name: string): string {
  if (mime === 'image/png' || name.endsWith('.png')) return 'PNG';
  if (mime === 'image/jpeg' || mime === 'image/jpg' || name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'JPEG';
  if (mime === 'image/webp' || name.endsWith('.webp')) return 'WEBP';
  return '';
}

/** 图片像素上限校验（在浏览器解码得到宽高后调用；无法解码时由后端最终裁定） */
export function validateImageDimensions(width: number, height: number, config: VisionConfig): ImageValidationResult {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { ok: true, code: '', message: '', format: '', needsCompression: false };
  }
  if (width > config.maxDimension || height > config.maxDimension) {
    return {
      ok: false,
      code: 'VISION_TOO_MANY_PIXELS',
      message: `图片尺寸 ${width}×${height} 超过单边上限 ${config.maxDimension}px，请压缩或缩小后重试`,
      format: '',
      needsCompression: true
    };
  }
  if (width * height > config.maxPixels) {
    return {
      ok: false,
      code: 'VISION_TOO_MANY_PIXELS',
      message: `图片像素 ${width}×${height} 超过上限 ${config.maxPixels}，请压缩或缩小后重试`,
      format: '',
      needsCompression: true
    };
  }
  return { ok: true, code: '', message: '', format: '', needsCompression: false };
}

const PRIVATE_V4_PATTERNS: RegExp[] = [
  /^0\./,
  /^10\./,
  /^127\./,
  /^169\.254\./,
  /^192\.168\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./
];

/** 明显内网/本机/元数据主机判定（服务端 SSRF 策略才是权威，前端仅提前提示） */
export function isPrivateHost(hostname: string): boolean {
  const host = textOf(hostname)
    .toLowerCase()
    .replace(/^\[|\]$/g, '');
  if (!host) return false;
  if (host === 'localhost' || host.endsWith('.localhost') || host === 'localhost.localdomain') return true;
  if (host === '::1' || host === '::' || host === '0.0.0.0') return true;
  if (host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) return true;
  if (host.startsWith('::ffff:')) return isPrivateHost(host.slice(7));
  if (PRIVATE_V4_PATTERNS.some(pattern => pattern.test(host))) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  return false;
}

/** 前端网址校验与规范化（仅 http/https，拒绝 userinfo/内网/非法端口；不合法不发请求） */
export function validateUrlInput(rawInput: string, config?: UrlConfig | null): UrlValidationResult {
  const raw = textOf(rawInput);
  if (!raw) {
    return { ok: false, normalized: '', code: 'URL_EMPTY', message: '请输入网址', hint: '' };
  }
  if (raw.length > 2048) {
    return { ok: false, normalized: raw, code: 'URL_TOO_LONG', message: '网址过长（最多 2048 字符）', hint: '' };
  }
  let candidate = raw;
  let hint = '';
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw) && !raw.startsWith('//')) {
    if (/^[\w-]+(\.[\w-]+)+(:[0-9]{1,5})?(\/.*)?(\?.*)?(#.*)?$/.test(raw)) {
      candidate = `https://${raw}`;
      hint = `未填写协议，已按 https:// 补全为 ${candidate}`;
    }
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, normalized: raw, code: 'URL_INVALID_URL', message: '网址格式不合法', hint: '' };
  }
  const allowedSchemes = config?.allowedSchemes?.length ? config.allowedSchemes : ['http', 'https'];
  const scheme = parsed.protocol.replace(/:$/, '').toLowerCase();
  if (!allowedSchemes.map(item => item.toLowerCase()).includes(scheme)) {
    return {
      ok: false,
      normalized: parsed.toString(),
      code: 'URL_SCHEME_NOT_ALLOWED',
      message: `仅支持 ${allowedSchemes.join(' / ')} 协议`,
      hint: ''
    };
  }
  if (parsed.username || parsed.password) {
    return {
      ok: false,
      normalized: parsed.toString(),
      code: 'URL_USERINFO_NOT_ALLOWED',
      message: '网址不能包含用户名或密码（服务端不代填凭据）',
      hint: ''
    };
  }
  if (!parsed.hostname) {
    return {
      ok: false,
      normalized: parsed.toString(),
      code: 'URL_INVALID_HOST',
      message: '网址主机名不合法',
      hint: ''
    };
  }
  if (config?.blockPrivateNetworks !== false && isPrivateHost(parsed.hostname)) {
    return {
      ok: false,
      normalized: parsed.toString(),
      code: 'URL_BLOCKED_PRIVATE_ADDRESS',
      message: '内网 / 本机 / 元数据地址已被拦截，请输入公网页面地址',
      hint: ''
    };
  }
  if (parsed.port && config?.allowedPorts?.length && !config.allowedPorts.includes(Number(parsed.port))) {
    return {
      ok: false,
      normalized: parsed.toString(),
      code: 'URL_PORT_NOT_ALLOWED',
      message: `端口 ${parsed.port} 不在允许列表（${config.allowedPorts.join(' / ')}）`,
      hint: ''
    };
  }
  return { ok: true, normalized: parsed.toString(), code: '', message: '', hint };
}

/** 网址模式提示：视觉补充可用标 DOM_PLUS_VLM，否则如实提示走结构模式 DOM_ONLY */
export function describeUrlMode(config: UrlConfig): { modeHint: string; degradedExpected: boolean } {
  const modes = config.modes.map(item => item.toUpperCase());
  const vlmAvailable = config.vlmEnrichEnabled && modes.includes('DOM_PLUS_VLM');
  if (!vlmAvailable) {
    return {
      modeHint: '视觉模型补充当前不可用/未启用：本次复刻将走结构模式（DOM_ONLY）并如实标注降级，不会伪造视觉结果。',
      degradedExpected: true
    };
  }
  return {
    modeHint: '优先走 DOM_PLUS_VLM（DOM + 视觉补充）；视觉模型不可用时自动降级为结构模式（DOM_ONLY）并如实标注。',
    degradedExpected: false
  };
}

/** 推导 5 阶段状态（解析 → SIR 审阅 → 映射 → 视觉 diff 轮次 → 草稿），不伪造后端未返回的产物 */
export function deriveVisualStages(params: {
  result: VisualRunResult | null;
  busy: boolean;
  errorMessage?: string;
}): VisualStageView[] {
  const { result, busy, errorMessage } = params;
  const failed = !busy && Boolean(errorMessage) && !result;
  const stages: VisualStageView[] = [];
  const parseState: VisualStageState = result ? 'done' : failed ? 'failed' : busy ? 'active' : 'pending';
  stages.push({
    key: 'parse',
    label: '解析参考内容',
    state: parseState,
    detail: result
      ? `已完成服务端解析${result.mode ? ` · 模式 ${result.mode}` : ''}${result.nodeCount ? ` · 节点 ${result.nodeCount}` : ''}`
      : busy
        ? '正在上传/抓取并解析参考内容（后端同步管线执行中）'
        : failed
          ? errorMessage || '解析失败'
          : '等待开始'
  });

  const sirState: VisualStageState = result ? (result.sir ? 'done' : 'blocked') : 'pending';
  stages.push({
    key: 'sir',
    label: 'SIR 审阅（可编辑）',
    state: sirState,
    detail: result
      ? result.sir
        ? `SIR ${result.sir.sirVersion} · 区块 ${result.sir.sections.length} 个（可编辑后带入重生成指令）`
        : '后端 run 结果未返回 SIR 文档（仅 perception 摘要），无法区块级审阅；可填写本地审阅标注带入重生成'
      : busy
        ? '等待解析产出 SIR'
        : '等待开始'
  });

  const mappingState: VisualStageState = result ? (result.mapping ? 'done' : 'blocked') : 'pending';
  stages.push({
    key: 'mapping',
    label: 'Catalog 映射',
    state: mappingState,
    detail: result?.mapping
      ? `映射 ${result.mapping.mappedElements}/${result.mapping.totalElements}（覆盖率 ${(result.mapping.mappingCoverage * 100).toFixed(1)}%）`
      : result
        ? '后端未返回映射摘要'
        : busy
          ? '等待映射'
          : '等待开始'
  });

  const diffState: VisualStageState = result ? (result.diff ? 'done' : 'blocked') : 'pending';
  stages.push({
    key: 'diff',
    label: '视觉 diff 轮次',
    state: diffState,
    detail: result?.diff
      ? `轮次 ${result.diff.rounds} · SSIM ${result.diff.initialSsim} → ${result.diff.finalSsim}${result.diff.stopReason ? ` · ${result.diff.stopReason}` : ''}`
      : result
        ? '后端未返回 diff 轮次（可能未开启预览渲染）'
        : busy
          ? '等待视觉 diff'
          : '等待开始'
  });

  const draftState: VisualStageState = result ? (result.draftId ? 'done' : 'blocked') : 'pending';
  stages.push({
    key: 'draft',
    label: '草稿与预览',
    state: draftState,
    detail: result
      ? result.draftId
        ? `草稿 ${result.draftId} 已就绪${result.previewToken ? ' · 预览 token 可用' : ''}`
        : '后端克隆 run 未创建草稿（无 draftId），无法经 Action 应用；不会伪造成功'
      : busy
        ? '等待草稿/结果'
        : '等待开始'
  });
  return stages;
}

/** 从运行结果推导区块级清单（映射类型 / 未映射元素 / diff 命中节点），供并排对比的区块操作使用 */
export function deriveVisualBlocks(result: VisualRunResult | null): VisualBlockItem[] {
  if (!result) return [];
  const blocks: VisualBlockItem[] = [];
  const seen = new Set<string>();
  if (result.mapping) {
    for (const [type, count] of Object.entries(result.mapping.typeCounts)) {
      const id = `type:${type}`;
      if (seen.has(id)) continue;
      seen.add(id);
      blocks.push({
        id,
        label: `${type} × ${count}`,
        type,
        kind: 'mapped',
        detail: 'Catalog 映射类型统计（区块级应用无后端契约，接受时按整份草稿走 studio.ai.draft.apply）'
      });
    }
    for (const item of result.mapping.unmapped) {
      const id = `unmapped:${item.elementId || item.catalogType}`;
      if (seen.has(id)) continue;
      seen.add(id);
      blocks.push({
        id,
        label: item.elementId || item.catalogType || '未映射元素',
        type: item.catalogType || 'unmapped',
        kind: 'unmapped',
        detail: [item.reason, item.suggestion].filter(Boolean).join(' · ') || '未映射到 Catalog 类型'
      });
    }
  }
  if (result.diff) {
    for (const round of result.diff.roundRecords) {
      for (const nodeId of round.patchedNodeIds) {
        const id = `patched:${nodeId}`;
        if (seen.has(id)) continue;
        seen.add(id);
        blocks.push({
          id,
          label: nodeId,
          type: 'patched',
          kind: 'patched',
          detail: `第 ${round.round} 轮视觉 diff 定点 patch（SSIM ${round.ssim}）`
        });
      }
    }
  }
  return blocks;
}

function flattenSirChildren(children: SirChildEditable[]): SirChildEditable[] {
  const out: SirChildEditable[] = [];
  for (const child of children) {
    out.push(child);
    if (child.children.length > 0) out.push(...flattenSirChildren(child.children));
  }
  return out;
}

export interface VisualEditDescriptor {
  key: string;
  label: string;
  kind: 'section-role' | 'child-text' | 'block-note';
  original: string;
}

/** 列出可编辑项（SIR 存在时：区块角色 + 子项文本；否则：本地区块审阅标注） */
export function describeVisualEdits(sir: SirDocumentView | null, blocks: VisualBlockItem[]): VisualEditDescriptor[] {
  const list: VisualEditDescriptor[] = [];
  if (sir && sir.sections.length > 0) {
    for (const section of sir.sections) {
      list.push({
        key: `section:${section.id}:role`,
        label: `区块 ${section.role || section.id}`,
        kind: 'section-role',
        original: section.role
      });
      for (const child of flattenSirChildren(section.children)) {
        list.push({
          key: `child:${child.id}:text`,
          label: `${child.catalogType} ${child.id}`,
          kind: 'child-text',
          original: child.text
        });
      }
    }
    return list;
  }
  for (const block of blocks) {
    list.push({
      key: `block:${block.id}`,
      label: block.label,
      kind: 'block-note',
      original: ''
    });
  }
  return list;
}

export function describeEditKey(
  key: string,
  sir: SirDocumentView | null,
  blocks: VisualBlockItem[]
): VisualEditDescriptor | null {
  const matched = describeVisualEdits(sir, blocks).find(item => item.key === key);
  if (matched) return matched;
  return null;
}

/** 本地校验：编辑值非空、长度上限、无控制字符；提交前必须通过 */
export function validateVisualEdits(
  edits: Record<string, string>,
  sir: SirDocumentView | null,
  blocks: VisualBlockItem[]
): string[] {
  const errors: string[] = [];
  for (const [key, raw] of Object.entries(edits)) {
    const value = typeof raw === 'string' ? raw : String(raw ?? '');
    const trimmed = value.trim();
    if (!trimmed) continue;
    const descriptor = describeEditKey(key, sir, blocks);
    const label = descriptor?.label ?? key;
    if (trimmed.length > VISUAL_EDIT_TEXT_MAX) {
      errors.push(`「${label}」修改内容过长（${trimmed.length}/${VISUAL_EDIT_TEXT_MAX}）`);
    }
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value)) {
      errors.push(`「${label}」包含不可见控制字符`);
    }
    if (descriptor?.kind !== 'block-note' && descriptor && trimmed === descriptor.original.trim()) {
      // 未变化项不视为错误
      continue;
    }
  }
  return errors;
}

/** 把审阅修改（SIR 编辑或本地标注）拼进 instruction；总长按后端上限 2000 截断 */
export function buildInstructionWithEdits(
  baseInstruction: string,
  edits: Record<string, string>,
  sir: SirDocumentView | null,
  blocks: VisualBlockItem[]
): string {
  const base = textOf(baseInstruction);
  const changes: string[] = [];
  for (const [key, raw] of Object.entries(edits)) {
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (!value) continue;
    const descriptor = describeEditKey(key, sir, blocks);
    if (!descriptor) continue;
    if (descriptor.kind === 'section-role') {
      const orig = descriptor.original.trim();
      if (value === orig) continue;
      changes.push(`区块标题「${orig || key}」改为「${value}」`);
    } else if (descriptor.kind === 'child-text') {
      const orig = descriptor.original.trim();
      if (value === orig) continue;
      changes.push(`元素 ${descriptor.label} 文本改为「${value}」`);
    } else {
      changes.push(`区块「${descriptor.label}」标注：${value}`);
    }
  }
  const parts: string[] = [];
  if (base) parts.push(base);
  if (changes.length > 0) parts.push(`审阅修改说明：${changes.join('；')}`);
  const combined = parts.join('\n');
  return combined.length > VISUAL_INSTRUCTION_MAX ? combined.slice(0, VISUAL_INSTRUCTION_MAX) : combined;
}

export function isTerminalRunStatus(status: string): boolean {
  const value = textOf(status).toUpperCase();
  return value === 'SUCCEEDED' || value === 'FAILED' || value === 'CANCELLED';
}

/** 把轮询/详情结果合并进克隆结果（仅补全缺失字段，不覆盖已有完整摘要） */
export function mergeRunDetailIntoResult(
  current: VisualRunResult | null,
  detail: VisualRunDetail
): VisualRunResult | null {
  const summary = detail.resultSummary;
  const base: Record<string, unknown> = { ...(summary ?? {}) };
  if (detail.runId) base.runId = detail.runId;
  if (detail.status) base.status = detail.status;
  if (detail.errorCode) base.errorCode = detail.errorCode;
  if (detail.fidelity) base.fidelity = detail.fidelity;
  if (!current) {
    if (!summary && !detail.runId) return null;
    return normalizeVisualRunResult(base);
  }
  const merged = {
    ...current,
    status: detail.status || current.status,
    errorCode: detail.errorCode || current.errorCode
  };
  if (!merged.mapping) merged.mapping = normalizeMapping(base.mapping);
  if (!merged.diff) merged.diff = normalizeDiff(base.diff);
  if (!merged.sir) merged.sir = normalizeSirDocument(base.sir);
  if (!merged.draftId) merged.draftId = readDraftId(base);
  if (!merged.previewToken) merged.previewToken = readPreviewToken(base);
  if (summary?.perception && Object.keys(merged.perception).length === 0) {
    merged.perception = asRecord(summary.perception) ?? {};
  }
  return merged;
}
