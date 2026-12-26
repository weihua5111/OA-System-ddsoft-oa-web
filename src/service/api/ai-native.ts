/**
 * AI 原生运营/治理接口出口。
 * 20261225：契约来自后端真实 Controller
 *   - KnowledgeRagController（@RequestMapping("/knowledge")）
 *   - PolicyKernelController（@RequestMapping("/policy/kernel")）
 *   - AiTeamSpaceController（@RequestMapping("/ai/team-space")）
 * 统一走项目 request 封装（复用鉴权、错误归一化与全局提示）；
 * params 走 query string（如 /review?approve=、/rollback?toVersion=），body 走 JSON。
 */
import { request } from '@/service/request';
import type {
  AiTeamMember,
  AiTeamSpace,
  AiTeamTemplate,
  KnowledgeAskResult,
  KnowledgeCacheStats,
  KnowledgeDoc,
  KnowledgeInjectionCheckResult,
  KnowledgeSearchResult,
  KnowledgeUpdateInput,
  KnowledgeUploadInput,
  PolicyConflict,
  PolicyCreateInput,
  PolicyDecideRequest,
  PolicyDecideResult,
  PolicyDecisionLog,
  PolicyDefinition,
  PolicyFieldMaskResult,
  PolicyRbacCheckInput,
  PolicyRbacCheckResult,
  PolicyTestResult,
  PolicyTokenVerifyInput,
  PolicyTokenVerifyResult
} from '@/types/api/ai-native';

interface CallOptions {
  params?: Record<string, unknown>;
  data?: unknown;
}

async function call<T>(method: 'get' | 'post' | 'put' | 'delete', url: string, options: CallOptions = {}): Promise<T> {
  const res = await request<T>({ url, method, params: options.params, data: options.data });
  if (res.error) {
    throw new Error(res.error.message || '请求失败');
  }
  return res.data as T;
}

const get = <T>(url: string, params?: Record<string, unknown>) => call<T>('get', url, { params });
const post = <T>(url: string, data?: unknown, params?: Record<string, unknown>) =>
  call<T>('post', url, { data, params });
const put = <T>(url: string, data?: unknown, params?: Record<string, unknown>) => call<T>('put', url, { data, params });
const del = <T = void>(url: string) => call<T>('delete', url);

// ==================== 知识 RAG 运营（/knowledge） ====================

/** POST /knowledge/docs：上传/创建纯文本文档，返回 docView + conflict 提示 */
export const uploadKnowledgeDoc = (data: KnowledgeUploadInput) => post<KnowledgeDoc>('/knowledge/docs', data);

/** PUT /knowledge/docs/{id}：更新文档（正文必填、版本 +1、回到 DRAFT） */
export const updateKnowledgeDoc = (id: string | number, data: KnowledgeUpdateInput) =>
  put<KnowledgeDoc>(`/knowledge/docs/${encodeURIComponent(String(id))}`, data);

/** POST /knowledge/docs/{id}/review?approve=：review 是 query 参数；仅 DRAFT/REJECTED 可审核 */
export const reviewKnowledgeDoc = (id: string | number, approve: boolean) =>
  post<KnowledgeDoc>(`/knowledge/docs/${encodeURIComponent(String(id))}/review`, undefined, { approve });

/** POST /knowledge/docs/{id}/publish：需先 REVIEWED，发布前做注入检测并快照 */
export const publishKnowledgeDoc = (id: string | number) =>
  post<KnowledgeDoc>(`/knowledge/docs/${encodeURIComponent(String(id))}/publish`);

/** POST /knowledge/docs/{id}/rollback?toVersion=：回滚到已发布快照版本（toVersion 为 query 参数） */
export const rollbackKnowledgeDoc = (id: string | number, toVersion: number) =>
  post<KnowledgeDoc>(`/knowledge/docs/${encodeURIComponent(String(id))}/rollback`, undefined, {
    toVersion
  });

/** GET /knowledge/docs?status=：当前租户最近 100 条文档（无正文） */
export const fetchKnowledgeDocs = (status?: string) => {
  const params: Record<string, unknown> = {};
  if (status) params.status = status;
  return get<KnowledgeDoc[]>('/knowledge/docs', params);
};

/** GET /knowledge/search?query=&limit=：混合检索（limit 后端夹在 1..20） */
export const searchKnowledge = (query: string, limit?: number) => {
  const params: Record<string, unknown> = { query };
  if (limit !== undefined && limit !== null) params.limit = limit;
  return get<KnowledgeSearchResult>('/knowledge/search', params);
};

/** GET /knowledge/ask?query=：基于检索结果拼装带引用的回答 */
export const askKnowledge = (query: string) => get<KnowledgeAskResult>('/knowledge/ask', { query });

