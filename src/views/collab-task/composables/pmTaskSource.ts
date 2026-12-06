/**
 * 项目任务（source=PM）详情数据适配（20261206-chenweihua）
 *
 * 背景：项目任务与任务中心已合并成 collab_task 的同一行（id 相同），详情页也统一到
 * /collab-task/report/detail/:id。但项目任务的评论、附件、工时、依赖、操作日志仍分别存放在
 * pm_comment / pm_attachment / pm_worklog / pm_task_dep / pm_activity，详情页如果只读任务中心的表，
 * 这些标签页对项目任务会永远为空——合并去重不能把功能弄没，所以这里按来源把 PM 数据
 * 映射成详情页使用的统一结构。
 *
 * 职责边界：
 * - 只做「读展示 + 评论新增」；工时填报/审批、依赖维护、附件上传仍在项目管理页完成；
 * - 子任务/父任务不需要适配：parent_id 是 collab_task 的同一列，两边天然一致。
 */
import { pmAttachmentApi, pmCommentApi, pmTaskApi, pmWorklogApi } from '@/service/api/pm';
import type { TaskAttachment, TaskComment, TaskLog, TaskRelation, Worklog } from '@/types/api/collab-task';

/** PM 附件统一下载复用 pm.ts 的既有实现（已处理 JSON-in-200 的异常提示） */
export { downloadPmAttachment } from '@/service/api/pm';

/** 是否为项目任务（唯一判据：任务中心统一表里的来源标记） */
export function isPmTask(task?: { source?: string } | null): boolean {
  return task?.source === 'PM';
}

/** 项目任务评论：pm_comment → 详情页 TaskComment（PM 无点赞/外部可见范围，固定内部） */
export async function fetchPmComments(taskId: string): Promise<TaskComment[]> {
  const list = await pmCommentApi.list('task', taskId);
  return (list || []).map(c => ({
    id: String(c.id),
    taskId: String(c.targetId),
    parentId: c.parentId ? String(c.parentId) : undefined,
    content: c.content || '',
    userId: String(c.creatorId || ''),
    userName: c.creatorName || '',
    scope: 'INTERNAL',
    createTime: c.createTime || '',
    likes: 0
  }));
}

/** 新增项目任务评论（PM 侧落 pm_comment，保证项目页与统一详情看到同一条） */
export async function addPmComment(taskId: string, projectId: string, content: string): Promise<void> {
  await pmCommentApi.create({ projectId, targetType: 'task', targetId: taskId, content });
}

/** 项目任务工时：pm_worklog → 详情页 Worklog（审批状态映射成任务中心口径，只读） */
export async function fetchPmWorklogs(taskId: string): Promise<Worklog[]> {
  const page = await pmWorklogApi.page({ taskId, pageNum: 1, pageSize: 200 });
  return (page?.rows || []).map(w => {
    const raw = String(w.status || '').toLowerCase();
    // PM 工时审批状态：draft/submitted 归为待提交，approved/rejected 原样映射
    let status: Worklog['status'] = 'DRAFT';
    if (raw === 'approved') status = 'APPROVED';
    else if (raw === 'rejected') status = 'REJECTED';
    return {
      id: String(w.id),
      taskId: String(w.taskId),
      userId: String(w.userId || ''),
      userName: w.userName || '',
      workDate: w.workDate || '',
      hours: Number(w.hours) || 0,
      note: w.remark || '',
      status
    };
  });
}

/**
 * 项目任务依赖：pm_task_dep → 详情页「关联关系」。
 * 依赖方向以当前任务为准：当前任务是后继 → 前置；否则 → 后置。
 * 依赖类型/滞后天数属于 PM 专有信息，放进 targetTitle 一列展示（模板已有该字段位）。
 */
export async function fetchPmRelations(taskId: string): Promise<TaskRelation[]> {
  const deps = await pmTaskApi.deps(taskId);
  return (deps || []).map(d => {
    const isPredecessor = String(d.succId) === String(taskId);
    const depType = d.depType || 'FS';
    const lag = Number(d.lagDays) || 0;
    return {
      id: String(d.id),
      taskId: String(taskId),
      targetId: String(isPredecessor ? d.predId : d.succId),
      type: isPredecessor ? 'PREDECESSOR' : 'SUCCESSOR',
      targetTitle: lag ? `${depType} 滞后${lag}天` : depType
    };
  });
}

/** 项目任务操作日志：pm_activity → 详情页 TaskLog（字段差异放进 after，便于对比展示） */
export async function fetchPmLogs(taskId: string): Promise<TaskLog[]> {
  const page = await pmTaskApi.activities(taskId, { pageNum: 1, pageSize: 100 });
  return (page?.rows || []).map(a => ({
    id: String(a.id),
    taskId: String(taskId),
    action: a.action || '',
    operatorId: String(a.operatorId || ''),
    operatorName: a.operatorName || '',
    createTime: a.createTime || '',
    after: a.fieldDiffs || undefined
  }));
}

/** 项目任务附件：pm_attachment → 详情页 TaskAttachment（fileHref 是磁盘相对路径，下载走 PM 接口） */
export async function fetchPmAttachments(taskId: string): Promise<TaskAttachment[]> {
  const list = await pmAttachmentApi.list('task', taskId);
  return (list || []).map(a => ({
    id: String(a.id),
    fileName: a.fileName || '附件',
    fileUrl: a.fileHref || '',
    fileSize: a.fileSize
  }));
}

/** 项目任务参与人/关注人：pm_task_user（详情接口已按 kind 分组返回姓名） */
export async function fetchPmMembers(taskId: string): Promise<{ participants: string[]; watchers: string[] }> {
  const detail = (await pmTaskApi.detail(taskId)) as {
    participants?: { userId?: string; userName?: string }[];
    watchers?: { userId?: string; userName?: string }[];
  };
  const names = (list?: { userId?: string; userName?: string }[]) =>
    (list || []).map(u => u.userName || u.userId || '').filter(Boolean);
  return { participants: names(detail?.participants), watchers: names(detail?.watchers) };
}

/** 项目任务依赖候选：同项目任务（排除自身），供「添加前置」下拉使用 */
export async function fetchPmDependencyOptions(
  projectId: string,
  selfId: string
): Promise<{ label: string; value: string }[]> {
  const page = await pmTaskApi.page({ projectId, pageNum: 1, pageSize: 500 });
  return (page?.rows || [])
    .filter(t => String(t.id) !== String(selfId))
    .map(t => ({ label: `${t.taskCode || t.taskNo || ''} ${t.title}`.trim(), value: String(t.id) }));
}

/** 新增项目任务依赖：当前任务作为后继（succId），依赖存 pm_task_dep，甘特/排程据此计算 */
export async function addPmDependency(body: {
  projectId: string;
  predId: string;
  succId: string;
  depType: string;
  lagDays: number;
}): Promise<void> {
  await pmTaskApi.addDep({ ...body });
}

/** 移除项目任务依赖（pm_task_dep 主键） */
export async function removePmDependency(id: string): Promise<void> {
  await pmTaskApi.removeDep(id);
}
