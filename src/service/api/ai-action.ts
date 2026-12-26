/**
 * Action Gateway 契约适配：动态界面上的所有按钮动作统一经 /action/invoke 执行。
 * 权限、风险分级、HITL、幂等与事件发布均由后端 ActionGatewayActionService 决策，前端不伪造成功。
 */
import { request } from '@/service/request';

export interface ActionInvokeRequest {
  action: string;
  version?: string;
  args?: Record<string, unknown>;
  requestKey: string;
  caller?: string;
  agent?: boolean;
  confirmCode?: string;
  dryRun?: boolean;
}

export interface ActionConfirmCard {
  displayName?: string;
  businessDefinition?: string;
  risk?: string;
  parameters?: Record<string, unknown>;
  effects?: unknown;
  preconditions?: unknown;
  dryRunSupported?: boolean;
}

export interface ActionInvokeResult {
  status: 'SUCCESS' | 'PENDING_CONFIRMATION' | 'FAILED' | 'DRY_RUN' | string;
  action?: string;
  version?: string;
  risk?: string;
  invocationId?: number | string;
  hitlId?: number | string;
  confirmCode?: string;
  state?: string;
  requiresHumanApproval?: boolean;
  dualReviewRequired?: boolean;
  expireTime?: string;
  confirmCard?: ActionConfirmCard;
  result?: Record<string, unknown>;
  idempotentReplay?: boolean;
  confirmation?: string;
  code?: string;
  message?: string;
  maskedFields?: string[];
  eventsPublished?: string[];
  [key: string]: unknown;
}

export interface ActionHitlConfirmResult {
  hitlId?: number | string;
  action?: string;
  state?: string;
  risk?: string;
}

export interface ActionManifestItem {
  action: string;
  version?: string;
  object_type?: string;
  display_name?: string;
  business_definition?: string;
  capability_type?: string;
  risk?: string;
  permissions?: string[];
  requires_confirmation?: boolean;
  requires_human_approval?: boolean;
  [key: string]: unknown;
}

export interface ActionManifestResponse {
  total?: number;
  sourceOfTruth?: string;
  actions: ActionManifestItem[];
}

async function callApi<T>(method: 'get' | 'post', url: string, payload?: unknown): Promise<T> {
  const res = await request<T>({ url, method, data: payload });
  if (res.error) {
    throw new Error(res.error.message || 'Action Gateway 请求失败');
  }
  return res.data as T;
}

/** 一次用户意图对应一个幂等键；确认后复用同一 requestKey 驱动原调用单。 */
export function createActionRequestKey(action: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `ui-${action}-${random}`;
}

export function fetchActionManifest(): Promise<ActionManifestResponse> {
  return callApi<ActionManifestResponse>('get', '/action/manifest');
}

export function invokeAction(body: ActionInvokeRequest): Promise<ActionInvokeResult> {
  return callApi<ActionInvokeResult>('post', '/action/invoke', { caller: 'classic', ...body });
}

export function confirmActionHitl(
  hitlId: number | string,
  decision: 'APPROVE' | 'REJECT' | 'ESCALATE',
  dualReview = false
): Promise<ActionHitlConfirmResult> {
  return callApi<ActionHitlConfirmResult>(
    'post',
    `/action/hitl/${encodeURIComponent(String(hitlId))}/confirm`,
    { decision, dualReview }
  );
}