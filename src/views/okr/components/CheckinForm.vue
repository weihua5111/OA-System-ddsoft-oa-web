<script setup lang="ts">
/**
 * OKR · 打卡表单（KR 详情 / 打卡页复用）
 *
 * 20261010-chenweihua:
 * - 写入类操作仅前端本地 state（团队决策 #4），组件只emit 事件、不自己发请求，
 *   这样同一份表单既能挂在详情页也能挂在打卡页；
 * - 提交只上报指标值与信心度，不依据任务进度自动推算，
 *   避免绕过 v3.1 §2 的「人工确认后写 currentValue」约定。
 *
 * 20261106-chenweihua：字段名与档位对齐后端 `OkrCheckinInput` ——
 * 周次是 `cycleWeek`（旧 `week` 后端不认，会静默按第 1 周落库），
 * 描述是 `progressDesc`，信心度取 `on_track | at_risk | off_track`
 * （旧默认值 `'MEDIUM'` 不在后端枚举里，保存后必然读回另一个值）。
 * `keyResultId` 改由 props 传入：组件此前 emit 一个空串，调用方还得自己补，
 * 而「谁忘记补」编译期看不出来。
 *
 * 20261110-chenweihua（计划层）：新增「支撑计划 / 支撑任务」两项。
 * 产品规则是「KR 有打卡要关联计划任务」，具体口径由 `planOptions` 是否非空表达：
 * - 该 KR 已有计划 → 计划必填（后端同样校验，前置拦一次是为了少一次 500）；
 * - 计划下已有任务 → 任务可选（一次打卡通常对应多条并行任务，不强制到任务粒度）；
 * - 该 KR 一条计划都没有（历史 KR）→ 两项都不渲染，提交只带 planId/taskId 为 undefined，
 *   与历史打卡数据同形，不会把老 KR 卡死在「必须先建计划才能打卡」。
 * 换计划时清空已选任务：任务是挂在计划下的，留着就是跨计划的脏引用。
 */
import { computed, ref } from 'vue';
import { CONFIDENCE_NO_PENALTY_HINT, CONFIDENCE_OPTIONS, confidenceLabel } from '@/views/okr/utils/confidence';
import { PLACEHOLDER } from '@/views/okr/utils/format';
import { notifyWarn } from '@/views/okr/utils/notify';
import type { Confidence, OkrCheckinInput, OkrCheckinPlanOption } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    /** 打哪个 KR（提交时原样带上，避免调用方各自补） */
    keyResultId: string;
    /** 周期内第几周（1 起），由调用方按当前打卡日历给出 */
    cycleWeek: number;
    /** 上一次上报的指标值 */
    lastValue?: number | null;
    /** 是否禁用（周期已归档只读） */
    disabled?: boolean;
    /** 该 KR 下的计划（含任务）；非空即「本 KR 必须报到计划」 */
    planOptions?: OkrCheckinPlanOption[];
  }>(),
  { lastValue: null, disabled: false, planOptions: () => [] }
);

const emit = defineEmits<{ (e: 'submit', payload: OkrCheckinInput): void }>();

const currentValue = ref<number | null>(null);
const confidence = ref<Confidence>('on_track');
const note = ref('');
const planId = ref<string | null>(null);
const taskId = ref<string | null>(null);

/** 只有真有计划时才出这一组控件，也不参与提交前的必填校验 */
const requirePlan = computed(() => props.planOptions.length > 0);

/** 当前计划下的任务；计划换了没来得及重算时取空数组，而不是 undefined */
const taskOptions = computed(() => props.planOptions.find(item => item.value === planId.value)?.tasks ?? []);

/**
 * 任务下拉的提示语：把「为什么现在选不了」说清楚，比一律 disabled 不解释要省一次追问。
 * 写成 computed 而不是模板里的三元嵌套，既避开 no-nested-ternary，也让三档文案有单一出处。
 */
const taskPlaceholder = computed(() => {
  if (!planId.value) return '请先选择计划';
  if (!taskOptions.value.length) return '该计划下暂无支撑任务';
  return '本次进展对应哪个任务';
});

