/** * StartEventBasicPanel - 开始事件基本设置面板组件 * * 针对开始事件的新 tab，包含： * - 定时提交 * - 条件提交 * -
事件提交 * - 接口提交 * * UI 框架：Naive UI */
<script setup lang="ts">
import { computed, defineOptions, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NCollapse,
  NCollapseItem,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSwitch,
  useMessage
} from 'naive-ui';
import {
  type StepDefault,
  type TimingRule,
  type TimingSubmitRuleRequest,
  fetchTimingSubmitRule,
  saveTimingSubmitRule
} from '@/service/api/workflow/timing-submit';
import Icon from '@/components/common/Icon.vue';

const props = withDefaults(defineProps<Props>(), {
  startEventConfig: () => ({
    timingSubmit: {
      enabled: false,
      rules: [],
      stepDefaults: []
    },
    conditionSubmit: {
      enabled: false,
      conditions: [],
      logicType: 'and'
    },
    eventSubmit: {
      enabled: false,
      eventType: '',
      eventExpression: ''
    },
    apiSubmit: {
      enabled: false,
      apiUrl: '',
      apiMethod: 'POST',
      apiHeaders: {},
      apiBody: ''
    }
  }),
  definitionId: '',
  /**
   * 流程版本号
   * 2026-10-16：定时提交配置已按 (definitionId, procVersion) 隔离，
   * 必须随读写一起下发，否则跨版本读写会串到同一行。
   */
  procVersion: 0
});

// ==================== Emits 定义 ====================

const emit = defineEmits<{
  (e: 'update:startEventConfig', val: StartEventConfig): void;
  (e: 'save:timingSubmit', val: TimingSubmitRuleRequest): void;
}>();

defineOptions({ name: 'StartEventBasicPanel' });

// ==================== 全局状态 ====================
const message = useMessage();
const loading = ref(false);
const saving = ref(false);

// ==================== Props 定义 ====================

export interface TimingRule {
  id: string;
  timingType: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'monthlyWeek';
  hour: number;
  minute: number;
  weekDays?: number[];
  monthDays?: number[];
  months?: number[];
  yearlyDays?: number[];
  weekNumbers?: number[];
  monthlyWeekDays?: number[];
}

export interface StepDefault {
  stepKey: string;
  stepName: string;
  fields: Record<string, any>;
}

export interface StartEventConfig {
  /** 定时提交配置 */
  timingSubmit: {
    enabled: boolean;
    rules: TimingRule[];
    stepDefaults: StepDefault[];
    definitionId?: string;
  };
  /** 条件提交配置 */
  conditionSubmit: {
    enabled: boolean;
    conditions: Array<{
      id: string;
      field: string;
      operator: string;
      value: string;
    }>;
    logicType: 'and' | 'or';
  };
  /** 事件提交配置 */
  eventSubmit: {
    enabled: boolean;
    eventType: string;
    eventExpression: string;
  };
  /** 接口提交配置 */
  apiSubmit: {
    enabled: boolean;
    apiUrl: string;
    apiMethod: string;
    apiHeaders: Record<string, string>;
    apiBody: string;
  };
}

interface Props {
  /** 开始事件配置 */
  startEventConfig: StartEventConfig;
  /** 流程定义ID（用于API调用） */
  definitionId?: string;
}

// ==================== 辅助函数 ====================

function emitUpdate(config: Partial<StartEventConfig>) {
  emit('update:startEventConfig', {
    ...props.startEventConfig,
    ...config,
    timingSubmit: {
      ...props.startEventConfig.timingSubmit,
      ...(config.timingSubmit || {})
    },
    conditionSubmit: {
      ...props.startEventConfig.conditionSubmit,
      ...(config.conditionSubmit || {})
    },
    eventSubmit: {
      ...props.startEventConfig.eventSubmit,
      ...(config.eventSubmit || {})
    },
    apiSubmit: {
      ...props.startEventConfig.apiSubmit,
      ...(config.apiSubmit || {})
    }
  });
  // 通知父组件保存
  // 【20261013-chenweihua】只在**定时提交配置真的变了**时才发保存请求。
  // 原来无论改的是 conditionSubmit / eventSubmit / apiSubmit 还是 timingSubmit，
  // 都无条件调 handleSaveTimingSubmit()，而它的 url+data 完全相同、间隔 <5s，
  // 必然撞上防重提交（后端 saveOrUpdate 是幂等 upsert，重复存没有意义，只是噪音）。
  if (config.timingSubmit) {
    handleSaveTimingSubmit();
  }
}

