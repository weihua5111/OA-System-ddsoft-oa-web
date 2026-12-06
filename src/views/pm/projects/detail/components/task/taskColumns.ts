/**
 * 任务列表列定义（20261127-chenweihua）
 * 渲染函数里 N 组件必须显式 import（unplugin 只解析模板），与 crms customerColumns 同口径。
 */
import { h } from 'vue';
import { NButton, NProgress, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import PmPriorityTag from '@/views/pm/components/PmPriorityTag.vue';
import type { PmConfig, PmTask } from '@/types/api/pm';
import TaskInlineCell from './TaskInlineCell.vue';
import { itemTypeOptions } from './taskShared';

export interface TaskColumnCtx {
  config: PmConfig | null;
  visible: string[];
  statusOptions: (row: PmTask) => { label: string; value: string }[];
  onSave: (row: PmTask, patch: Record<string, unknown>) => void;
  onTransition: (row: PmTask, status: string) => void;
  onOpen: (row: PmTask) => void;
  onRemove: (row: PmTask) => void;
  /**
   * 20261206-chenweihua：行是否锁定。
   * 通过「关联项目」绑定进来的 CRM 任务在项目页只读 —— 状态机、评论、附件都在 CRM 侧维护，
   * 项目页直接改会造成两边状态不一致，所以禁止行内编辑/删除/批量勾选。
   */
  rowLocked?: (row: PmTask) => boolean;
}

/** 可勾选显示列（selection/actions 固定，不进列配置） */
export const TASK_COLUMN_DEFS = [
  { key: 'taskCode', title: '编号' },
  { key: 'title', title: '标题' },
  { key: 'status', title: '状态' },
  { key: 'assignee', title: '负责人' },
  { key: 'priority', title: '优先级' },
  { key: 'plannedStart', title: '计划开始' },
  { key: 'plannedEnd', title: '计划结束' },
  { key: 'progress', title: '进度' },
  { key: 'estimatedHours', title: '估时(h)' },
  { key: 'itemType', title: '类型' },
  { key: 'storyPoints', title: '故事点' }
];

export const TASK_DEFAULT_COLUMNS = TASK_COLUMN_DEFS.map(c => c.key).filter(
  k => k !== 'itemType' && k !== 'storyPoints'
);

export function buildTaskColumns(ctx: TaskColumnCtx): DataTableColumns<PmTask> {
  /** 锁定行判断：CRM 绑定任务在项目页只读 */
  const locked = (row: PmTask) => ctx.rowLocked?.(row) ?? false;
  const all: DataTableColumns<PmTask> = [
    // 锁定行不允许勾选，避免批量改状态/批量删把 CRM 任务一起改掉
    { type: 'selection', disabled: (row: PmTask) => locked(row) },
    {
      title: '编号',
      key: 'taskCode',
      width: 96,
      // 20261127-chenweihua：树形层级连接线的定位容器（TasksTab 用它画竖线/横线，其它页无此样式）
      className: 'pm-tree-cell',
      render: row => h('span', { style: 'color: var(--text-3)' }, row.taskCode || `#${row.taskNo ?? row.id}`)
    },
    {
      title: '标题',
      key: 'title',
      minWidth: 240,
      render: row =>
        h(TaskInlineCell, {
          row,
          field: 'title',
          config: ctx.config,
          editable: !locked(row),
          onSave: v => ctx.onSave(row, { title: v })
        })
    },
    {
      title: '状态',
      key: 'status',
      width: 116,
      render: row =>
        h(TaskInlineCell, {
          row,
          field: 'status',
          config: ctx.config,
          editable: !locked(row),
          statusOptions: ctx.statusOptions(row),
          onTransition: s => ctx.onTransition(row, s)
        })
    },
    {
      title: '负责人',
      key: 'assignee',
      width: 130,
      render: row =>
        h(TaskInlineCell, {
          row,
          field: 'assignee',
          editable: !locked(row),
          onSave: v => ctx.onSave(row, { assigneeId: v })
        })
    },
    {
      title: '优先级',
      key: 'priority',
      width: 86,
      render: row => h(PmPriorityTag, { priority: row.priority })
    },
    {
      title: '计划开始',
      key: 'plannedStart',
      width: 142,
      render: row =>
        h(TaskInlineCell, {
          row,
          field: 'plannedStart',
          editable: !locked(row),
          onSave: v => ctx.onSave(row, { plannedStart: v })
        })
    },
    {
      title: '计划结束',
      key: 'plannedEnd',
      width: 142,
      render: row =>
        h(TaskInlineCell, {
          row,
          field: 'plannedEnd',
          editable: !locked(row),
          onSave: v => ctx.onSave(row, { plannedEnd: v })
        })
    },
    {
      title: '进度',
      key: 'progress',
      width: 130,
      render: row =>
        h(NProgress, {
          type: 'line',
          percentage: Number(row.progress ?? 0),
          height: 6,
          borderRadius: 3,
          showIndicator: true
        })
    },
    {
      title: '估时(h)',
      key: 'estimatedHours',
      width: 88,
      render: row => h('span', { style: 'color: var(--text-2)' }, row.estimatedHours ?? '—')
    },
    {
      title: '类型',
      key: 'itemType',
      width: 96,
      render: row => {
        const opt = itemTypeOptions(ctx.config).find(o => o.value === row.itemType);
        return h('span', { style: 'color: var(--text-2)' }, opt?.label || row.itemType || '任务');
      }
    },
    {
      title: '故事点',
      key: 'storyPoints',
      width: 84,
      render: row => h('span', { style: 'color: var(--text-2)' }, row.storyPoints ?? '—')
    },
    {
      title: '操作',
      key: 'actions',
      width: 118,
      fixed: 'right',
      render: row => {
        const buttons = [
          h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => ctx.onOpen(row) }, () => '详情')
        ];
        // 锁定行不提供删除：CRM 任务的删除在 CRM 详情页走自己的状态机
        if (!locked(row)) {
          buttons.push(
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'error', onClick: () => ctx.onRemove(row) },
              () => '删除'
            )
          );
        }
        return h(NSpace, { size: 4 }, () => buttons);
      }
    }
  ];
  const visible = new Set(ctx.visible);
  return all.filter(col => {
    const key = String((col as { key?: string }).key ?? '');
    if (!key || key === 'actions') return true;
    return visible.has(key);
  });
}
