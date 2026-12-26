/**
 * 常用大模型厂商预置模板。20261225：Base URL 与模型标识仅为快速接入示例，均可在配置弹窗中修改。
 * 所有厂商统一走 OpenAI 兼容协议（后端仅支持 OPENAI_COMPATIBLE）。
 */
export interface PresetModel {
  modelKey: string;
  displayName: string;
  modelType?: "CHAT" | "EMBEDDING" | "RERANK" | "VISION";
  contextLength: number;
  maxOutput: number;
}

export interface ProviderPreset {
  code: string;
  name: string;
  short: string;
  color: string;
  region: "国内" | "国际" | "聚合与本地";
  description: string;
  baseUrl: string;
  keyHint: string;
  note?: string;
  local?: boolean;
  models: PresetModel[];
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    code: "dashscope",
    name: "阿里云百炼 · 通义千问",
    short: "通",
    color: "#615ced",
    region: "国内",
    description: "阿里云百炼平台，支持通义千问全系文本与多模态模型。",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    keyHint:
      "在百炼控制台创建 API Key（通常以 sk- 开头）；专属 workspace 可替换为专属 Base URL。",
    models: [
      {
        modelKey: "qwen-plus",
        displayName: "通义千问 Plus",
        contextLength: 131072,
        maxOutput: 8192,
      },
      {
        modelKey: "qwen-max",
        displayName: "通义千问 Max",
        contextLength: 32768,
        maxOutput: 8192,
      },
      {
        modelKey: "qwen-turbo",
        displayName: "通义千问 Turbo",
        contextLength: 1000000,
        maxOutput: 8192,
      },
    ],
  },
  {
    code: "deepseek",
    name: "DeepSeek 官方",
    short: "深",
    color: "#2f6fed",
    region: "国内",
    description: "深度求索官方开放平台，提供对话与深度推理模型。",
    baseUrl: "https://api.deepseek.com/v1",
    keyHint: "在 DeepSeek 开放平台创建 API Key。",
    models: [
      {
        modelKey: "deepseek-chat",
        displayName: "DeepSeek Chat",
        contextLength: 131072,
        maxOutput: 8192,
      },
      {
        modelKey: "deepseek-reasoner",
        displayName: "DeepSeek Reasoner",
        contextLength: 131072,
        maxOutput: 65536,
      },
    ],
  },
  {
    code: "volcengine",
    name: "火山方舟 · 豆包",
    short: "火",
    color: "#2b6df2",
    region: "国内",
    description: "火山引擎方舟大模型平台，支持豆包 Seed 系列模型与推理接入点。",
    baseUrl: "https://ark.cn-beijing.volces.com/api/v3",
    keyHint: "在火山方舟控制台创建 API Key。",
    note: "模型标识可填写模型名称，也可填写推理接入点 ID（ep- 开头）。",
    models: [
      {
        modelKey: "doubao-seed-2-2-turbo-261215",
        displayName: "豆包 Seed 2.2 Turbo",
        contextLength: 262144,
        maxOutput: 16384,
      },
      {
        modelKey: "doubao-seed-2-1-pro-260915",
        displayName: "豆包 Seed 2.1 Pro",
        contextLength: 262144,
        maxOutput: 32768,
      },
    ],
  },
  {
    code: "zhipu",
    name: "智谱 AI · GLM",
    short: "智",
    color: "#3056d3",
    region: "国内",
    description: "智谱开放平台，支持 GLM 系列对话与推理模型。",
    baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    keyHint: "在智谱开放平台创建 API Key。",
    models: [
      {
        modelKey: "glm-4.6",
        displayName: "GLM-4.6",
        contextLength: 204800,
        maxOutput: 16384,
      },
      {
        modelKey: "glm-4-flash",
        displayName: "GLM-4 Flash",
        contextLength: 131072,
        maxOutput: 8192,
      },
    ],
  },
  {
    code: "moonshot",
    name: "月之暗面 · Kimi",
    short: "K",
    color: "#1f2937",
    region: "国内",
    description: "Moonshot AI 开放平台，支持 Kimi 长上下文模型。",
    baseUrl: "https://api.moonshot.cn/v1",
    keyHint: "在 Kimi 开放平台创建 API Key。",
    models: [
      {
        modelKey: "kimi-latest",
        displayName: "Kimi Latest",
        contextLength: 262144,
        maxOutput: 16384,
      },
      {
        modelKey: "moonshot-v1-32k",
        displayName: "Moonshot 32K",
        contextLength: 32768,
        maxOutput: 8192,
      },
    ],
  },
  {
    code: "hunyuan",
    name: "腾讯混元",
    short: "混",
    color: "#00a3ff",
    region: "国内",
    description: "腾讯混元大模型 OpenAI 兼容接口。",
    baseUrl: "https://api.hunyuan.cloud.tencent.com/v1",
    keyHint: "在腾讯云控制台创建混元 API Key。",
    note: "若使用腾讯云 TokenHub 新平台，请将接口地址改为对应的 OpenAI 兼容地址。",
    models: [
      {
        modelKey: "hy4-flash",
        displayName: "混元 Hy4 Flash",
        contextLength: 131072,
        maxOutput: 8192,
      },
      {
        modelKey: "hy4",
        displayName: "混元 Hy4",
        contextLength: 131072,
        maxOutput: 16384,
      },
    ],
  },
  {
    code: "qianfan",
    name: "百度千帆 · 文心",
    short: "千",
    color: "#2932e1",
    region: "国内",
    description: "百度智能云千帆 ModelBuilder，OpenAI 兼容 v2 接口。",
    baseUrl: "https://qianfan.baidubce.com/v2",
    keyHint: "在百度智能云千帆控制台创建 API Key（Bearer 鉴权）。",
    models: [
      {
        modelKey: "ernie-4.5-turbo-128k",
        displayName: "文心 ERNIE 4.5 Turbo",
        contextLength: 131072,
        maxOutput: 8192,
      },
      {
        modelKey: "ernie-speed-128k",
        displayName: "文心 ERNIE Speed",
        contextLength: 131072,
        maxOutput: 4096,
      },
    ],
  },
  {
    code: "minimax",
    name: "MiniMax",
    short: "迷",
    color: "#ff5a3c",
    region: "国内",
    description: "MiniMax 开放平台，支持文本与推理模型。",
    baseUrl: "https://api.minimaxi.com/v1",
    keyHint: "在 MiniMax 开放平台创建 API Key。",
    models: [
      {
        modelKey: "MiniMax-M2",
        displayName: "MiniMax M2",
        contextLength: 131072,
        maxOutput: 8192,
      },
      {
        modelKey: "MiniMax-Text-01",
        displayName: "MiniMax Text 01",
        contextLength: 131072,
        maxOutput: 8192,
      },
    ],
  },
  {
    code: "spark",
    name: "讯飞星火",
    short: "星",
    color: "#1e6fff",
    region: "国内",
    description: "讯飞星火开放平台，OpenAI 兼容接口。",
    baseUrl: "https://spark-api-open.xf-yun.com/v1",
    keyHint:
      "使用星火控制台创建的 APIKey:APISecret 或服务凭证，具体以控制台说明为准。",
    models: [
      {
        modelKey: "generalv3.5",
        displayName: "星火 3.5",
        contextLength: 8192,
        maxOutput: 4096,
      },
      {
        modelKey: "4.0Ultra",
        displayName: "星火 4.0 Ultra",
        contextLength: 8192,
        maxOutput: 4096,
      },
    ],
  },
  {
    code: "baichuan",
    name: "百川智能",
    short: "百",
    color: "#f97316",
    region: "国内",
    description: "百川智能开放平台，支持 Baichuan 系列模型。",
    baseUrl: "https://api.baichuan-ai.com/v1",
    keyHint: "在百川智能开放平台创建 API Key。",
    models: [
      {
        modelKey: "Baichuan4-Air",
        displayName: "Baichuan4 Air",
        contextLength: 32768,
        maxOutput: 4096,
      },
      {
        modelKey: "Baichuan4-Turbo",
        displayName: "Baichuan4 Turbo",
        contextLength: 32768,
        maxOutput: 4096,
      },
    ],
  },
  {
    code: "stepfun",
    name: "阶跃星辰",
    short: "阶",
    color: "#4f46e5",
    region: "国内",
    description: "阶跃星辰开放平台，支持 Step 系列模型。",
    baseUrl: "https://api.stepfun.com/v1",
    keyHint: "在阶跃星辰开放平台创建 API Key。",
    models: [
      {
        modelKey: "step-2-16k",
        displayName: "Step 2 16K",
        contextLength: 16384,
        maxOutput: 4096,
      },
      {
        modelKey: "step-1-8k",
        displayName: "Step 1 8K",
        contextLength: 8192,
        maxOutput: 4096,
      },
    ],
  },
  {
    code: "siliconflow",
    name: "硅基流动 SiliconFlow",
    short: "硅",
    color: "#7c3aed",
    region: "聚合与本地",
    description: "一站式模型托管平台，聚合 DeepSeek、Qwen 等开源模型。",
    baseUrl: "https://api.siliconflow.cn/v1",
    keyHint: "在硅基流动控制台创建 API Key。",
    models: [
      {
        modelKey: "deepseek-ai/DeepSeek-V3",
        displayName: "DeepSeek V3",
        contextLength: 65536,
        maxOutput: 8192,
      },
      {
        modelKey: "Qwen/Qwen2.5-72B-Instruct",
        displayName: "Qwen2.5 72B",
        contextLength: 32768,
        maxOutput: 8192,
      },
    ],
  },
  {
    code: "openai",
    name: "OpenAI",
    short: "O",
    color: "#10a37f",
    region: "国际",
    description: "OpenAI 官方 API，支持 GPT 系列对话模型。",
    baseUrl: "https://api.openai.com/v1",
    keyHint: "在 OpenAI Platform 创建 API Key（sk- 开头）。",
    note: "国内网络需要可访问 OpenAI 的网络出口或使用中转网关。",
    models: [
      {
        modelKey: "gpt-4.1",
        displayName: "GPT-4.1",
        contextLength: 1048576,
        maxOutput: 32768,
      },
      {
        modelKey: "gpt-4.1-mini",
        displayName: "GPT-4.1 mini",
        contextLength: 1048576,
        maxOutput: 32768,
      },
    ],
  },
  {
    code: "anthropic",
    name: "Anthropic Claude",
    short: "C",
    color: "#d97757",
    region: "国际",
    description: "Anthropic Claude API，通过官方 OpenAI SDK 兼容层调用。",
    baseUrl: "https://api.anthropic.com/v1",
    keyHint: "在 Claude Console 创建 Developer API Key。",
    note: "Claude 官方提供 OpenAI SDK 兼容接口，便于统一通过 OpenAI 兼容协议接入。",
    models: [
      {
        modelKey: "claude-opus-4-6",
        displayName: "Claude Opus 4.6",
        contextLength: 200000,
        maxOutput: 32000,
      },
      {
        modelKey: "claude-sonnet-4-5",
        displayName: "Claude Sonnet 4.5",
        contextLength: 200000,
        maxOutput: 32000,
      },
    ],
  },
  {
    code: "google",
    name: "Google Gemini",
    short: "G",
    color: "#4285f4",
    region: "国际",
    description: "Google AI Studio / Gemini API 的 OpenAI 兼容接口。",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/",
    keyHint: "在 Google AI Studio 创建 Gemini API Key。",
    models: [
      {
        modelKey: "gemini-2.5-pro",
        displayName: "Gemini 2.5 Pro",
        contextLength: 1048576,
        maxOutput: 65536,
      },
      {
        modelKey: "gemini-2.5-flash",
        displayName: "Gemini 2.5 Flash",
        contextLength: 1048576,
        maxOutput: 65536,
      },
    ],
  },
  {
    code: "xai",
    name: "xAI Grok",
    short: "X",
    color: "#111827",
    region: "国际",
    description: "xAI 官方 API，支持 Grok 系列模型。",
    baseUrl: "https://api.x.ai/v1",
    keyHint: "在 xAI Console 创建 API Key。",
    models: [
      {
        modelKey: "grok-4",
        displayName: "Grok 4",
        contextLength: 256000,
        maxOutput: 16384,
      },
      {
        modelKey: "grok-3-mini",
        displayName: "Grok 3 mini",
        contextLength: 131072,
        maxOutput: 8192,
      },
    ],
  },
  {
    code: "mistral",
    name: "Mistral AI",
    short: "M",
    color: "#ff7000",
    region: "国际",
    description: "Mistral AI 官方 API，支持 Mistral 系列模型。",
    baseUrl: "https://api.mistral.ai/v1",
    keyHint: "在 Mistral Console 创建 API Key。",
    models: [
      {
        modelKey: "mistral-large-latest",
        displayName: "Mistral Large",
        contextLength: 131072,
        maxOutput: 8192,
      },
      {
        modelKey: "mistral-small-latest",
        displayName: "Mistral Small",
        contextLength: 131072,
        maxOutput: 8192,
      },
    ],
  },
  {
    code: "groq",
    name: "Groq",
    short: "极",
    color: "#f55036",
    region: "国际",
    description: "Groq 高性能推理云，OpenAI 兼容接口。",
    baseUrl: "https://api.groq.com/openai/v1",
    keyHint: "在 Groq Console 创建 API Key。",
    models: [
      {
        modelKey: "llama-3.3-70b-versatile",
        displayName: "Llama 3.3 70B",
        contextLength: 128000,
        maxOutput: 32768,
      },
      {
        modelKey: "llama-3.1-8b-instant",
        displayName: "Llama 3.1 8B",
        contextLength: 131072,
        maxOutput: 8192,
      },
    ],
  },
  {
    code: "openrouter",
    name: "OpenRouter",
    short: "OR",
    color: "#6467f2",
    region: "聚合与本地",
    description: "聚合全球主流模型 API，一个密钥调用多家模型。",
    baseUrl: "https://openrouter.ai/api/v1",
    keyHint: "在 OpenRouter 创建 API Key。",
    models: [
      {
        modelKey: "openai/gpt-4.1",
        displayName: "OpenAI GPT-4.1",
        contextLength: 1048576,
        maxOutput: 32768,
      },
      {
        modelKey: "anthropic/claude-sonnet-4.5",
        displayName: "Anthropic Claude Sonnet 4.5",
        contextLength: 200000,
        maxOutput: 32000,
      },
    ],
  },
  {
    code: "ollama",
    name: "Ollama 本地模型",
    short: "本",
    color: "#475569",
    region: "聚合与本地",
    description: "本地或内网 Ollama 服务，无需公网 API Key。",
    baseUrl: "http://localhost:11434/v1",
    keyHint:
      "本地 Ollama 无需真实密钥，可填写 ollama；如已开启鉴权请填写对应 Token。",
    local: true,
    models: [
      {
        modelKey: "qwen2.5:14b",
        displayName: "Qwen2.5 14B",
        contextLength: 32768,
        maxOutput: 8192,
      },
      {
        modelKey: "llama3.1:8b",
        displayName: "Llama 3.1 8B",
        contextLength: 131072,
        maxOutput: 8192,
      },
    ],
  },
];

export const REGION_OPTIONS = [
  { label: "全部区域", value: "ALL" },
  { label: "国内模型", value: "国内" },
  { label: "国际模型", value: "国际" },
  { label: "聚合与本地", value: "聚合与本地" },
  { label: "自定义接入", value: "自定义" },
];

export function findPreset(
  code: string | null | undefined,
): ProviderPreset | undefined {
  if (!code) return undefined;
  return PROVIDER_PRESETS.find(
    (item) => item.code.toLowerCase() === code.toLowerCase(),
  );
}
