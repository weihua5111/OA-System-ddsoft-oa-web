<script setup lang="ts">
/**
 * 客户高级筛选面板（原型《高级筛选》）
 *
 * 20261027-chenweihua：原型这一块是 9 行「标签 + 一排可点档位」的组合面板，
 * 不是几个下拉框 —— 每一行都是一整个枚举，用户一眼能看完所有可选值。
 * 用下拉框改写会把「有哪些档位」藏起来，与原型相反，所以这里用可点的按钮组。
 *
 * 20261027-chenweihua：最后一行的「已选条件」是面板的关键 ——
 * 选了七八个档位以后，没人记得自己选过什么；标签行把选择显式摊开，
 * 每枚标签都能单独删掉。
 *
 * 20261027-chenweihua：后端不支持的档位（下属协作的 / 垃圾客户）保留但禁用并写明原因；
 * 「下次跟进时间」「首字母筛选」后端没有对应入参，页面上标注「当前页生效」。
 */
import { computed, ref } from 'vue';
import { NRadioButton, NRadioGroup, NTag } from 'naive-ui';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmCustomerAdvancedCategory, CrmNextFollowupPreset } from './customerAdvancedFilters';
import {
  CRM_CUSTOMER_ADVANCED_CATEGORY_OPTIONS,
  CRM_FIRST_LETTER_OPTIONS,
  CRM_INDUSTRY_OPTIONS,
  CRM_NEXT_FOLLOWUP_PRESET_OPTIONS
} from './customerAdvancedFilters';
import type { CrmCustomerFilters } from './customerFilters';
import {
  CRM_CUSTOMER_LEVEL_OPTIONS,
  CRM_CUSTOMER_SOURCE_OPTIONS,
  CRM_CUSTOMER_STATUS_OPTIONS,
  CRM_CUSTOMER_TYPE_OPTIONS,
  buildCustomerAdvancedTags
} from './customerFilters';

interface Props {
  /** 筛选态（与主筛选行共用一份） */
  filters: CrmCustomerFilters;
  /** 人员选项（归属人员） */
  userOptions: CrmPickerOption[];
  /**
   * 面板上要显示哪些筛选字段。
   *
   * 20261029-chenweihua：原型《设置字段》管的就是「面板上出现哪几行」，
   * 所以这里按字段 key 显隐行，而不是加一堆 v-if。
   */
  visibleFields?: string[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:filters': [value: CrmCustomerFilters];
  search: [];
  reset: [];
}>();

/** 某一行的筛选字段是否要显示（没传 visibleFields 时全显示） */
function rowVisible(key: string): boolean {
  if (!props.visibleFields?.length) return true;
  return props.visibleFields.includes(key);
}

/** 已选条件标签 */
const tags = computed(() => buildCustomerAdvancedTags(props.filters));

/** 所属行业是否展开全部 */
const industryExpanded = ref(false);

/** 展示的行业（原型第一屏给 12 个，再多要展开） */
const visibleIndustries = computed(() =>
  industryExpanded.value ? CRM_INDUSTRY_OPTIONS : CRM_INDUSTRY_OPTIONS.slice(0, 8)
);

/** 改一个字段就整份回传 —— 筛选态是一个对象，局部改容易漏同步 */
function patch(partial: Partial<CrmCustomerFilters>): void {
  emit('update:filters', { ...props.filters, ...partial });
}

/**
 * 客户分类：后端不支持的档位禁用并说明。
 *
 * 20261103-chenweihua（BP-10）：「垃圾客户」这一档解禁了 ——
 * 后端新增了 is_trash 标记（垃圾客户池），这一档现在真的能筛。
 * 只剩「下属协作的」一档仍无对应口径（协作人查询还没做）。
 */
const categoryDisabled = computed(() => new Set(['subordinateCollaborated']));

/** 客户状态选项 */
const statusOptions = computed(() => CRM_CUSTOMER_STATUS_OPTIONS);

/** 客户类型选项 */
const typeOptions = computed(() => CRM_CUSTOMER_TYPE_OPTIONS);

/** 星级选项 */
const levelOptions = computed(() => CRM_CUSTOMER_LEVEL_OPTIONS);

/** 行业是否已选中 */
function industryChecked(name: string): boolean {
  return props.filters.industry === name;
}

function toggleIndustry(name: string): void {
  patch({ industry: props.filters.industry === name ? null : name });
}

/** 星级文案：原型是星星图标，这里用同样的星星字符 */
function levelLabel(value: string): string {
  const count = Number(value);
  if (!Number.isFinite(count) || count <= 0) return '★';
  return '★'.repeat(count);
}
</script>

<template>
  <div class="crm-advanced">
    <!-- 第一行：客户分类 -->
    <div v-if="rowVisible('advancedCategory')" class="crm-advanced__row">
      <span class="crm-advanced__label">客户分类:</span>
      <NRadioGroup
        :value="props.filters.advancedCategory"
        size="small"
        name="crm-advanced-category"
        @update:value="(v: string) => patch({ advancedCategory: v as CrmCustomerAdvancedCategory })"
      >
        <NRadioButton
          v-for="item in CRM_CUSTOMER_ADVANCED_CATEGORY_OPTIONS"
          :key="item.value"
          :value="item.value"
          :disabled="categoryDisabled.has(item.value)"
        >
          {{ item.label }}
        </NRadioButton>
      </NRadioGroup>
    </div>

