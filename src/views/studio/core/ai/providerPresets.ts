/**
 * AI 供应商快速配置预设（OpenAI 兼容协议）。
 * 开发日期：2026-09-24
 * 作者：chenweihua
 */

import type { AiProviderType } from './types';

export interface AiProviderPreset {
  id: string;
  name: string;
  providerType: AiProviderType;
  baseUrl: string;
  model: string;
  /** 额度/费用说明，仅展示 */
  quotaHint: string;
}

/** 国内常用 + 可试用/免费起步的预设（需自行申请 API Key） */
export const AI_PROVIDER_PRESETS: AiProviderPreset[] = [
  {
    id: 'deepseek',
    name: 'DeepSeek',
    providerType: 'OPENAI_COMPATIBLE',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-chat',
    quotaHint: '新用户常有试用额度，按量计费'
  },
  {
    id: 'qwen',
    name: '通义千问',
    providerType: 'OPENAI_COMPATIBLE',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-turbo',
    quotaHint: '阿里云 DashScope，新用户有免费额度'
  },
  {
    id: 'glm',
    name: '智谱 GLM',
    providerType: 'OPENAI_COMPATIBLE',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4-flash',
    quotaHint: 'Flash 系列常有免费/低价档'
  },
  {
    id: 'moonshot',
    name: 'Moonshot Kimi',
    providerType: 'OPENAI_COMPATIBLE',
    baseUrl: 'https://api.moonshot.cn/v1',
    model: 'moonshot-v1-8k',
    quotaHint: '注册后赠送一定试用额度'
  },
  {
    id: 'siliconflow',
    name: 'SiliconFlow',
    providerType: 'OPENAI_COMPATIBLE',
    baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'deepseek-ai/DeepSeek-V2.5',
    quotaHint: '聚合多家开源模型，部分模型免费'
  },
  {
    id: 'ollama',
    name: 'Ollama 本地',
    providerType: 'OPENAI_COMPATIBLE',
    baseUrl: 'http://localhost:11434/v1',
    model: 'qwen2.5:7b',
    quotaHint: '完全本地免费，需先安装 Ollama'
  }
];
