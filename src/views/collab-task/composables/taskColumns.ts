/**
 * 任务表格列工厂：供列表/看板/明细/监控等页面复用（单一职责，§13.6 UI 一致）
 */
import { h } from 'vue';
import type { VNodeChild } from 'vue';
import { NButton, NProgress, NSpace, NTag, NText } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { Task } from '@/types/api/collab-task';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';
import TaskPriorityTag from '@/views/collab-task/components/TaskPriorityTag.vue';

export interface TaskColumnActions {
  onView?: (row: Task) => void;
  onEdit?: (row: Task) => void;
  onDelete?: (row: Task) => void;
  /**
   * 额外操作按钮。
   * 20261108-chenweihua：类型由 `{label,onClick}` 修正为 VNodeChild[]——
   * 渲染处是把返回值直接展开进 NSpace 的 children，传入普通对象渲染不出来。
   */
  extra?: (row: Task) => VNodeChild[];
}

/** 创建任务表格列（默认列：编号/标题/状态/优先级/负责人/进度/截止/操作） */
export function createTaskColumns(actions?: TaskColumnActions): DataTableColumns<Task> {
  return [
    { title: '编号', key: 'code', width: 110, fixed: 'left', ellipsis: { tooltip: true } },
    {
      title: '任务标题',
      key: 'title',
      minWidth: 220,
      ellipsis: { tooltip: true },
      render: row =>
        h('div', { style: 'display:flex;align-items:center;gap:6px' }, [
          row.blockReason ? h(NTag, { size: 'small', type: 'error', bordered: false }, () => '阻') : null,
          row.milestone
            ? h(NTag, { size: 'small', type: 'warning', bordered: false }, () => `M${row.milestoneLevel || 1}`)
            : null,
          h(NText, { depth: 2 }, { default: () => row.title })
        ])
    },
    { title: '状态', key: 'status', width: 100, render: row => h(TaskStatusTag, { status: row.status }) },
    { title: '优先级', key: 'priority', width: 90, render: row => h(TaskPriorityTag, { priority: row.priority }) },
    {
      title: '负责人',
      key: 'assigneeName',
      width: 90,
      render: row => h(NText, { depth: 3 }, { default: () => row.assigneeName || '未分配' })
    },
    {
      title: '进度',
      key: 'progress',
      width: 130,
      render: row =>
        h(NProgress, {
          type: 'line',
          percentage: row.progress,
          height: 10,
          showIndicator: false,
          color: row.progress >= 100 ? '#18a058' : '#2080f0'
        })
    },
    {
      title: '截止时间',
      key: 'planEnd',
      width: 110,
      render: row => h(NText, { depth: 3 }, { default: () => row.planEnd || '-' })
    },
    ...(actions
      ? [
          {
            title: '操作',
            key: 'actions',
            width: 160,
            fixed: 'right' as const,
            render: (row: Task) =>
              h(
                NSpace,
                { size: 4, wrap: false },
                {
                  default: () => [
                    actions.onView
                      ? h(
                          NButton,
                          { size: 'tiny', quaternary: true, type: 'primary', onClick: () => actions.onView?.(row) },
                          { default: () => '查看' }
                        )
                      : null,
                    actions.onEdit
                      ? h(
                          NButton,
                          { size: 'tiny', quaternary: true, onClick: () => actions.onEdit?.(row) },
                          { default: () => '编辑' }
                        )
                      : null,
                    ...(actions.extra ? actions.extra(row) : []),
                    actions.onDelete
                      ? h(
                          NButton,
                          { size: 'tiny', quaternary: true, type: 'error', onClick: () => actions.onDelete?.(row) },
                          { default: () => '删除' }
                        )
                      : null
                  ]
                }
              )
          }
        ]
      : [])
  ];
}
