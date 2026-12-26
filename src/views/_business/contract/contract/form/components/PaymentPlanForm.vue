<script setup lang="ts">
/**
 * 付款计划表单组件
 *
 * 提供付款计划的管理功能
 */
import { computed, ref } from 'vue';
import { h } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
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
// 2026-11-04 chenweihua：新增按钮图标未引入导致 NIcon 渲染为空 <i>，SVG 不显示
import { AddOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import type { ContractFormData, PaymentPlanItem } from '../../types';

/**
 * 本组件在 ContractFormData 之外维护付款计划子表（共享表单类型未声明该字段），
 * 视图侧交叉补全为可选字段，仅类型层面，运行时对象结构不变。
 */
type PaymentPlanFormModel = ContractFormData & {
  paymentPlanList?: PaymentPlanItem[];
};

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: PaymentPlanFormModel): void;
}>();

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

interface Props {
  /** 表单数据 */
  modelValue: PaymentPlanFormModel;
}

const message = useMessage();

/** 付款计划列表 */
const paymentPlanList = computed({
  get: () => props.modelValue.paymentPlanList || [],
  set: val => {
    emit('update:modelValue', {
      ...props.modelValue,
      paymentPlanList: val
    });
  }
});

/**
 * 计划类型文案（2026-11-04 chenweihua：paymentType '2'=付款，默认 '1'=收款；
 * 卡片标题、表格列名、状态标签、编辑弹窗文案均随付款类型联动）
 */
const typeLabel = computed(() => (props.modelValue.paymentType === '2' ? '付款' : '收款'));

/** 编辑弹窗显示状态 */
const editModalVisible = ref(false);

/** 当前编辑的索引 */
const editingIndex = ref<number | null>(null);

