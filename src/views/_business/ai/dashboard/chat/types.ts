/**
 * 20261229-chenweihua：AI 工作台「智能对话」类型定义
 */

/** 会话列表项（标题由首句消息自动总结生成） */
export interface SessionItem {
  id: string;
  title: string;
  /** 相对时间描述 */
  time?: string;
  pinned?: boolean;
}

/** 对话消息 */
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  /** 发送/回复时间（HH:mm） */
  time: string;
  /** 助理消息用量文本 */
  usage?: string;
}

/** 技能快捷标签 */
export interface SkillTag {
  key: string;
  label: string;
  icon: string;
}

/** 常用模板项（点击一键带入输入框） */
export interface TemplateItem {
  key: string;
  name: string;
  icon: string;
  category: string;
  desc: string;
  prompt: string;
}
