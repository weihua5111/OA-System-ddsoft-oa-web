<script setup lang="ts">
/**
 * 业绩目标新增 / 编辑弹窗
 *
 * 20261026-chenweihua：
 * - 周期与指标两个下拉决定另外两个输入框是否出现：指标决定比金额还是比数量，
 *   周期决定用月份还是季度。四个输入框平铺出来会让「成交金额指标 + 季度 2」这种
 *   自相矛盾的组合被填出来，然后被后端打回；
 * - 已达成两列不在表单里出现：服务端按统计口径回填，前端传什么都会被忽略，
 *   界面上放一个填不了的框只会让人以为达成率是手填的。
 */
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { CRM_TARGET_METRIC_LABEL, CRM_TARGET_PERIOD_LABEL, CRM_TARGET_SCOPE_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import {
  CRM_TARGET_MONTH_MAX,
  CRM_TARGET_QUARTER_MAX,
  currentQuarterOf,
  metricUsesAmount,
  normalizeTargetPeriod,
  validateTargetPeriod,
  validateTargetValue
} from '@/views/crms/marketing/target/targetPeriod';
import type { CrmTarget, CrmTargetCmd, CrmTargetMetric, CrmTargetPeriod, CrmTargetScope } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  /** 编辑时的原始目标；为 null 表示新增 */
  target: CrmTarget | null;
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  submit: [payload: CrmTargetCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

const scopeOptions = buildCrmOptions(CRM_TARGET_SCOPE_LABEL);
const metricOptions = buildCrmOptions(CRM_TARGET_METRIC_LABEL);
const periodOptions = buildCrmOptions(CRM_TARGET_PERIOD_LABEL);

const form = reactive({
  targetName: '',
  scope: 'member' as CrmTargetScope,
  metric: 'amount' as CrmTargetMetric,
  // NInputNumber 清空时回传 null，字段按可空声明，提交时再兜底
  targetAmount: null as number | null,
  targetCount: null as number | null,
  period: 'month' as CrmTargetPeriod,
  year: new Date().getFullYear(),
  month: new Date().getMonth() + 1,
  quarter: currentQuarterOf(),
  ownerId: null as string | null,
  remark: ''
});

const isEdit = computed(() => props.target !== null);

/** 指标是成交金额才比金额 */
const usesAmount = computed(() => metricUsesAmount(form.metric));

/** 周期是月才填月份、是季才填季度 */
const usesMonth = computed(() => form.period === 'month');
const usesQuarter = computed(() => form.period === 'quarter');

/** 打开时按原始目标回填；新增时用空表单 */
watch(
  () => [show.value, props.target] as const,
  () => {
    if (!show.value) return;
    const source = props.target;
    form.targetName = source?.targetName ?? '';
    form.scope = source?.scope ?? 'member';
    form.metric = source?.metric ?? 'amount';
    form.targetAmount = source ? source.targetAmount : null;
    form.targetCount = source ? source.targetCount : null;
    form.period = source?.period ?? 'month';
    form.year = source?.year ?? new Date().getFullYear();
    form.month = source?.month ?? new Date().getMonth() + 1;
    form.quarter = source?.quarter ?? currentQuarterOf();
    form.ownerId = source?.ownerId ?? null;
    form.remark = source?.remark ?? '';
  },
  { immediate: true }
);

/** 周期一换就把不属于该周期的档位清掉，避免提交出一份口径不清的目标 */
watch(
  () => form.period,
  period => {
    if (period === 'month') form.quarter = 0;
    else if (period === 'quarter') {
      form.month = 0;
      if (!form.quarter) form.quarter = currentQuarterOf();
    } else {
      form.month = 0;
      form.quarter = 0;
    }
  }
);

/** 指标一换就清掉另一口径的目标值 */
watch(
  () => form.metric,
  metric => {
    if (metricUsesAmount(metric)) form.targetCount = null;
    else form.targetAmount = null;
  }
);

function handleSubmit(): void {
  const targetName = form.targetName.trim();
  if (!targetName) {
    message.warning('请填写目标名称');
    return;
  }
  const periodError = validateTargetPeriod(form.period, form.year, form.month, form.quarter);
  if (periodError) {
    message.warning(periodError);
    return;
  }
  const valueError = validateTargetValue(form.metric, form.targetAmount, form.targetCount);
  if (valueError) {
    message.warning(valueError);
    return;
  }
  if (!form.ownerId) {
    message.warning('请选择归属人');
    return;
  }
  const owner = props.userOptions.find(item => item.value === form.ownerId);
  if (form.scope === 'dept' && !owner?.deptId) {
    message.warning('部门目标的归属部门取自所选负责人所在部门，请改选一位有部门的负责人');
    return;
  }

  const slots = normalizeTargetPeriod(form.period, form.year, form.month, form.quarter);
  const payload: CrmTargetCmd = {
    targetName,
    scope: form.scope,
    metric: form.metric,
    targetAmount: usesAmount.value ? (form.targetAmount ?? 0) : 0,
    targetCount: usesAmount.value ? 0 : (form.targetCount ?? 0),
    period: form.period,
    year: slots.year,
    month: slots.month,
    quarter: slots.quarter,
    ownerId: form.ownerId,
    ownerName: owner?.name ?? owner?.label,
    deptId: owner?.deptId ?? undefined,
    remark: form.remark.trim() || undefined
  };
  if (props.target) payload.id = props.target.id;
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '1120px', maxHeight: '85vh' }"
    class="target-form"
    :title="isEdit ? '编辑业绩目标' : '新增业绩目标'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="88" size="small">
      <NFormItem label="目标名称" required>
        <NInput
          :value="form.targetName"
          placeholder="一句话说清这条目标是做什么的"
          @update:value="v => (form.targetName = v)"
        />
      </NFormItem>
      <NFormItem label="目标范围">
        <NSelect
          :value="form.scope"
          :options="scopeOptions"
          class="target-form__field"
          @update:value="v => (form.scope = v)"
        />
      </NFormItem>
      <NFormItem label="指标">
        <NSelect
          :value="form.metric"
          :options="metricOptions"
          class="target-form__field"
          @update:value="v => (form.metric = v)"
        />
      </NFormItem>
      <NFormItem v-if="usesAmount" label="目标金额" required>
        <NInputNumber
          :value="form.targetAmount"
          :min="0"
          :precision="2"
          class="target-form__field"
          @update:value="v => (form.targetAmount = v)"
        />
      </NFormItem>
      <NFormItem v-else label="目标数量" required>
        <NInputNumber
          :value="form.targetCount"
          :min="0"
          :precision="0"
          class="target-form__field"
          @update:value="v => (form.targetCount = v)"
        />
      </NFormItem>
      <NFormItem label="周期">
        <NSelect
          :value="form.period"
          :options="periodOptions"
          class="target-form__field"
          @update:value="v => (form.period = v)"
        />
      </NFormItem>
      <NFormItem label="年份" required>
        <NInputNumber
          :value="form.year"
          :min="1970"
          :max="9999"
          :precision="0"
          class="target-form__field"
          @update:value="v => (form.year = v ?? 0)"
        />
      </NFormItem>
      <NFormItem v-if="usesMonth" label="月份" required>
        <NInputNumber
          :value="form.month"
          :min="1"
          :max="CRM_TARGET_MONTH_MAX"
          :precision="0"
          class="target-form__field"
          @update:value="v => (form.month = v ?? 0)"
        />
      </NFormItem>
      <NFormItem v-if="usesQuarter" label="季度" required>
        <NInputNumber
          :value="form.quarter"
          :min="1"
          :max="CRM_TARGET_QUARTER_MAX"
          :precision="0"
          class="target-form__field"
          @update:value="v => (form.quarter = v ?? 0)"
        />
      </NFormItem>
      <NFormItem label="归属人" required>
        <NSelect
          :value="form.ownerId"
          :options="userOptions"
          filterable
          placeholder="选择归属人"
          class="target-form__field"
          @update:value="v => (form.ownerId = v)"
        />
      </NFormItem>
      <NFormItem label="备注">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="2"
          placeholder="选填"
          @update:value="v => (form.remark = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.target-form {
  width: 1120px;
}

.target-form__field {
  width: 100%;
}
</style>