    <!-- 第二行：客户类型 -->
    <div v-if="rowVisible('customerType')" class="crm-advanced__row">
      <span class="crm-advanced__label">客户类型:</span>
      <NRadioGroup
        :value="props.filters.customerType ?? 'all'"
        size="small"
        name="crm-advanced-type"
        @update:value="
          (v: string) => patch({ customerType: v === 'all' ? null : (v as CrmCustomerFilters['customerType']) })
        "
      >
        <NRadioButton value="all">全部</NRadioButton>
        <NRadioButton v-for="item in typeOptions" :key="item.value" :value="item.value">
          {{ item.label }}
        </NRadioButton>
      </NRadioGroup>
    </div>

    <!-- 第三行：客户状态 -->
    <div v-if="rowVisible('status')" class="crm-advanced__row">
      <span class="crm-advanced__label">客户状态：</span>
      <NRadioGroup
        :value="props.filters.status ?? 'all'"
        size="small"
        name="crm-advanced-status"
        @update:value="(v: string) => patch({ status: v === 'all' ? null : (v as CrmCustomerFilters['status']) })"
      >
        <NRadioButton value="all">全部</NRadioButton>
        <NRadioButton v-for="item in statusOptions" :key="item.value" :value="item.value">
          {{ item.label }}
        </NRadioButton>
      </NRadioGroup>
    </div>

    <!-- 第四行：客户星级 -->
    <div v-if="rowVisible('level')" class="crm-advanced__row">
      <span class="crm-advanced__label">客户星级：</span>
      <NRadioGroup
        :value="props.filters.level ?? 'all'"
        size="small"
        name="crm-advanced-level"
        @update:value="(v: string) => patch({ level: v === 'all' ? null : v })"
      >
        <NRadioButton value="all">全部</NRadioButton>
        <NRadioButton v-for="item in levelOptions" :key="item.value" :value="item.value">
          {{ levelLabel(item.value) }}
        </NRadioButton>
      </NRadioGroup>
    </div>

    <!-- 第五行：下次跟进时间 -->
    <div v-if="rowVisible('nextFollowupPreset')" class="crm-advanced__row">
      <span class="crm-advanced__label">下次跟进时间:</span>
      <NRadioGroup
        :value="props.filters.nextFollowupPreset"
        size="small"
        name="crm-advanced-next-followup"
        @update:value="(v: string) => patch({ nextFollowupPreset: v as CrmNextFollowupPreset })"
      >
        <NRadioButton v-for="item in CRM_NEXT_FOLLOWUP_PRESET_OPTIONS" :key="item.value" :value="item.value">
          {{ item.label }}
        </NRadioButton>
      </NRadioGroup>
      <NDatePicker
        v-if="props.filters.nextFollowupPreset === 'custom'"
        type="daterange"
        clearable
        :value="props.filters.nextFollowupRange"
        class="crm-advanced__range"
        @update:value="(v: [number, number] | null) => patch({ nextFollowupRange: v })"
      />
    </div>

