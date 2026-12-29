/**
 * 页面助手统一注册表（20261230-chenweihua）。
 *
 * 规范：
 * - 每个业务模块页面在智能体管理 /ai/agent 中对应一个页面助手，编码固定为 `page-{moduleId}`；
 * - 页面助手由模块配置（moduleRegistry）派生：模块名称生成助手名称，模块意图生成快捷指令、页面特定能力与工具；
 * - 每个智能助手的内置 AI 能力统一由「通用能力 + 页面特定能力」组成，页面特定能力来自模块已登记意图；
 * - 智能体管理页按本表自动注册缺失的页面助手，发布后侧栏优先使用其线上配置；
 * - 未命中模块配置的页面回退通用页面助手（编码 page-global），仍可正常对话与使用页面动作。
 */
import type { ModuleAiNativeConfig } from './moduleEntry';
import { MODULE_AI_NATIVE_CONFIGS, findModuleConfigByRoute } from './moduleRegistry';

/** 页面助手在智能体管理中的统一分类，便于筛选与区分普通业务智能体 */
export const PAGE_ASSISTANT_CATEGORY = '页面助手';

/** 页面助手编码前缀，避免与手工创建的智能体编码冲突 */
export const PAGE_ASSISTANT_CODE_PREFIX = 'page-';

/** 未命中模块配置时的通用页面助手编码 */
export const GENERIC_PAGE_ASSISTANT_CODE = 'page-global';

/** 智能助手内置能力项：编码、名称与适用场景说明 */
export interface AssistantCapability {
  /** 能力编码：通用能力固定为 general.*，页面能力取模块意图 Action 编码 */
  code: string;
  /** 能力名称：列表、标签与提示词中展示 */
  name: string;
  /** 能力说明：定义能力边界，写入系统提示词并作为悬停提示 */
  description: string;
}

/**
 * 所有智能助手固定内置的通用能力（20261230-chenweihua）。
 * 不依赖具体页面，任意智能体均具备；页面助手再叠加页面特定能力形成完整能力清单。
 */
export const GENERIC_AI_CAPABILITIES: readonly AssistantCapability[] = [
  {
    code: 'general.qa',
    name: '业务问答',
    description: '理解用户问题，结合已绑定知识库与当前页面上下文给出准确回答'
  },
  {
    code: 'general.guide',
    name: '页面指引',
    description: '说明当前页面的功能入口、办理步骤、字段含义与注意事项'
  },
  {
    code: 'general.summary',
    name: '数据摘要',
    description: '汇总当前页面列表、详情或输入内容，提炼关键信息与待办'
  },
  {
    code: 'general.draft',
    name: '文本起草',
    description: '按场景起草、润色、改写与格式化通知、说明、总结等文本'
  },
  {
    code: 'general.action',
    name: '受控动作',
    description: '在权限校验与人工确认前提下，协助执行当前页面已登记的读写动作'
  },
  {
    code: 'general.flow',
    name: '流程执行',
    description: '调用绑定的工作流编排或自动化任务，完成多步骤业务处理'
  }
];

/** 生成通用能力提示词片段：所有智能助手固定内置（新建普通智能体时也默认带入） */
export function buildGenericCapabilitiesPrompt(): string {
  return [
    '【通用能力】（所有智能助手固定内置）',
    ...GENERIC_AI_CAPABILITIES.map(cap => `- ${cap.name}：${cap.description}`)
  ].join('\n');
}

/** 页面助手定义：字段与智能体管理表单字段一一对应，方便同步注册与维护 */
export interface PageAssistantDefinition {
  /** 智能体编码：受管理、可被侧栏按页面精确匹配 */
  code: string;
  /** 所属模块 ID；通用页面助手为空字符串 */
  moduleId: string;
  /** 助手展示名称：业务名称 + 助手 */
  name: string;
  /** 业务名称（模块标题） */
  title: string;
  /** 分类：固定页面助手 */
  category: string;
  /** 能力说明：一句话说明助手能做什么 */
  description: string;
  /** 开场欢迎语：侧栏空会话时展示 */
  welcome: string;
  /** 快捷指令：来自模块意图标签，发布后在侧栏空会话区展示为可点击指令 */
  suggestions: string[];
  /** 关联能力与工具编码：来自模块意图调用的 Action 编码，由后端能力表校验 */
  toolCodes: string[];
  /** 内置通用能力：所有智能助手固定共享 */
  genericCapabilities: AssistantCapability[];
  /** 页面特定能力：来自当前模块已登记意图，贴近页面业务场景 */
  pageCapabilities: AssistantCapability[];
  /** 系统提示词：约束只读摘要投影与 L2 写操作确认边界，并写入内置能力清单 */
  systemPrompt: string;
}

