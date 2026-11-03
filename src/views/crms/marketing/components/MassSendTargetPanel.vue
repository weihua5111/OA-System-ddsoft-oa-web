<script setup lang="ts">
/**
 * 群发接收对象面板（原型《新建群发》左栏「接收号码」/《新建群发_1》「接收邮箱」）
 *
 * 20261030-chenweihua：左栏是一块会随下拉换内容的动态面板 ——
 * 「根据业务添加」下是三个添加按钮（客户 / 线索 / 商机联系人），
 * 其余四档分别是条件筛选、手工录入、文件导入、团队成员，
 * 面板底部恒有两行统计（添加数量 / 最多可发送数）。
 *
 * <p>20261030-chenweihua：四档换内容后各自都长成一个小面板，
 * 全部塞进这一个文件会顶破 500 行，所以拆成四个子面板，这里只留骨架与统计。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { CrmCustomer } from '@/types/api/crms';
import MassSendAddressInputPanel from './MassSendAddressInputPanel.vue';
import MassSendConditionPanel from './MassSendConditionPanel.vue';
import MassSendTargetPickerModal from './MassSendTargetPickerModal.vue';
import MassSendTeamPanel from './MassSendTeamPanel.vue';
import type { MassSendAddressKind, MassSendPickerSource, MassSendSourceMode, MassSendTarget } from './massSendCreate';
import { MASS_SEND_COUNT_LABELS, massSendSourceOptions } from './massSendCreate';

interface Props {
  /** 地址口径：号码 / 邮箱 */
  kind: MassSendAddressKind;
  /** 当前来源方式 */
  sourceMode: MassSendSourceMode;
  /** 已选接收对象 */
  targets: MassSendTarget[];
  /** 客户全集（条件筛选用） */
  customers: CrmCustomer[];
  /** 单次最多可发送数 */
  maxCount: number;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:sourceMode': [value: MassSendSourceMode];
  'update:targets': [value: MassSendTarget[]];
}>();

const message = useMessage();

/** 地址单位文案（号码 / 邮箱） */
const UNIT = computed(() => (props.kind === 'phone' ? '号码' : '邮箱'));

/** 数量行文案（按口径取「号码」或「邮箱」那一份） */
const countLabels = computed(() => MASS_SEND_COUNT_LABELS[props.kind]);

const sourceOptions = computed(() => massSendSourceOptions(props.kind));

/* ---------------- 各档的统计 ---------------- */

/** 手工录入 / 文件导入两档的条数 */
const inputCounts = ref({ total: 0, valid: 0, invalid: 0 });

/** 条件筛选命中的客户 */
const matchedCustomers = ref<CrmCustomer[]>([]);

/** 团队成员数 */
const teamCount = ref(0);

/* ---------------- 选择器 ---------------- */

const pickerShow = ref(false);
const pickerSource = ref<MassSendPickerSource>('customer');

/** 选择器面板标题（关联客户 / 关联线索 / 关联商机） */
const PICKER_TITLES: Record<MassSendPickerSource, string> = {
  customer: '关联客户',
  lead: '关联线索',
  opportunity: '关联商机'
};

const pickerTitle = computed(() => PICKER_TITLES[pickerSource.value]);

/** 三个添加按钮（原型固定三行） */
const ADD_BUTTONS: { source: MassSendPickerSource; label: string }[] = [
  { source: 'customer', label: '添加客户联系人' },
  { source: 'lead', label: '添加线索联系人' },
  { source: 'opportunity', label: '添加商机联系人' }
];

/* ---------------- 统计 ---------------- */

/** 当前档位的接收条数 */
const addressCount = computed(() => {
  if (props.sourceMode === 'manual' || props.sourceMode === 'import') return inputCounts.value.total;
  if (props.sourceMode === 'condition') return matchedCustomers.value.length;
  if (props.sourceMode === 'team') return teamCount.value;
  return props.targets.length;
});

/** 「• 添加号码数量：」 */
const addedCountLabel = computed(() => `${countLabels.value.added}${addressCount.value}`);

/** 「• 最多同时可发送 1000 个号码」 */
const maxCountLabel = computed(() => `• 最多同时可发送${props.maxCount}${countLabels.value.maxUnit}`);

/* ---------------- 交互 ---------------- */

function openPicker(source: MassSendPickerSource): void {
  pickerSource.value = source;
  pickerShow.value = true;
}

