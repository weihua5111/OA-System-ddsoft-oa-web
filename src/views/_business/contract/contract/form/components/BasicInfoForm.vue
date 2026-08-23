<script setup lang="ts">
/**
 * 基础信息表单组件
 *
 * 提供合同基础信息的编辑表单
 */
import { ref, watch } from 'vue';
import {
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NInputNumber,
  NDatePicker,
  NGrid,
  NGi,
  NButton,
  NSpace,
  NDivider
} from 'naive-ui';
import type { ContractFormData } from '../../types';

interface Props {
  /** 表单数据 */
  modelValue: ContractFormData;
  /** 项目列表 */
  projectList?: Array<{ id: string; name: string }>;
  /** 合同列表（用于选择父合同） */
  contractList?: Array<{ id: string; name: string }>;
}

const props = withDefaults(defineProps<Props>(), {
  projectList: () => [],
  contractList: () => []
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: ContractFormData): void;
}>();

/** 合同类型选项 */
const contractTypeOptions = [
  { label: '正式合同', value: '1' },
  { label: '临时合同', value: '2' },
  { label: '编外合同', value: '3' }
];

/** 付款类型选项 */
const paymentTypeOptions = [
  { label: '收款', value: '1' },
  { label: '付款', value: '2' }
];

/** 采购来源选项 */
const purchaseOptions = [
  { label: '单一来源', value: '1' },
  { label: '竞争性谈判', value: '2' },
  { label: '公开招标', value: '3' },
  { label: '邀请招标', value: '4' }
];

/** 合同日期范围 */
const contractDateRange = ref<[number, number] | null>(null);

/** 签署日期 */
const signDate = ref<number | null>(null);

/** 质保开始日期 */
const qualityStartDate = ref<number | null>(null);

/** 监听数据变化 */
watch(() => props.modelValue, (val) => {
  if (val.startTime && val.endTime) {
    contractDateRange.value = [
      new Date(val.startTime).getTime(),
      new Date(val.endTime).getTime()
    ];
  }
  if (val.signTime) {
    signDate.value = new Date(val.signTime).getTime();
  }
  if (val.qualityStartDate) {
    qualityStartDate.value = new Date(val.qualityStartDate).getTime();
  }
}, { immediate: true });

/** 更新表单数据 */
function updateForm(key: string, value: any) {
  emit('update:modelValue', {
    ...props.modelValue,
    [key]: value
  });
}

/** 合同日期范围变化 */
function handleDateRangeChange(value: [number, number] | null) {
  if (value) {
    updateForm('startTime', new Date(value[0]).toISOString().split('T')[0]);
    updateForm('endTime', new Date(value[1]).toISOString().split('T')[0]);
  } else {
    updateForm('startTime', undefined);
    updateForm('endTime', undefined);
  }
}

/** 签署日期变化 */
function handleSignDateChange(value: number | null) {
  updateForm('signTime', value ? new Date(value).toISOString().split('T')[0] : undefined);
}

/** 质保开始日期变化 */
function handleQualityStartDateChange(value: number | null) {
  updateForm('qualityStartDate', value ? new Date(value).toISOString().split('T')[0] : undefined);
}

/** 计算合同期限 */
function calculateDuration() {
  if (props.modelValue.startTime && props.modelValue.endTime) {
    const start = new Date(props.modelValue.startTime);
    const end = new Date(props.modelValue.endTime);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const years = Math.floor(diffDays / 365);
    const months = Math.floor((diffDays % 365) / 30);
    const days = diffDays % 30;
    const duration = `${years}年${months}月${days}天`;
    updateForm('autoTime', duration);
    return duration;
  }
  return '';
}
</script>

<template>
  <div class="basic-info-form">
    <NGrid :cols="3" :x-gap="16" :y-gap="12">
      <NGi>
        <NFormItem label="合同标题" required>
          <NInput
            :value="modelValue.name"
            placeholder="请输入合同标题"
            @update:value="(v) => updateForm('name', v)"
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="合同编号">
          <NInput
            :value="modelValue.no"
            placeholder="自动生成"
            disabled
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="付款类型">
          <NSelect
            :value="modelValue.paymentType"
            :options="paymentTypeOptions"
            placeholder="请选择"
            @update:value="(v) => updateForm('paymentType', v)"
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="起止时间">
          <NDatePicker
            v-model:value="contractDateRange"
            type="daterange"
            clearable
            style="width: 100%;"
            @update:value="handleDateRangeChange"
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="合同期限">
          <NInput
            :value="modelValue.autoTime"
            placeholder="自动计算"
            readonly
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="签署日期">
          <NDatePicker
            v-model:value="signDate"
            type="date"
            clearable
            style="width: 100%;"
            @update:value="handleSignDateChange"
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="采购来源">
          <NSelect
            :value="modelValue.purchase"
            :options="purchaseOptions"
            placeholder="请选择"
            clearable
            @update:value="(v) => updateForm('purchase', v)"
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="合同类型">
          <NSelect
            :value="modelValue.type"
            :options="contractTypeOptions"
            placeholder="请选择"
            @update:value="(v) => updateForm('type', v)"
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="合同金额">
          <NInputNumber
            :value="modelValue.contractMoney"
            placeholder="请输入"
            :min="0"
            :precision="2"
            style="width: 100%;"
            @update:value="(v) => updateForm('contractMoney', v)"
          >
            <template #suffix>元</template>
          </NInputNumber>
        </NFormItem>
      </NGi>
    </NGrid>

    <NDivider />

    <NGrid :cols="4" :x-gap="16" :y-gap="12">
      <NGi>
        <NFormItem label="合同甲方">
          <NInput
            :value="modelValue.partyA"
            placeholder="请输入甲方"
            @update:value="(v) => updateForm('partyA', v)"
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="合同乙方">
          <NInput
            :value="modelValue.partyB"
            placeholder="请输入乙方"
            @update:value="(v) => updateForm('partyB', v)"
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="合同丙方">
          <NInput
            :value="modelValue.partyC"
            placeholder="请输入丙方"
            clearable
            @update:value="(v) => updateForm('partyC', v)"
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="合同丁方">
          <NInput
            :value="modelValue.partyD"
            placeholder="请输入丁方"
            clearable
            @update:value="(v) => updateForm('partyD', v)"
          />
        </NFormItem>
      </NGi>
    </NGrid>

    <NDivider />

    <NGrid :cols="2" :x-gap="16" :y-gap="12">
      <NGi>
        <NFormItem label="主要内容">
          <NInput
            type="textarea"
            :value="modelValue.content"
            placeholder="请输入主要内容"
            :rows="3"
            @update:value="(v) => updateForm('content', v)"
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="重要条款">
          <NInput
            type="textarea"
            :value="modelValue.important"
            placeholder="请输入重要条款"
            :rows="3"
            @update:value="(v) => updateForm('important', v)"
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="说明备注">
          <NInput
            type="textarea"
            :value="modelValue.remarks"
            placeholder="请输入说明备注"
            :rows="3"
            @update:value="(v) => updateForm('remarks', v)"
          />
        </NFormItem>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.basic-info-form {
  padding: 8px 0;
}

:deep(.n-form-item) {
  margin-bottom: 0;
}
</style>