/** GET /knowledge/cache/stats：精确查询缓存统计（非语义缓存） */
export const fetchKnowledgeCacheStats = () => get<KnowledgeCacheStats>('/knowledge/cache/stats');

/** POST /knowledge/injection/check：正文注入检测，body {text} */
export const checkKnowledgeInjection = (text: string) =>
  post<KnowledgeInjectionCheckResult>('/knowledge/injection/check', { text });

// ==================== 策略内核（/policy/kernel） ====================

/** POST /policy/kernel/policies：创建 DRAFT 策略版本 */
export const createPolicyDraft = (data: PolicyCreateInput) => post<PolicyDefinition>('/policy/kernel/policies', data);

/** POST /policy/kernel/policies/{code}/{version}/submit：DRAFT -> PENDING_APPROVAL */
export const submitPolicy = (code: string, version: string) =>
  post<PolicyDefinition>(`/policy/kernel/policies/${encodeURIComponent(code)}/${encodeURIComponent(version)}/submit`);

/** POST /policy/kernel/policies/{code}/{version}/approve：双人审批（不能自审），第二人通过后 ACTIVE */
export const approvePolicy = (code: string, version: string) =>
  post<PolicyDefinition>(`/policy/kernel/policies/${encodeURIComponent(code)}/${encodeURIComponent(version)}/approve`);

/** POST /policy/kernel/policies/{code}/{version}/rollback：激活历史已审批版本并弃用当前 ACTIVE */
export const rollbackPolicy = (code: string, version: string) =>
  post<PolicyDefinition>(`/policy/kernel/policies/${encodeURIComponent(code)}/${encodeURIComponent(version)}/rollback`);

/** GET /policy/kernel/conflicts：ACTIVE 策略间同优先级 / 相反效果 / 相同 action 冲突 */
export const fetchPolicyConflicts = () => get<PolicyConflict[]>('/policy/kernel/conflicts');

/** POST /policy/kernel/policies/{code}/{version}/test：以 facts 试算条件是否命中 */
export const testPolicy = (code: string, version: string, facts: Record<string, unknown> = {}) =>
  post<PolicyTestResult>(
    `/policy/kernel/policies/${encodeURIComponent(code)}/${encodeURIComponent(version)}/test`,
    facts
  );

/** POST /policy/kernel/decide：运行时决策（无匹配策略时走 legacy RBAC 回退），写决策日志并签发能力令牌 */
export const decidePolicy = (data: PolicyDecideRequest) => post<PolicyDecideResult>('/policy/kernel/decide', data);

/** GET /policy/kernel/decisions?action=&subjectId=：最近 100 条决策日志 */
export const fetchPolicyDecisions = (params: { action?: string; subjectId?: number } = {}) => {
  const query: Record<string, unknown> = {};
  if (params.action) query.action = params.action;
  if (params.subjectId !== undefined && params.subjectId !== null) query.subjectId = params.subjectId;
  return get<PolicyDecisionLog[]>('/policy/kernel/decisions', query);
};

/** POST /policy/kernel/tokens/verify：校验能力令牌的作用域、主体与过期时间 */
export const verifyPolicyToken = (data: PolicyTokenVerifyInput) =>
  post<PolicyTokenVerifyResult>('/policy/kernel/tokens/verify', data);

/** POST /policy/kernel/rbac/check：传统 RBAC 兼容判定（仅作诊断/兼容视图） */
export const checkPolicyRbac = (data: PolicyRbacCheckInput) =>
  post<PolicyRbacCheckResult>('/policy/kernel/rbac/check', data);

/** POST /policy/kernel/rbac/mask：字段脱敏预览（phone/idCard/bankCard/salary/email/address） */
export const maskPolicyFields = (fields: string[]) =>
  post<PolicyFieldMaskResult>('/policy/kernel/rbac/mask', { fields });

// ==================== 团队空间与模板分享协作（/ai/team-space） ====================

/** GET /ai/team-space/spaces：当前租户下可见空间（成员或超管可见 TEAM，同租户可见 PUBLIC） */
export const fetchAiSpaces = () => get<AiTeamSpace[]>('/ai/team-space/spaces');

/** POST /ai/team-space/spaces：创建空间，自动写入 OWNER 成员 */
export const createAiSpace = (data: {
  code: string;
  name: string;
  description?: string;
  visibility?: 'TEAM' | 'PUBLIC';
}) => post<AiTeamSpace>('/ai/team-space/spaces', data);

