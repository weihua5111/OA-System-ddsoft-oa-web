<script setup lang="ts">
/**
 * 基础信息表单组件
 *
 * 提供合同基础信息的编辑表单
 */
import { ref, watch } from 'vue';
import {
  NButton,
  NDatePicker,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NSelect,
  NSpace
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
watch(
  () => props.modelValue,
  val => {
    if (val.startTime && val.endTime) {
      contractDateRange.value = [new Date(val.startTime).getTime(), new Date(val.endTime).getTime()];
    }
    if (val.signTime) {
      signDate.value = new Date(val.signTime).getTime();
    }
    if (val.qualityStartDate) {
      qualityStartDate.value = new Date(val.qualityStartDate).getTime();
    }
  },
  { immediate: true }
);

/** 更新表单数据 */
function updateForm(key: string, value: any) {
  emit('update:modelValue', {
    ...props.modelValue,
    [key]: value
  });
}

/** 格式化时间戳为本地 YYYY-MM-DD（toISOString 按 UTC 输出会偏移一天，故手动取本地年月日） */
function formatDate(ts: number): string {
  const d = new Date(ts);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

/**
 * 合同日期范围变化：写入起止时间并自动计算合同期限（含首尾的天数）
 * 2026-11-04 chenweihua：原实现连续两次 updateForm，第二次 emit 时子组件 props
 * 尚未刷新，会丢失第一次写入的 startTime；故三个字段合并为一次 emit 更新
 */
function handleDateRangeChange(value: [number, number] | null) {
  if (value) {
    const days = Math.round((value[1] - value[0]) / 86400000) + 1;
    emit('update:modelValue', {
      ...props.modelValue,
      startTime: formatDate(value[0]),
      endTime: formatDate(value[1]),
      autoTime: `${days}天`
    });
  } else {
    emit('update:modelValue', {
      ...props.modelValue,
      startTime: undefined,
      endTime: undefined,
      autoTime: undefined
    });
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
</script>

<template>
  <!--
    2026-11-04 chenweihua：根节点由 div 改为 NForm，label 与输入框从上下结构改为左右结构；
    show-feedback=false 去掉表单项底部校验占位，顺带收紧纵向间距
  -->
  <NForm class="basic-info-form" label-placement="left" :label-width="80" :show-feedback="false">
    <NGrid :cols="3" :x-gap="16" :y-gap="12">
      <NGi>
        <NFormItem label="合同标题" required>
          <NInput :value="modelValue.name" placeholder="请输入合同标题" @update:value="v => updateForm('name', v)" />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="合同编号">
          <NInput :value="modelValue.no" placeholder="自动生成" disabled />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="付款类型">
          <NSelect
            :value="modelValue.paymentType"
            :options="paymentTypeOptions"
            placeholder="请选择"
            @update:value="v => updateForm('paymentType', v)"
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="起止时间">
          <NDatePicker
            v-model:value="contractDateRange"
            type="daterange"
            clearable
            style="width: 100%"
            @update:value="handleDateRangeChange"
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="合同期限">
          <!-- 2026-11-04 chenweihua：naive-ui 将 value=undefined 视为非受控而保留旧显示，清空日期时需用 null 才能清掉输入框 -->
          <NInput :value="modelValue.autoTime || null" placeholder="自动计算" readonly />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="签署日期">
          <NDatePicker
            v-model:value="signDate"
            type="date"
            clearable
            style="width: 100%"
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
            @update:value="v => updateForm('purchase', v)"
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="合同类型">
          <NSelect
            :value="modelValue.type"
            :options="contractTypeOptions"
            placeholder="请选择"
            @update:value="v => updateForm('type', v)"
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
            style="width: 100%"
            @update:value="v => updateForm('contractMoney', v)"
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
          <NInput :value="modelValue.partyA" placeholder="请输入甲方" @update:value="v => updateForm('partyA', v)" />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="合同乙方">
          <NInput :value="modelValue.partyB" placeholder="请输入乙方" @update:value="v => updateForm('partyB', v)" />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="合同丙方">
          <NInput
            :value="modelValue.partyC"
            placeholder="请输入丙方"
            clearable
            @update:value="v => updateForm('partyC', v)"
          />
        </NFormItem>
      </NGi>

      <NGi>
        <NFormItem label="合同丁方">
          <NInput
            :value="modelValue.partyD"
            placeholder="请输入丁方"
            clearable
            @update:value="v => updateForm('partyD', v)"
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
            @update:value="v => updateForm('content', v)"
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
            @update:value="v => updateForm('important', v)"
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
            @update:value="v => updateForm('remarks', v)"
          />
        </NFormItem>
      </NGi>
    </NGrid>
  </NForm>
</template>

<style scoped>
/* 2026-11-04 chenweihua：区块改为卡片布局后留白由卡片负责，去掉组件自身上下内边距 */
.basic-info-form {
  padding: 0;
}

:deep(.n-form-item) {
  margin-bottom: 0;
}
</style>
