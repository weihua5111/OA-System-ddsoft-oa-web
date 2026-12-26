/**
 * 20261226-chenweihua：后台态「AI 解读」模型调用。
 *
 * 后台数据模式（demoMode=false）下，页面上的 AI 解读不再使用前端演示预设，而是把当前路由
 * 实际接口响应快照（page-data.ts）作为 pageContext 交给统一助手 /workai/assistant/chat/stream，
 * 由模型生成建议态解读；模型未配置或后台数据未就绪时返回结构化错误，由卡片展示重试/配置引导，
 * 不清退到演示预设，避免把假数字显示在真实业务页面上。
 */
import { issueEmbedToken, streamAi } from '@/service/api/ai';
import { errText } from '../feedback';
import type { AiAdviceData } from '../types-grc';
import { getAuditPageSnapshots } from './page-data';

const CHAT_STREAM_PATH = '/workai/assistant/chat/stream';
const REQUEST_TIMEOUT_MS = 45000;

export interface PageAdviceRequest {
  routePath: string;
  pageKey: string;
  title: string;
  /** 页面已有规则依据，仅作为模型参考口径提示，不让模型照抄演示正文 */
  fallbackBasis?: string[];
  /** 页面显式补充的实际业务摘要（可选） */
  extraContext?: Record<string, unknown>;
}

export interface PageAdviceError extends Error {
  code?: string;
  modelUnconfigured?: boolean;
}

let tokenCache = '';
let tokenExpireAt = 0;

async function ensureEmbedToken(): Promise<string> {
  if (tokenCache && Date.now() < tokenExpireAt - 30_000) return tokenCache;
  const res = await issueEmbedToken();
  const rawExpire = Number(res.expiresAt || 0);
  const expiresInMs = (Number(res.expiresIn) || 3600) * 1000;
  if (rawExpire > 1_000_000_000_000) tokenExpireAt = rawExpire;
  else if (rawExpire > 1_000_000_000) tokenExpireAt = rawExpire * 1000;
  else tokenExpireAt = Date.now() + expiresInMs;
  tokenCache = res.token;
  return tokenCache;
}

function buildPrompt(title: string): string {
  return [
    `你是内控审计/合规/风险（GRC）系统的页面解读助手。请仅依据页面上下文中提供的后台实际数据，为「${title || '当前页面'}」生成页面级 AI 解读。`,
    '要求：',
    '1. 只能使用 pageContext 中的实际数据，不得编造数字、编号、记录或结论；若数据不足，明确说明缺少哪些数据，不要臆测。',
    '2. 用 2-4 句中文说明当前数据反映的关键事实、风险或异常点，并给出 1-2 条可执行的下一步建议；建议仅供参考，不直接修改业务数据。',
    '3. 只输出一个 JSON 对象，不要 Markdown 代码块或额外说明，格式：',
    '{"text":"解读正文","basis":["依据1","依据2"],"confidence":0.8,"mode":"模型解读 · 后台实时数据"}',
    '4. confidence 为 0 到 1 的数字，表示解读置信度。'
  ].join('\n');
}

function parseAdviceJson(raw: string, title: string, fallbackBasis: string[]): AiAdviceData {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      const obj = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      const text = typeof obj.text === 'string' ? obj.text.trim() : '';
      if (text) {
        const basis = Array.isArray(obj.basis)
          ? obj.basis
              .map(item => (typeof item === 'string' ? item.trim() : ''))
              .filter(Boolean)
              .slice(0, 4)
          : [];
        const rawConf = Number(obj.confidence);
        const confidence = Number.isFinite(rawConf) ? Math.min(0.98, Math.max(0.3, rawConf)) : 0.8;
        const mode = typeof obj.mode === 'string' && obj.mode.trim() ? obj.mode.trim() : '模型解读 · 后台实时数据';
        return {
          title,
          text,
          basis: basis.length ? basis : fallbackBasis.slice(0, 3),
          confidence,
          mode,
          actionLabel: '采纳为人工备注'
        };
      }
    } catch {
      // 非严格 JSON 时按纯文本解读兜底
    }
  }
  return {
    title,
    text: cleaned.replace(/^json\s*/i, '').trim() || '模型未返回有效解读，请重试。',
    basis: fallbackBasis.length ? fallbackBasis.slice(0, 3) : ['后台接口实际数据与页面上下文'],
    confidence: 0.75,
    mode: '模型解读 · 后台实时数据',
    actionLabel: '采纳为人工备注'
  };
}

export async function generateModelPageAdvice(req: PageAdviceRequest): Promise<AiAdviceData> {
  const snapshots = getAuditPageSnapshots(req.routePath);
  if (!snapshots.length) {
    const noData = new Error(
      '当前页面尚未获取到后台业务数据，暂不能生成基于实际数据的 AI 解读；请等待页面数据加载完成后重试。'
    ) as PageAdviceError;
    noData.code = 'AUDIT_AI_NO_DATA';
    throw noData;
  }

  const pageContext: Record<string, unknown> = {
    routePath: req.routePath,
    pageKey: req.pageKey,
    title: req.title,
    dataMode: 'backend',
    actualData: snapshots.map(item => ({ resource: item.resource, data: item.summary })),
    ...(req.extraContext || {})
  };

  let embedToken: string;
  try {
    embedToken = await ensureEmbedToken();
  } catch (e) {
    const error = new Error(errText(e)) as PageAdviceError;
    const raw = errText(e);
    if (/未配置|模型|provider|MODEL/i.test(raw)) error.modelUnconfigured = true;
    throw error;
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  let content = '';
  let streamError: { code?: string; message?: string } | null = null;
  try {
    await streamAi({
      path: CHAT_STREAM_PATH,
      body: { content: buildPrompt(req.title), pageContext },
      signal: controller.signal,
      embedToken,
      handlers: {
        onDelta: text => {
          content += text;
        },
        onError: err => {
          streamError = { code: err.code, message: err.message };
        }
      }
    });
  } catch (e) {
    if (timedOut) {
      const error = new Error('模型生成超时，请稍后重试。') as PageAdviceError;
      error.code = 'AUDIT_AI_TIMEOUT';
      throw error;
    }
    const raw = errText(e);
    const error = new Error(raw) as PageAdviceError;
    if (/未配置|模型|provider|MODEL/i.test(raw)) error.modelUnconfigured = true;
    throw error;
  } finally {
    clearTimeout(timer);
  }

  const streamErr = streamError as { code?: string; message?: string } | null;
  if (streamErr) {
    const code = streamErr.code || '';
    const message = streamErr.message || '模型调用失败';
    const error = new Error(message) as PageAdviceError;
    error.code = code;
    error.modelUnconfigured = code.startsWith('AI_MODEL') || /未配置|未接入|provider|MODEL/i.test(message);
    throw error;
  }
  if (!content.trim()) {
    const error = new Error('模型未返回有效解读，请重试。') as PageAdviceError;
    error.code = 'AUDIT_AI_EMPTY';
    throw error;
  }
  return parseAdviceJson(content, req.title, req.fallbackBasis || []);
}
