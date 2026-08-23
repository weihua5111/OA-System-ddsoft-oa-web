/**
 * 首页模型定义
 */

/** 任务统计 */
export interface TaskStatistics {
  total: number;
  ongoing: number;
  overtime: number;
  completed: number;
}

/** 任务项 */
export interface TaskItem {
  id: string;
  taskName: string;
  priority: 'high' | 'medium' | 'low';
  status: 'ongoing' | 'completed' | 'cancelled';
  assigneeName?: string;
  assigneeAvatar?: string;
  dueTime?: string;
}

/** 待办统计 */
export interface BacklogStatistics {
  todo: number;
  done: number;
  pendingRead: number;
}

/** 待办项 */
export interface BacklogItem {
  id: string;
  title: string;
  description?: string;
  priority: 'high' | 'medium' | 'low';
  status: 'pending' | 'processing' | 'completed';
  dueTime?: string;
  createdAt: string;
}

/** 快捷应用 */
export interface QuickApp {
  id: string;
  name: string;
  icon: string;
  url: string;
  order: number;
}