function setPlanId(value: string | null): void {
  planId.value = value;
  // 任务属于计划，换计划必须清空：否则提交出去的是「A 计划 + B 计划下的任务」
  taskId.value = null;
}

function setTaskId(value: string | null): void {
  taskId.value = value;
}

// 本仓 ESLint 禁 v-model:value，故每个控件配一个显式 setter（参数类型按 naive-ui 的 emit 签名）
function setCurrentValue(value: number | null): void {
  currentValue.value = value;
}

function setConfidence(value: Confidence | string | number): void {
  confidence.value = value as Confidence;
}

function setNote(value: string): void {
  note.value = value;
}

function submit(): void {
  if (props.disabled || currentValue.value === null) return;
  if (requirePlan.value && !planId.value) {
    notifyWarn('该 KR 已拆了计划，请选择本次打卡支撑的计划');
    return;
  }
  emit('submit', {
    keyResultId: props.keyResultId,
    cycleWeek: props.cycleWeek,
    currentValue: currentValue.value,
    confidence: confidence.value,
    progressDesc: note.value.trim() || undefined,
    // 空串会被后端当 id 解析，统一转成 undefined（不发给后端 = 不写这一列）
    planId: planId.value || undefined,
    taskId: taskId.value || undefined
  });
  currentValue.value = null;
  note.value = '';
  planId.value = null;
  taskId.value = null;
}
</script>

<template>
  <div class="okr-checkin-form">
    <label class="okr-checkin-form__label">本周指标值</label>
    <NInputNumber
      class="okr-checkin-form__control"
      :value="currentValue"
      :disabled="disabled"
      @update:value="setCurrentValue"
    />
    <p class="okr-checkin-form__hint">
      上次上报 {{ lastValue ?? PLACEHOLDER }}，本次将上报 {{ currentValue ?? PLACEHOLDER }}
    </p>

    <label class="okr-checkin-form__label">本周信心度</label>
    <NRadioGroup
      :value="confidence"
      class="okr-checkin-form__control"
      :disabled="disabled"
      @update:value="setConfidence"
    >
      <NRadioButton v-for="level in CONFIDENCE_OPTIONS" :key="level" :value="level">
        {{ confidenceLabel(level) }}
      </NRadioButton>
    </NRadioGroup>

    <!--
      支撑计划 / 支撑任务：只在「该 KR 有计划」时出现（历史 KR 无计划仍能直接打卡）。
      任务下拉跟着计划走：未选计划时没有可选项，选了的计划没有任务时禁用并给出原因。
    -->
    <template v-if="requirePlan">
      <label class="okr-checkin-form__label">支撑计划（必填）</label>
      <NSelect
        class="okr-checkin-form__control"
        :value="planId"
        :options="planOptions as any"
        :disabled="disabled"
        filterable
        clearable
        placeholder="本次进展在推进哪条计划"
        @update:value="setPlanId"
      />
      <label class="okr-checkin-form__label">支撑任务（选填）</label>
      <NSelect
        class="okr-checkin-form__control"
        :value="taskId"
        :options="taskOptions as any"
        :disabled="disabled || !planId || taskOptions.length === 0"
        filterable
        clearable
        :placeholder="taskPlaceholder"
        @update:value="setTaskId"
      />
    </template>

    <label class="okr-checkin-form__label">进展描述</label>
    <NInput
      type="textarea"
      :rows="3"
      :value="note"
      :disabled="disabled"
      placeholder="本周做了什么？遇到了什么问题？"
      @update:value="setNote"
    />

    <NSpace align="center">
      <NButton type="primary" :disabled="disabled || currentValue === null" @click="submit">提交打卡</NButton>
      <span class="okr-checkin-form__foot">{{ CONFIDENCE_NO_PENALTY_HINT }}</span>
    </NSpace>
  </div>
</template>

<style scoped>
.okr-checkin-form {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
}

.okr-checkin-form__label {
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-checkin-form__control {
  max-width: 320px;
}

.okr-checkin-form__hint,
.okr-checkin-form__foot {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}
</style>
