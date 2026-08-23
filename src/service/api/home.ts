/**
 * 首页 Dashboard API
 * @description 首页仪表盘数据接口
 */
import { request } from '@/service/request';

/** 项目类型 */
export type ProjectType = 'srjeeping' | 'flowsvc';

/** 仪表盘数据 */
export interface DashboardData {
  userCount: number;
  onlineCount: number;
  taskCount: number;
  noticeCount: number;
  userName?: string;
  userAvatar?: string;
  department?: string;
  position?: string;
  projectNews?: Array<{
    id: string;
    title: string;
    content: string;
    time: string;
    type: 'notice' | 'task' | 'system';
  }>;
}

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
  total: number;
  pending: number;
  processing: number;
  completed: number;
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

/**
 * 获取仪表盘数据
 */
export function getDashboardData(project: ProjectType = 'srjeeping'): Promise<{ data: DashboardData }> {
  return request<DashboardData>({
    url: '/dashboard/data',
    method: 'get',
    params: { project }
  });
}

/**
 * 获取任务列表
 */
export function getTaskList(): Promise<{ data: TaskItem[] }> {
  return request<TaskItem[]>({
    url: '/task/list',
    method: 'get'
  });
}

/**
 * 获取任务统计
 */
export function getTaskStatistics(): Promise<TaskStatistics> {
  return request<TaskStatistics>({
    url: '/task/statistics',
    method: 'get'
  });
}

/**
 * 获取待办列表
 */
export function getBacklogList(): Promise<{ data: BacklogItem[] }> {
  return request<BacklogItem[]>({
    url: '/backlog/list',
    method: 'get'
  });
}

/**
 * 获取待办统计
 */
export function getBacklogStatistics(): Promise<BacklogStatistics> {
  return request<BacklogStatistics>({
    url: '/backlog/statistics',
    method: 'get'
  });
}

/**
 * 获取快捷应用列表
 */
export function getQuickApps(): Promise<{ data: QuickApp[] }> {
  return request<QuickApp[]>({
    url: '/quick-app/list',
    method: 'get'
  });
}

/**
 * 添加快捷应用
 */
export function addQuickApp(data: Partial<QuickApp>): Promise<void> {
  return request({
    url: '/quick-app/add',
    method: 'post',
    data
  });
}

/**
 * 移除快捷应用
 */
export function removeQuickApp(id: string): Promise<void> {
  return request({
    url: `/quick-app/${id}`,
    method: 'delete'
  });
}