/** PUT /ai/team-space/spaces/{id}：需 ADMIN 及以上空间角色 */
export const updateAiSpace = (
  id: number,
  data: { name?: string; description?: string; visibility?: 'TEAM' | 'PUBLIC' }
) => put<AiTeamSpace>(`/ai/team-space/spaces/${id}`, data);

/** DELETE /ai/team-space/spaces/{id}：需 OWNER 且空间下无模板 */
export const deleteAiSpace = (id: number) => del(`/ai/team-space/spaces/${id}`);

/** GET /ai/team-space/spaces/{id}/members：空间成员列表 */
export const fetchAiSpaceMembers = (spaceId: number) => get<AiTeamMember[]>(`/ai/team-space/spaces/${spaceId}/members`);

/** POST /ai/team-space/spaces/{id}/members：新增或调整成员角色（ADMIN 及以上，不可授予 OWNER） */
export const addAiSpaceMember = (spaceId: number, data: { userId: number; role: string }) =>
  post<AiTeamMember>(`/ai/team-space/spaces/${spaceId}/members`, data);

/** DELETE /ai/team-space/spaces/{id}/members/{userId}：移除成员（不可移除创建者） */
export const removeAiSpaceMember = (spaceId: number, userId: number) =>
  del(`/ai/team-space/spaces/${spaceId}/members/${userId}`);

/** GET /ai/team-space/spaces/{id}/templates：空间内模板（可按 category 过滤） */
export const fetchAiTemplates = (spaceId: number, category?: string) => {
  const params: Record<string, unknown> = {};
  if (category) params.category = category;
  return get<AiTeamTemplate[]>(`/ai/team-space/spaces/${spaceId}/templates`, params);
};

/** POST /ai/team-space/spaces/{id}/templates：创建模板（EDITOR 及以上，content 必须为结构化 JSON） */
export const createAiTemplate = (
  spaceId: number,
  data: {
    code: string;
    name: string;
    category?: string;
    description?: string;
    content: Record<string, unknown>;
    tags?: string;
    status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  }
) => post<AiTeamTemplate>(`/ai/team-space/spaces/${spaceId}/templates`, data);

/** PUT /ai/team-space/templates/{id}：更新模板，版本 +1 并使既有分享失效 */
export const updateAiTemplate = (
  id: number,
  data: {
    name?: string;
    description?: string;
    tags?: string;
    category?: string;
    content?: Record<string, unknown>;
    status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  }
) => put<AiTeamTemplate>(`/ai/team-space/templates/${id}`, data);

/** DELETE /ai/team-space/templates/{id}：删除模板及其分享令牌 */
export const deleteAiTemplate = (id: number) => del(`/ai/team-space/templates/${id}`);

/** POST /ai/team-space/templates/{id}/publish：发布模板（DRAFT -> PUBLISHED） */
export const publishAiTemplate = (id: number) => post<AiTeamTemplate>(`/ai/team-space/templates/${id}/publish`);

/** POST /ai/team-space/templates/{id}/archive：归档模板 */
export const archiveAiTemplate = (id: number) => post<AiTeamTemplate>(`/ai/team-space/templates/${id}/archive`);

/** POST /ai/team-space/templates/{id}/share：生成分享令牌（仅 PUBLISHED，返回 shareToken/shareUrl/permission） */
export const shareAiTemplate = (id: number, data: { permission?: 'VIEW' | 'USE' | 'COPY'; expiresAt?: string }) =>
  post<AiTeamTemplate>(`/ai/team-space/templates/${id}/share`, data);

/** POST /ai/team-space/templates/{id}/revoke：撤销模板分享 */
export const revokeAiTemplateShare = (id: number) => post<AiTeamTemplate>(`/ai/team-space/templates/${id}/revoke`);

/** GET /ai/team-space/shared/{token}：凭分享令牌读取模板详情 */
export const resolveAiSharedTemplate = (token: string) =>
  get<AiTeamTemplate>(`/ai/team-space/shared/${encodeURIComponent(token)}`);

/** POST /ai/team-space/shared/{token}/copy：复制到目标空间（仅 COPY 权限，生成 DRAFT 副本） */
export const copyAiSharedTemplate = (token: string, targetSpaceId: number) =>
  post<AiTeamTemplate>(`/ai/team-space/shared/${encodeURIComponent(token)}/copy`, { targetSpaceId });

/** GET /ai/team-space/market：模板市场（本租户 PUBLISHED 模板，可按分类/关键字过滤） */
export const fetchAiTemplateMarket = (params: { category?: string; keyword?: string } = {}) => {
  const query: Record<string, unknown> = {};
  if (params.category) query.category = params.category;
  if (params.keyword) query.keyword = params.keyword;
  return get<AiTeamTemplate[]>('/ai/team-space/market', query);
};