// ==================== 定时提交 ====================

// 本地状态，用于开关控制
const localTimingEnabled = ref(false);

// 初始化本地状态
watch(
  () => props.startEventConfig.timingSubmit.enabled,
  val => {
    localTimingEnabled.value = val;
  },
  { immediate: true }
);

function handleTimingEnabledChange(val: boolean) {
  localTimingEnabled.value = val;
  emitUpdate({
    timingSubmit: { ...props.startEventConfig.timingSubmit, enabled: val }
  });
}

const timingRules = computed({
  get: () => props.startEventConfig.timingSubmit.rules,
  set: (val: TimingRule[]) => {
    emitUpdate({
      timingSubmit: { ...props.startEventConfig.timingSubmit, rules: val }
    });
  }
});

const stepDefaults = computed({
  get: () => props.startEventConfig.timingSubmit.stepDefaults,
  set: (val: StepDefault[]) => {
    emitUpdate({
      timingSubmit: { ...props.startEventConfig.timingSubmit, stepDefaults: val }
    });
  }
});

const timingTypeOptions = [
  { label: '每天', value: 'daily' },
  { label: '每周', value: 'weekly' },
  { label: '每月', value: 'monthly' },
  { label: '每年', value: 'yearly' },
  { label: '每月第N周', value: 'monthlyWeek' }
];

const weekDayOptions = [
  { label: '周日', value: 0 },
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 }
];

const monthOptions = [
  { label: '1月', value: 1 },
  { label: '2月', value: 2 },
  { label: '3月', value: 3 },
  { label: '4月', value: 4 },
  { label: '5月', value: 5 },
  { label: '6月', value: 6 },
  { label: '7月', value: 7 },
  { label: '8月', value: 8 },
  { label: '9月', value: 9 },
  { label: '10月', value: 10 },
  { label: '11月', value: 11 },
  { label: '12月', value: 12 }
];

const weekNumberOptions = [
  { label: '第1周', value: 1 },
  { label: '第2周', value: 2 },
  { label: '第3周', value: 3 },
  { label: '第4周', value: 4 },
  { label: '第5周', value: 5 }
];

// 每月的所有日期选项（1-31日）
const dayOfMonthOptions = Array.from({ length: 31 }, (_, i) => i + 1);

const hourOptions = Array.from({ length: 24 }, (_, i) => ({
  label: String(i).padStart(2, '0'),
  value: i
}));

const minuteOptions = Array.from({ length: 60 }, (_, i) => ({
  label: String(i).padStart(2, '0'),
  value: i
}));

function createTimingRule(): TimingRule {
  return {
    id: Date.now().toString(),
    timingType: 'daily',
    hour: 10,
    minute: 0
  };
}

function addTimingRule() {
  timingRules.value = [...timingRules.value, createTimingRule()];
}

function removeTimingRule(index: number) {
  const list = [...timingRules.value];
  list.splice(index, 1);
  timingRules.value = list;
}

function updateTimingRule(index: number, field: keyof TimingRule, value: any) {
  const list = [...timingRules.value];
  (list[index] as any)[field] = value;
  timingRules.value = list;
}

function createStepDefault(): StepDefault {
  return {
    stepKey: '',
    stepName: '',
    fields: {}
  };
}

function addStepDefault() {
  stepDefaults.value = [...stepDefaults.value, createStepDefault()];
}

function removeStepDefault(index: number) {
  const list = [...stepDefaults.value];
  list.splice(index, 1);
  stepDefaults.value = list;
}

function updateStepDefault(index: number, field: keyof StepDefault, value: any) {
  const list = [...stepDefaults.value];
  (list[index] as any)[field] = value;
  stepDefaults.value = list;
}

// ==================== 定时提交 API 调用 ====================

/**
 * 保存定时提交规则到后端
 */
