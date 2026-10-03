<script setup lang="ts">
/**
 * 列表视图组件
 */
import { h } from 'vue';
import { NButton, NDataTable, NDropdown, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { MeetingDetail } from '../../types';

const props = defineProps<{
  data: MeetingDetail[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: 'action', action: string, meeting: MeetingDetail): void;
  (e: 'click', meeting: MeetingDetail): void;
}>();

/** 获取状态类型 */
function getStatusType(status?: string): 'default' | 'info' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
    未开始: 'default',
    即将开始: 'warning',
    进行中: 'info',
    已完成: 'success'
  };
  return map[status || ''] || 'default';
}

/** 表格列定义 */
const columns: DataTableColumns<MeetingDetail> = [
  {
    title: '会议名称',
    key: 'title',
    width: 220,
    ellipsis: { tooltip: true },
    render(row) {
      return h('div', { class: 'meeting-title-cell' }, [
        h(
          'span',
          {
            class: 'meeting-title-link',
            onClick: () => emit('click', row)
          },
          row.title
        )
      ]);
    }
  },
  {
    title: '会议室',
    key: 'room.name',
    width: 120
  },
  {
    title: '会议状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      return h(
        NTag,
        {
          type: getStatusType(row.status),
          size: 'small',
          round: true
        },
        { default: () => row.status || '' }
      );
    }
  },
  {
    title: '开始时间',
    key: 'beginDate',
    width: 180,
    align: 'center'
  },
  {
    title: '结束时间',
    key: 'endDate',
    width: 180,
    align: 'center'
  },
  {
    title: '报名截止',
    key: 'deadline',
    width: 180,
    align: 'center'
  },
  {
    title: '新建人',
    key: 'createBy.name',
    width: 100,
    align: 'center'
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    align: 'center',
    render(row) {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            ...(row._action1 || []).map((action: string) =>
              h(
                NButton,
                {
                  size: 'small',
                  type: 'primary',
                  text: true,
                  onClick: () => emit('action', action, row)
                },
                { default: () => action }
              )
            ),
            ...(row._action2?.length > 0
              ? [
                  h(
                    NDropdown,
                    {
                      options: row._action2.map((a: string) => ({ label: a, key: a })),
                      onSelect: (key: string) => emit('action', key, row),
                      trigger: 'click'
                    },
                    {
                      default: () => h(NButton, { size: 'small', text: true }, { default: () => '更多' })
                    }
                  )
                ]
              : [])
          ]
        }
      );
    }
  }
];
</script>

<template>
  <NDataTable
    :columns="columns"
    :data="data"
    :loading="loading"
    :row-key="(row: MeetingDetail) => row.id"
    :pagination="false"
    striped
  />
</template>
