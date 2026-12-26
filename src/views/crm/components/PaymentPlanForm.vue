<script setup lang="ts">
/**
 * 回款计划表单组件（可复用）
 * @author chenweihua
 * @date 2026-04-24
 */
import { computed, ref, watch } from 'vue';
import { h } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumn, DataTableColumns } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:modelValue': [value: PaymentPlanItem[]];
  'open-editor': [index: number | null];
  'delete-item': [index: number];
}>();

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

defineOptions({ name: 'PaymentPlanForm' });

/** 回款计划项 */
export interface PaymentPlanItem {
  id?: string;
  planAmount: number;
  planDate: number | null;
  actualAmount: number;
  actualDate: number | null;
  status: 'pending' | 'partial' | 'completed' | 'overdue';
  remark: string;
}

interface Props {
  modelValue: PaymentPlanItem[];
  readonly?: boolean;
}

const message = useMessage();

/** 内部计划列表 */
const planList = ref<PaymentPlanItem[]>([]);

/** 初始化列表 */
watch(
  () => props.modelValue,
  val => {
    if (!val || !Array.isArray(val)) {
      planList.value = [];
      return;
    }
    planList.value = JSON.parse(JSON.stringify(val));
  },
  { immediate: true, deep: true }
);

/** 状态颜色 */
const statusColors: Record<string, string> = {
  pending: '#3b82f6',
  partial: '#f59e0b',
  completed: '#10b981',
  overdue: '#ef4444'
};

/** 状态标签 */
const statusLabels: Record<string, string> = {
  pending: '待回款',
  partial: '部分回款',
  completed: '已回款',
  overdue: '已逾期'
};

/** 总计 */
const totalPlanAmount = computed(() => planList.value.reduce((s, p) => s + (p.planAmount || 0), 0));
const totalActualAmount = computed(() => planList.value.reduce((s, p) => s + (p.actualAmount || 0), 0));

/** 表格列 */
const columns: DataTableColumns<PaymentPlanItem> = [
  {
    title: '计划金额',
    key: 'planAmount',
    width: 130,
    align: 'right',
    render(row) {
      return row.planAmount ? `¥${row.planAmount.toLocaleString(getLocale())}` : '-';
    }
  },
  {
    title: '计划回款日期',
    key: 'planDate',
    width: 130,
    render(row) {
      if (!row.planDate) return '-';
      return new Date(row.planDate).toLocaleDateString(getLocale());
    }
  },
  {
    title: '实际金额',
    key: 'actualAmount',
    width: 130,
    align: 'right',
    render(row) {
      return row.actualAmount ? `¥${row.actualAmount.toLocaleString(getLocale())}` : '-';
    }
  },
  {
    title: '实际回款日期',
    key: 'actualDate',
    width: 130,
    render(row) {
      if (!row.actualDate) return '-';
      return new Date(row.actualDate).toLocaleDateString(getLocale());
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const color = statusColors[row.status] || '#6b7280';
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          round: true,
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => statusLabels[row.status] || row.status }
      );
    }
  },
  {
    title: '备注',
    key: 'remark',
    ellipsis: { tooltip: true },
    render(row) {
      return row.remark || '-';
    }
  }
];

// 操作列
const actionColumn: DataTableColumn<PaymentPlanItem> = {
  title: '操作',
  key: 'actions',
  width: 100,
  fixed: 'right',
  render(_row, index) {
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
              disabled: props.readonly,
              onClick: () => emit('open-editor', index)
            },
            { default: () => '编辑' }
          ),
          h(
            NPopconfirm,
            {
              onPositiveClick: () => emit('delete-item', index)
            },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    size: 'small',
                    type: 'error',
                    text: true,
                    disabled: props.readonly
                  },
                  { default: () => '删除' }
                ),
              default: () => '确定删除该回款计划？'
            }
          )
        ]
      }
    );
  }
};

const tableColumns = computed(() => {
  return props.readonly ? columns : [...columns, actionColumn as any];
});

/** 打开新增 */
function handleAdd() {
  emit('open-editor', null);
}

/** 暴露列表供父组件访问（编辑/删除已通过事件处理） */
defineExpose({
  planList
});
</script>

<template>
  <div class="payment-plan-section">
    <NDivider>回款计划</NDivider>

    <!-- 汇总信息 -->
    <div v-if="planList.length > 0" class="mb-3 flex gap-4">
      <NAlert type="info" :show-icon="false" size="small" class="flex-1">
        <span class="text-gray-500">计划总额：</span>
        <span class="font-medium">¥{{ formatNumber(totalPlanAmount) }}</span>
      </NAlert>
      <NAlert type="success" :show-icon="false" size="small" class="flex-1">
        <span class="text-gray-500">已回总额：</span>
        <span class="font-medium">¥{{ formatNumber(totalActualAmount) }}</span>
      </NAlert>
    </div>

    <!-- 空状态 -->
    <NEmpty v-if="planList.length === 0" description="暂无回款计划，点击下方按钮添加" size="small" />

    <!-- 计划列表 -->
    <NDataTable
      v-else
      :columns="tableColumns"
      :data="planList"
      :pagination="false"
      size="small"
      :bordered="false"
      :row-key="(row: PaymentPlanItem) => row.id ?? planList.indexOf(row)"
      striped
      class="mb-3"
    />

    <!-- 添加按钮 -->
    <NButton v-if="!readonly" type="primary" ghost size="small" @click="handleAdd">
      <template #icon>
        <NIcon :component="AddOutline" aria-hidden="true" />
      </template>
      添加回款计划
    </NButton>
  </div>
</template>

<style scoped>
.payment-plan-section {
  margin-top: 8px;
}
</style>