async function handleSaveTimingSubmit() {
  // 只有在有 definitionId 时才保存
  if (!props.definitionId) {
    return;
  }
  // 2026-10-16：定时提交已按版本隔离，procVersion 是后端 @NotNull 必填项，
  // 缺失会被校验直接拦下。selectedVersion 为 0（版本列表未就绪）时兜底用 props.procVersion。
  const procVersion = props.procVersion;
  if (!procVersion || procVersion < 1) {
    message.warning('流程版本号未就绪，定时提交配置未保存');
    return;
  }

  // 【20261013-chenweihua】同一时刻只允许一个保存请求在飞。
  // timingRules / stepDefaults 是 computed setter，用户连续增删规则时会连发多个请求，
  // 后到的会覆盖先到的结果（后端是 upsert，最后一次赢，前端可能显示旧数据）。
  // 这里直接丢弃并发请求，等下一次真实改动再保存即可。
  if (saving.value) {
    return;
  }

  const config = props.startEventConfig.timingSubmit;
  const request: TimingSubmitRuleRequest = {
    definitionId: props.definitionId,
    procVersion,
    enabled: config.enabled ? 1 : 0,
    rules: config.rules || [],
    stepDefaults: config.stepDefaults || []
  };

  saving.value = true;
  try {
    const res = await saveTimingSubmitRule(request);
    if (res?.error) {
      throw res.error;
    }
  } catch (error) {
    console.error('保存定时提交规则失败:', error);
    message.error('保存定时提交规则失败');
  } finally {
    saving.value = false;
  }
}

/**
 * 加载定时提交规则从后端
 */
async function loadTimingSubmitRule() {
  if (!props.definitionId) {
    return;
  }
  // 2026-10-16：按当前选中版本读取，避免读到别的版本的定时规则
  const procVersion = props.procVersion;
  if (!procVersion || procVersion < 1) {
    return;
  }

  loading.value = true;
  try {
    const response = await fetchTimingSubmitRule(props.definitionId, procVersion);
    if (response && response.id) {
      const enabled = response.enabled === 1 || response.enabled === true;
      emitUpdate({
        timingSubmit: {
          enabled,
          rules: response.rules || [],
          stepDefaults: response.stepDefaults || [],
          definitionId: props.definitionId
        }
      });
    }
  } catch (error) {
    console.error('加载定时提交规则失败:', error);
    // 失败时使用默认值，不影响用户体验
  } finally {
    loading.value = false;
  }
}

// 监听 definitionId 变化，自动加载数据
watch(
  () => props.definitionId,
  newVal => {
    if (newVal) {
      loadTimingSubmitRule();
    }
  },
  { immediate: true }
);

// 监听流程版本变化，重新加载
// 2026-10-16：原先只监听 definitionId，而它在切换版本时不变，
// 于是用户在 V1 看到的定时规则会一直留在界面上，切到 V2 后继续编辑，
// 实际改写的是共享的那一行。现在版本一变就重新拉取当前版本的数据。
watch(
  () => props.procVersion,
  newVal => {
    if (newVal && props.definitionId) {
      loadTimingSubmitRule();
    }
  }
);

// ==================== 条件提交 ====================

const localConditionEnabled = ref(false);

watch(
  () => props.startEventConfig.conditionSubmit.enabled,
  val => {
    localConditionEnabled.value = val;
  },
  { immediate: true }
);

function handleConditionEnabledChange(val: boolean) {
  localConditionEnabled.value = val;
  emitUpdate({
    conditionSubmit: { ...props.startEventConfig.conditionSubmit, enabled: val }
  });
}

const logicType = computed({
  get: () => props.startEventConfig.conditionSubmit.logicType,
  set: (val: 'and' | 'or') => {
    emitUpdate({
      conditionSubmit: { ...props.startEventConfig.conditionSubmit, logicType: val }
    });
  }
});

const conditionList = computed({
  get: () => props.startEventConfig.conditionSubmit.conditions,
  set: val => {
    emitUpdate({
      conditionSubmit: { ...props.startEventConfig.conditionSubmit, conditions: val }
    });
  }
});

function addCondition() {
  const newCondition = {
    id: Date.now().toString(),
    field: '',
    operator: 'eq',
    value: ''
  };
  conditionList.value = [...conditionList.value, newCondition];
}

function removeCondition(index: number) {
  const list = [...conditionList.value];
  list.splice(index, 1);
  conditionList.value = list;
}

