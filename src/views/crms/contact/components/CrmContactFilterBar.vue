<script setup lang="ts">
/**
 * 联系人筛选条
 *
 * 20261027-chenweihua：主筛选行严格按原型《联系人列表》：
 * 搜索关键词 / 最后跟进(日期) / 联系人生日(日期) / 角色 / 最后联系(日期) / 查询 / 重置 / 高级搜索。
 *
 * <p>三个日期区间的语义互不相同（详见 contactFilters.ts 文件头）：
 * 「最后跟进」筛的是**所属客户**的最后跟进时间，「联系人生日」筛的是生日，
 * 「最后联系」筛的是联系人自己的动作流水。
 */
import { ref } from 'vue';
import {
  formatCrmDateOnly,
  formatCrmDateTime,
  parseCrmDateOnly,
  parseCrmDateTime,
  toDateRange
} from '@/views/crms/utils/date-range';
import { useCrmUserOptions } from '@/views/crms/customer/components/useCrmUserOptions';
import { CRM_CONTACT_CATEGORY_OPTIONS, CRM_CONTACT_ROLE_SELECT_OPTIONS } from './contactFilters';
import type { CrmContactFilters } from './contactFilters';

interface Props {
  filters: CrmContactFilters;
  loading?: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:filters': [CrmContactFilters];
  search: [];
  reset: [];
}>();

const userOptions = useCrmUserOptions();
/** 高级搜索面板是否展开 */
const advancedShow = ref(false);

function update(next: Partial<CrmContactFilters>): void {
  emit('update:filters', { ...props.filters, ...next });
}

/** 可清空的输入框回传 null，这里统一收敛成空串 */
function onKeywordChange(value: string | null): void {
  update({ keyword: value ?? '' });
}

/** 最后跟进（所属客户）时间区间 */
function onFollowupRangeChange(value: [number, number] | null): void {
  if (!value) {
    update({ lastFollowupStart: null, lastFollowupEnd: null });
    return;
  }
  update({
    lastFollowupStart: formatCrmDateTime(value[0]),
    lastFollowupEnd: formatCrmDateTime(value[1])
  });
}

/** 联系人生日区间（按天粒度） */
function onBirthdayRangeChange(value: [number, number] | null): void {
  if (!value) {
    update({ birthdayStart: null, birthdayEnd: null });
    return;
  }
  update({
    birthdayStart: formatCrmDateOnly(value[0]),
    birthdayEnd: formatCrmDateOnly(value[1])
  });
}

/** 最后联系时间区间 */
function onLastContactRangeChange(value: [number, number] | null): void {
  if (!value) {
    update({ lastContactStart: null, lastContactEnd: null });
    return;
  }
  update({
    lastContactStart: formatCrmDateTime(value[0]),
    lastContactEnd: formatCrmDateTime(value[1])
  });
}

/** 创建时间区间（高级搜索面板） */
function onCreateRangeChange(value: [number, number] | null): void {
  if (!value) {
    update({ createStart: null, createEnd: null });
    return;
  }
  update({
    createStart: formatCrmDateOnly(value[0]),
    createEnd: formatCrmDateOnly(value[1])
  });
}
</script>

<template>
  <div class="crm-filter-bar crm-filter-row">
    <NInput
      class="crm-filter-bar__keyword"
      :value="filters.keyword"
      placeholder="搜索关键词"
      clearable
      @update:value="onKeywordChange"
    />
    <NDatePicker
      class="crm-filter-bar__range"
      type="daterange"
      :value="toDateRange(filters.lastFollowupStart, filters.lastFollowupEnd, parseCrmDateTime)"
      clearable
      placeholder="最后跟进"
      @update:value="onFollowupRangeChange"
    />
    <NDatePicker
      class="crm-filter-bar__range"
      type="daterange"
      :value="toDateRange(filters.birthdayStart, filters.birthdayEnd, parseCrmDateOnly)"
      clearable
      placeholder="联系人生日"
      @update:value="onBirthdayRangeChange"
    />
    <NSelect
      class="crm-filter-bar__item"
      :value="filters.role"
      :options="CRM_CONTACT_ROLE_SELECT_OPTIONS"
      placeholder="角色"
      clearable
      @update:value="v => update({ role: v })"
    />
    <NDatePicker
      class="crm-filter-bar__range"
      type="daterange"
      :value="toDateRange(filters.lastContactStart, filters.lastContactEnd, parseCrmDateTime)"
      clearable
      placeholder="最后联系"
      @update:value="onLastContactRangeChange"
    />
    <NSpace :size="8" :wrap="false">
      <NButton type="primary" :loading="loading" @click="emit('search')">查询</NButton>
      <NButton @click="emit('reset')">重置</NButton>
      <NButton text type="primary" @click="advancedShow = !advancedShow">高级搜索</NButton>
    </NSpace>

    <!-- 原型的「高级搜索」是一个展开面板，不是另一个页面 -->
    <div v-if="advancedShow" class="crm-filter-bar__advanced">
      <NSelect
        class="crm-filter-bar__item"
        :value="filters.category"
        :options="CRM_CONTACT_CATEGORY_OPTIONS"
        placeholder="联系人分类"
        clearable
        @update:value="v => update({ category: v })"
      />
      <NSelect
        class="crm-filter-bar__item"
        :value="filters.ownerId"
        :options="userOptions.options.value"
        :loading="userOptions.loading.value"
        filterable
        clearable
        placeholder="归属人员"
        @update:value="v => update({ ownerId: v })"
      />
      <NDatePicker
        class="crm-filter-bar__range"
        type="daterange"
        :value="toDateRange(filters.createStart, filters.createEnd, parseCrmDateOnly)"
        clearable
        placeholder="创建时间"
        @update:value="onCreateRangeChange"
      />
      <NText depth="3" class="crm-filter-bar__note">原型里的「尊称 / 创建人员 / 选择地区」暂无对应数据源，未接入</NText>
    </div>
  </div>
</template>

<style scoped>
.crm-filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.crm-filter-bar__keyword {
  width: 200px;
}

.crm-filter-bar__item {
  width: 150px;
}

.crm-filter-bar__range {
  width: 240px;
}

.crm-filter-bar__advanced {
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

.crm-filter-bar__note {
  font-size: 12px;
}
</style>
