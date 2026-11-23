<script setup lang="ts">
/**
 * 客户筛选条
 *
 * 20261026-chenweihua：客户列表 / 公海 / 垃圾 / 筛选 四页共用同一套筛选维度，
 * 抽成组件是为了让「改了筛选没点查询就不生效」这件事在四页表现一致，
 * 也避免四个页面各写一遍下拉导致漏掉某个筛选项。
 *
 * <p><b>主筛选行严格按原型</b>：搜索关键词 / 客户状态 / 客户类型 / 客户星级 / 最后跟进(日期) / 查询 / 重置 / 高级筛选。
 * 早先的版本把「客户来源 / 所属行业 / 所在城市」也摆在主行里，
 * 与原型的行不一致且把行挤得换行 —— 这三项挪进「高级筛选」面板。
 */
import { onMounted, ref } from 'vue';
import type { CrmCustomerStatus, CrmCustomerType } from '@/types/api/crms';
import { CRM_CUSTOMER_LEVEL_OPTIONS, CRM_CUSTOMER_STATUS_OPTIONS, CRM_CUSTOMER_TYPE_OPTIONS } from './customerFilters';
import type { CrmCustomerFilters } from './customerFilters';
import CrmCustomerAdvancedPanel from './CrmCustomerAdvancedPanel.vue';
import { useCrmUserOptions } from './useCrmUserOptions';

interface Props {
  filters: CrmCustomerFilters;
  loading?: boolean;
  /** 客户筛选页把关键词放到页头的「快速搜索」里，这里关掉避免两个输入框 */
  showKeyword?: boolean;
  /**
   * 高级筛选面板默认展开。
   *
   * 20261029-chenweihua：原型《高级筛选》整页就是「筛选面板展开」的状态 ——
   * 这一页进页面就该看到九行条件，不是点一下才出来。
   */
  advancedDefaultOpen?: boolean;
  /**
   * 高级筛选面板上要显示哪些行（原型《设置字段》管的就是这件事）。
   *
   * 20261029-chenweihua：不传就全显示 —— 客户列表 / 公海 / 垃圾三页没有「设置字段」入口，
   * 只有高级筛选页有，所以只有那一页会传进来。
   */
  visibleFields?: string[];
}

const props = withDefaults(defineProps<Props>(), { advancedDefaultOpen: false });

const emit = defineEmits<{
  'update:filters': [CrmCustomerFilters];
  search: [];
  reset: [];
}>();

/** 高级面板的「归属人员」选项：在这里装载，四个调用方就都能用上 */
const userOptions = useCrmUserOptions();

/** 高级筛选面板是否展开 */
const advancedShow = ref(props.advancedDefaultOpen);

/**
 * 打开高级筛选面板。
 *
 * 20261027-chenweihua：公海 / 垃圾客户页的「高级筛选」按钮在**工具栏**上，
 * 而高级面板长在筛选栏里 —— 这里把开关暴露出去，工具栏按钮才能打开它。
 */
function openAdvanced(): void {
  advancedShow.value = true;
}

defineExpose({ openAdvanced });

function update(next: Partial<CrmCustomerFilters>): void {
  emit('update:filters', { ...props.filters, ...next });
}

/** 可清空的输入框回传 null，这里统一收敛成空串 —— 筛选模型里这些字段是 string */
function onKeywordChange(value: string | null): void {
  update({ keyword: value ?? '' });
}

/** 下拉回传的是 string，枚举字段在这里收窄，避免把任意字符串塞进 Query */
function onStatusChange(value: string | null): void {
  update({ status: value as CrmCustomerStatus | null });
}

function onTypeChange(value: string | null): void {
  update({ customerType: value as CrmCustomerType | null });
}

function onLevelChange(value: string | null): void {
  update({ level: value });
}

/** 最后跟进时间区间：Naive UI 的 daterange 回传毫秒时间戳 */
function onFollowupRangeChange(value: [number, number] | null): void {
  if (!value) {
    update({ lastFollowupStart: null, lastFollowupEnd: null });
    return;
  }
  update({
    lastFollowupStart: formatDateTime(value[0]),
    lastFollowupEnd: formatDateTime(value[1])
  });
}

/** 毫秒时间戳 → yyyy-MM-dd HH:mm:ss（后端接收的日期时间格式） */
function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}:${pad(date.getSeconds())}`;
}

/** 解析回显用的时间戳 */
function followupRange(): [number, number] | null {
  const start = props.filters.lastFollowupStart;
  const end = props.filters.lastFollowupEnd;
  if (!start || !end) return null;
  const startAt = new Date(start.replace(' ', 'T')).getTime();
  const endAt = new Date(end.replace(' ', 'T')).getTime();
  if (Number.isNaN(startAt) || Number.isNaN(endAt)) return null;
  return [startAt, endAt];
}

onMounted(() => {
  userOptions.load().catch(() => undefined);
});
</script>

<template>
  <div class="crm-filter-bar crm-filter-row">
    <NInput
      v-if="showKeyword !== false"
      class="crm-filter-bar__keyword"
      :value="filters.keyword"
      placeholder="搜索关键词"
      clearable
      @update:value="onKeywordChange"
    />
    <NSelect
      class="crm-filter-bar__item"
      :value="filters.status"
      :options="CRM_CUSTOMER_STATUS_OPTIONS"
      placeholder="客户状态"
      clearable
      @update:value="onStatusChange"
    />
    <NSelect
      class="crm-filter-bar__item"
      :value="filters.customerType"
      :options="CRM_CUSTOMER_TYPE_OPTIONS"
      placeholder="客户类型"
      clearable
      @update:value="onTypeChange"
    />
    <NSelect
      class="crm-filter-bar__item"
      :value="filters.level"
      :options="CRM_CUSTOMER_LEVEL_OPTIONS"
      placeholder="客户星级"
      clearable
      @update:value="onLevelChange"
    />
    <NDatePicker
      class="crm-filter-bar__range"
      type="daterange"
      :value="followupRange()"
      clearable
      placeholder="最后跟进"
      @update:value="onFollowupRangeChange"
    />
    <!--
 20261123-chenweihua：NSpace 不传 align 时子项容器默认拉伸到行高，
         「高级筛选」文字按钮比查询/重置矮一截、贴在容器顶部，文字看着偏上，
         这里让三个按钮统一垂直居中 
-->
    <NSpace :size="8" :wrap="false" align="center">
      <NButton type="primary" :loading="loading" @click="emit('search')">查询</NButton>
      <NButton @click="emit('reset')">重置</NButton>
      <NButton text type="primary" @click="advancedShow = !advancedShow">高级筛选</NButton>
    </NSpace>

    <!-- 原型的「高级筛选」是一个展开面板，不是另一个页面 -->
    <CrmCustomerAdvancedPanel
      v-if="advancedShow"
      :filters="props.filters"
      :user-options="userOptions.options.value"
      :visible-fields="props.visibleFields"
      @update:filters="v => emit('update:filters', v)"
      @search="emit('search')"
      @reset="emit('reset')"
    />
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
</style>
