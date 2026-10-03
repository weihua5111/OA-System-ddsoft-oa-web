/**
 * 项目管理模块 API 服务
 * ProjectManagement 模块
 * 对接 FlowEngine 后端 API
 */
import { request } from '@/service/request';
import type { ApiResult, PageResult } from '@/types/api/project';
import type {
  CommentItem,
  CommentSubmitParams,
  GanttNode,
  GanttTableRow,
  ProjectDetail,
  ProjectLog,
  ProjectManagementQuery,
  ProjectManagementStatistics,
  ProjectMember,
  ProjectSaveRequest,
  ProjectTreeNode,
  UserSelectorResult
} from './types';

/** ========== 项目管理接口 ========== */

/**
 * 获取项目列表
 * 后端: GET /oa/project/list
 */
export function fetchProjectManagementList(
  params: ProjectManagementQuery
): Promise<ApiResult<PageResult<ProjectDetail>>> {
  return request({
    url: '/oa/project/list',
    method: 'get',
    params: {
      keyword: params.name || params.keyword,
      status: params.status,
      pageNo: params.pageNo || 1,
      pageSize: params.pageSize || 20
    }
  });
}

/**
 * 获取项目详情
 * 后端: GET /oa/project/detail/{id}
 */
export function fetchProjectManagementDetail(id: string): Promise<ApiResult<ProjectDetail>> {
  return request({
    url: `/oa/project/detail/${id}`,
    method: 'get'
  });
}

/**
 * 保存项目（新建或更新）
 * 后端: POST /oa/project/create 或 PUT /oa/project/update/{id}
 */
export function saveProjectManagement(data: ProjectSaveRequest): Promise<ApiResult<string>> {
  if (data.id) {
    return request({
      url: `/oa/project/update/${data.id}`,
      method: 'put',
      data
    });
  }
  return request({
    url: '/oa/project/create',
    method: 'post',
    data
  });
}

/**
 * 删除项目
 * 后端: DELETE /oa/project/delete/{id}
 */
export function deleteProjectManagement(id: string): Promise<ApiResult<void>> {
  return request({
    url: `/oa/project/delete/${id}`,
    method: 'delete'
  });
}

/**
 * 批量删除项目
 * 后端: DELETE /oa/project/delete/batch
 */
export function batchDeleteProjectManagement(idArr: string[]): Promise<ApiResult<void>> {
  return request({
    url: '/oa/project/delete/batch',
    method: 'delete',
    data: idArr
  });
}

/**
 * 获取项目统计数据
 * 后端: GET /oa/project/statistics
 */
export function fetchProjectManagementStatistics(): Promise<ApiResult<ProjectManagementStatistics>> {
  return request({
    url: '/oa/project/statistics',
    method: 'get'
  });
}

/**
 * 获取项目成员关系
 */
export function fetchProjectRelation(
  type: 'children' | 'parent',
  id: string
): Promise<ApiResult<Array<{ id: string; name: string }>>> {
  if (type === 'children') {
    return request({
      url: `/oa/project/children/${id}`,
      method: 'get'
    });
  }
  return request({
    url: `/oa/project/parent/${id}`,
    method: 'get'
  });
}

/**
 * 添加父子项目关系
 * 后端: POST /oa/project/parent/add
 */
export function addProjectParent(data: { id: string; parentId: string; option: string }): Promise<ApiResult<void>> {
  return request({
    url: '/oa/project/parent/add',
    method: 'post',
    data
  });
}

/**
 * 删除父子项目关系
 * 后端: POST /oa/project/parent/remove
 */
export function deleteProjectParent(data: { id: string }): Promise<ApiResult<void>> {
  return request({
    url: '/oa/project/parent/remove',
    method: 'post',
    data
  });
}

/**
 * 获取项目日志
 * 后端: GET /oa/project/log/list/{projectId}
 */
export function fetchProjectLog(params: {
  tableId: string;
  pageSize?: number;
  pageNo?: number;
}): Promise<ApiResult<ProjectLog[]>> {
  return request({
    url: `/oa/project/log/list/${params.tableId}`,
    method: 'get',
    params: {
      pageNo: params.pageNo || 1,
      pageSize: params.pageSize || 20
    }
  });
}

/** ========== 甘特图接口 ========== */

/**
 * 获取甘特图树形数据
 * 后端: GET /oa/task/view/tree
 */
export function fetchGanttTreeData(modelId: string): Promise<ApiResult<GanttNode[]>> {
  return request({
    url: '/oa/task/view/tree',
    method: 'get',
    params: { projectId: modelId }
  });
}

