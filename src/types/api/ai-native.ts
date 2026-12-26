/**
 * AI 原生运营/治理契约类型（知识 RAG 运营 + 策略内核/权限治理）。
 * 严格对齐后端 KnowledgeRagController（/knowledge/*）、PolicyKernelController（/policy/kernel/*）
 * 与 KnowledgeActionService / PolicyKernelActionService 返回的 Map 结构。
 */

// ==================== 知识 RAG 运营 ====================

export interface KnowledgeAcl {
  public?: boolean;
  users?: string[];
  depts?: string[];
  roles?: string[];
  [key: string]: unknown;
}

export interface KnowledgeConflict {
  hasConflict?: boolean;
  matchedFields?: string[];
  existingDocCount?: number;
  existingDocIds?: Array<string | number>;
  existingDocs?: Array<Record<string, unknown>>;
  hint?: string;
}

export interface KnowledgeDoc {
  docId: string | number;
  title: string;
  source: string;
  version: number;
  status: string;
  acl: KnowledgeAcl | Record<string, unknown>;
  owner?: string | number | null;
  publishedAt?: string | null;
  expiresAt?: string | null;
  rolledBackFrom?: number | null;
  conflict?: KnowledgeConflict;
  reindex?: Record<string, unknown>;
  rolledBackFromVersion?: number;
  restoredVersion?: number;
}

export interface KnowledgeUploadInput {
  title: string;
  content: string;
  source?: string;
  acl?: KnowledgeAcl;
  owner?: string;
  expiresAt?: string | null;
}

export interface KnowledgeUpdateInput {
  title?: string;
  content: string;
  acl?: KnowledgeAcl;
}

export interface KnowledgeSearchHit {
  rank: number;
  score: number;
  docId: string | number;
  chunkNo: number;
  version: number;
  title: string;
  text: string;
  citation: string;
}

export interface KnowledgeSearchResult {
  query: string;
  results: KnowledgeSearchHit[];
  count: number;
  cacheHit: boolean;
  aclFingerprint?: string;
  retrievalMode?: string;
  embeddingProvider?: string;
  cacheType?: string;
  semanticCache?: boolean;
}

export interface KnowledgeAskResult {
  answer: string;
  citations: string[];
  citationCoverage: number;
  citedCount: number;
  resultCount: number;
  cacheHit?: boolean;
  grounded?: boolean;
}

export interface KnowledgeCacheStats {
  hits: number;
  misses: number;
  size: number;
  hitRatio: number;
  keyIncludesAclFingerprint?: boolean;
  ttlSeconds?: number;
  cacheType?: string;
  semanticCache?: boolean;
  cacheKeyParts?: string[];
  cacheBasis?: string;
}

export interface KnowledgeInjectionCheckResult {
  blocked: boolean;
  risk: string;
  matchedRule: string | null;
  ruleCount: number;
}

// ==================== 策略内核 / 权限治理 ====================

export interface PolicyDslCondition {
  fact: string;
  op?: string;
  value?: unknown;
  [key: string]: unknown;
}

export interface PolicyDsl {
  actions: string[];
  conditions?: PolicyDslCondition[];
  obligations?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface PolicyDefinition {
  policyId: string | number;
  code: string;
  version: string;
  priority: number;
  effect: string;
  status: string;
  checksum?: string | null;
  approvedBy1?: string | number | null;
  approvedBy2?: string | number | null;
  activatedAt?: string | null;
  pendingApprovals?: number;
}

export interface PolicyCreateInput {
  code: string;
  version: string;
  priority?: number | null;
  effect: string;
  dsl: PolicyDsl;
}

export interface PolicyConflict {
  action: string[];
  left: string;
  right: string;
  priority: number;
  type: string;
}

export interface PolicyTestResult {
  code: string;
  version: string;
  effect: string;
  matched: boolean;
  decision: string;
}

export interface PolicyDecideRequest {
  action: string;
  resourceType?: string;
  resourceId?: string;
  permission?: string;
  correlationId?: string;
  facts?: Record<string, unknown>;
}

export interface PolicyDecideResult {
  decisionId: string | number;
  decision: string;
  reason: string;
  policy?: string | null;
  obligations: Record<string, unknown>;
  capabilityToken?: string | null;
  tokenExpiresAt?: string | null;
  correlationId?: string;
  latencyUs?: number;
}

export interface PolicyDecisionLog {
  decisionId: string | number;
  action: string;
  subjectId?: string | number | null;
  decision: string;
  reason: string;
  policy?: string | null;
  obligations: Record<string, unknown>;
  correlationId?: string | null;
  latencyUs?: number;
  decidedAt?: string | null;
}

export interface PolicyTokenVerifyInput {
  token: string;
  action: string;
  resourceId?: string;
}

export interface PolicyTokenVerifyResult {
  valid: boolean;
  reason: string;
  action?: string;
  resourceId?: string | null;
  obligations?: Record<string, unknown>;
  expiresAt?: string | null;
}

export interface PolicyRbacCheckInput {
  permission: string;
  resource?: Record<string, unknown>;
}

export interface PolicyRbacCheckResult {
  permission: string;
  allowed: boolean;
  dataScope: string;
  deptId?: string | number | null;
  roles?: string[];
  frontendHiddenNotBoundary?: boolean;
}

export interface PolicyFieldMaskResult {
  fields: Record<string, unknown>;
  maskedFields: string[];
  masked: boolean;
}

// ==================== 团队空间与模板分享协作（/ai/team-space） ====================

export interface AiTeamSpace {
  spaceId: number;
  code: string;
  name: string;
  description?: string | null;
  owner: number;
  visibility: 'TEAM' | 'PUBLIC';
  myRole?: 'OWNER' | 'ADMIN' | 'EDITOR' | 'VIEWER';
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface AiTeamMember {
  userId: number;
  role: 'OWNER' | 'ADMIN' | 'EDITOR' | 'VIEWER';
  createdAt?: string | null;
}

export interface AiTeamTemplate {
  templateId: number;
  spaceId: number;
  code: string;
  name: string;
  category: 'AGENT' | 'WORKFLOW' | 'PROMPT' | 'UI_SCHEMA' | 'SKILL';
  description?: string | null;
  content: Record<string, unknown>;
  tags?: string | null;
  version: number;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  shareEnabled: boolean;
  shareToken?: string | null;
  shareExpiresAt?: string | null;
  shareUrl?: string | null;
  permission?: 'VIEW' | 'USE' | 'COPY';
  shared?: boolean;
  createdBy?: number | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  spaceName?: string;
}
