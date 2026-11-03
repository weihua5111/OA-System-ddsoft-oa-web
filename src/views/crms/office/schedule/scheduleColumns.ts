/**
 * 日程列表列定义
 *
 * 20261026-chenweihua：结束时间与开始时间相邻成列 ——
 * 日程的价值在于「占了哪一段时间」，只给开始时间的话，看不出它是否会跟别的日程撞车。
 *
 * 20261030-chenweihua：列位按原型《列表模式》对齐 ——
 * 标题 / 负责人员 / 开始时间 / 类型 / 紧要程度 / 状态 / 关联业务 / 操作；
 * 「紧要程度」「关联业务」后端没有对应字段（fe_crm_schedule 无这两列），列位留着、值显示「—」，
 * 后端补列后直接回填（BP 包）。
 * 后端另外给了结束时间 / 地点 / 创建人 / 创建时间，排在原型列之后 —— 不藏真实数据。
 */
import { h } from 'vue';
import { NButton, NDropdown, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_SCHEDULE_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmSchedule } from '@/types/api/crms';
import { scheduleTypeLabel } from '@/views/crms/office/schedule/components/scheduleEventDict';

/** 日程行上可触发的动作 */
export interface ScheduleActionHandlers {
  onEdit?: (row: CrmSchedule) => void;
  onCancel?: (row: CrmSchedule) => void;
  onRemove?: (row: CrmSchedule) => void;
}

/** 「更多操作」下拉里的动作 */
const MORE_ACTIONS: { key: keyof ScheduleActionHandlers; label: string }[] = [
  { key: 'onCancel', label: '取消' },
  { key: 'onRemove', label: '删除' }
];

/** 日程表格列 */
export function buildScheduleColumns(handlers: ScheduleActionHandlers): DataTableColumns<CrmSchedule> {
  const columns: DataTableColumns<CrmSchedule> = [
    { title: '标题', key: 'title', minWidth: 200, ellipsis: { tooltip: true }, fixed: 'left' },
    { title: '负责人员', key: 'ownerName', width: 110, render: (row: CrmSchedule) => formatCrmText(row.ownerName) },
    { title: '开始时间', key: 'startTime', width: 160, render: (row: CrmSchedule) => formatCrmDateTime(row.startTime) },
    {
      title: '类型',
      key: 'scheduleType',
      width: 120,
      render: (row: CrmSchedule) => scheduleTypeLabel(row.scheduleType)
    },
    // 20261030-chenweihua：紧要程度后端无字段（BP 包），列位保留、值显示「—」
    { title: '紧要程度', key: 'priority', width: 100, render: () => '—' },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (row: CrmSchedule) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_SCHEDULE_STATUS_LABEL, row.status) })
    },
    // 20261030-chenweihua：关联业务后端无字段（BP 包），列位保留、值显示「—」
    { title: '关联业务', key: 'bizName', width: 160, render: () => '—' },
    { title: '结束时间', key: 'endTime', width: 160, render: (row: CrmSchedule) => formatCrmDateTime(row.endTime) },
    {
      title: '地点',
      key: 'location',
      width: 160,
      ellipsis: { tooltip: true },
      render: (row: CrmSchedule) => formatCrmText(row.location)
    },
    { title: '创建人', key: 'creatorName', width: 100, render: (row: CrmSchedule) => formatCrmText(row.creatorName) },
    {
      title: '创建时间',
      key: 'createTime',
      width: 160,
      render: (row: CrmSchedule) => formatCrmDateTime(row.createTime)
    }
  ];

  const actions = MORE_ACTIONS.filter(spec => handlers[spec.key]);
  columns.push({
    title: '操作',
    key: 'actions',
    width: 190,
    fixed: 'right',
    render: (row: CrmSchedule) => {
      // 终态（已结束 / 已取消）不再给流转动作：取消是终态，不能覆盖已完成的事实
      const isFinal = row.status === 'finished' || row.status === 'cancelled';
      const visible = actions.filter(spec => {
        if (spec.key === 'onCancel') return !isFinal;
        return true;
      });
      return h(
        NSpace,
        { size: 'small', wrap: false },
        {
          default: () => [
            h(
              NButton,
              { size: 'tiny', text: true, type: 'primary', onClick: () => handlers.onEdit?.(row) },
              { default: () => '编辑' }
            ),
            h(
              NDropdown,
              { trigger: 'click', options: visible.map(spec => ({ label: spec.label, key: spec.key })) },
              {
                default: () => h(NButton, { size: 'tiny', text: true }, { default: () => '更多操作 ▾' }),
                onSelect: (key: string) => handlers[key as keyof ScheduleActionHandlers]?.(row)
              }
            )
          ]
        }
      );
    }
  });

  return columns;
}

/** 表格横向滚动宽度 */
export const CRM_SCHEDULE_SCROLL_X = 1900;