/**
 * 获取甘特图表格数据
 * 后端: GET /oa/task/view/gantt
 */
export function fetchGanttTableData(params: {
  modelId: string;
  option?: '0' | '1';
}): Promise<ApiResult<GanttTableRow[]>> {
  return request({
    url: '/oa/task/view/gantt',
    method: 'get',
    params: { projectId: params.modelId }
  });
}

/**
 * 获取里程碑
 * 后端: GET /oa/project/milestone/list/{projectId}
 */
export function fetchMilestone(parentStageId: string): Promise<ApiResult<ProjectTreeNode>> {
  return request({
    url: `/oa/project/milestone/list/${parentStageId}`,
    method: 'get'
  });
}

/** ========== 字典接口 ========== */

/**
 * 获取字典数据
 * 后端: GET /system/dict/data/type/{dictType}
 */
export function fetchDictData(name: string): Promise<ApiResult<Array<{ label: string; name: string; value: string }>>> {
  return request({
    url: `/system/dict/data/type/${name}`,
    method: 'get'
  });
}

/**
 * 获取客户类型列表
 * 后端: GET /system/dict/data/type/customer_category
 */
export function fetchCustomerCategoryList(): Promise<ApiResult<Array<{ label: string; name: string; value: string }>>> {
  return request({
    url: '/system/dict/data/type/customer_category',
    method: 'get'
  });
}

/** ========== 阶段/目标接口 ========== */

/**
 * 获取阶段列表
 * 后端: GET /oa/project/stage/list/{projectId}
 */
export function fetchStageList(projectId: string): Promise<ApiResult<Array<{ id: string; name: string }>>> {
  return request({
    url: `/oa/project/stage/list/${projectId}`,
    method: 'get'
  });
}

/**
 * 创建阶段
 * 后端: POST /oa/project/stage/create
 */
export function createStage(projectId: string, data: { name: string; sort?: number }): Promise<ApiResult<string>> {
  return request({
    url: '/oa/project/stage/create',
    method: 'post',
    data: { projectId, ...data }
  });
}

/**
 * 更新阶段
 * 后端: PUT /oa/project/stage/update/{id}
 */
export function updateStage(id: string, data: { name?: string; sort?: number }): Promise<ApiResult<void>> {
  return request({
    url: `/oa/project/stage/update/${id}`,
    method: 'put',
    data
  });
}

/**
 * 删除阶段
 * 后端: DELETE /oa/project/stage/delete/{id}
 */
export function deleteStage(id: string): Promise<ApiResult<void>> {
  return request({
    url: `/oa/project/stage/delete/${id}`,
    method: 'delete'
  });
}

/**
 * 保存项目目标
 * 后端: POST /oa/project/target/save
 */
export function saveProjectTarget(data: {
  id?: string;
  projectId?: string;
  target?: string;
  stageId?: string;
  stageName?: string;
  status?: number;
  fileName?: string;
  dataFileList?: Array<{ fileName: string; filePath: string }>;
  comment?: string;
}): Promise<ApiResult<void>> {
  return request({
    url: '/oa/project/target/save',
    method: 'post',
    data
  });
}

/** ========== 评论接口 ========== */

/**
 * 获取评论列表
 * 后端: GET /oa/project/comment/list/{projectId}
 */
export function fetchProjectCommentList(projectId: string): Promise<ApiResult<CommentItem[]>> {
  return request({
    url: `/oa/project/comment/list/${projectId}`,
    method: 'get'
  });
}

/**
 * 添加评论
 * 后端: POST /oa/project/comment/add
 */
export function addProjectComment(params: CommentSubmitParams): Promise<ApiResult<void>> {
  return request({
    url: '/oa/project/comment/add',
    method: 'post',
    data: params
  });
}

/**
 * 删除评论
 * 后端: DELETE /oa/project/comment/delete/{id}
 */
export function deleteProjectComment(id: string): Promise<ApiResult<void>> {
  return request({
    url: `/oa/project/comment/delete/${id}`,
    method: 'delete'
  });
}

/**
 * 点赞评论
 * 后端: POST /oa/project/comment/like/{commentId}
 */
export function likeProjectComment(commentId: string): Promise<ApiResult<void>> {
  return request({
    url: `/oa/project/comment/like/${commentId}`,
    method: 'post'
  });
}

/** ========== 文件上传接口 ========== */

/**
 * 上传文件
 * 后端: POST /system/file/upload
 */
export function uploadProjectFile(file: File): Promise<
  ApiResult<{
    name: string;
    url: string;
    relativeUrl: string;
  }>
> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('direName', 'project');

  return request({
    url: '/system/file/upload',
    method: 'post',
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
}

/**
 * 删除上传的文件
 * 后端: POST /system/file/delete
 */
export function deleteUploadedFile(delFileUrl: string): Promise<ApiResult<void>> {
  return request({
    url: '/system/file/delete',
    method: 'post',
    data: { delFileUrl }
  });
}

/** ========== 流水号接口 ========== */

/**
 * 获取任务流水号
 * 后端: GET /oa/task/serial
 */
export function fetchTaskSerial(): Promise<ApiResult<string>> {
  return request({
    url: '/oa/task/serial',
    method: 'get'
  });
}

/** ========== 用户选择器接口 ========== */

/**
 * 选择用户（弹窗选择）
 * 后端: POST /system/user/selector
 */
export function selectUsers(params: {
  limit?: number;
  selectedUsers?: UserSelectorResult[];
}): Promise<ApiResult<UserSelectorResult[]>> {
  return request({
    url: '/system/user/selector',
    method: 'post',
    data: params
  });
}

/** ========== 项目状态更新 ========== */

/**
 * 更新项目状态
 * 后端: PUT /oa/project/status/{id}
 */
export function updateProjectStatus(id: string, status: string): Promise<ApiResult<void>> {
  return request({
    url: `/oa/project/status/${id}`,
    method: 'put',
    params: { status }
  });
}

/**
 * 冻结项目
 * 后端: PUT /oa/project/lock/{id}
 */
export function lockProject(id: string): Promise<ApiResult<void>> {
  return request({
    url: `/oa/project/lock/${id}`,
    method: 'put',
    params: { lock: true }
  });
}

/**
 * 解冻项目
 * 后端: PUT /oa/project/lock/{id}
 */
export function unlockProject(id: string): Promise<ApiResult<void>> {
  return request({
    url: `/oa/project/lock/${id}`,
    method: 'put',
    params: { lock: false }
  });
}

/** ========== 树形表格接口 ========== */

/**
 * 获取树形表格数据
 * 后端: GET /oa/task/view/tree
 */
export function fetchTreeTableData(params: {
  modelId: string;
  option?: '0' | '1';
  parentId?: string;
}): Promise<ApiResult<GanttTableRow[]>> {
  return request({
    url: '/oa/task/view/tree',
    method: 'get',
    params: { projectId: params.modelId }
  });
}

/**
 * 懒加载子节点
 * 后端: GET /oa/task/view/tree (option=1)
 */
export function fetchTreeNodeChildren(modelId: string): Promise<ApiResult<GanttTableRow[]>> {
  return request({
    url: '/oa/task/view/tree',
    method: 'get',
    params: { projectId: modelId, option: '1' }
  });
}

/** ========== 看板视图接口 ========== */

/**
 * 获取看板视图数据
 * 后端: GET /oa/task/view/kanban
 */
export function fetchKanbanData(projectId?: string): Promise<
  ApiResult<{
    columns: Array<{ id: string; name: string; taskIds: string[] }>;
    tasks: Record<string, any>;
  }>
> {
  return request({
    url: '/oa/task/view/kanban',
    method: 'get',
    params: { projectId }
  });
}

/**
 * 移动任务到指定列
 * 后端: PUT /oa/task/move/{taskId}
 */
export function moveTaskToColumn(taskId: string, columnId: string, projectId?: string): Promise<ApiResult<void>> {
  return request({
    url: `/oa/task/move/${taskId}`,
    method: 'put',
    data: { columnId, projectId }
  });
}

/** ========== 项目BI统计接口 ========== */

/**
 * 获取项目BI统计数据
 * 后端: GET /bi/project/statistics
 */
export function fetchProjectBiStatistics(params?: { projectId?: string; period?: string }): Promise<
  ApiResult<{
    summary: {
      total: number;
      uncompleted: number;
      completed: number;
      delayed: number;
      todayNew: number;
      todayDeadline: number;
      todayCompleted: number;
    };
    donut: Array<{ name: string; value: number; percent: number; color: string }>;
    trend: Array<{ month: string; completed: number; delayed: number; total: number }>;
  }>
> {
  return request({
    url: '/bi/project/statistics',
    method: 'get',
    params
  });
}

/**
 * 获取项目趋势数据
 * 后端: GET /bi/project/trend
 */
export function fetchProjectTrend(params?: { projectId?: string; year?: number }): Promise<
  ApiResult<
    Array<{
      month: string;
      data1: number;
      data2: number;
      data3: number;
    }>
  >
> {
  return request({
    url: '/bi/project/trend',
    method: 'get',
    params
  });
}
