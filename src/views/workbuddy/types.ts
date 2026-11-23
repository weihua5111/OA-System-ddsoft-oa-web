/**
 * WorkAi 平台类型定义
 */

/** 侧边栏导航菜单项 */
export interface SidebarNavItem {
  /** 唯一标识 */
  key: string;
  /** 显示文本 */
  label: string;
  /** 图标（使用 @vicons/ionicons5 或 iconify 名称） */
  icon: string;
  /** 是否高亮 */
  active?: boolean;
  /** 右侧附加文本（如"资料库 灵感"） */
  extra?: string;
}

/** 任务列表项 */
export interface TaskItem {
  /** 任务ID */
  id: string;
  /** 任务标题 */
  title: string;
  /** 时间描述（如"9天前"） */
  time?: string;
}

/** 会话列表项（侧边栏"会话"分组，点击发送自动生成，右键可置顶/删除） */
export interface SessionItem {
  /** 会话ID */
  id: string;
  /** 会话标题（由首句消息自动总结生成） */
  title: string;
  /** 相对时间描述（如"刚刚"、"9天前"） */
  time?: string;
  /** 是否置顶 */
  pinned?: boolean;
}

/** 模式标签（智能任务/助理/其他） */
export interface ModeTab {
  key: string;
  label: string;
  icon: string;
}

/** 对话消息（智能体对话页） */
export interface ChatMessage {
  /** 唯一标识 */
  id: string;
  /** 消息角色：user 用户 / assistant 智能体 */
  role: 'user' | 'assistant';
  /** 消息内容 */
  content: string;
  /** 发送/回复时间（HH:mm） */
  time: string;
  /** 助理消息的用量文本（如「101 tokens」），仅在真实接口回传 usage 时出现 */
  usage?: string;
}

/** 技能快捷标签 */
export interface SkillTag {
  key: string;
  label: string;
  icon: string;
}

/** 专家项 */
export interface ExpertItem {
  key: string;
  name: string;
  avatar?: string;
  color?: string;
}

/** 技能项 */
export interface SkillItem {
  key: string;
  name: string;
  description: string;
  color?: string;
}

/** 连接器项（+号菜单用） */
export interface ConnectorItem {
  key: string;
  name: string;
  icon: string;
  /** 是否已连接 */
  connected?: boolean;
}

/** 智能任务表单用的连接器 */
export interface TaskConnector {
  key: string;
  name: string;
  icon: string;
}

/** 模型项（模型选择弹窗） */
export interface ModelItem {
  key: string;
  label: string;
  icon: string;
  desc?: string;
  price?: string;
  /** 是否不显示价格（价格为空时隐藏） */
  isFree?: boolean;
}

/** 智能任务表单里的技能项（占位，可扩展） */
export interface TaskSkill {
  key: string;
  label: string;
  icon: string;
}

/** +号菜单项 */
export type PlusMenuType = 'file' | 'mode' | 'expert' | 'skill' | 'connector';

export interface PlusMenuItem {
  key: PlusMenuType;
  label: string;
  icon: string;
  /** 是否有子菜单 */
  hasChildren?: boolean;
}

/** 常用模板项（"常用模板"导航页） */
export interface TemplateItem {
  /** 唯一标识 */
  key: string;
  /** 模板名称 */
  name: string;
  /** 图标 */
  icon: string;
  /** 分类 */
  category: string;
  /** 简介 */
  desc: string;
  /** 一键带入输入框的提示词 */
  prompt: string;
}
