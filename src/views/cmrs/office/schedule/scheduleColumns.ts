/**
 * 日程列表列定义
 *
 * 20261026-chenweihua：结束时间与开始时间相邻成列 ——
 * 日程的价值在于「占了哪一段时间」，只给开始时间的话，看不出它是否会跟别的日程撞车。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/cmrs/components/CrmStatusTag.vue';
import { CRM_SCHEDULE_STATUS_LABEL } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmSchedule } from '@/types/api/cmrs';

/** 日程行上可触发的动作 */
export interface ScheduleActionHandlers {
  onEdit?: (row: CrmSchedule) => void;
  onCancel?: (row: CrmSchedule) => void;
  onRemove?: (row: CrmSchedule) => void;
}

/** 日程表格列 */
export function buildScheduleColumns(handlers: ScheduleActionHandlers): DataTableColumns<CrmSchedule> {
  const columns: DataTableColumns<CrmSchedule> = [
    { title: '日程标题', key: 'title', minWidth: 200, ellipsis: { tooltip: true }, fixed: 'left' },
    {
      title: '日程类型',
      key: 'scheduleType',
      width: 120,
      render: (row: CrmSchedule) => formatCrmText(row.scheduleType)
    },
    { title: '开始时间', key: 'startTime', width: 160, render: (row: CrmSchedule) => formatCrmDateTime(row.startTime) },
    { title: '结束时间', key: 'endTime', width: 160, render: (row: CrmSchedule) => formatCrmDateTime(row.endTime) },
    {
      title: '地点',
      key: 'location',
      minWidth: 160,
      ellipsis: { tooltip: true },
      render: (row: CrmSchedule) => formatCrmText(row.location)
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (row: CrmSchedule) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_SCHEDULE_STATUS_LABEL, row.status) })
    },
    { title: '参与人', key: 'ownerName', width: 100, render: (row: CrmSchedule) => formatCrmText(row.ownerName) },
    { title: '创建人', key: 'creatorName', width: 100, render: (row: CrmSchedule) => formatCrmText(row.creatorName) },
    {
      title: '创建时间',
      key: 'createTime',
      width: 160,
      render: (row: CrmSchedule) => formatCrmDateTime(row.createTime)
    }
  ];

  const actions: { key: keyof ScheduleActionHandlers; label: string; type?: 'primary' | 'error' | 'warning' }[] = [
    { key: 'onEdit', label: '编辑' },
    { key: 'onCancel', label: '取消', type: 'warning' },
    { key: 'onRemove', label: '删除', type: 'error' }
  ];
  const specs = actions.filter(spec => handlers[spec.key]);
  if (!specs.length) return columns;

  columns.push({
    title: '操作',
    key: 'actions',
    width: specs.length * 68 + 16,
    fixed: 'right',
    render: (row: CrmSchedule) => {
      // 终态（已结束 / 已取消）不再给流转动作：取消是终态，不能覆盖已完成的事实
      const isFinal = row.status === 'finished' || row.status === 'cancelled';
      const visible = specs.filter(spec => {
        if (spec.key === 'onCancel') return !isFinal;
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

/** 表格横向滚动宽度 */
export const CRM_SCHEDULE_SCROLL_X = 1600;
