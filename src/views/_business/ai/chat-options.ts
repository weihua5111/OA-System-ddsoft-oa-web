/**
 * 20261229-chenweihua：AI 智能助手对话扩展选项（由原 /workai 智能对话去重整合而来）
 * 仅保留技能标签与常用模板静态配置；会话列表/助理/自动化/模板管理统一使用 /ai 现有能力。
 */

/** 技能快捷标签：随对话请求把 skillLabel 传给后端，由其拼进系统提示词 */
export interface AiChatSkillOption {
  key: string;
  label: string;
}

/** 常用模板：点击后把 prompt 带入聊天输入框，用户可继续编辑再发送 */
export interface AiChatTemplateOption {
  key: string;
  name: string;
  desc: string;
  prompt: string;
}

/** 可选模型（由 /workai/models 转换而来；不选时走智能体自身绑定的默认模型） */
export interface AiChatModelOption {
  key: string;
  label: string;
  providerKey: string;
  modelKey: string;
}

export const AI_CHAT_SKILLS: AiChatSkillOption[] = [
  { key: 'doc', label: '文档处理' },
  { key: 'approval', label: '审批智能化' },
  { key: 'data', label: '数据分析和可视化' },
  { key: 'report', label: '工作总结与汇报' }
];

export const AI_CHAT_TEMPLATES: AiChatTemplateOption[] = [
  {
    key: 'smart-approval',
    name: '智能审批',
    desc: '自动审核单据、识别风险并给出审批建议',
    prompt: '请帮我草拟一份智能审批方案：先说明审批对象与口径，再列出风险点与审批建议，最后输出可执行的审批结论。'
  },
  {
    key: 'daily-report',
    name: '日报生成',
    desc: '根据今日事项自动汇总工作日报',
    prompt: '请把下面的工作内容整理成一份简洁的日报：涵盖今日完成、进行中、明日计划三个板块。'
  },
  {
    key: 'weekly-summary',
    name: '周报汇总',
    desc: '汇总本周节奏，生成结构化周报',
    prompt: '请将本周工作整理为周报，包含本周进展、关键成果、风险与下周计划，用要点式输出。'
  },
  {
    key: 'meeting-minutes',
    name: '会议纪要',
    desc: '快速形成议题、结论与待办清单',
    prompt: '请把这段会议讨论整理成纪要：包含议题、结论、未决事项与每位成员的责任分工。'
  },
  {
    key: 'code-review',
    name: '代码审查',
    desc: '按规范审查代码并给出优化建议',
    prompt: '请对我提供的代码进行审查：从可读性、性能、健壮性与规范四方面给出问题与修改建议。'
  },
  {
    key: 'data-analysis',
    name: '数据分析',
    desc: '解读数据并给出可落地的结论',
    prompt: '请基于我提供的数据做分析：先说明数据口径，再给出趋势、异常点与可执行的结论建议。'
  },
  {
    key: 'email-draft',
    name: '邮件撰写',
    desc: '按场景起草专业得体的邮件',
    prompt: '请帮我撰写一封邮件，语气专业得体，主题清晰，正文包含背景、核心诉求与下一步安排。'
  },
  {
    key: 'copy-polish',
    name: '文案润色',
    desc: '改写优化文案，使其更通顺有感染力',
    prompt: '请对这段文案进行润色：保持原意，使表达更通顺、简洁且更有感染力，并给出两种风格版本。'
  }
];