function updateCondition(index: number, field: string, value: any) {
  const list = [...conditionList.value];
  (list[index] as any)[field] = value;
  conditionList.value = list;
}

const operatorOptions = [
  { label: '等于', value: 'eq' },
  { label: '不等于', value: 'ne' },
  { label: '大于', value: 'gt' },
  { label: '小于', value: 'lt' },
  { label: '大于等于', value: 'gte' },
  { label: '小于等于', value: 'lte' },
  { label: '包含', value: 'contains' },
  { label: '不包含', value: 'notContains' },
  { label: '为空', value: 'isNull' },
  { label: '不为空', value: 'isNotNull' }
];

// ==================== 事件提交 ====================

const localEventEnabled = ref(false);

watch(
  () => props.startEventConfig.eventSubmit.enabled,
  val => {
    localEventEnabled.value = val;
  },
  { immediate: true }
);

function handleEventEnabledChange(val: boolean) {
  localEventEnabled.value = val;
  emitUpdate({
    eventSubmit: { ...props.startEventConfig.eventSubmit, enabled: val }
  });
}

const eventType = computed({
  get: () => props.startEventConfig.eventSubmit.eventType,
  set: (val: string) => {
    emitUpdate({
      eventSubmit: { ...props.startEventConfig.eventSubmit, eventType: val }
    });
  }
});

const eventExpression = computed({
  get: () => props.startEventConfig.eventSubmit.eventExpression,
  set: (val: string) => {
    emitUpdate({
      eventSubmit: { ...props.startEventConfig.eventSubmit, eventExpression: val }
    });
  }
});

const eventTypeOptions = [
  { label: '消息事件', value: 'message' },
  { label: '信号事件', value: 'signal' },
  { label: '定时事件', value: 'timer' },
  { label: '错误事件', value: 'error' },
  { label: '升级事件', value: 'escalation' },
  { label: '补偿事件', value: 'compensation' },
  { label: '终止事件', value: 'terminate' },
  { label: '并行事件', value: 'parallel' }
];

// ==================== 接口提交 ====================

const localApiEnabled = ref(false);

watch(
  () => props.startEventConfig.apiSubmit.enabled,
  val => {
    localApiEnabled.value = val;
  },
  { immediate: true }
);

function handleApiEnabledChange(val: boolean) {
  localApiEnabled.value = val;
  emitUpdate({
    apiSubmit: { ...props.startEventConfig.apiSubmit, enabled: val }
  });
}

const apiUrl = computed({
  get: () => props.startEventConfig.apiSubmit.apiUrl,
  set: (val: string) => {
    emitUpdate({
      apiSubmit: { ...props.startEventConfig.apiSubmit, apiUrl: val }
    });
  }
});

const apiMethod = computed({
  get: () => props.startEventConfig.apiSubmit.apiMethod,
  set: (val: string) => {
    emitUpdate({
      apiSubmit: { ...props.startEventConfig.apiSubmit, apiMethod: val }
    });
  }
});

const apiBody = computed({
  get: () => props.startEventConfig.apiSubmit.apiBody,
  set: (val: string) => {
    emitUpdate({
      apiSubmit: { ...props.startEventConfig.apiSubmit, apiBody: val }
    });
  }
});

const methodOptions = [
  { label: 'GET', value: 'GET' },
  { label: 'POST', value: 'POST' },
  { label: 'PUT', value: 'PUT' },
  { label: 'DELETE', value: 'DELETE' },
  { label: 'PATCH', value: 'PATCH' }
];
</script>

