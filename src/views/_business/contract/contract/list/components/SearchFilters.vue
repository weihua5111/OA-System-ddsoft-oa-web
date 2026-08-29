<script setup lang="ts">
/**
 * 合同搜索筛选组件
 *
 * 提供合同列表的搜索和筛选功能
 */
import { ref, computed } from 'vue';
import {
  NInput,
  NSelect,
  NButton,
  NDatePicker,
  NForm,
  NFormItem,
  NSpace,
  NCollapse,
  NCollapseItem,
  NGrid,
  NGi
} from 'naive-ui';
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
    <NForm :inline="true" :show-feedback="false">
      <NGrid :cols="4" :x-gap="12" :y-gap="12">
        <NGi>
          <NFormItem label="合同名称" :show-label="false">
            <NInput
              v-model:value="searchKeyword"
              placeholder="请输入合同名称"
              clearable
              @keyup.enter="handleSearch"
            />
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem label="合同类型" :show-label="false">
            <NSelect
              v-model:value="contractType"
              :options="contractTypeOptions"
              placeholder="合同类型"
              clearable
            />
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem label="付款类型" :show-label="false">
            <NSelect
              v-model:value="paymentType"
              :options="paymentTypeOptions"
              placeholder="付款类型"
              clearable
            />
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem label="合同状态" :show-label="false">
            <NSelect
              v-model:value="statusFilter"
              :options="statusOptions"
              placeholder="合同状态"
              clearable
            />
          </NFormItem>
        </NGi>

        <!-- 高级搜索区域 -->
        <NGi v-if="advanced">
          <NFormItem label="签订时间" :show-label="false">
            <NDatePicker
              v-model:value="signDateRange"
              type="daterange"
              clearable
              style="width: 100%;"
            />
          </NFormItem>
        </NGi>

        <NGi v-if="advanced">
          <NFormItem label="负责人" :show-label="false">
            <NInput
              v-model:value="advancedParams.principalName"
              placeholder="负责人姓名"
              clearable
            />
          </NFormItem>
        </NGi>

        <NGi v-if="advanced">
          <NFormItem label="负责人部门" :show-label="false">
            <NInput
              v-model:value="advancedParams.principalOffice"
              placeholder="部门名称"
              clearable
            />
          </NFormItem>
        </NGi>

        <NGi v-if="advanced">
          <NFormItem label="负责人岗位" :show-label="false">
            <NInput
              v-model:value="advancedParams.principalPost"
              placeholder="岗位名称"
              clearable
            />
          </NFormItem>
        </NGi>

        <!-- 操作按钮 -->
        <NGi>
          <NSpace>
            <NButton type="primary" @click="handleSearch">搜索</NButton>
            <NButton @click="handleReset">重置</NButton>
            <NButton text type="primary" @click="toggleAdvanced">
              {{ advanced ? '收起' : '展开' }}
            </NButton>
          </NSpace>
        </NGi>
      </NGrid>
    </NForm>
  </div>
</template>

<style scoped>
.search-filters {
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

:deep(.n-form-item) {
  margin-bottom: 0;
}
</style>
