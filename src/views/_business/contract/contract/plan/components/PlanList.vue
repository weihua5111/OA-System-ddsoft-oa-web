<script setup lang="ts">
/**
 * 计划列表组件
 *
 * 显示合同的付款/收款计划列表
 */
import { ref } from 'vue';
import { h } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import { AddOutline, RefreshOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import type { PaymentPlanItem } from '../../types';
import { deletePaymentPlan, fetchPaymentPlanList, savePaymentPlan } from '../../api';

interface Props {
  /** 合同ID */
  contractId?: string;
  /** 计划列表 */
  list: PaymentPlanItem[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();

/** 编辑弹窗显示状态 */
const editModalVisible = ref(false);

/** 当前编辑的索引 */
const editingIndex = ref<number | null>(null);

/** 编辑表单数据 */
const editForm = ref<Partial<PaymentPlanItem>>({
  sequenceNo: 1,
  ratio: 0,
  amount: 0,
  condition: '',
  paymentMethod: '',
  acceptanceStandard: '',
  settlementMethod: '',
  accountPeriod: '',
  taskTime: '',
  remarks: '',
  status: '0'
});

/** 付款方式选项 */
const paymentMethodOptions = [
  { label: '银行转账', value: '银行转账' },
  { label: '现金', value: '现金' },
  { label: '支票', value: '支票' },
  { label: '电汇', value: '电汇' },
  { label: '承兑汇票', value: '承兑汇票' }
];

/** 结算方式选项 */
const settlementMethodOptions = [
  { label: '一次性结算', value: '一次性结算' },
  { label: '分期结算', value: '分期结算' },
  { label: '按进度结算', value: '按进度结算' }
];

/** 表格列定义 */
const columns: DataTableColumns<PaymentPlanItem> = [
  {
    title: '批次',
    key: 'sequenceNo',
    width: 60,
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
    width: 90,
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

/** 刷新数据 */
function handleRefresh() {
  emit('refresh');
}

/** 添加计划 */
function handleAdd() {
  editingIndex.value = null;
  editForm.value = {
    sequenceNo: (props.list.length || 0) + 1,
    ratio: 0,
    amount: 0,
    condition: '',
    paymentMethod: '',
    acceptanceStandard: '',
    settlementMethod: '',
    accountPeriod: '',
    taskTime: '',
    remarks: '',
    status: '0'
  };
  editModalVisible.value = true;
}

/** 编辑计划 */
function handleEdit(index: number, row: PaymentPlanItem) {
  editingIndex.value = index;
  editForm.value = { ...row };
  editModalVisible.value = true;
}

/** 确认保存 */
async function handleConfirm() {
  try {
    if (props.contractId) {
      const res = await savePaymentPlan({
        ...editForm.value,
        contractId: props.contractId
      } as PaymentPlanItem & { contractId: string });

      if (res?.code === '0' || res?.code === 0) {
        message.success(editingIndex.value !== null ? '更新成功' : '添加成功');
        editModalVisible.value = false;
        handleRefresh();
      } else {
        message.error(res.message || '保存失败');
      }
    } else {
      message.warning('缺少合同ID');
    }
  } catch (error) {
    console.error('保存失败:', error);
    message.error('保存失败');
  }
}

/** 删除计划 */
async function handleDelete(id: string) {
  try {
    await deletePaymentPlan(id);
    message.success('删除成功');
    handleRefresh();
  } catch (error) {
    console.error('删除失败:', error);
    message.error('删除失败');
  }
}
</script>

<template>
  <div class="plan-list">
    <div class="action-bar">
      <NButton size="small" type="primary" @click="handleAdd">
        <template #icon>
          <NIcon :component="AddOutline" aria-hidden="true" />
        </template>
        添加计划
      </NButton>
      <NButton size="small" @click="handleRefresh">
        <template #icon>
          <NIcon :component="RefreshOutline" aria-hidden="true" />
        </template>
        刷新
      </NButton>
    </div>

    <NDataTable
      :columns="columns"
      :data="list"
      :pagination="false"
      size="small"
      :row-key="(row: PaymentPlanItem) => row.id || Math.random()"
      striped
    />

    <NEmpty v-if="list.length === 0" description="暂无付款计划" />

    <!-- 编辑弹窗 -->
    <NModal
      v-model:show="editModalVisible"
      preset="card"
      :title="editingIndex !== null ? '编辑付款计划' : '添加付款计划'"
      style="width: 600px"
    >
      <NForm label-placement="left" label-width="100">
        <NFormItem label="批次号">
          <NInputNumber v-model:value="editForm.sequenceNo" :min="1" style="width: 100%" />
        </NFormItem>

        <NFormItem label="付款比例(%)">
          <NInputNumber v-model:value="editForm.ratio" :min="0" :max="100" :precision="2" style="width: 100%" />
        </NFormItem>

        <NFormItem label="付款金额">
          <NInputNumber v-model:value="editForm.amount" :min="0" :precision="2" style="width: 100%" />
        </NFormItem>

        <NFormItem label="付款条件">
          <NInput v-model:value="editForm.condition" placeholder="请输入" />
        </NFormItem>

        <NFormItem label="付款方式">
          <NSelect
            v-model:value="editForm.paymentMethod"
            :options="paymentMethodOptions"
            placeholder="请选择"
            clearable
            style="width: 100%"
          />
        </NFormItem>

        <NFormItem label="验收标准">
          <NInput v-model:value="editForm.acceptanceStandard" type="textarea" :rows="2" />
        </NFormItem>

        <NFormItem label="结算方式">
          <NSelect
            v-model:value="editForm.settlementMethod"
            :options="settlementMethodOptions"
            placeholder="请选择"
            clearable
            style="width: 100%"
          />
        </NFormItem>

        <NFormItem label="账期">
          <NInput v-model:value="editForm.accountPeriod" placeholder="请输入" />
        </NFormItem>

        <NFormItem label="备注">
          <NInput v-model:value="editForm.remarks" type="textarea" :rows="2" />
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="editModalVisible = false">取消</NButton>
          <NButton type="primary" @click="handleConfirm">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.plan-list {
  padding: 8px 0;
}

.action-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
}
</style>
