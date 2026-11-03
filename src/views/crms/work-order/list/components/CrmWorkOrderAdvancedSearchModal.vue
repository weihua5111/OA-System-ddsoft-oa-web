<script setup lang="ts">
/**
 * 工单管理 · 高级搜索面板
 *
 * 20261027-chenweihua：原型《工单管理》的高级搜索面板有 **12 个条件**：
 * 输入搜索关键词 / 工单分类 / 发起时间 / 工单状态 / 发起人员 / 发起部门 /
 * 工单类型 / 处理人员 / 处理部门 / 处理时间 / 紧急程度 / 等待时间。
 *
 * <p>面板里的条件与主筛选行**共用同一份筛选状态**（一个字段只能有一个值），
 * 所以这里直接读写页面持有的 filters，不另外存一份；
 * 打开面板时先拷一份草稿，改到一半取消不影响主页面的筛选。
 *
 * <p>20261027-chenweihua：后端没有对应入参的条件（等待时间 / 处理时间 / 处理部门）
 * **控件保留但禁用**并标注「后端暂未接入」——
 * 结构上与原型对齐，行为上不假装能筛。
 */
import { ref, watch } from 'vue';
import { NButton, NDatePicker, NForm, NFormItem, NInput, NModal, NSelect, NSpace } from 'naive-ui';
import {
  WORK_ORDER_CATEGORY_OPTIONS,
  WORK_ORDER_PRIORITY_OPTIONS,
  WORK_ORDER_STATUS_OPTIONS,
  WORK_ORDER_TYPE_OPTIONS,
  WORK_ORDER_WAIT_TIME_OPTIONS
} from '@/views/crms/work-order/components/workOrderDict';
import type { WorkOrderFilterValue } from '@/views/crms/work-order/list/workOrderFilters';
import { createWorkOrderFilters } from '@/views/crms/work-order/list/workOrderFilters';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  show: boolean;
  filters: WorkOrderFilterValue;
  userOptions: CrmPickerOption[];
  deptOptions: { label: string; value: string }[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  search: [filters: WorkOrderFilterValue];
  reset: [];
}>();

const draft = ref<WorkOrderFilterValue>(createWorkOrderFilters());

watch(
  () => props.show,
  value => {
    if (value) draft.value = { ...props.filters };
  }
);

function patch<K extends keyof WorkOrderFilterValue>(key: K, value: WorkOrderFilterValue[K]): void {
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
    class="crm-work-order-advanced"
    @update:show="v => emit('update:show', v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="112" :show-feedback="false">
      <NFormItem label="搜索关键词">
        <NInput
          :value="draft.keyword"
          placeholder="工单编号 / 标题"
          clearable
          @update:value="v => patch('keyword', v)"
        />
      </NFormItem>

      <NFormItem label="工单分类">
        <NSelect
          :value="draft.category"
          :options="WORK_ORDER_CATEGORY_OPTIONS"
          clearable
          placeholder="工单分类"
          @update:value="v => patch('category', v)"
        />
      </NFormItem>

      <NFormItem label="发起时间">
        <NDatePicker
          :formatted-value="draft.createRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          clearable
          class="crm-work-order-advanced__field"
          @update:formatted-value="v => patch('createRange', v)"
        />
      </NFormItem>

      <NFormItem label="工单状态">
        <NSelect
          :value="draft.status"
          :options="WORK_ORDER_STATUS_OPTIONS"
          clearable
          placeholder="工单状态"
          @update:value="v => patch('status', v)"
        />
      </NFormItem>

      <NFormItem label="发起人员">
        <NSelect
          :value="draft.creatorId"
          :options="props.userOptions"
          filterable
          clearable
          placeholder="选择人员"
          @update:value="v => patch('creatorId', v)"
        />
      </NFormItem>

      <NFormItem label="发起部门">
        <NSelect
          :value="draft.creatorDeptId"
          :options="props.deptOptions"
          clearable
          placeholder="选择部门"
          @update:value="v => patch('creatorDeptId', v)"
        />
      </NFormItem>

      <NFormItem label="工单类型">
        <NSelect
          :value="draft.orderType"
          :options="WORK_ORDER_TYPE_OPTIONS"
          clearable
          placeholder="工单类型"
          @update:value="v => patch('orderType', v)"
        />
      </NFormItem>

      <NFormItem label="处理人员">
        <NSelect
          :value="draft.handlerId"
          :options="props.userOptions"
          filterable
          clearable
          placeholder="选择人员"
          @update:value="v => patch('handlerId', v)"
        />
      </NFormItem>

      <NFormItem label="处理部门">
        <NSelect
          :value="draft.handlerDeptId"
          :options="props.deptOptions"
          disabled
          clearable
          placeholder="后端暂未接入"
          @update:value="v => patch('handlerDeptId', v)"
        />
      </NFormItem>

      <NFormItem label="处理时间">
        <NDatePicker
          :formatted-value="draft.handleRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          disabled
          clearable
          class="crm-work-order-advanced__field"
          @update:formatted-value="v => patch('handleRange', v)"
        />
      </NFormItem>

      <NFormItem label="紧急程度">
        <NSelect
          :value="draft.priority"
          :options="WORK_ORDER_PRIORITY_OPTIONS"
          clearable
          placeholder="紧急程度"
          @update:value="v => patch('priority', v)"
        />
      </NFormItem>

      <NFormItem label="等待时间">
        <NSelect
          :value="draft.waitHours"
          :options="WORK_ORDER_WAIT_TIME_OPTIONS"
          disabled
          clearable
          placeholder="后端暂未接入"
          @update:value="v => patch('waitHours', v)"
        />
      </NFormItem>
    </NForm>

    <NSpace justify="end" class="crm-work-order-advanced__footer">
      <NButton @click="handleReset">重置</NButton>
      <NButton type="primary" @click="handleSearch">搜索</NButton>
    </NSpace>
  </NModal>
</template>

<style scoped>
.crm-work-order-advanced__footer {
  margin-top: 8px;
}

.crm-work-order-advanced__field {
  width: 100%;
}
</style>
