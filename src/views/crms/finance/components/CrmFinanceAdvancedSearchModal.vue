<script setup lang="ts">
/**
 * 回款管理 · 高级搜索面板
 *
 * 20261027-chenweihua：原型《回款管理》工具栏上有一个「高级搜索」按钮，
 * 点开是独立面板，里面 10 个条件 + 搜索 / 重置。
 * 面板里的条件与主筛选行**共用同一份筛选状态**（一个字段只能有一个区间），
 * 所以这里直接读写页面持有的 filters，不另外存一份。
 *
 * 20261030-chenweihua（BP-11）：十个条件**后端现在全部支持**
 * （回款类型 / 审批完成时间 / 逾期状态 / 订单所属部门 / 审批提交时间都在 BP-11 里补上了入参），
 * 控件全部启用 —— 留一个灰着的控件在页面上，用户会以为功能坏了。
 */
import { ref, watch } from 'vue';
import { NButton, NDatePicker, NForm, NFormItem, NInput, NModal, NSelect, NSpace } from 'naive-ui';
import {
  FINANCE_APPROVAL_STATUS_OPTIONS,
  FINANCE_OVERDUE_OPTIONS,
  FINANCE_PAYMENT_METHOD_OPTIONS,
  FINANCE_PAYMENT_TYPE_OPTIONS
} from '@/views/crms/finance/components/financeDict';
import type { PaymentFilters } from '@/views/crms/finance/components/financeFilters';
import { createPaymentFilters } from '@/views/crms/finance/components/financeFilters';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  show: boolean;
  filters: PaymentFilters;
  userOptions: CrmPickerOption[];
  deptOptions: { label: string; value: string }[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  search: [filters: PaymentFilters];
  reset: [];
}>();

/**
 * 面板内维护一份副本：用户改到一半点取消，不该把主页面的筛选状态一起改了。
 * 20261027-chenweihua：每次打开面板都从页面持有的 filters 重新拷一份，
 * 避免上一次没提交的改动残留到下一次。
 * 初始值用空筛选态而不是直接读 props —— props 在 setup 根作用域取值会丢响应性。
 */
const draft = ref<PaymentFilters>(createPaymentFilters());

watch(
  () => props.show,
  value => {
    if (value) draft.value = { ...props.filters };
  }
);

function patch<K extends keyof PaymentFilters>(key: K, value: PaymentFilters[K]): void {
  draft.value = { ...draft.value, [key]: value };
}

function handleSearch(): void {
  emit('search', { ...draft.value });
  emit('update:show', false);
}

function handleReset(): void {
  emit('reset');
  emit('update:show', false);
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ width: '1120px', maxHeight: '85vh' }"
    title="高级搜索"
    class="crm-finance-advanced"
    @update:show="v => emit('update:show', v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="112" :show-feedback="false">
      <NFormItem label="搜索关键词">
        <NInput
          :value="draft.keyword"
          placeholder="回款单号 / 订单 / 客户名称"
          clearable
          @update:value="v => patch('keyword', v)"
        />
      </NFormItem>

      <NFormItem label="订单所属人员">
        <NSelect
          :value="draft.ownerId"
          :options="props.userOptions"
          filterable
          clearable
          placeholder="选择人员"
          @update:value="v => patch('ownerId', v)"
        />
      </NFormItem>

      <NFormItem label="回款日期">
        <NDatePicker
          :formatted-value="draft.dateRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          clearable
          class="crm-finance-advanced__field"
          @update:formatted-value="v => patch('dateRange', v)"
        />
      </NFormItem>

      <NFormItem label="审批状态">
        <NSelect
          :value="draft.status"
          :options="FINANCE_APPROVAL_STATUS_OPTIONS"
          clearable
          placeholder="审批状态"
          @update:value="v => patch('status', v)"
        />
      </NFormItem>

      <NFormItem label="回款类型">
        <NSelect
          :value="draft.paymentType"
          :options="FINANCE_PAYMENT_TYPE_OPTIONS"
          clearable
          placeholder="回款类型"
          @update:value="v => patch('paymentType', v)"
        />
      </NFormItem>

      <NFormItem label="付款方式">
        <NSelect
          :value="draft.method"
          :options="FINANCE_PAYMENT_METHOD_OPTIONS"
          clearable
          placeholder="付款方式"
          @update:value="v => patch('method', v)"
        />
      </NFormItem>

      <NFormItem label="审批完成时间">
        <NDatePicker
          :formatted-value="draft.approveFinishRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          clearable
          class="crm-finance-advanced__field"
          @update:formatted-value="v => patch('approveFinishRange', v)"
        />
      </NFormItem>

      <NFormItem label="逾期状态">
        <NSelect
          :value="draft.overdueStatus"
          :options="FINANCE_OVERDUE_OPTIONS"
          clearable
          placeholder="逾期状态"
          @update:value="v => patch('overdueStatus', v)"
        />
      </NFormItem>

      <NFormItem label="订单所属部门">
        <NSelect
          :value="draft.deptId"
          :options="props.deptOptions"
          clearable
          placeholder="订单所属部门"
          @update:value="v => patch('deptId', v)"
        />
      </NFormItem>

      <NFormItem label="审批提交时间">
        <NDatePicker
          :formatted-value="draft.submitDateRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          clearable
          class="crm-finance-advanced__field"
          @update:formatted-value="v => patch('submitDateRange', v)"
        />
      </NFormItem>
    </NForm>

    <NSpace justify="end" class="crm-finance-advanced__footer">
      <NButton @click="handleReset">重置</NButton>
      <NButton type="primary" @click="handleSearch">搜索</NButton>
    </NSpace>
  </NModal>
</template>

<style scoped>
.crm-finance-advanced__footer {
  margin-top: 8px;
}

/**
 * 20261027-chenweihua：日期区间控件要撑满一格（NDescriptions 里的 label 宽度固定），
 * 用 class 而不是内联 style —— 内联 style 被仓库的 eslint 规则拦。
 */
.crm-finance-advanced__field {
  width: 100%;
}
</style>
