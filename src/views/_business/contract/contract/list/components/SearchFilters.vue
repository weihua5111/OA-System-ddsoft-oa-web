<script setup lang="ts">
/**
 * 合同搜索筛选组件
 *
 * 提供合同列表的搜索和筛选功能
 */
import { computed, ref } from 'vue';
// 2026-11-04 chenweihua：去掉 NForm/NGrid 栅格布局，改为内联定宽控件，放进列表工具栏后不再撑满整行
import { NButton, NDatePicker, NInput, NSelect, NSpace } from 'naive-ui';
import type { ContractQuery, ContractType, PaymentType } from '../../types';

interface Props {
  /** 查询参数 */
  queryParams: ContractQuery;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'search', params: ContractQuery): void;
  (e: 'reset'): void;
}>();

/** 高级搜索展开状态 */
const advanced = ref(false);

/** 合同类型选项 */
const contractTypeOptions = [
  { label: '全部类型', value: '' },
  { label: '正式合同', value: '1' },
  { label: '临时合同', value: '2' },
  { label: '编外合同', value: '3' }
];

/** 付款类型选项 */
const paymentTypeOptions = [
  { label: '全部', value: '' },
  { label: '收款', value: '1' },
  { label: '付款', value: '2' }
];

/** 状态选项 */
const statusOptions = [
  { label: '全部状态', value: '' },
  { label: '草稿', value: '0' },
  { label: '履行中', value: '1' },
  { label: '已违约', value: '2' },
  { label: '已到期', value: '3' },
  { label: '已完成', value: '4' },
  { label: '已归档', value: '5' }
];

/** 搜索关键字 */
const searchKeyword = ref(props.queryParams.name || '');

/** 合同类型 */
const contractType = ref<ContractType | ''>(props.queryParams.type || '');

/** 付款类型 */
const paymentType = ref<PaymentType | ''>(props.queryParams.paymentType || '');

/** 状态筛选 */
const statusFilter = ref(props.queryParams.status || '');

/** 签订时间范围 */
const signDateRange = ref<[number, number] | null>(null);

/** 高级搜索参数 */
const advancedParams = ref({
  principalName: '',
  principalOffice: '',
  principalPost: ''
});

/** 是否展开高级搜索 */
const isAdvanced = computed(() => advanced.value);

/** 执行搜索 */
function handleSearch() {
  const params: ContractQuery = {
    ...props.queryParams,
    pageNo: 1,
    name: searchKeyword.value || undefined,
    type: contractType.value || undefined,
    paymentType: paymentType.value || undefined,
    status: statusFilter.value || undefined
  };

  if (signDateRange.value) {
    const [start, end] = signDateRange.value;
    params.startSignTime = new Date(start).toISOString().split('T')[0];
    params.endSignTime = new Date(end).toISOString().split('T')[0];
  }

  if (advanced.value) {
    params.principalName = advancedParams.value.principalName || undefined;
    params.principalOffice = advancedParams.value.principalOffice || undefined;
    params.principalPost = advancedParams.value.principalPost || undefined;
  }

  emit('search', params);
}

/** 重置搜索 */
function handleReset() {
  searchKeyword.value = '';
  contractType.value = '';
  paymentType.value = '';
  statusFilter.value = '';
  signDateRange.value = null;
  advancedParams.value = {
    principalName: '',
    principalOffice: '',
    principalPost: ''
  };
  emit('reset');
}

/** 切换高级搜索 */
function toggleAdvanced() {
  advanced.value = !advanced.value;
}
</script>

<template>
  <div class="search-filters">
    <!-- 2026-11-04 chenweihua：控件使用固定窄宽度，容器自动换行，避免搜索框过宽 -->
    <NSpace wrap :size="[8, 8]" align="center">
      <NInput
        v-model:value="searchKeyword"
        class="filter-input"
        placeholder="请输入合同名称"
        clearable
        @keyup.enter="handleSearch"
      />

      <NSelect
        v-model:value="contractType"
        class="filter-select"
        :options="contractTypeOptions"
        placeholder="合同类型"
        clearable
      />

      <NSelect
        v-model:value="paymentType"
        class="filter-select"
        :options="paymentTypeOptions"
        placeholder="付款类型"
        clearable
      />

      <NSelect
        v-model:value="statusFilter"
        class="filter-select"
        :options="statusOptions"
        placeholder="合同状态"
        clearable
      />

      <!-- 高级搜索区域 -->
      <NDatePicker v-if="advanced" v-model:value="signDateRange" class="filter-date" type="daterange" clearable />

      <NInput
        v-if="advanced"
        v-model:value="advancedParams.principalName"
        class="filter-input"
        placeholder="负责人姓名"
        clearable
      />

      <NInput
        v-if="advanced"
        v-model:value="advancedParams.principalOffice"
        class="filter-input"
        placeholder="负责人部门"
        clearable
      />

      <NInput
        v-if="advanced"
        v-model:value="advancedParams.principalPost"
        class="filter-input"
        placeholder="负责人岗位"
        clearable
      />

      <!-- 操作按钮：align="center" 保证文字按钮与普通按钮垂直居中（2026-11-04 chenweihua） -->
      <NSpace :size="8" align="center">
        <NButton type="primary" @click="handleSearch">搜索</NButton>
        <NButton @click="handleReset">重置</NButton>
        <NButton text type="primary" @click="toggleAdvanced">
          {{ advanced ? '收起' : '展开' }}
        </NButton>
      </NSpace>
    </NSpace>
  </div>
</template>

<style scoped>
/* 2026-11-04 chenweihua：作为工具栏的一部分，不再单独占一块卡片区域 */
.search-filters {
  flex: 1 1 auto;
  min-width: 0;
}

.filter-input {
  width: 160px;
}

.filter-select {
  width: 112px;
}

.filter-date {
  width: 230px;
}
</style>
