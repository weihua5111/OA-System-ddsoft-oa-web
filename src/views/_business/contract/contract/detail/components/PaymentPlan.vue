<script setup lang="ts">
/**
 * 付款计划组件
 *
 * 显示合同的付款计划列表
 */
import { ref } from 'vue';
import { computed, h } from 'vue';
import { NButton, NCard, NDataTable, NEmpty, NIcon, NPopconfirm, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import { AddOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import type { PaymentPlanItem } from '../../types';

interface Props {
  /** 付款计划列表 */
  list: PaymentPlanItem[];
  /** 是否可编辑 */
  editable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  list: () => [],
  editable: false
});

const emit = defineEmits<{
  (e: 'add'): void;
  (e: 'delete', item: PaymentPlanItem): void;
  (e: 'edit', item: PaymentPlanItem): void;
}>();

/** 表格列定义 */
const columns: DataTableColumns<PaymentPlanItem> = [
  {
    title: '批次',
    key: 'sequenceNo',
    width: 80,
    align: 'center'
  },
  {
    title: '付款比例',
    key: 'ratio',
    width: 100,
    align: 'right',
    render(row) {
      return row.ratio ? `${row.ratio}%` : '-';
    }
  },
  {
    title: '付款金额',
    key: 'amount',
    width: 120,
    align: 'right',
    render(row) {
      return row.amount ? `￥${row.amount.toLocaleString(getLocale())}` : '-';
    }
  },
  {
    title: '付款条件',
    key: 'condition',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '付款方式',
    key: 'paymentMethod',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '验收标准',
    key: 'acceptanceStandard',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '结算方式',
    key: 'settlementMethod',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '账期',
    key: 'accountPeriod',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '任务时间',
    key: 'taskTime',
    width: 120,
    render(row) {
      return row.taskTime ? row.taskTime.substring(0, 10) : '-';
    }
  },
  {
    title: '付款状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const statusMap: Record<string, { label: string; type: 'default' | 'success' | 'warning' | 'error' }> = {
        '0': { label: '待付款', type: 'warning' },
        '1': { label: '已付款', type: 'success' },
        '2': { label: '已逾期', type: 'error' }
      };
      const status = statusMap[row.status || '0'] || statusMap['0'];
      return h(
        NTag,
        {
          type: status.type,
          size: 'small',
          round: true
        },
        { default: () => status.label }
      );
    }
  },
  {
    title: '备注',
    key: 'remarks',
    width: 150,
    ellipsis: { tooltip: true }
  }
];

/** 如果可编辑，添加操作列 */
const tableColumns = computed(() => {
  if (props.editable) {
    return [
      ...columns,
      {
        title: '操作',
        key: 'actions',
        width: 100,
        fixed: 'right',
        render(row) {
          return h(
            NSpace,
            { size: 'small' },
            {
              default: () => [
                h(
                  NButton,
                  {
                    size: 'small',
                    type: 'primary',
                    text: true,
                    onClick: () => emit('edit', row)
                  },
                  { default: () => '编辑' }
                ),
                h(
                  NPopconfirm,
                  {
                    onPositiveClick: () => emit('delete', row)
                  },
                  {
                    trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '删除' }),
                    default: () => '确定删除该计划？'
                  }
                )
              ]
            }
          );
        }
      }
    ];
  }
  return columns;
});
</script>

<template>
  <NCard title="收款/付款计划" :bordered="false">
    <template #header-extra>
      <NButton v-if="editable" size="small" type="primary" @click="emit('add')">
        <template #icon>
          <NIcon :component="AddOutline" aria-hidden="true" />
        </template>
        添加计划
      </NButton>
    </template>

    <NDataTable
      :columns="tableColumns"
      :data="list"
      :pagination="false"
      size="small"
      :row-key="(row: PaymentPlanItem) => row.id || Math.random()"
      striped
    />

    <NEmpty v-if="list.length === 0" description="暂无付款计划" />
  </NCard>
</template>

<style scoped>
:deep(.n-card-header) {
  padding-bottom: 8px;
}
</style>
