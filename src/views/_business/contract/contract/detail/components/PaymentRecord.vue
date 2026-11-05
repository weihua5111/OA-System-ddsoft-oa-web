<script setup lang="ts">
/**
 * 付款记录组件
 *
 * 显示合同的付款记录列表
 */
import { h } from 'vue';
import { computed } from 'vue';
import { NButton, NCard, NDataTable, NEmpty, NIcon, NPopconfirm, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import { AddOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import type { PaymentRecord } from '../../types';

interface Props {
  /** 付款记录列表 */
  list: PaymentRecord[];
  /** 是否可编辑 */
  editable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  list: () => [],
  editable: false
});

const emit = defineEmits<{
  (e: 'add'): void;
  (e: 'delete', item: PaymentRecord): void;
  (e: 'edit', item: PaymentRecord): void;
}>();

/** 表格列定义 */
const columns: DataTableColumns<PaymentRecord> = [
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
    title: '付款时间',
    key: 'paymentTime',
    width: 120,
    render(row) {
      return row.paymentTime ? row.paymentTime.substring(0, 10) : '-';
    }
  },
  {
    title: '付款方式',
    key: 'paymentMethod',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '付款人',
    key: 'payer',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '收款人',
    key: 'payee',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '备注',
    key: 'remarks',
    width: 200,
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
        width: 120,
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
                    default: () => '确定删除该记录？'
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
  <NCard title="付款记录" :bordered="false">
    <template #header-extra>
      <NButton v-if="editable" size="small" type="primary" @click="emit('add')">
        <template #icon>
          <NIcon :component="AddOutline" aria-hidden="true" />
        </template>
        添加记录
      </NButton>
    </template>

    <NDataTable
      :columns="tableColumns"
      :data="list"
      :pagination="false"
      size="small"
      :row-key="(row: PaymentRecord) => row.id || Math.random()"
      striped
    />

    <NEmpty v-if="list.length === 0" description="暂无付款记录" />
  </NCard>
</template>