/** 生成页面助手编码：统一 page-{moduleId}，保证同模块页面切换时命中同一助手 */
export function buildPageAssistantCode(moduleId: string): string {
  return `${PAGE_ASSISTANT_CODE_PREFIX}${moduleId}`;
}

/** 生成页面助手名称：业务名称 + 助手，避免出现重复的「助手助手」 */
export function buildPageAssistantName(title: string): string {
  const name = title.trim() || '当前页面';
  return name.endsWith('助手') ? name : `${name}助手`;
}

/** 从模块意图派生页面特定能力：按 Action + 名称去重，保留业务语义说明 */
function buildPageCapabilities(intents: ModuleAiNativeConfig['intents']): AssistantCapability[] {
  const capabilities: AssistantCapability[] = [];
  const seen = new Set<string>();
  for (const intent of intents || []) {
    const capabilityCode = (intent.action || intent.id || '').trim();
    const capabilityName = (intent.label || intent.utterance || '').trim();
    if (capabilityCode && capabilityName) {
      const key = `${capabilityCode}|${capabilityName}`;
      if (!seen.has(key)) {
        seen.add(key);
        capabilities.push({
          code: capabilityCode,
          name: capabilityName,
          description: (intent.description || intent.utterance || capabilityName).trim()
        });
      }
    }
  }
  // 未命中模块意图的通用页面助手仍内置一项当前页面场景能力，保证能力结构完整
  if (!capabilities.length) {
    capabilities.push({
      code: 'page.context',
      name: '当前页面上下文协助',
      description: '结合当前路由页面上下文回答页面问题，并协助执行已登记的页面动作'
    });
  }
  return capabilities;
}

/** 从模块配置构建页面助手定义；传入 null 时生成通用页面助手定义 */
export function buildPageAssistantDefinition(config: ModuleAiNativeConfig | null): PageAssistantDefinition {
  const title = config?.title?.trim() || '当前页面';
  const moduleId = config?.moduleId || '';
  const name = buildPageAssistantName(title);
  const code = moduleId ? buildPageAssistantCode(moduleId) : GENERIC_PAGE_ASSISTANT_CODE;
  const intents = config?.intents || [];
  // 快捷指令最多取 6 条，与智能体管理表单「推荐问题最多 6 条」的口径保持一致
  const suggestions = intents
    .slice(0, 6)
    .map(intent => intent.label)
    .filter(Boolean);
  // 工具编码去重：同一 Action 可能被多个意图引用，智能体工具列表只保留一次
  const toolCodes = Array.from(new Set(intents.map(intent => intent.action).filter(Boolean)));
  const pageCapabilities = buildPageCapabilities(intents);
  const description = config
    ? `${title}页面的原生 AI 助手，内置通用 AI 能力与 ${pageCapabilities.length} 项页面特定能力，提供快捷指令、查询投影与受控写操作入口。`
    : '通用页面 AI 助手，内置通用 AI 能力与当前页面上下文协助能力。';
  const welcome = config
    ? `你好，我是${name}，可以帮你使用${title}页面的快捷指令与工具。`
    : `你好，我是${name}，可以回答问题并协助操作当前页面。`;
  const systemPrompt = [
    `你是“${name}”，只服务于${title}页面的业务用户。`,
    '回答与操作建议必须基于当前页面上下文和已登记能力，不编造数据、不跳过权限。',
    '只读操作可直接投影摘要；写操作必须提示人工确认并经 Action Gateway 幂等闸门执行。',
    '无法完成或高风险复杂操作时，明确引导用户回到经典页面办理。',
    buildGenericCapabilitiesPrompt(),
    '【页面特定能力】（当前页面业务场景）',
    ...pageCapabilities.map(cap => `- ${cap.name}：${cap.description}`)
  ].join('\n');
  return {
    code,
    moduleId,
    name,
    title,
    category: PAGE_ASSISTANT_CATEGORY,
    description,
    welcome,
    suggestions,
    toolCodes,
    genericCapabilities: [...GENERIC_AI_CAPABILITIES],
    pageCapabilities,
    systemPrompt
  };
}

/** 列出全部已登记业务模块的页面助手定义，供 /ai/agent 同步注册与维护 */
export function listPageAssistantDefinitions(): PageAssistantDefinition[] {
  return MODULE_AI_NATIVE_CONFIGS.map(config => buildPageAssistantDefinition(config));
}

/** 按当前路由解析页面助手定义：命中模块取其定义，否则返回通用页面助手定义 */
export function findPageAssistantDefinitionByRoute(path: string): PageAssistantDefinition {
  return buildPageAssistantDefinition(findModuleConfigByRoute(path));
}

/** 按智能体编码查找页面助手定义；手工创建的普通智能体返回 null */
export function getPageAssistantDefinitionByCode(code: string): PageAssistantDefinition | null {
  const target = code.trim();
  if (!target) return null;
  return listPageAssistantDefinitions().find(def => def.code === target) || null;
}
