<script setup lang="ts">
/**
 * 群发任务筛选区（短信 / 邮件共用）
 *
 * 20261027-chenweihua：两个群发页面的筛选位完全一样，拆成两个组件后改一个条件要记得改另一个；
 * 共用一份后筛选口径在两个渠道之间不会漂移。
 *
 * <p>20261027-chenweihua：筛选位按原型《短信群发》《邮件群发》照抄 ——
 * 搜索关键词 / 群发状态 / 发送人员 / 提交时间 / 发送时间 / 查询 / 重置。
 * 「发送时间」后端没有对应入参（查询对象里只有一组日期区间，落在 create_time 上），
 * 页面上会写明它只对已加载的这一页生效。
 *
 * <p>20261027-chenweihua：这里用**显式 props + emits**而不是 defineModel ——
 * 本仓 ESLint 禁止 `v-model:xxx`（vue/no-v-model-argument），
 * 而且 defineModel 在 required:false 时载荷是 `T | undefined`，页面侧直接赋值会类型报错。
 */
import { CRM_MASS_SEND_STATUS_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { MassSendFilterValue } from '@/views/crms/marketing/massSend';

interface Props {
  /** 筛选态 */
  filters: MassSendFilterValue;
  /** 发送人员下拉选项 */
  userOptions: CrmPickerOption[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:filters': [value: MassSendFilterValue];
  search: [];
  reset: [];
}>();

const statusOptions = buildCrmOptions(CRM_MASS_SEND_STATUS_LABEL);

/** 改一个筛选字段就整份回传 —— 筛选态是一个对象，局部改容易漏同步 */
function patch(partial: Partial<MassSendFilterValue>): void {
  emit('update:filters', { ...props.filters, ...partial });
}
</script>

<template>
  <div class="mass-send-filter crm-filter-row">
    <div class="mass-send-filter__row">
      <NInput
        :value="props.filters.keyword"
        placeholder="搜索关键词"
        clearable
        class="mass-send-filter__item"
        @update:value="v => patch({ keyword: v })"
        @keyup:enter="emit('search')"
      />
      <NSelect
        :value="props.filters.status"
        :options="statusOptions"
        clearable
        placeholder="群发状态"
        class="mass-send-filter__item"
        @update:value="v => patch({ status: v })"
      />
      <NSelect
        :value="props.filters.senderIds"
        :options="props.userOptions"
        multiple
        filterable
        clearable
        placeholder="发送人员"
        class="mass-send-filter__item mass-send-filter__item--person"
        @update:value="v => patch({ senderIds: v })"
      />
      <NDatePicker
        :formatted-value="props.filters.submitDateRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        clearable
        class="mass-send-filter__date"
        @update:formatted-value="v => patch({ submitDateRange: v })"
      />
      <NDatePicker
        :formatted-value="props.filters.sendDateRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        clearable
        class="mass-send-filter__date"
        @update:formatted-value="v => patch({ sendDateRange: v })"
      />
      <NSpace :size="8">
        <NButton type="primary" @click="emit('search')">查询</NButton>
        <NButton @click="emit('reset')">重置</NButton>
      </NSpace>
    </div>
  </div>
</template>

<style scoped>
.mass-send-filter__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.mass-send-filter__item {
  width: 160px;
}

.mass-send-filter__item--person {
  width: 200px;
}

.mass-send-filter__date {
  width: 250px;
}
</style>
