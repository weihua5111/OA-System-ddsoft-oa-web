/**
 * AI 生成工作台 feature flag 灰度解析（STUDIO-FE-04）。
 * 解析顺序：URL 参数 ?studioAiWorkbench=on|off → import.meta.env.VITE_STUDIO_AI_WORKBENCH（off 关闭）→
 * 系统配置 GET /system/config/configKey/studio.ai.workbench → 默认启用。
 * 配置值：JSON {"enabled":true,"tenantIds":[],"userIds":[]} 或 "on"/"off"；
 * tenantIds/userIds 非空时仅白名单内租户/用户启用（多个非空白名单须同时满足）。
 * 接口失败/缺省/格式异常一律按默认启用降级，不抛错、不阻断传统编辑器。
 * 20261228-chenweihua STUDIO-FE-04
 */

import { fetchGetConfigByKey } from '@/service/api/system/config';
import { localStg } from '@/utils/storage';

export const WORKBENCH_FLAG_CONFIG_KEY = 'studio.ai.workbench';
export const WORKBENCH_FLAG_URL_PARAM = 'studioAiWorkbench';
export const WORKBENCH_FLAG_ENV_KEY = 'VITE_STUDIO_AI_WORKBENCH';

export type WorkbenchFlagSource = 'url' | 'env' | 'config' | 'config-whitelist' | 'default';

export interface WorkbenchFlagState {
  enabled: boolean;
  source: WorkbenchFlagSource;
  reason: string;
}

export interface WorkbenchIdentity {
  userId?: string;
  tenantId?: string;
}

export type WorkbenchConfigFetcher = (configKey: string) => Promise<{ data?: unknown; error?: unknown }>;

export interface WorkbenchFlagOptions {
  search?: string;
  envValue?: string;
  identity?: WorkbenchIdentity;
  fetchConfig?: WorkbenchConfigFetcher;
}

export interface WorkbenchFlagConfig {
  enabled?: unknown;
  tenantIds?: unknown;
  userIds?: unknown;
}

function parseOnOff(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'on' || normalized === 'true' || normalized === '1') return true;
  if (normalized === 'off' || normalized === 'false' || normalized === '0') return false;
  return null;
}

function normalizeIdList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const list: string[] = [];
  for (const item of value) {
    if (item === null || item === undefined) continue;
    const text = String(item).trim();
    if (text) list.push(text);
  }
  return list;
}

function readUrlParam(search: string, key: string): string {
  if (!search) return '';
  try {
    return new URLSearchParams(search.startsWith('?') ? search : `?${search}`).get(key) ?? '';
  } catch {
    return '';
  }
}

function readEnvFlag(): string | undefined {
  try {
    const env = import.meta.env as unknown as Record<string, unknown>;
    const raw = env[WORKBENCH_FLAG_ENV_KEY];
    return raw === undefined || raw === null ? undefined : String(raw);
  } catch {
    return undefined;
  }
}

/** 默认身份：从既有本地存储读取（不引入 auth store 以免在无 pinia 的组件单测里触发额外依赖） */
export function resolveDefaultWorkbenchIdentity(): WorkbenchIdentity {
  const identity: WorkbenchIdentity = {};
  try {
    const userId = localStg.get('lastLoginUserId');
    if (userId !== undefined && userId !== null && String(userId).trim()) identity.userId = String(userId).trim();
  } catch {
    // 本地存储不可用：身份缺失时非空白名单将按未命中处理（安全默认）
  }
  try {
    const tenantId = localStg.get('tenantId');
    if (tenantId !== undefined && tenantId !== null && String(tenantId).trim())
      identity.tenantId = String(tenantId).trim();
  } catch {
    // 同上
  }
  if (!identity.tenantId) {
    try {
      const remembered = localStg.get('loginRember');
      if (typeof remembered === 'string' && remembered.trim()) {
        const parsed = JSON.parse(remembered) as { tenantId?: unknown };
        if (typeof parsed.tenantId === 'string' && parsed.tenantId.trim()) identity.tenantId = parsed.tenantId.trim();
      }
    } catch {
      // 记住我内容损坏不影响默认启用
    }
  }
  return identity;
}

