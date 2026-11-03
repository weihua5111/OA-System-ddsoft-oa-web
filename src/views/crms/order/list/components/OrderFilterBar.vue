<script setup lang="ts">
/**
 * 订单列表筛选区（结构级 1:1 对齐 Axure 原型《全部订单》）
 *
 * 20261027-chenweihua：主筛选行严格按原型：
 * 搜索关键词 / 审批状态 / 签单日期 / 付款方式 / 执行状态 / 查询 / 重置 / 高级搜索。
 *
 * <p>高级搜索面板（原型共 17 项）里，只有「输入搜索关键词 / 创建时间 / 归属人员 /
 * 签单日期 / 付款方式 / 执行状态 / 所属部门」在后端有对应字段，
 * 其余（创建人员 / 修改时间 / 最后跟进 / 到期日期 / 下次跟进 / 订单分类 / 订单类型 /
 * 开始日期 / 回款订单 / 开票订单）暂无数据源 —— 页面上不摆空控件，改为一行说明。
 */
import { ref } from 'vue';
import { CRM_DELIVERY_STATUS_LABEL, CRM_ORDER_STATUS_LABEL, CRM_PAY_STATUS_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import type { CrmDeliveryStatus, CrmOrderStatus, CrmPayStatus } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { OrderFilterValue } from '../filters';

interface Props {
  /** 客户下拉选项 */
  customerOptions: CrmPickerOption[];
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 客户选项加载中 */
  customerLoading: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  search: [];
  reset: [];
  customerSearch: [keyword: string];
}>();

/** 筛选态：双向绑定到页面 */
const form = defineModel<OrderFilterValue>('filters', { required: true });

/** 高级搜索面板是否展开 */
const advancedShow = ref(false);

const orderStatusOptions = buildCrmOptions(CRM_ORDER_STATUS_LABEL);
const payStatusOptions = buildCrmOptions(CRM_PAY_STATUS_LABEL);
const deliveryStatusOptions = buildCrmOptions(CRM_DELIVERY_STATUS_LABEL);

function onOrderStatusChange(value: string | null): void {
  form.value.orderStatus = value as CrmOrderStatus | null;
}

function onPayStatusChange(value: string | null): void {
  form.value.payStatus = value as CrmPayStatus | null;
}

function onDeliveryStatusChange(value: string | null): void {
  form.value.deliveryStatus = value as CrmDeliveryStatus | null;
}
</script>

<template>
  <div class="order-filter crm-filter-row">
    <div class="order-filter__row">
      <NInput
        :value="form.keyword"
        placeholder="搜索关键词"
        clearable
        class="order-filter__keyword"
        @update:value="v => (form.keyword = v ?? '')"
      />
      <NSelect
        :value="form.orderStatus"
        :options="orderStatusOptions"
        clearable
        placeholder="审批状态"
        class="order-filter__item"
        @update:value="onOrderStatusChange"
      />
      <NDatePicker
        :formatted-value="form.orderDateRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        clearable
        placeholder="签单日期"
        class="order-filter__date"
        @update:formatted-value="v => (form.orderDateRange = v)"
      />
      <NSelect
        :value="form.payStatus"
        :options="payStatusOptions"
        clearable
        placeholder="付款方式"
        class="order-filter__item"
        @update:value="onPayStatusChange"
      />
      <NSelect
        :value="form.deliveryStatus"
        :options="deliveryStatusOptions"
        clearable
        placeholder="执行状态"
        class="order-filter__item"
        @update:value="onDeliveryStatusChange"
      />
      <NSpace :size="8" :wrap="false">
        <NButton type="primary" @click="emit('search')">查询</NButton>
        <NButton @click="emit('reset')">重置</NButton>
        <NButton text type="primary" @click="advancedShow = !advancedShow">高级搜索</NButton>
      </NSpace>
    </div>

    <!-- 原型的「高级搜索」展开面板 -->
    <div v-if="advancedShow" class="order-filter__advanced">
      <NInput
        :value="form.keyword"
        placeholder="输入搜索关键词"
        clearable
        class="order-filter__keyword"
        @update:value="v => (form.keyword = v ?? '')"
      />
      <NSelect
        :value="form.customerId"
        :options="customerOptions"
        :loading="customerLoading"
        filterable
        remote
        clearable
        placeholder="关联客户"
        class="order-filter__item"
        @update:value="v => (form.customerId = v)"
        @search="emit('customerSearch', $event)"
      />
      <NSelect
        :value="form.ownerId"
        :options="userOptions"
        filterable
        clearable
        placeholder="归属人员"
        class="order-filter__item"
        @update:value="v => (form.ownerId = v)"
      />
      <NDatePicker
        :formatted-value="form.createRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        clearable
        placeholder="创建时间"
        class="order-filter__date"
        @update:formatted-value="v => (form.createRange = v)"
      />
      <NInput
        :value="form.deptId ?? ''"
        placeholder="所属部门"
        clearable
        class="order-filter__item"
        @update:value="v => (form.deptId = v)"
      />
      <NText depth="3" class="order-filter__note">
        原型高级搜索里的「创建人员 / 修改时间 / 最后跟进 / 到期日期 / 下次跟进 / 订单分类 / 订单类型 / 开始日期 /
        回款订单 / 开票订单」暂无对应数据源，未接入
      </NText>
    </div>
  </div>
</template>

<style scoped>
.order-filter__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.order-filter__keyword {
  width: 200px;
}

.order-filter__item {
  width: 150px;
}

.order-filter__date {
  width: 240px;
}

.order-filter__advanced {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 12px;
  margin-top: 4px;
  border-radius: 6px;
  background: rgb(var(--n-color-hover));
}

.order-filter__note {
  font-size: 12px;
}
</style>