<template>
  <div class="start-event-basic-panel">
    <NCard title="定时提交" class="config-group-card">
      <div class="config-item">
        <div class="config-item-content">
          <NSwitch :value="localTimingEnabled" @update:value="handleTimingEnabledChange" />
          <span class="config-label">启用定时提交:</span>
          <span class="config-tip">设置时间规则自动启动流程</span>
        </div>
      </div>

      <div v-if="localTimingEnabled" class="config-sub-content">
        <div class="timing-section">
          <div class="section-header">
            <span class="section-title">定时规则</span>
            <NButton type="primary" size="small" dashed @click="addTimingRule">
              <template #icon>
                <Icon icon="ant-design:plus-outlined" aria-hidden="true" />
              </template>
              添加定时规则
            </NButton>
          </div>

          <div v-if="timingRules.length === 0" class="empty-tips">暂无定时规则，点击上方按钮添加</div>

          <div v-for="(rule, index) in timingRules" :key="rule.id" class="timing-rule-card">
            <div class="rule-header">
              <span class="rule-title">规则 {{ index + 1 }}</span>
              <NButton
                quaternary
                circle
                type="error"
                size="small"
                :aria-label="$t('common.ariaLabel.delete')"
                @click="removeTimingRule(index)"
              >
                <template #icon>
                  <Icon icon="ant-design:delete-outlined" aria-hidden="true" />
                </template>
              </NButton>
            </div>

            <div class="rule-content">
              <div class="config-item">
                <div class="config-item-label">定时模式:</div>
                <NRadioGroup :value="rule.timingType" @update:value="val => updateTimingRule(index, 'timingType', val)">
                  <NRadio value="daily">每天</NRadio>
                  <NRadio value="weekly">每周</NRadio>
                  <NRadio value="monthly">每月</NRadio>
                  <NRadio value="yearly">每年</NRadio>
                  <NRadio value="monthlyWeek">每月第N周</NRadio>
                </NRadioGroup>
              </div>

              <div class="config-item">
                <div class="config-item-label">执行时间:</div>
                <div class="config-item-content">
                  <NSelect
                    :value="rule.hour"
                    :options="hourOptions"
                    style="width: 80px"
                    @update:value="val => updateTimingRule(index, 'hour', val)"
                  />
                  <span>点</span>
                  <NSelect
                    :value="rule.minute"
                    :options="minuteOptions"
                    style="width: 80px"
                    @update:value="val => updateTimingRule(index, 'minute', val)"
                  />
                  <span>分</span>
                </div>
              </div>

              <div v-if="rule.timingType === 'weekly'" class="config-item">
                <div class="config-item-label">选择星期:</div>
                <NCheckboxGroup
                  :value="rule.weekDays || []"
                  @update:value="val => updateTimingRule(index, 'weekDays', val)"
                >
                  <NSpace>
                    <NCheckbox v-for="opt in weekDayOptions" :key="opt.value" :value="opt.value" :label="opt.label" />
                  </NSpace>
                </NCheckboxGroup>
              </div>

              <div v-if="rule.timingType === 'monthly'" class="config-item">
                <div class="config-item-label">选择日期:</div>
                <NCheckboxGroup
                  :value="rule.monthDays || []"
                  @update:value="val => updateTimingRule(index, 'monthDays', val)"
                >
                  <NSpace>
                    <NCheckbox v-for="d in dayOfMonthOptions" :key="d" :value="d" :label="String(d)" />
                  </NSpace>
                </NCheckboxGroup>
              </div>

              <div v-if="rule.timingType === 'yearly'" class="config-item">
                <div class="config-item-label">选择月份:</div>
                <NCheckboxGroup
                  :value="rule.months || []"
                  @update:value="val => updateTimingRule(index, 'months', val)"
                >
                  <NSpace>
                    <NCheckbox v-for="opt in monthOptions" :key="opt.value" :value="opt.value" :label="opt.label" />
                  </NSpace>
                </NCheckboxGroup>
              </div>

              <div v-if="rule.timingType === 'yearly'" class="config-item">
                <div class="config-item-label">选择日期:</div>
                <NCheckboxGroup
                  :value="rule.yearlyDays || []"
                  @update:value="val => updateTimingRule(index, 'yearlyDays', val)"
                >
                  <NSpace>
                    <NCheckbox v-for="d in dayOfMonthOptions" :key="d" :value="d" :label="String(d)" />
                  </NSpace>
                </NCheckboxGroup>
              </div>

              <div v-if="rule.timingType === 'monthlyWeek'" class="config-item">
                <div class="config-item-label">第几周:</div>
                <NCheckboxGroup
                  :value="rule.weekNumbers || []"
                  @update:value="val => updateTimingRule(index, 'weekNumbers', val)"
                >
                  <NSpace>
                    <NCheckbox
                      v-for="opt in weekNumberOptions"
                      :key="opt.value"
                      :value="opt.value"
                      :label="opt.label"
                    />
                  </NSpace>
                </NCheckboxGroup>
              </div>

              <div v-if="rule.timingType === 'monthlyWeek'" class="config-item">
                <div class="config-item-label">选择星期:</div>
                <NCheckboxGroup
                  :value="rule.monthlyWeekDays || []"
                  @update:value="val => updateTimingRule(index, 'monthlyWeekDays', val)"
                >
                  <NSpace>
                    <NCheckbox v-for="opt in weekDayOptions" :key="opt.value" :value="opt.value" :label="opt.label" />
                  </NSpace>
                </NCheckboxGroup>
              </div>
            </div>
          </div>

          <NButton v-if="timingRules.length > 0" type="primary" size="small" dashed @click="addTimingRule">
            <template #icon>
              <Icon icon="ant-design:plus-outlined" aria-hidden="true" />
            </template>
            添加定时规则
          </NButton>
        </div>

        <div class="timing-section" style="margin-top: 24px">
          <div class="section-header">
            <span class="section-title">步骤字段默认值</span>
            <NButton type="primary" size="small" dashed @click="addStepDefault">
              <template #icon>
                <Icon icon="ant-design:plus-outlined" aria-hidden="true" />
              </template>
              添加步骤默认值
            </NButton>
          </div>

          <div v-if="stepDefaults.length === 0" class="empty-tips">暂无步骤默认值设置</div>

          <div v-for="(step, index) in stepDefaults" :key="index" class="timing-rule-card">
            <div class="rule-header">
              <span class="rule-title">步骤 {{ index + 1 }}</span>
              <NButton
                quaternary
                circle
                type="error"
                size="small"
                :aria-label="$t('common.ariaLabel.delete')"
                @click="removeStepDefault(index)"
              >
                <template #icon>
                  <Icon icon="ant-design:delete-outlined" aria-hidden="true" />
                </template>
              </NButton>
            </div>
            <div class="rule-content">
              <div class="config-item">
                <div class="config-item-label">选择步骤:</div>
                <div class="config-item-content">
                  <NSelect
                    :value="step.stepKey"
                    placeholder="请选择步骤"
                    style="width: 200px"
                    @update:value="val => updateStepDefault(index, 'stepKey', val)"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NCard>

    <NCard title="条件提交" class="config-group-card" style="margin-top: 16px">
      <div class="config-item">
        <div class="config-item-content">
          <NSwitch :value="localConditionEnabled" @update:value="handleConditionEnabledChange" />
          <span class="config-label">启用条件提交:</span>
          <span class="config-tip">满足指定条件时自动提交</span>
        </div>
      </div>

      <div v-if="localConditionEnabled" class="config-sub-content">
        <div class="config-item" style="margin-top: 16px">
          <div class="config-item-label">条件逻辑:</div>
          <div class="config-item-content">
            <NSelect
              v-model:value="logicType"
              :options="[
                { label: '并且 (AND)', value: 'and' },
                { label: '或者 (OR)', value: 'or' }
              ]"
              style="width: 200px"
            />
            <span class="config-tip">所有条件之间的关系</span>
          </div>
        </div>

        <div class="condition-list" style="margin-top: 16px">
          <div v-for="(condition, index) in conditionList" :key="condition.id" class="condition-item">
            <div class="condition-row">
              <NSelect
                v-model:value="condition.field"
                filterable
                placeholder="字段"
                style="width: 180px"
                @update:value="val => updateCondition(index, 'field', val)"
              />
              <NSelect
                v-model:value="condition.operator"
                :options="operatorOptions"
                placeholder="操作符"
                style="width: 120px"
                @update:value="val => updateCondition(index, 'operator', val)"
              />
              <NInput
                v-model:value="condition.value"
                placeholder="值"
                style="width: 200px"
                :disabled="condition.operator === 'isNull' || condition.operator === 'isNotNull'"
                @update:value="val => updateCondition(index, 'value', val)"
              />
              <NButton
                quaternary
                circle
                type="error"
                size="small"
                :aria-label="$t('common.ariaLabel.delete')"
                @click="removeCondition(index)"
              >
                <template #icon>
                  <Icon icon="ant-design:delete-outlined" aria-hidden="true" />
                </template>
              </NButton>
            </div>
          </div>

          <div class="add-condition">
            <NButton type="primary" dashed @click="addCondition">
              <template #icon>
                <Icon icon="ant-design:plus-outlined" aria-hidden="true" />
              </template>
              添加条件
            </NButton>
          </div>
        </div>
      </div>
    </NCard>

    <NCard title="事件提交" class="config-group-card" style="margin-top: 16px">
      <div class="config-item">
        <div class="config-item-content">
          <NSwitch :value="localEventEnabled" @update:value="handleEventEnabledChange" />
          <span class="config-label">启用事件提交:</span>
          <span class="config-tip">当指定事件触发时自动提交</span>
        </div>
      </div>

      <div v-if="localEventEnabled" class="config-sub-content">
        <div class="config-item" style="margin-top: 16px">
          <div class="config-item-label">事件类型:</div>
          <div class="config-item-content">
            <NSelect
              v-model:value="eventType"
              :options="eventTypeOptions"
              placeholder="请选择事件类型"
              style="width: 200px"
            />
          </div>
        </div>

        <div class="config-item" style="margin-top: 12px">
          <div class="config-item-label">事件表达式:</div>
          <div class="config-item-content">
            <NInput
              v-model:value="eventExpression"
              type="textarea"
              placeholder="事件触发表达式，如: ${event.data.status == 'APPROVED'}"
              style="width: 500px"
              :rows="3"
            />
          </div>
        </div>
      </div>
    </NCard>

    <NCard title="接口提交" class="config-group-card" style="margin-top: 16px">
      <div class="config-item">
        <div class="config-item-content">
          <NSwitch :value="localApiEnabled" @update:value="handleApiEnabledChange" />
          <span class="config-label">启用接口提交:</span>
          <span class="config-tip">调用外部接口后根据结果决定是否提交</span>
        </div>
      </div>

      <div v-if="localApiEnabled" class="config-sub-content">
        <div class="config-item" style="margin-top: 16px">
          <div class="config-item-label">请求方式:</div>
          <div class="config-item-content">
            <NSelect v-model:value="apiMethod" :options="methodOptions" style="width: 120px" />
          </div>
        </div>

        <div class="config-item" style="margin-top: 12px">
          <div class="config-item-label">接口地址:</div>
          <div class="config-item-content">
            <NInput v-model:value="apiUrl" placeholder="https://api.example.com/submit" style="width: 500px" />
          </div>
        </div>

        <div class="config-item" style="margin-top: 12px">
          <div class="config-item-label">请求体:</div>
          <div class="config-item-content">
            <NInput
              v-model:value="apiBody"
              type="textarea"
              placeholder='{"key": "value"}'
              style="width: 500px"
              :rows="4"
            />
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.start-event-basic-panel {
  padding: 8px;
}