/** 解释系统配置值（JSON 对象 / "on"/"off" / 空值）；任何异常值均回落为默认启用 */
export function interpretWorkbenchConfig(raw: unknown, identity: WorkbenchIdentity = {}): WorkbenchFlagState {
  if (raw === null || raw === undefined) {
    return { enabled: true, source: 'default', reason: '未配置 studio.ai.workbench，默认启用' };
  }
  let value: unknown = raw;
  if (typeof value === 'string') {
    const text = value.trim();
    if (!text) return { enabled: true, source: 'default', reason: '系统配置 studio.ai.workbench 为空，默认启用' };
    const simple = parseOnOff(text);
    if (simple !== null) {
      return simple
        ? { enabled: true, source: 'config', reason: '系统配置 studio.ai.workbench 开启' }
        : { enabled: false, source: 'config', reason: '系统配置 studio.ai.workbench 关闭' };
    }
    try {
      value = JSON.parse(text);
    } catch {
      return { enabled: true, source: 'default', reason: '系统配置 studio.ai.workbench 格式无法识别，默认启用' };
    }
  }
  const simpleValue = parseOnOff(value);
  if (simpleValue !== null) {
    return simpleValue
      ? { enabled: true, source: 'config', reason: '系统配置 studio.ai.workbench 开启' }
      : { enabled: false, source: 'config', reason: '系统配置 studio.ai.workbench 关闭' };
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { enabled: true, source: 'default', reason: '系统配置 studio.ai.workbench 格式无法识别，默认启用' };
  }
  const config = value as WorkbenchFlagConfig;
  const enabledFlag = parseOnOff(config.enabled);
  if (enabledFlag === false) {
    return { enabled: false, source: 'config', reason: '系统配置 studio.ai.workbench 关闭（enabled=false）' };
  }
  const tenantIds = normalizeIdList(config.tenantIds);
  const userIds = normalizeIdList(config.userIds);
  if (tenantIds.length > 0) {
    const tenantId = String(identity.tenantId ?? '').trim();
    if (!tenantId || !tenantIds.includes(tenantId)) {
      return { enabled: false, source: 'config-whitelist', reason: '当前租户不在 AI 生成工作台灰度租户白名单内' };
    }
  }
  if (userIds.length > 0) {
    const userId = String(identity.userId ?? '').trim();
    if (!userId || !userIds.includes(userId)) {
      return { enabled: false, source: 'config-whitelist', reason: '当前用户不在 AI 生成工作台灰度用户白名单内' };
    }
  }
  const hasWhitelist = tenantIds.length > 0 || userIds.length > 0;
  return hasWhitelist
    ? { enabled: true, source: 'config-whitelist', reason: '当前租户/用户在 AI 生成工作台灰度白名单内' }
    : { enabled: true, source: 'config', reason: '系统配置 studio.ai.workbench 开启' };
}

/** 解析工作台灰度 flag（永远 resolve，不抛错） */
export async function resolveWorkbenchFlag(options: WorkbenchFlagOptions = {}): Promise<WorkbenchFlagState> {
  const search = options.search ?? (typeof window !== 'undefined' ? window.location.search : '');
  const urlFlag = parseOnOff(readUrlParam(search, WORKBENCH_FLAG_URL_PARAM));
  if (urlFlag !== null) {
    return {
      enabled: urlFlag,
      source: 'url',
      reason: urlFlag
        ? `URL 参数 ${WORKBENCH_FLAG_URL_PARAM}=on 强制开启`
        : `URL 参数 ${WORKBENCH_FLAG_URL_PARAM}=off 强制关闭`
    };
  }

  const envRaw = options.envValue !== undefined ? options.envValue : readEnvFlag();
  const envFlag = parseOnOff(envRaw);
  if (envFlag !== null) {
    return {
      enabled: envFlag,
      source: 'env',
      reason: envFlag ? `环境变量 ${WORKBENCH_FLAG_ENV_KEY} 开启` : `环境变量 ${WORKBENCH_FLAG_ENV_KEY} 关闭`
    };
  }

  const fetcher: WorkbenchConfigFetcher = options.fetchConfig ?? (key => fetchGetConfigByKey(key));
  let rawConfig: unknown;
  try {
    const response = await fetcher(WORKBENCH_FLAG_CONFIG_KEY);
    if (!response || response.error) {
      return { enabled: true, source: 'default', reason: '灰度配置接口读取失败或缺失，按默认启用' };
    }
    rawConfig = response.data;
  } catch {
    return { enabled: true, source: 'default', reason: '灰度配置接口异常，按默认启用' };
  }
  const identity = options.identity ?? resolveDefaultWorkbenchIdentity();
  return interpretWorkbenchConfig(rawConfig, identity);
}
