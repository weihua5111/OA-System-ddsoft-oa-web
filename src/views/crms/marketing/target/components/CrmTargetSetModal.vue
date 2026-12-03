<script setup lang="ts">
/**
 * 设置业绩目标弹窗（结构级 1:1 对齐原型《业务组件》的「设置业绩目标」面板）
 *
 * 20261030-chenweihua：原型的面板逐项是
 * 选择成员：/ 目标类型：/ 目标财年：/ 年度目标：/ 目标单位：/ 目标分解，
 * 「目标分解」展开后是四个季度（第一季度 … 第四季度），每个季度下面三个月份。
 *
 * <p>20261030-chenweihua：月度格子在原型里是给季度目标做参照的，
 * 后端目标记录只有 period（年 / 季 / 月）与一个目标值，没有「月目标挂季度」的关系，
 * 所以月度格子只读展示，提交的是年度目标 + 四个季度目标。
 */
import { computed, reactive, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCheckbox,
  NForm,
  NFormItem,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NTable,
  NTd,
  NText,
  NTh,
  NTr
} from 'naive-ui';

/** 一个季度 */
export interface CrmTargetQuarter {
  /** 季度序号（1~4） */
  quarter: number;
  /** 季度名（第一季度 …） */
  label: string;
  /** 季度目标值 */
  amount: number;
  /** 该季度的月份（yyyy-MM） */
  months: string[];
}

/** 提交载荷 */
export interface CrmTargetSetPayload {
  /** 成员 id */
  ownerId: string | null;
  /** 目标类型 */
  metric: string;
  /** 目标财年 */
  year: number;
  /** 年度目标 */
  amount: number;
  /** 目标单位 */
  unit: string;
  /** 是否分解到季度 */
  breakdown: boolean;
  /** 季度目标 */
  quarters: { quarter: number; amount: number }[];
}

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 提交中 */
  submitting?: boolean;
  /** 目标类型选项 */
  metricOptions: { label: string; value: string }[];
  /** 成员选项 */
  userOptions: { label: string; value: string }[];
  /** 财年选项 */
  yearOptions: { label: string; value: number }[];
  /** 默认财年 */
  defaultYear: number;
}

const props = withDefaults(defineProps<Props>(), { submitting: false });

const emit = defineEmits<{
  'update:show': [value: boolean];
  submit: [payload: CrmTargetSetPayload];
}>();

/** 目标单位选项（原型：万 / 元 / 个 / %） */
const UNIT_OPTIONS = ['万', '元', '个', '%'].map(item => ({ label: item, value: item }));

/** 表单态 */
const form = reactive({
  ownerId: null as string | null,
  metric: 'amount',
  year: new Date().getFullYear(),
  amount: 0,
  unit: '万',
  breakdown: false,
  quarters: [
    { quarter: 1, label: '第一季度', amount: 0, months: [] as string[] },
    { quarter: 2, label: '第二季度', amount: 0, months: [] as string[] },
    { quarter: 3, label: '第三季度', amount: 0, months: [] as string[] },
    { quarter: 4, label: '第四季度', amount: 0, months: [] as string[] }
  ]
});

/** 季度名（原型原文） */
const QUARTER_LABELS = ['第一季度', '第二季度', '第三季度', '第四季度'];

/** 按财年算出四个季度各自的月份（yyyy-MM） */
const quarterMonths = computed(() =>
  QUARTER_LABELS.map((label, index) => {
    const quarter = index + 1;
    const months: string[] = [];
    for (let month = (quarter - 1) * 3 + 1; month <= quarter * 3; month += 1) {
      months.push(`${form.year}-${String(month).padStart(2, '0')}`);
    }
    return { quarter, label, months };
  })
);

/** 提交 */
function handleSubmit(): void {
  emit('submit', {
    ownerId: form.ownerId,
    metric: form.metric,
    year: form.year,
    amount: form.amount,
    unit: form.unit,
    breakdown: form.breakdown,
    quarters: form.breakdown ? form.quarters.map(item => ({ quarter: item.quarter, amount: item.amount })) : []
  });
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    form.ownerId = null;
    form.metric = 'amount';
    form.year = props.defaultYear;
    form.amount = 0;
    form.unit = '万';
    form.breakdown = false;
    form.quarters.forEach((item, index) => {
      item.label = QUARTER_LABELS[index];
      item.amount = 0;
      item.months = quarterMonths.value[index]?.months ?? [];
    });
  }
);
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    title="设置业绩目标"
    class="crm-target-set"
    style="width: 960px; max-height: 85vh"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small" :show-feedback="false">
      <NFormItem label="选择成员：">
        <NSelect
          :value="form.ownerId"
          :options="props.userOptions"
          filterable
          clearable
          placeholder="选择成员"
          class="crm-target-set__field"
          @update:value="v => (form.ownerId = v)"
        />
      </NFormItem>

      <NFormItem label="目标类型：">
        <NSelect
          :value="form.metric"
          :options="props.metricOptions"
          placeholder="目标类型"
          class="crm-target-set__field"
          @update:value="v => (form.metric = v)"
        />
      </NFormItem>

      <NFormItem label="目标财年：">
        <NSelect
          :value="form.year"
          :options="props.yearOptions"
          placeholder="目标财年"
          class="crm-target-set__field"
          @update:value="v => (form.year = Number(v ?? new Date().getFullYear()))"
        />
      </NFormItem>

      <NFormItem label="年度目标：">
        <NSpace :size="8" align="center">
          <NInputNumber
            :value="form.amount"
            :show-button="false"
            class="crm-target-set__amount"
            @update:value="v => (form.amount = Number(v ?? 0))"
          />
          <NSelect
            :value="form.unit"
            :options="UNIT_OPTIONS"
            class="crm-target-set__unit"
            @update:value="v => (form.unit = v)"
          />
        </NSpace>
      </NFormItem>

      <NFormItem label="目标分解">
        <NCheckbox :checked="form.breakdown" @update:checked="v => (form.breakdown = v)">按季度分解</NCheckbox>
      </NFormItem>
    </NForm>

    <NTable v-if="form.breakdown" size="small" class="crm-target-set__table">
      <thead>
        <tr>
          <th>季度</th>
          <th>月份</th>
          <th>季度目标</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in form.quarters" :key="item.quarter">
          <NTd>{{ item.label }}</NTd>
          <NTd>
            <NSpace :size="8">
              <NText v-for="month in item.months" :key="month" depth="3">{{ month }}</NText>
            </NSpace>
          </NTd>
          <NTd>
            <NInputNumber
              :value="item.amount"
              :show-button="false"
              class="crm-target-set__amount"
              @update:value="v => (item.amount = Number(v ?? 0))"
            />
          </NTd>
        </tr>
      </tbody>
    </NTable>

    <NAlert type="info" :bordered="false" size="small" class="crm-target-set__gap">
      月度格子在原型里是给季度目标做参照的；后端目标记录只有「年 / 季 / 月」一个周期，
      没有「月目标挂季度」的关系，所以这里提交的是年度目标与四个季度目标。
    </NAlert>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="props.submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-target-set__field {
  width: 100%;
}

.crm-target-set__amount {
  width: 160px;
}

.crm-target-set__unit {
  width: 100px;
}

.crm-target-set__table {
  margin-bottom: 12px;
}

.crm-target-set__gap {
  margin-top: 12px;
}
</style>