.config-item {
  display: flex;
  align-items: flex-start;
  margin-top: 8px;
  margin-bottom: 12px;
}

.config-item-label {
  width: 120px;
  flex-shrink: 0;
  line-height: 32px;
  color: var(--text-color-secondary, #666);
}

.config-item-content {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
}

.config-item-content.inline-content {
  min-height: 32px;
}

.config-label {
  color: var(--text-color-secondary, #666);
  white-space: nowrap;
}

.config-tip {
  color: var(--text-color-hint, #999);
  font-size: 12px;
  white-space: nowrap;
}

.config-sub-content {
  padding: 16px;
  background: var(--surface-bg-color);
  border-radius: 6px;
  border: 1px dashed var(--line-color);
  min-height: 60px;
}

.condition-list {
  background: var(--hover-bg-color);
  padding: 12px;
  border-radius: 4px;
}

.condition-item {
  margin-bottom: 12px;
}

.condition-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.add-condition {
  margin-top: 12px;
}

/* 定时提交样式 */
.timing-section {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.section-title {
  font-weight: 500;
  color: var(--text-color, #333);
}

.empty-tips {
  text-align: center;
  color: var(--text-color-hint, #999);
  padding: 20px;
  font-size: 13px;
}

.timing-rule-card {
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 6px;
  padding: 16px;
  margin-bottom: 12px;
}

.rule-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--line-color);
}

.rule-title {
  font-weight: 500;
  color: var(--text-color, #333);
}

.rule-content {
  padding-left: 8px;
}
</style>
