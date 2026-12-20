// 20261218-chenweihua：任务中心 ↔ 会议任务台账的桥接。
// 依赖：service/api/collab-task（fetchTaskDetail）、demo/store（saveTask）、demo/theme（字段映射）。
// 被依赖：detail.vue / task.vue 的「新建会议任务」（复用任务管理表单 TaskFormDrawer）。
// 约束：任务正文只认任务中心，会议侧仅保留台账镜像（标题/负责人/截止/优先级/状态/来源）。
import { fetchTaskDetail } from '@/service/api/collab-task';
import type { Task } from '@/types/api/collab-task';
import { saveTask } from './source';
import { meetingPriorityOf, meetingTaskStatusOf } from './theme';

/**
 * 表单保存后把任务中心的任务镜像成一条会议任务。
 * 保存接口的返回体不带负责人姓名，缺失时回查详情补全，避免会议台账里负责人空着。
 */
export async function mirrorTaskToMeeting(meetingId: string, task: Task, fallbackDue: string): Promise<void> {
  if (!meetingId) return;
  let assignee = task.assigneeName || '';
  if (!assignee && task.assigneeId) {
    try {
      const res = await fetchTaskDetail(String(task.id));
      assignee = res.data?.assigneeName || '';
    } catch {
      assignee = '';
    }
  }
  await saveTask(meetingId, {
    title: task.title,
    assignee,
    dept: '',
    due: (task.planEnd || fallbackDue).slice(0, 10),
    priority: meetingPriorityOf(task.priority),
    status: meetingTaskStatusOf(task.status),
    source: '任务中心',
    description: task.description || ''
  });
}
