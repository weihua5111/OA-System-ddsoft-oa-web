<script setup lang="ts">
/**
 * 流程定义表格 - 子组件
 * @description 流程定义列表的数据表格和操作列
 */
import { computed, h } from 'vue';
import type { VNode } from 'vue';
import { NButton, NDataTable, NPopconfirm, NSpace, NSwitch, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { FlowDefinition } from '@/service/api/workflow/types';

interface Props {
  data: FlowDefinition[];
  loading: boolean;
  pagination: {
    page: number;
    pageSize: number;
  };
  onEdit: (row: FlowDefinition) => void;
  onDelete: (row: FlowDefinition) => void;
  onRestore: (row: FlowDefinition) => void;
  onStepSetting: (row: FlowDefinition) => void;
  onPropertySettings: (row: FlowDefinition) => void;
  onGuideConfig: (row: FlowDefinition) => void;
  onBpmnEditor: (row: FlowDefinition) => void;
  onAuthority: (row: FlowDefinition) => void;
  onToggleExternalUse: (row: FlowDefinition) => void;
  onGetExternalUseAddress: (row: FlowDefinition) => void;
}

const props = defineProps<Props>();

const emit = defineEmits(['update:loading']);

const loading = computed({
  get: () => props.loading,
  set: (val: boolean) => emit('update:loading', val)
});

const columns = computed<DataTableColumns<FlowDefinition>>(() => [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => {
      return (props.pagination.page - 1) * props.pagination.pageSize + index + 1;
    }
  },
  {
    title: '业务名称',
    key: 'name',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: row => {
      return h('span', { style: { color: row.isDeleted ? 'red' : 'inherit' } }, row.name);
    }
  },
  {
    title: '版本号',
    key: 'version',
    width: 80,
    render: row => {
      return h('span', { style: { color: row.isDeleted ? 'red' : 'inherit' } }, `v${row.version}`);
    }
  },
  {
    title: '业务状态',
    key: 'status',
    width: 100,
    render: row => {
      if (row.isDeleted) {
        return h(NTag, { type: 'default', size: 'small' }, () => '已删除');
      }
      const isPublished = row.version > 0;
      return h(NTag, { type: isPublished ? 'success' : 'warning', size: 'small' }, () =>
        isPublished ? '已部署' : '未部署'
      );
    }
  },
  {
    title: '业务分类',
    key: 'categoryName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '创建人',
    key: 'creatorName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '创建日期',
    key: 'createTime',
    width: 170,
    ellipsis: { tooltip: true }
  },
  {
    title: '管理部门',
    key: 'deptName',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '外部使用',
    key: 'externalUse',
    width: 120,
    render: row => {
      if (row.isDeleted) return h('span', {}, '-');
      const children = [
        h(NSwitch, {
          modelValue: Boolean(row.externalUse),
          size: 'small',
          onUpdateValue: () => props.onToggleExternalUse(row)
        })
      ];
      if (row.externalUse === 1) {
        children.push(
          h(
            'a',
            {
              class: 'ml-2 text-primary cursor-pointer',
              onClick: (e: Event) => {
                e.stopPropagation();
                props.onGetExternalUseAddress(row);
              }
            },
            '获取地址'
          )
        );
      }
      return h('div', { class: 'flex items-center' }, children);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 400,
    fixed: 'right',
    render: row => {
      const buttons: VNode[] = [];

      // 属性设置
      buttons.push(h(NButton, { size: 'small', onClick: () => props.onPropertySettings(row) }, () => '属性'));

      // 步骤设置
      buttons.push(h(NButton, { size: 'small', type: 'info', onClick: () => props.onStepSetting(row) }, () => '步骤'));

      // 引导
      buttons.push(
        h(NButton, { size: 'small', type: 'warning', onClick: () => props.onGuideConfig(row) }, () => '引导')
      );

      // BPMN编辑器
      buttons.push(h(NButton, { size: 'small', onClick: () => props.onBpmnEditor(row) }, () => '编辑器'));

      // 权限
      buttons.push(
        h(NButton, { size: 'small', type: 'tertiary', onClick: () => props.onAuthority(row) }, () => '权限')
      );

      // 编辑
      buttons.push(h(NButton, { size: 'small', onClick: () => props.onEdit(row) }, () => '编辑'));

      // 删除/恢复
      if (row.isDeleted) {
        buttons.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => props.onRestore(row)
            },
            {
              trigger: () => h(NButton, { size: 'small', type: 'success' }, () => '恢复'),
              default: () => '确认恢复该流程？'
            }
          )
        );
      } else {
        buttons.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => props.onDelete(row)
            },
            {
              trigger: () => h(NButton, { size: 'small', type: 'error' }, () => '删除'),
              default: () => '确认删除该流程？'
            }
          )
        );
      }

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
    :row-key="(row: FlowDefinition) => row.id"
    :scroll-x="1600"
    striped
  />
</template>
