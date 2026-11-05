<script setup lang="ts">
/**
 * 履约记录组件
 *
 * 显示合同的付款记录和履约跟踪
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
import type { PaymentRecord } from '../../types';
import { addPaymentRecord, deletePaymentRecord, fetchPaymentRecordList } from '../../api';

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

interface Props {
  /** 合同ID */
  contractId?: string;
  /** 记录列表 */
  list: PaymentRecord[];
}

const message = useMessage();

/** 编辑弹窗显示状态 */
const editModalVisible = ref(false);

/** 编辑表单数据 */
const editForm = ref<Partial<PaymentRecord>>({
  amount: 0,
  paymentTime: '',
  paymentMethod: '',
  payer: '',
  payee: '',
  remarks: ''
});

/** 付款方式选项 */
const paymentMethodOptions = [
  { label: '银行转账', value: '银行转账' },
  { label: '现金', value: '现金' },
  { label: '支票', value: '支票' },
  { label: '电汇', value: '电汇' },
  { label: '承兑汇票', value: '承兑汇票' }
];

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
    width: 100,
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
  },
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
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row.id!)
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

/** 刷新数据 */
function handleRefresh() {
  emit('refresh');
}

/** 打开添加弹窗 */
function handleAdd() {
  editForm.value = {
    amount: 0,
    paymentTime: '',
    paymentMethod: '',
    payer: '',
    payee: '',
    remarks: ''
  };
  editModalVisible.value = true;
}

/** 确认添加 */
async function handleConfirm() {
  if (!props.contractId) {
    message.warning('缺少合同ID');
    return;
  }

  try {
    const res = await addPaymentRecord({
      ...editForm.value,
      contractId: props.contractId
    } as PaymentRecord);

    if (res?.code === '0' || res?.code === 0) {
      message.success('添加成功');
      editModalVisible.value = false;
      handleRefresh();
    } else {
      message.error(res.message || '添加失败');
    }
  } catch (error) {
    console.error('添加失败:', error);
    message.error('添加失败');
  }
}

/** 删除记录 */
async function handleDelete(id: string) {
  try {
    await deletePaymentRecord(id);
    message.success('删除成功');
    handleRefresh();
  } catch (error) {
    console.error('删除失败:', error);
    message.error('删除失败');
  }
}

/** 计算总付款金额 */
const totalAmount = () => {
  return props.list.reduce((sum, item) => sum + (item.amount || 0), 0);
};
</script>

<template>
  <div class="followup-record">
    <div class="action-bar">
      <NButton size="small" type="primary" @click="handleAdd">
        <template #icon>
          <NIcon :component="AddOutline" aria-hidden="true" />
        </template>
        添加记录
      </NButton>
      <NButton size="small" @click="handleRefresh">
        <template #icon>
          <NIcon :component="RefreshOutline" aria-hidden="true" />
        </template>
        刷新
      </NButton>
      <div class="total-info">
        <NTag type="success" size="small">累计付款：￥{{ formatNumber(totalAmount()) }}</NTag>
      </div>
    </div>

    <NDataTable
      :columns="columns"
      :data="list"
      :pagination="false"
      size="small"
      :row-key="(row: PaymentRecord) => row.id || Math.random()"
      striped
    />

    <NEmpty v-if="list.length === 0" description="暂无付款记录" />

    <!-- 添加弹窗 -->
    <NModal v-model:show="editModalVisible" preset="card" title="添加付款记录" style="width: 500px">
      <NForm label-placement="left" label-width="80">
        <NFormItem label="付款金额" required>
          <NInputNumber v-model:value="editForm.amount" :min="0" :precision="2" style="width: 100%">
            <template #suffix>元</template>
          </NInputNumber>
        </NFormItem>

        <NFormItem label="付款时间" required>
          <NDatePicker
            v-model:formatted-value="editForm.paymentTime"
            type="date"
            clearable
            style="width: 100%"
            @update:formatted-value="(v: string) => (editForm.paymentTime = v)"
          />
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

        <NFormItem label="付款人">
          <NInput v-model:value="editForm.payer" placeholder="请输入" />
        </NFormItem>

        <NFormItem label="收款人">
          <NInput v-model:value="editForm.payee" placeholder="请输入" />
        </NFormItem>

        <NFormItem label="备注">
          <NInput v-model:value="editForm.remarks" type="textarea" :rows="2" placeholder="请输入" />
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
.followup-record {
  padding: 8px 0;
}

.action-bar {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 12px;
}

.total-info {
  margin-left: auto;
}
</style>