    <!-- 第六行：首字母筛选 -->
    <div v-if="rowVisible('firstLetter')" class="crm-advanced__row">
      <span class="crm-advanced__label">首字母筛选:</span>
      <NRadioGroup
        :value="props.filters.firstLetter ?? 'all'"
        size="small"
        name="crm-advanced-letter"
        @update:value="(v: string) => patch({ firstLetter: v === 'all' ? null : v })"
      >
        <NRadioButton v-for="item in CRM_FIRST_LETTER_OPTIONS" :key="item.value" :value="item.value">
          {{ item.label }}
        </NRadioButton>
      </NRadioGroup>
    </div>

    <!-- 第七行：所属行业 -->
    <div v-if="rowVisible('industry')" class="crm-advanced__row">
      <span class="crm-advanced__label">所属行业：</span>
      <NTag
        v-for="name in visibleIndustries"
        :key="name"
        class="crm-advanced__industry"
        :type="industryChecked(name) ? 'primary' : 'default'"
        :checkable="true"
        :checked="industryChecked(name)"
        @update:checked="() => toggleIndustry(name)"
      >
        {{ name }}
      </NTag>
      <NButton text type="primary" class="crm-advanced__more" @click="industryExpanded = !industryExpanded">
        {{ industryExpanded ? '收起' : '展开' }}
      </NButton>
    </div>

    <!-- 第八行：归属人员 -->
    <div v-if="rowVisible('ownerIds')" class="crm-advanced__row">
      <span class="crm-advanced__label">归属人员：</span>
      <NSelect
        :value="props.filters.ownerIds"
        :options="props.userOptions"
        multiple
        filterable
        clearable
        placeholder="选择人员"
        class="crm-advanced__owner"
        @update:value="(v: string[]) => patch({ ownerIds: v })"
      />
    </div>

    <!--
    第八行之后的两行是补充筛选位：原型这块只列了 9 行，没有「客户来源 / 所在城市」，
    但后端确实支持按这两项过滤（客户列表里也是两列），把它们留在主筛选行又会挤乱原型的行 ——
    所以放在面板末尾并标明是补充位，不占用原型的九行。
    -->
    <div v-if="rowVisible('source')" class="crm-advanced__row">
      <span class="crm-advanced__label">客户来源：</span>
      <NSelect
        :value="props.filters.source"
        :options="CRM_CUSTOMER_SOURCE_OPTIONS"
        clearable
        placeholder="全部来源"
        class="crm-advanced__extra"
        @update:value="(v: string | null) => patch({ source: v as CrmCustomerFilters['source'] })"
      />
    </div>
    <div v-if="rowVisible('region')" class="crm-advanced__row">
      <span class="crm-advanced__label">所在城市：</span>
      <NInput
        :value="props.filters.city ?? ''"
        clearable
        placeholder="全部城市"
        class="crm-advanced__extra"
        @update:value="(v: string | null) => patch({ city: v ?? null })"
      />
    </div>

    <!-- 第九行：已选条件 -->
    <div class="crm-advanced__row">
      <span class="crm-advanced__label">已选条件：</span>
      <NSpace :size="6" align="center">
        <NTag v-for="tag in tags" :key="tag.label" closable class="crm-advanced__tag" @close="() => patch(tag.reset)">
          {{ tag.label }}
        </NTag>
        <NText v-if="!tags.length" depth="3">暂无已选条件</NText>
        <NButton text type="primary" @click="emit('search')">保存为快速搜索</NButton>
        <NButton text type="primary" @click="emit('reset')">清除全部搜索条件</NButton>
      </NSpace>
    </div>
  </div>
</template>

<style scoped>
.crm-advanced {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  padding: 12px;
  border-radius: 6px;
  background: rgb(var(--n-color-hover));
}

.crm-advanced__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.crm-advanced__label {
  min-width: 96px;
  font-size: 13px;
  font-weight: 500;
}

.crm-advanced__range {
  width: 240px;
}

.crm-advanced__industry {
  cursor: pointer;
}

.crm-advanced__more {
  margin-left: 4px;
}

.crm-advanced__owner {
  width: 260px;
}

.crm-advanced__extra {
  width: 200px;
}

.crm-advanced__tag {
  max-width: 220px;
}
</style>
