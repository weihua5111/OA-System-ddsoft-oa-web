/**
 * 20261229-chenweihua：AI 工作台「智能对话」静态配置
 * 仅保留 Dashboard 对话区使用的技能标签与常用模板；专家/连接器/任务等重复功能统一走 /ai 对应页面。
 */
import type { SkillTag, TemplateItem } from './types';

/** 技能快捷标签（随对话请求带给后端，由后端拼进系统提示词） */
export const SKILL_TAGS: SkillTag[] = [
  { key: 'doc', label: '文档处理', icon: 'ion:document-text-outline' },
  { key: 'approval', label: '审批智能化', icon: 'ion:checkbox-outline' },
  { key: 'data', label: '数据分析和可视化', icon: 'ion:analytics-outline' },
  { key: 'report', label: '工作总结与汇报', icon: 'ion:newspaper-outline' }
];

/** 常用模板列表：prompt 为点击后预填到聊天输入框的提示词 */
export const TEMPLATE_LIST: TemplateItem[] = [
  {
    key: 'smart-approval',
    name: '智能审批',
    icon: 'ion:checkbox-outline',
    category: '办公效率',
    desc: '自动审核单据、识别风险并给出审批建议',
    prompt: '请帮我草拟一份智能审批方案：先说明审批对象与口径，再列出风险点与审批建议，最后输出可执行的审批结论。'
  },
  {
    key: 'daily-report',
    name: '日报生成',
    icon: 'ion:today-outline',
    category: '报告汇报',
    desc: '根据今日事项自动汇总工作日报',
    prompt: '请把下面的工作内容整理成一份简洁的日报：涵盖今日完成、进行中、明日计划三个板块。'
  },
  {
    key: 'weekly-summary',
    name: '周报汇总',
    icon: 'ion:calendar-outline',
    category: '报告汇报',
    desc: '汇总本周节奏，生成结构化周报',
    prompt: '请将本周工作整理为周报，包含本周进展、关键成果、风险与下周计划，用要点式输出。'
  },
  {
    key: 'meeting-minutes',
    name: '会议纪要',
    icon: 'ion:chatbubbles-outline',
    category: '办公效率',
    desc: '快速形成议题、结论与待办清单',
    prompt: '请把这段会议讨论整理成纪要：包含议题、结论、未决事项与每位成员的责任分工。'
  },
  {
    key: 'code-review',
    name: '代码审查',
    icon: 'ion:code-slash-outline',
    category: '开发',
    desc: '按规范审查代码并给出优化建议',
    prompt: '请对我提供的代码进行审查：从可读性、性能、健壮性与规范四方面给出问题与修改建议。'
  },
  {
    key: 'data-analysis',
    name: '数据分析',
    icon: 'ion:analytics-outline',
    category: '数据分析',
    desc: '解读数据并给出可落地的结论',
    prompt: '请基于我提供的数据做分析：先说明数据口径，再给出趋势、异常点与可执行的结论建议。'
  },
  {
    key: 'email-draft',
    name: '邮件撰写',
    icon: 'ion:mail-outline',
    category: '办公效率',
    desc: '按场景起草专业得体的邮件',
    prompt: '请帮我撰写一封邮件，语气专业得体，主题清晰，正文包含背景、核心诉求与下一步安排。'
  },
  {
    key: 'copy-polish',
    name: '文案润色',
    icon: 'ion:create-outline',
    category: '文案创作',
    desc: '改写优化文案，使其更通顺有感染力',
    prompt: '请对这段文案进行润色：保持原意，使表达更通顺、简洁且更有感染力，并给出两种风格版本。'
  }
];
