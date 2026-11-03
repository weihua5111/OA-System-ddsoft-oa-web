/**
 * 任务列表列定义
 *
 * 20261026-chenweihua：截止时间单独成列且与状态同屏 ——
 * 任务管理的核心动作是「哪些快到期了」，而快到期要同时看截止时间和状态两个信号。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_BIZ_TYPE_LABEL, CRM_TASK_STATUS_LABEL, CRM_TASK_TYPE_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmExportColumn } from '@/views/crms/utils/export';
import type { CrmColumnDef } from '@/views/crms/utils/column';
import { crmActionColumnWidth } from '@/views/crms/utils/column';
import type { CrmTask } from '@/types/api/crms';

/** 任务行上可触发的动作 */
export interface TaskActionHandlers {
  onEdit?: (row: CrmTask) => void;
  onFinish?: (row: CrmTask) => void;
  onCancel?: (row: CrmTask) => void;
  onRemove?: (row: CrmTask) => void;
}

/** 任务表格列 */
export function buildTaskColumns(handlers: TaskActionHandlers): DataTableColumns<CrmTask> {
  const columns: DataTableColumns<CrmTask> = [
    { title: '任务编号', key: 'taskNo', width: 170, fixed: 'left' },
    { title: '任务标题', key: 'title', width: 200, ellipsis: { tooltip: true } },
    {
      title: '任务类型',
      key: 'taskType',
      width: 110,
      render: (row: CrmTask) => crmLabel(CRM_TASK_TYPE_LABEL, row.taskType)
    },
    {
      title: '关联业务',
      key: 'bizName',
      width: 160,
      ellipsis: { tooltip: true },
      render: (row: CrmTask) =>
        row.bizType ? `${crmLabel(CRM_BIZ_TYPE_LABEL, row.bizType)} · ${formatCrmText(row.bizName)}` : '—'
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (row: CrmTask) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_TASK_STATUS_LABEL, row.status) })
    },
    { title: '负责人', key: 'ownerName', width: 100, render: (row: CrmTask) => formatCrmText(row.ownerName) },
    { title: '开始时间', key: 'startTime', width: 160, render: (row: CrmTask) => formatCrmDateTime(row.startTime) },
    { title: '截止时间', key: 'deadline', width: 160, render: (row: CrmTask) => formatCrmDateTime(row.deadline) },
    { title: '完成时间', key: 'finishTime', width: 160, render: (row: CrmTask) => formatCrmDateTime(row.finishTime) },
    { title: '创建人', key: 'creatorName', width: 100, render: (row: CrmTask) => formatCrmText(row.creatorName) },
    { title: '创建时间', key: 'createTime', width: 160, render: (row: CrmTask) => formatCrmDateTime(row.createTime) }
  ];

  const actions: { key: keyof TaskActionHandlers; label: string; type?: 'primary' | 'error' | 'warning' }[] = [
    { key: 'onEdit', label: '编辑' },
    { key: 'onFinish', label: '完成', type: 'primary' },
    { key: 'onCancel', label: '取消', type: 'warning' },
    { key: 'onRemove', label: '删除', type: 'error' }
  ];
  const specs = actions.filter(spec => handlers[spec.key]);
  if (!specs.length) return columns;

  columns.push({
    title: '操作',
    key: 'actions',
    width: crmActionColumnWidth(specs.map(spec => spec.label)),
    fixed: 'right',
    render: (row: CrmTask) => {
      // 终态（已完成 / 已取消）不再给流转动作：后端不允许覆盖终态
      const isFinal = row.status === 'finished' || row.status === 'cancelled';
      const visible = specs.filter(spec => {
        if (spec.key === 'onFinish' || spec.key === 'onCancel') return !isFinal;
        if (spec.key === 'onEdit') return !isFinal;
        return true;
      });
      if (!visible.length) return h(NSpace, { size: 'small' }, { default: () => '—' });
      return h(
        NSpace,
        { size: 'small', wrap: false },
        {
          default: () =>
            visible.map(spec =>
              h(
                NButton,
                {
                  size: 'tiny',
                  text: true,
                  type: spec.type ?? 'default',
                  onClick: () => handlers[spec.key]?.(row)
                },
                { default: () => spec.label }
              )
            )
        }
      );
    }
  });

  return columns;
}

/**
 * 任务列表导出列。
 *
 * 20261026-chenweihua：表头与表格列同一套文案 —— 导出文件是给别人看的，
 * 列名对不上会让人以为导错了数据。「操作」列不导出。
 */
export const TASK_EXPORT_COLUMNS: CrmExportColumn<CrmTask>[] = [
  { title: '任务编号', key: 'taskNo' },
  { title: '任务标题', key: 'title' },
  { title: '任务类型', key: 'taskType', get: row => crmLabel(CRM_TASK_TYPE_LABEL, row.taskType) },
  {
    title: '关联业务',
    key: 'bizName',
    get: row => (row.bizType ? `${crmLabel(CRM_BIZ_TYPE_LABEL, row.bizType)} · ${formatCrmText(row.bizName)}` : '')
  },
  { title: '状态', key: 'status', get: row => crmLabel(CRM_TASK_STATUS_LABEL, row.status) },
  { title: '负责人', key: 'ownerName' },
  { title: '开始时间', key: 'startTime' },
  { title: '截止时间', key: 'deadline' },
  { title: '完成时间', key: 'finishTime' },
  { title: '创建人', key: 'creatorName' },
  { title: '创建时间', key: 'createTime' }
];

/** 任务列表的可配置列（列设置用；操作列固定显示，不参与配置） */
export const TASK_COLUMN_DEFS: CrmColumnDef[] = TASK_EXPORT_COLUMNS.map(column => ({
  title: column.title,
  key: column.key
}));

/** 默认可见列：全部业务列 */
export const TASK_DEFAULT_COLUMN_KEYS: string[] = TASK_COLUMN_DEFS.map(column => column.key);
