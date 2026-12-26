<script setup lang="ts">
/**
 * 流程监控表格 - 子组件
 * @description 流程监控列表的数据表格和操作列
 */
import { computed, h } from 'vue';
import type { VNode } from 'vue';
import { NButton, NDataTable, NDropdown, NIcon, NPopconfirm, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns, DropdownOption } from 'naive-ui';
import {
  ClockCircleOutlined,
  DeleteOutlined,
  MoreOutlined,
  PauseCircleOutlined,
  UndoOutlined,
  UserAddOutlined
} from '@vicons/antd';

interface MonitorRow {
  instid?: string;
  procid?: string;
  stepid?: string;
  formid?: string;
  frmver?: string;
  sn?: string;
  name?: string;
  startuser?: string;
  startdate?: string;
  urgency?: string;
  curhandler?: string;
  curstep?: string;
  status?: number;
  deleteStatus?: number;
  holdUpStatus?: number;
  taskid?: string;
}

interface Props {
  data: MonitorRow[];
  loading: boolean;
  pagination: {
    page: number;
    pageSize: number;
  };
  onView: (row: MonitorRow) => void;
  onTransfer: (row: MonitorRow) => void;
  onStop: (row: MonitorRow) => void;
  onDelete: (row: MonitorRow) => void;
  onRestore: (row: MonitorRow) => void;
  onDeleteThorough: (row: MonitorRow) => void;
  onSuspend: (row: MonitorRow) => void;
  onAddTempSignUser: (row: MonitorRow) => void;
  onDropdownAction?: (key: string, row: MonitorRow) => void;
  onScheduledSubmit?: (row: MonitorRow) => void;
}

const props = defineProps<Props>();

const emit = defineEmits(['update:loading']);

const loading = computed({
  get: () => props.loading,
  set: (val: boolean) => emit('update:loading', val)
});

const columns = computed<DataTableColumns<MonitorRow>>(() => [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => (props.pagination.page - 1) * props.pagination.pageSize + index + 1
  },
  {
    title: '流水号',
    key: 'sn',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '工作名称',
    key: 'name',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '发起人',
    key: 'startuser',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '创建日期',
    key: 'startdate',
    width: 170,
    ellipsis: { tooltip: true }
  },
  {
    title: '紧急程度',
    key: 'urgency',
    width: 100,
    render: row => {
      const isGeneral = row.urgency === '一般';
      return h(NTag, { type: isGeneral ? 'info' : 'error', size: 'small' }, () => row.urgency);
    }
  },
  {
    title: '当前办理人',
    key: 'curhandler',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '当前步骤',
    key: 'curstep',
    width: 120,
    ellipsis: { tooltip: true },
    render: row => {
      const children: ReturnType<typeof h>[] = [h('span', {}, row.curstep || '-')];
      if (row.deleteStatus === 1) {
        children.push(h('br'));
        children.push(h('span', { style: { color: 'red' } }, '已删除'));
      }
      return h('div', {}, children);
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => {
      // 20260803-统一状态映射：与 approval/index.vue 对齐
      let statusText = '';
      let statusType: 'info' | 'success' | 'warning' | 'error' = 'info';
      switch (row.status) {
        case 1:
          statusText = '进行中';
          statusType = 'info';
          break;
        case 2:
          // 挂起由 hold_up_status 表达，status=2 是执行中
          statusText = '办理中';
          statusType = 'warning';
          break;
        case 3:
          statusText = '已完成';
          statusType = 'success';
          break;
        // 20261201-chenweihua：9 在库里是管理员终止（与在用监控页同口径），不是退回
        case 4:
          statusText = '已取消';
          statusType = 'warning';
          break;
        case 9:
          statusText = '已结束';
          statusType = 'error';
          break;
        case 99:
          statusText = '已作废';
          statusType = 'error';
          break;
        default:
          statusText = '进行中';
          statusType = 'info';
      }
      return h(NTag, { type: statusType, size: 'small' }, () => statusText);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 320,
    fixed: 'right',
    render: row => {
      const buttons: VNode[] = [];
      const dropdownOptions: DropdownOption[] = [];

      // 查看
      buttons.push(h(NButton, { size: 'small', type: 'primary', onClick: () => props.onView(row) }, () => '查看'));

      // 转交
      if (row.status !== 3 && row.deleteStatus !== 1) {
        buttons.push(h(NButton, { size: 'small', onClick: () => props.onTransfer(row) }, () => '转交'));
      }

      // 终止
      if (row.status !== 3 && row.deleteStatus !== 1) {
        buttons.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => props.onStop(row)
            },
            {
              trigger: () => h(NButton, { size: 'small', type: 'warning' }, () => '终止'),
              default: () => '确认要终止该业务实例吗？'
            }
          )
        );
      }

      // 删除/恢复
      if (row.deleteStatus === 1) {
        buttons.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => props.onRestore(row)
            },
            {
              trigger: () => h(NButton, { size: 'small', type: 'success' }, () => '恢复'),
              default: () => '确认恢复该流程实例？'
            }
          )
        );
      } else {
        dropdownOptions.push({
          label: '删除',
          key: 'delete',
          icon: () => h(NIcon, null, { default: () => h(DeleteOutlined) })
        });
      }

      // 更多操作下拉菜单
      dropdownOptions.push({
        label: '彻底删除',
        key: 'deleteThorough',
        icon: () => h(NIcon, null, { default: () => h(DeleteOutlined) })
      });

      if (row.status !== 3 && row.deleteStatus !== 1) {
        dropdownOptions.push({
          label: row.holdUpStatus === 1 ? '取消挂起' : '挂起',
          key: 'suspend',
          icon: () => h(NIcon, null, { default: () => (row.holdUpStatus === 1 ? UndoOutlined : PauseCircleOutlined) })
        });
        dropdownOptions.push({
          label: '增加临时经办人',
          key: 'addTempSign',
          icon: () => h(NIcon, null, { default: () => h(UserAddOutlined) })
        });
        // 定时提交
        dropdownOptions.push({
          label: '定时提交',
          key: 'scheduledSubmit',
          icon: () => h(NIcon, null, { default: () => h(ClockCircleOutlined) })
        });
      }

      buttons.push(
        h(
          NDropdown,
          {
            trigger: 'click',
            options: dropdownOptions,
            onSelect: (key: string) => props.onDropdownAction?.(key, row)
          },
          {
            default: () =>
              h(
                NButton,
                { size: 'small' },
                {
                  default: () =>
                    h(
                      NSpace,
                      { align: 'center', size: 'small' },
                      {
                        default: () => [h('span', '更多'), h(NIcon, null, { default: () => h(MoreOutlined) })]
                      }
                    )
                }
              )
          }
        )
      );

      return h(NSpace, { size: 'small' }, () => buttons);
    }
  }
]);
</script>

<template>
  <NDataTable
    v-model:loading="loading"
    :columns="columns"
    :data="data"
    :pagination="pagination"
    :row-key="(row: MonitorRow) => row.instid || ''"
    :scroll-x="1400"
    striped
  />
</template>
