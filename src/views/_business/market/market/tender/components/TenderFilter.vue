<template>
  <div class="tender-filter">
    <n-card :bordered="false" class="filter-card">
      <!-- 地区选择 -->
      <div class="filter-item">
        <span class="filter-label">地区</span>
        <n-select
          v-model:value="filterData.region"
          :options="regionOptions"
          placeholder="选择地区"
          clearable
          style="width: 140px"
          @update:value="handleChange"
        />
      </div>

      <!-- 行业分类 -->
      <div class="filter-item">
        <span class="filter-label">行业</span>
        <n-select
          v-model:value="filterData.industry"
          :options="industryOptions"
          placeholder="选择行业"
          clearable
          style="width: 140px"
          @update:value="handleChange"
        />
      </div>

      <!-- 金额范围 -->
      <div class="filter-item">
        <span class="filter-label">金额</span>
        <n-input-number
          v-model:value="filterData.minBudget"
          :min="0"
          placeholder="最低"
          clearable
          style="width: 110px"
        />
        <span class="filter-separator">-</span>
        <n-input-number
          v-model:value="filterData.maxBudget"
          :min="0"
          placeholder="最高"
          clearable
          style="width: 110px"
        />
        <span class="filter-unit">万元</span>
      </div>

      <!-- 日期范围 -->
      <div class="filter-item">
        <span class="filter-label">日期</span>
        <n-date-picker
          v-model:value="dateRange"
          type="daterange"
          clearable
          style="width: 260px"
          @update:value="handleDateChange"
        />
      </div>

      <!-- 招标类型 -->
      <div class="filter-item">
        <span class="filter-label">类型</span>
        <n-select
          v-model:value="filterData.category"
          :options="categoryOptions"
          placeholder="选择类型"
          clearable
          style="width: 140px"
          @update:value="handleChange"
        />
      </div>

      <!-- 状态 -->
      <div class="filter-item">
        <span class="filter-label">状态</span>
        <n-select
          v-model:value="filterData.status"
          :options="statusOptions"
          placeholder="选择状态"
          clearable
          style="width: 120px"
          @update:value="handleChange"
        />
      </div>

      <!-- 操作按钮 -->
      <div class="filter-actions">
        <n-button type="primary" @click="handleSearch">
          <template #icon>
            <n-icon aria-hidden="true"><NIcon aria-hidden="true"><SearchOutline /></NIcon></n-icon>
          </template>
          搜索
        </n-button>
        <n-button @click="handleReset">重置</n-button>
      </div>
    </n-card>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch } from 'vue';
import { NCard, NSelect, NInputNumber, NDatePicker, NButton, NIcon } from 'naive-ui';

import {
  SearchOutline
} from '@vicons/ionicons5';;;

interface FilterData {
  region?: string | null;
  industry?: string | null;
  category?: string | null;
  status?: string | null;
  minBudget?: number | null;
  maxBudget?: number | null;
  startDate?: number | null;
  endDate?: number | null;
}

interface Props {
  modelValue?: FilterData;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => ({})
});

const emit = defineEmits<{
  (e: 'update:modelValue', val: FilterData): void;
  (e: 'search', val: FilterData): void;
  (e: 'reset'): void;
}>();

const filterData = reactive<FilterData>({
  region: null,
  industry: null,
  category: null,
  status: null,
  minBudget: null,
  maxBudget: null,
  startDate: null,
  endDate: null,
  ...props.modelValue
});

const dateRange = ref<[number, number] | null>(null);

// 选项数据
const regionOptions = [
  { label: '全部地区', value: '' },
  { label: '北京市', value: 'beijing' },
  { label: '上海市', value: 'shanghai' },
  { label: '广东省', value: 'guangdong' },
  { label: '浙江省', value: 'zhejiang' },
  { label: '江苏省', value: 'jiangsu' },
  { label: '四川省', value: 'sichuan' },
  { label: '湖北省', value: 'hubei' },
  { label: '山东省', value: 'shandong' }
];

const industryOptions = [
  { label: '全部行业', value: '' },
  { label: 'IT服务', value: 'it' },
  { label: '工程建设', value: 'engineering' },
  { label: '咨询服务', value: 'consulting' },
  { label: '货物采购', value: 'goods' },
  { label: '其他', value: 'other' }
];

const categoryOptions = [
  { label: '全部类型', value: '' },
  { label: '政府采购', value: 'government' },
  { label: '工程建设', value: 'engineering' },
  { label: 'IT服务', value: 'it' },
  { label: '咨询代理', value: 'consulting' }
];

const statusOptions = [
  { label: '全部状态', value: '' },
  { label: '报名中', value: 'pending' },
  { label: '进行中', value: 'ongoing' },
  { label: '已结束', value: 'finished' }
];

// 监听外部值变化
watch(() => props.modelValue, (val) => {
  Object.assign(filterData, val);
}, { deep: true });

// 日期变化处理
const handleDateChange = (val: [number, number] | null) => {
  if (val) {
    filterData.startDate = val[0];
    filterData.endDate = val[1];
  } else {
    filterData.startDate = null;
    filterData.endDate = null;
  }
  handleChange();
};

// 值变化处理
const handleChange = () => {
  emit('update:modelValue', { ...filterData });
  emit('search', { ...filterData });
};

// 搜索
const handleSearch = () => {
  emit('search', { ...filterData });
};

// 重置
const handleReset = () => {
  filterData.region = null;
  filterData.industry = null;
  filterData.category = null;
  filterData.status = null;
  filterData.minBudget = null;
  filterData.maxBudget = null;
  filterData.startDate = null;
  filterData.endDate = null;
  dateRange.value = null;
  emit('reset');
  emit('search', { ...filterData });
};
</script>

<style scoped>
.tender-filter {
  margin-bottom: 16px;
}

.filter-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.filter-card :deep(.n-card__content) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-label {
  font-size: 14px;
  color: #666;
  white-space: nowrap;
}

.filter-separator {
  color: #999;
}

.filter-unit {
  font-size: 13px;
  color: #999;
}

.filter-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
</style>