/** 编辑表单数据 */
const editForm = ref<PaymentPlanItem>({
  sequenceNo: 1,
  ratio: 0,
  amount: 0,
  condition: '',
  paymentMethod: '',
  acceptanceStandard: '',
  settlementMethod: '',
  accountPeriod: '',
  taskTime: '',
  reminder: '',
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

/** 表格列定义（随付款类型联动，typeLabel 变化时自动重算） */
const columns = computed<DataTableColumns<PaymentPlanItem>>(() => [
  {
    title: '批次',
    key: 'sequenceNo',
    width: 60,
    align: 'center'
  },
  {
    title: `${typeLabel.value}比例(%)`,
    key: 'ratio',
    width: 100,
    align: 'right',
    render(row) {
      return row.ratio ? `${row.ratio}%` : '-';
    }
  },
  {
    title: `${typeLabel.value}金额`,
    key: 'amount',
    width: 120,
    align: 'right',
    render(row) {
      return row.amount ? `￥${row.amount.toLocaleString(getLocale())}` : '-';
    }
  },
  {
    title: `${typeLabel.value}条件`,
    key: 'condition',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: `${typeLabel.value}方式`,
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
    title: `${typeLabel.value}状态`,
    key: 'status',
    width: 90,
    align: 'center',
    render(row) {
      const statusMap: Record<string, { label: string; type: 'default' | 'success' | 'warning' | 'error' }> = {
        '0': { label: `待${typeLabel.value}`, type: 'warning' },
        '1': { label: `已${typeLabel.value}`, type: 'success' },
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
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render(row, index) {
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
                onClick: () => handleEdit(index, row)
              },
              { default: () => '编辑' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(index)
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
]);

/** 总批次 */
const totalBatches = computed(() => paymentPlanList.value.length);

/** 打开新增弹窗 */
function handleAdd() {
  editingIndex.value = null;
  editForm.value = {
    sequenceNo: totalBatches.value + 1,
    ratio: 0,
    amount: 0,
    condition: '',
    paymentMethod: '',
    acceptanceStandard: '',
    settlementMethod: '',
    accountPeriod: '',
    taskTime: '',
    reminder: '',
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

/** 删除计划 */
function handleDelete(index: number) {
  const list = [...paymentPlanList.value];
  list.splice(index, 1);
  // 重新编号
  list.forEach((item, i) => {
    item.sequenceNo = i + 1;
  });
  paymentPlanList.value = list;
  message.success('删除成功');
}

/** 确认编辑 */
function handleConfirm() {
  const list = [...paymentPlanList.value];

  // 计算付款金额
  if (editForm.value.ratio && props.modelValue.contractMoney) {
    editForm.value.amount = (props.modelValue.contractMoney * editForm.value.ratio) / 100;
  }

  if (editingIndex.value !== null) {
    // 更新
    list[editingIndex.value] = { ...editForm.value };
  } else {
    // 新增
    list.push({ ...editForm.value });
  }

  paymentPlanList.value = list;
  editModalVisible.value = false;
  message.success(editingIndex.value !== null ? '更新成功' : '添加成功');
}

/** 取消编辑 */
function handleCancel() {
  editModalVisible.value = false;
}

/** 复制一行 */
function handleCopy(index: number) {
  const list = [...paymentPlanList.value];
  const item = { ...list[index] };
  item.id = undefined; // 新行
  item.sequenceNo = list.length + 1;
  item.status = '0'; // 重置状态
  list.push(item);
  paymentPlanList.value = list;
}

/** 计算总付款比例 */
const totalRatio = computed(() => {
  return paymentPlanList.value.reduce((sum, item) => sum + (item.ratio || 0), 0);
});

/** 计算总付款金额 */
const totalAmount = computed(() => {
  return paymentPlanList.value.reduce((sum, item) => sum + (item.amount || 0), 0);
});
</script>

<template>
  <div class="payment-plan-form">
    <!-- 2026-11-04 chenweihua：区块标题已由父组件以轻量样式呈现，卡片不再重复显示标题 -->
    <NCard :bordered="false" size="small">
      <!--
        naive-ui 在没有 title/header 时不渲染卡片头部，header-extra 插槽会一并失效，
        故「添加计划」按钮移入汇总行右侧，同时少一行头部高度
      -->
      <div class="plan-summary">
        <!--
          20261104-chenweihua title 插槽：父组件把「收款/付款计划」标题放到汇总行左侧，
          标题与统计标签同行，省掉标题独占的一行。不传该插槽则本行只剩统计，兼容其它调用方。
        -->
        <slot name="title" />
        <NTag type="info" size="small">总批次：{{ totalBatches }}</NTag>
        <NTag type="warning" size="small">总比例：{{ totalRatio }}%</NTag>
        <NTag type="success" size="small">总金额：￥{{ formatNumber(totalAmount) }}</NTag>
        <NButton class="plan-add-btn" size="small" type="primary" @click="handleAdd">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          添加计划
        </NButton>
      </div>

      <!-- 2026-11-04 chenweihua：表格自带「无数据」空态已足够，去掉自定义 NEmpty，避免两个空态重复 -->
      <NDataTable
        :columns="columns"
        :data="paymentPlanList"
        :pagination="false"
        size="small"
        :row-key="(row: PaymentPlanItem) => row.id || `new-${paymentPlanList.indexOf(row)}`"
        striped
      />
    </NCard>

    <!-- 编辑弹窗 -->
    <NModal
      v-model:show="editModalVisible"
      preset="card"
      :title="editingIndex !== null ? `编辑${typeLabel}计划` : `添加${typeLabel}计划`"
      style="width: 600px"
    >
      <NForm label-placement="left" label-width="100">
        <NFormItem label="批次号">
          <NInputNumber v-model:value="editForm.sequenceNo" :min="1" :precision="0" style="width: 100%" />
        </NFormItem>

        <NFormItem :label="`${typeLabel}比例(%)`">
          <NInputNumber v-model:value="editForm.ratio" :min="0" :max="100" :precision="2" style="width: 100%">
            <template #suffix>%</template>
          </NInputNumber>
        </NFormItem>

        <NFormItem :label="`${typeLabel}金额`">
          <NInputNumber v-model:value="editForm.amount" :min="0" :precision="2" style="width: 100%">
            <template #suffix>元</template>
          </NInputNumber>
        </NFormItem>

        <NFormItem :label="`${typeLabel}条件`">
          <NInput v-model:value="editForm.condition" :placeholder="`请输入${typeLabel}条件`" />
        </NFormItem>

        <NFormItem :label="`${typeLabel}方式`">
          <NSelect
            v-model:value="editForm.paymentMethod"
            :options="paymentMethodOptions"
            placeholder="请选择"
            clearable
            style="width: 100%"
          />
        </NFormItem>

        <NFormItem label="验收标准">
          <NInput v-model:value="editForm.acceptanceStandard" type="textarea" placeholder="请输入验收标准" :rows="2" />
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
          <NInput v-model:value="editForm.accountPeriod" placeholder="请输入账期" />
        </NFormItem>

        <NFormItem label="任务时间">
          <NDatePicker
            v-model:formatted-value="editForm.taskTime"
            type="date"
            clearable
            style="width: 100%"
            @update:formatted-value="(v: string) => (editForm.taskTime = v)"
          />
        </NFormItem>

        <NFormItem label="备注">
          <NInput v-model:value="editForm.remarks" type="textarea" placeholder="请输入备注" :rows="2" />
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleCancel">取消</NButton>
          <NButton type="primary" @click="handleConfirm">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
/* 2026-11-04 chenweihua：区块改为卡片布局后留白由卡片负责，去掉组件自身上下内边距 */
.payment-plan-form {
  padding: 0;
}

.plan-summary {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
  padding: 8px 12px;
  background: #f9f9f9;
  border-radius: 8px;
}

/* 2026-11-04 chenweihua：无卡片标题后按钮靠在汇总行右端，替代原 header-extra 位置 */
.plan-add-btn {
  margin-left: auto;
}
</style>
