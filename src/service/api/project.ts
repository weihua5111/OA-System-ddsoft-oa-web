/**
 * 项目关联基础接口（跨模块共用）
 *
 * 20261128-chenweihua：旧项目管理模块（/project/*、/oa/oa/project 页面与后端
 * /fe/oa-c/project）已整体下线，项目主数据统一由新 PM 模块（/pm/project）提供。
 * 本文件只保留其它模块仍在使用的接口：
 *   1. 项目下拉 / 详情：okr 关联目标、协同任务、日程分类、关联选择器复用，
 *      内部改调 PM 接口，并归一化成调用方熟悉的字段名，避免逐个改造调用方；
 *   2. 会议 / 日程：工作流人员选择器、关联选择器使用；
 *   3. 文件删除：个人设置使用。
 *
 * @author chenweihua
 * @since 2026-11-28
 */
import { request } from '@/service/request';
import type { Meeting, MeetingQuery, Schedule, ScheduleQuery } from '@/types/api/project';

/**
 * PM 项目状态 → 中文
 * 与 views/pm/index/components/pmData.ts 的 PROJECT_STATUS_LABEL 保持同一口径，
 * 但服务层不允许反向依赖视图层，故在此单独维护一份（新增状态时两处同步）。
 */
const PROJECT_STATUS_TEXT: Record<string, string> = {
  draft: '草稿',
  pending_review: '待评审',
  reviewing: '评审中',
  approved: '已批准',
  active: '进行中',
  paused: '已暂停',
  completed: '已完成',
  archived: '已归档'
};

/**
 * 项目轻量结构
 * 字段命名沿用旧项目接口，保证 okr / 协同任务 / 日程 / 关联选择器无需改动。
 */
export interface ProjectBrief {
  id: string;
  /** 标题（部分调用方读 title） */
  title: string;
  /** 名称（部分调用方读 name） */
  name: string;
  /** 已翻译的中文状态 */
  status: string;
  /** 负责人 */
  leaderName: string;
  /** 计划开始日期 */
  startDate: string;
  /** 计划结束日期 */
  deadline: string;
  createTime: string;
  updateDate: string;
}

/** 项目列表查询参数（兼容旧调用方的 pageNo/pageSize/keyword 写法） */
export interface ProjectListQuery {
  keyword?: string;
  name?: string;
  pageNo?: number;
  pageSize?: number;
}

/** PM 项目分页 / 详情返回行（只声明本文件用到的字段） */
interface PmProjectRow {
  id: string;
  name?: string;
  status?: string;
  managerName?: string;
  plannedStart?: string | null;
  plannedEnd?: string | null;
  createTime?: string;
}

/**
 * PM 项目行 → 调用方通用结构
 * PM 没有单独的 updateTime 字段，用 createTime 兜底，避免调用方拿到 undefined。
 */
function toProjectBrief(row: PmProjectRow): ProjectBrief {
  const name = row.name || '';
  return {
    id: String(row.id),
    title: name,
    name,
    status: row.status ? PROJECT_STATUS_TEXT[row.status] || row.status : '',
    leaderName: row.managerName || '',
    startDate: row.plannedStart || '',
    deadline: row.plannedEnd || '',
    createTime: row.createTime || '',
    updateDate: row.createTime || ''
  };
}

/**
 * 获取项目列表
 * 原 GET /oa/project/list 已随旧模块下线，改由 PM 项目分页接口提供。
 */
export async function fetchProjectList(params: ProjectListQuery = {}): Promise<{ data: ProjectBrief[] }> {
  const res = await request<{ rows?: PmProjectRow[] }>({
    url: '/pm/project/page',
    method: 'get',
    params: {
      pageNum: params.pageNo || 1,
      pageSize: params.pageSize || 100,
      // 旧调用方有的传 keyword，有的传 name，统一收敛到 PM 的 name 参数
      name: params.keyword || params.name || undefined
    }
  });
  const rows = res.data?.rows || [];
  return { data: rows.map(toProjectBrief) };
}

/**
 * 获取项目详情
 * 用于 okr 关联目标展示项目名称等只读场景。
 */
export async function fetchProjectDetail(id: string): Promise<{ data?: ProjectBrief }> {
  const res = await request<PmProjectRow>({
    url: `/pm/project/${id}`,
    method: 'get'
  });
  return { data: res.data ? toProjectBrief(res.data) : undefined };
}

/**
 * 会议接口（工作流人员选择器使用）
 */
export function fetchMeetingList(params: MeetingQuery) {
  return request({
    url: '/oa/meeting/list',
    method: 'get',
    params
  });
}

/**
 * 日程接口（关联选择器使用）
 */
export function fetchScheduleList(params: ScheduleQuery) {
  return request({
    url: '/oa/schedule/list',
    method: 'get',
    params
  });
}

/**
 * 删除文件（个人设置头像/背景清理使用）
 */
export function fetchDeleteFile(params: { delFileUrl: string }) {
  return request({
    url: '/admin/FileUploadServer/delete',
    method: 'delete',
    params
  });
}
