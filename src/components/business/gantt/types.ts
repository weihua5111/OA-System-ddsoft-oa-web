/**
 * 甘特图组件类型定义
 * @description 统一封装任务、依赖线等数据结构，供各业务模块使用
 */

/** 任务类型 */
export type GanttTaskType = 'task' | 'summary' | 'milestone';

/** 依赖类型 */
export type GanttLinkType = 'finish_to_start' | 'start_to_start' | 'finish_to_finish' | 'start_to_finish';

/** 甘特图任务节点 */
export interface GanttTask {
  /** 唯一 ID */
  id: string | number;
  /** 任务名称 */
  text: string;
  /** 开始时间 */
  start: Date;
  /** 结束时间 */
  end: Date;
  /** 父任务 ID（根任务不填） */
  parent?: string | number | null;
  /** 任务类型：普通任务 / 汇总任务 / 里程碑 */
  type?: GanttTaskType;
  /** 进度 0-100 */
  progress?: number;
  /** 父任务是否展开 */
  open?: boolean;
  /** 任务描述 */
  details?: string;
  /** 自定义扩展数据（负责人、状态、优先级等） */
  data?: Record<string, any>;
  /** 自定义颜色 */
  color?: string;
}

/** 甘特图依赖线 */
export interface GanttLink {
  /** 唯一 ID */
  id: string | number;
  /** 源任务 ID（前一个） */
  source: string | number;
  /** 目标任务 ID（后一个） */
  target: string | number;
  /** 依赖类型 */
  type: GanttLinkType;
}

/** 时间刻度配置 */
export interface GanttScale {
  /** 时间单位 */
  unit: 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year';
  /** 步长 */
  step: number;
  /** 格式化字符串 */
  format: string;
}

/** 表格列配置 */
export interface GanttColumn {
  /** 字段名（对应 task.data 里的 key 或内置字段） */
  id: string;
  /** 列标题 */
  header: string;
  /** 列宽 */
  width?: number;
  /** 编辑器类型 */
  editor?: 'text' | 'datepicker' | 'combo' | 'richselect' | 'none';
}

/** 主题类型 */
export type GanttTheme = 'willow' | 'willow-dark';

/** 组件 Props */
export interface GanttChartProps {
  /** 任务列表 */
  tasks: GanttTask[];
  /** 依赖线列表 */
  links?: GanttLink[];
  /** 时间刻度配置 */
  scales?: GanttScale[];
  /** 左侧表格列配置 */
  columns?: GanttColumn[];
  /** 主题 */
  theme?: GanttTheme;
  /** 组件高度 */
  height?: string | number;
  /** 是否显示工具栏 */
  showToolbar?: boolean;
  /** 是否只读（禁止拖拽编辑） */
  readonly?: boolean;
  /** 加载状态 */
  loading?: boolean;
}

/** 组件事件 */
export interface GanttChartEmits {
  /** 任务更新（拖拽/编辑后） */
  (e: 'task-update', task: GanttTask): void;
  /** 新增任务 */
  (e: 'task-add', task: GanttTask): void;
  /** 删除任务 */
  (e: 'task-delete', task: GanttTask): void;
  /** 依赖线更新 */
  (e: 'link-update', link: GanttLink): void;
  /** 依赖线删除 */
  (e: 'link-delete', link: GanttLink): void;
  /** 点击任务 */
  (e: 'task-click', task: GanttTask): void;
}
