/**
 * WorkAi Mock 数据
 */
import type {
  ConnectorItem,
  ExpertItem,
  ModeTab,
  PlusMenuItem,
  SidebarNavItem,
  SkillItem,
  SkillTag,
  TemplateItem
} from './types';

/** 侧边栏导航菜单（20260819-已移除"项目"、"专家·技能·连接器"两个入口） */
export const SIDEBAR_NAV_ITEMS: SidebarNavItem[] = [
  // 20260819-"新建任务"更名"新建会话"，点击回到会话/欢迎页
  { key: 'session', label: '新建会话', icon: 'ion:add-circle-outline' },
  { key: 'assistant', label: '助理', icon: 'ion:chatbox-ellipses-outline' },
  { key: 'automation', label: '自动化', icon: 'ion:flash-outline' },
  { key: 'more', label: '常用模板', icon: 'ion:apps-outline', extra: '资料库·灵感' }
];

/** 模式标签（第一个"智能对话"是聊天视图，第二个"智能任务"是表单视图） */
export const MODE_TABS: ModeTab[] = [
  { key: 'chat', label: '智能对话', icon: 'ion:chatbubble-ellipses-outline' },
  { key: 'smart-task', label: '智能任务', icon: 'ion:sparkles-outline' }
];

/** 技能快捷标签（聊天视图下显示）— 仅保留 4 项：文档处理 / 审批智能化 / 数据分析和可视化 / 工作总结与汇报 */
export const SKILL_TAGS: SkillTag[] = [
  { key: 'doc', label: '文档处理', icon: 'ion:document-text-outline' },
  { key: 'approval', label: '审批智能化', icon: 'ion:checkbox-outline' },
  { key: 'data', label: '数据分析和可视化', icon: 'ion:analytics-outline' },
  { key: 'report', label: '工作总结与汇报', icon: 'ion:newspaper-outline' }
];

/** +号菜单 */
export const PLUS_MENU_ITEMS: PlusMenuItem[] = [
  { key: 'file', label: '添加文件', icon: 'ion:attach-outline', hasChildren: true },
  { key: 'mode', label: '模式', icon: 'ion:sparkles-outline', hasChildren: true },
  { key: 'expert', label: '专家', icon: 'ion:people-outline', hasChildren: true },
  { key: 'skill', label: '技能', icon: 'ion:flash-outline', hasChildren: true },
  { key: 'connector', label: '连接器', icon: 'ion:link-outline', hasChildren: true }
];

/** 专家列表 */
export const EXPERT_LIST: ExpertItem[] = [
  { key: 'devops', name: 'DevOps自动化工程师', color: '#3B82F6' },
  { key: 'code-review', name: '代码审查专家', color: '#10B981' },
  { key: 'senior-dev', name: '高级开发工程师', color: '#6366F1' },
  { key: 'workspace-builder', name: '工作台搭建师', color: '#F59E0B' },
  { key: 'tencent-cloud', name: '腾讯轻量云专家', color: '#06B6D4' }
];

/** 技能列表 */
export const SKILL_LIST: SkillItem[] = [
  {
    key: 'ardot-design-core',
    name: 'ardot-design-core',
    description: 'Foundational workflow and hard rules sh...',
    color: '#A3E635'
  },
  {
    key: 'ardot-design-router',
    name: 'ardot-design-router',
    description: 'Dispatcher for WorkAi Ardot design...',
    color: '#A3E635'
  },
  {
    key: 'ardot-design-to-code',
    name: 'ardot-design-to-code',
    description: 'Use this skill for Ardot canvas tasks that c...',
    color: '#A78BFA'
  },
  {
    key: 'ardot-poster',
    name: 'ardot-poster',
    description: 'Use this skill for Ardot canvas design task...',
    color: '#86EFAC'
  },
  {
    key: 'ardot-slides',
    name: 'ardot-slides',
    description: 'Use this skill for Ardot canvas design task...',
    color: '#93C5FD'
  }
];

/** 连接器列表 */
export const CONNECTOR_LIST: ConnectorItem[] = [
  { key: 'qq-mail', name: 'QQ邮箱', icon: '📧', connected: false },
  { key: 'tencent-doc', name: '腾讯文档', icon: '📘', connected: false },
  { key: 'tencent-meeting', name: '腾讯会议', icon: '🎥', connected: false },
  { key: 'wecom', name: '企业微信', icon: '💼', connected: false },
  { key: 'feishu', name: '飞书', icon: '🐦', connected: false },
  { key: 'dingtalk', name: '钉钉', icon: '📌', connected: false },
  { key: 'tongdaxin', name: '通达信', icon: '📈', connected: false },
  { key: 'tencent-stock', name: '腾讯自选股', icon: '💹', connected: false }
];

// ========== 常用模板（"常用模板"导航页，点击一键带入输入框） ==========

/** 常用模板列表：name 展示名、prompt 为点击后预填到聊天输入框的提示词 */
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
