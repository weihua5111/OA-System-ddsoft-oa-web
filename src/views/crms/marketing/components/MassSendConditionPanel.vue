<script setup lang="ts">
/**
 * 「指定条件客户」筛选面板（原型《新建群发》下拉第三档）
 *
 * 20261030-chenweihua：六个条件位按原型照抄（客户类型 / 客户状态 / 客户星级 /
 * 企业规模 / 关注状态 / 客户来源），前五项直接落在客户表字段上，能真筛。
 *
 * <p>20261030-chenweihua：「企业规模」在客户表里是自由文本（scale 字段没有枚举），
 * 取值未定义就拿它筛会得到一个看起来对、其实错的条数 —— 那一档控件留着但不参与筛选，
 * 并在面板上写明。
 */
import { computed, ref, watch } from 'vue';
import type { CrmCustomer } from '@/types/api/crms';
import { CRM_CUSTOMER_SOURCE_LABEL, CRM_CUSTOMER_STATUS_LABEL, CRM_CUSTOMER_TYPE_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import type { MassSendAddressKind } from './massSendCreate';
import { MASS_SEND_COUNT_LABELS } from './massSendCreate';

interface Props {
  /** 客户全集 */
  customers: CrmCustomer[];
  /** 地址口径（决定数量行里的单位文案） */
  addressKind: MassSendAddressKind;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 条件变化后的命中客户 */
  change: [matched: CrmCustomer[]];
}>();

/** 「全部」档位 */
const CONDITION_ALL = 'all';

const conditionType = ref(CONDITION_ALL);
const conditionStatus = ref(CONDITION_ALL);
const conditionLevel = ref(CONDITION_ALL);
const conditionFocus = ref(CONDITION_ALL);
const conditionSource = ref(CONDITION_ALL);

/** 企业规模：客户表里是自由文本，取值未定义，不参与筛选 */
const conditionScale = ref(CONDITION_ALL);

const typeOptions = computed(() => [
  { label: '全部', value: CONDITION_ALL },
  ...buildCrmOptions(CRM_CUSTOMER_TYPE_LABEL)
]);
const statusOptions = computed(() => [
  { label: '全部', value: CONDITION_ALL },
  ...buildCrmOptions(CRM_CUSTOMER_STATUS_LABEL)
]);
const levelOptions = computed(() => [
  { label: '全部', value: CONDITION_ALL },
  { label: '★★★★★', value: '5' },
  { label: '★★★★', value: '4' },
  { label: '★★★', value: '3' },
  { label: '★★', value: '2' },
  { label: '★', value: '1' }
]);
const focusOptions = [
  { label: '全部', value: CONDITION_ALL },
  { label: '重点关注', value: 'key' },
  { label: '非重点关注', value: 'normal' }
];
const sourceOptions = computed(() => [
  { label: '全部', value: CONDITION_ALL },
  ...buildCrmOptions(CRM_CUSTOMER_SOURCE_LABEL)
]);
const scaleOptions = [
  { label: '全部', value: CONDITION_ALL },
  { label: '10人以内', value: 'under_10' },
  { label: '10-20人', value: '10_20' },
  { label: '21人-50人', value: '21_50' },
  { label: '51人-200人', value: '51_200' },
  { label: '201人-500人', value: '201_500' },
  { label: '500人以上', value: 'over_500' }
];

/**
 * 判断一个客户是否落在当前条件里。
 *
 * @param customer 客户
 */
function matchCondition(customer: CrmCustomer): boolean {
  if (conditionType.value !== CONDITION_ALL && customer.customerType !== conditionType.value) return false;
  if (conditionStatus.value !== CONDITION_ALL && customer.status !== conditionStatus.value) return false;
  if (conditionLevel.value !== CONDITION_ALL && String(customer.level) !== conditionLevel.value) return false;
  if (conditionFocus.value !== CONDITION_ALL && customer.isKey !== (conditionFocus.value === 'key')) return false;
  if (conditionSource.value !== CONDITION_ALL && customer.source !== conditionSource.value) return false;
  return true;
}

/** 命中客户 */
const matchedCustomers = computed(() => props.customers.filter(matchCondition));

/** 「• 符合条件号码数量：」 */
const matchedCountLabel = computed(() => {
  const labels = MASS_SEND_COUNT_LABELS[props.addressKind];
  return `${labels.matched}${matchedCustomers.value.length}`;
});

/** 企业规模不参与筛选的说明 */
const SCALE_TIP = '企业规模：客户表里是自由文本，取值未定义，暂不参与筛选（进度总表 BP-10）。';

watch(
  matchedCustomers,
  value => {
    emit('change', value);
  },
  { immediate: true }
);
</script>

<template>
  <div class="mass-send-condition">
    <NSelect
      :value="conditionType"
      :options="typeOptions"
      placeholder="客户类型"
      class="mass-send-condition__item"
      @update:value="v => (conditionType = v as string)"
    />
    <NSelect
      :value="conditionStatus"
      :options="statusOptions"
      placeholder="客户状态"
      class="mass-send-condition__item"
      @update:value="v => (conditionStatus = v as string)"
    />
    <NSelect
      :value="conditionLevel"
      :options="levelOptions"
      placeholder="客户星级"
      class="mass-send-condition__item"
      @update:value="v => (conditionLevel = v as string)"
    />
    <NSelect
      :value="conditionScale"
      :options="scaleOptions"
      placeholder="企业规模"
      disabled
      class="mass-send-condition__item"
      @update:value="v => (conditionScale = v as string)"
    />
    <NSelect
      :value="conditionFocus"
      :options="focusOptions"
      placeholder="关注状态"
      class="mass-send-condition__item"
      @update:value="v => (conditionFocus = v as string)"
    />
    <NSelect
      :value="conditionSource"
      :options="sourceOptions"
      placeholder="客户来源"
      class="mass-send-condition__item"
      @update:value="v => (conditionSource = v as string)"
    />

    <NAlert type="warning" :bordered="false" size="small">
      {{ SCALE_TIP }}
    </NAlert>
    <div class="mass-send-condition__stat">{{ matchedCountLabel }}</div>
  </div>
</template>

<style scoped>
.mass-send-condition {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mass-send-condition__item {
  width: 100%;
}

.mass-send-condition__stat {
  font-size: 12px;
  opacity: 0.85;
}
</style>