function handlePickerConfirm(picked: MassSendTarget[]): void {
  const merged = new Map<string, MassSendTarget>();
  props.targets.forEach(item => merged.set(item.id, item));
  picked.forEach(item => merged.set(item.id, item));
  const next = [...merged.values()];
  if (next.length > props.maxCount) {
    message.warning(`一次最多只能添加 ${props.maxCount} 个${UNIT.value}`);
    return;
  }
  emit('update:targets', next);
}

/**
 * 客户 → 接收对象。
 *
 * @param customer 客户
 */
function toCustomerTarget(customer: CrmCustomer): MassSendTarget {
  return {
    id: customer.id,
    name: customer.customerName,
    address: customer.firstContactPhone ?? '',
    kind: 'customer'
  };
}

/** 条件筛选命中变化 */
function handleConditionChange(matched: CrmCustomer[]): void {
  matchedCustomers.value = matched;
  if (props.sourceMode !== 'condition') return;
  if (matched.length > props.maxCount) {
    message.warning(`符合条件的客户有 ${matched.length} 个，一次最多只能群发 ${props.maxCount} 个，请再缩小条件`);
    emit('update:targets', []);
    return;
  }
  emit('update:targets', matched.map(toCustomerTarget));
}

/** 切档时清掉上一档的接收对象 */
watch(
  () => props.sourceMode,
  mode => {
    if (mode === 'condition') {
      emit('update:targets', matchedCustomers.value.map(toCustomerTarget));
      return;
    }
    if (mode === 'business') return;
    emit('update:targets', []);
  }
);
</script>

<template>
  <div class="mass-send-target">
    <div class="mass-send-target__head">
      <span class="mass-send-target__title">{{ props.kind === 'phone' ? '接收号码' : '接收邮箱' }}</span>
    </div>

    <div class="mass-send-target__body">
      <NSelect
        :value="props.sourceMode"
        :options="sourceOptions"
        class="mass-send-target__mode"
        @update:value="v => emit('update:sourceMode', v as MassSendSourceMode)"
      />

      <!-- 根据业务添加：三个添加入口 -->
      <template v-if="props.sourceMode === 'business'">
        <NButton
          v-for="button in ADD_BUTTONS"
          :key="button.source"
          type="primary"
          block
          class="mass-send-target__add"
          @click="openPicker(button.source)"
        >
          {{ button.label }}
        </NButton>

        <div class="mass-send-target__list">
          <NEmpty v-if="!props.targets.length" description="还没有添加接收对象" size="small" />
          <NTag
            v-for="target in props.targets"
            :key="target.id"
            size="small"
            closable
            class="mass-send-target__tag"
            @close="
              emit(
                'update:targets',
                props.targets.filter(item => item.id !== target.id)
              )
            "
          >
            {{ target.name }}
          </NTag>
        </div>
      </template>

      <!-- 手动输入号码 / 邮箱 -->
      <MassSendAddressInputPanel
        v-else-if="props.sourceMode === 'manual'"
        mode="manual"
        :address-kind="props.kind"
        @change="v => (inputCounts = v)"
      />

      <!-- 导入文件群发 -->
      <MassSendAddressInputPanel
        v-else-if="props.sourceMode === 'import'"
        mode="import"
        :address-kind="props.kind"
        @change="v => (inputCounts = v)"
      />

      <!-- 指定条件客户 -->
      <MassSendConditionPanel
        v-else-if="props.sourceMode === 'condition'"
        :customers="props.customers"
        :address-kind="props.kind"
        @change="handleConditionChange"
      />

      <!-- 团队成员群发 -->
      <MassSendTeamPanel v-else @change="v => (teamCount = v)" />
    </div>

    <div class="mass-send-target__foot">
      <div>{{ addedCountLabel }}</div>
      <div>{{ maxCountLabel }}</div>
    </div>

    <MassSendTargetPickerModal
      :show="pickerShow"
      :title="pickerTitle"
      :source="pickerSource"
      :address-kind="props.kind"
      @update:show="v => (pickerShow = v)"
      @confirm="handlePickerConfirm"
    />
  </div>
</template>

<style scoped>
.mass-send-target {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  border: 1px solid var(--n-border-color, #e5e7eb);
  border-radius: 6px;
  min-width: 280px;
}

.mass-send-target__head {
  font-weight: 600;
}

.mass-send-target__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mass-send-target__mode {
  width: 100%;
}

.mass-send-target__add {
  margin-top: 4px;
}

.mass-send-target__list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-height: 120px;
  padding: 8px;
  border: 1px dashed var(--n-border-color, #e5e7eb);
  border-radius: 4px;
}

.mass-send-target__tag {
  max-width: 100%;
}

.mass-send-target__foot {
  font-size: 12px;
  line-height: 1.8;
  opacity: 0.85;
}
</style>
