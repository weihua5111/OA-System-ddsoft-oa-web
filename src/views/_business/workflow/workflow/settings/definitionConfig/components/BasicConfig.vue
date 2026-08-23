<template>
  <div class="basic-config">
    <NTabs type="line" class="config-tabs">
      <!-- 意见框配置 -->
      <NTabPane name="opinion" tab="意见框配置">
        <OpinionConfigPanel
          :opinion-config="opinionConfig"
          :basic-options="basicOptions"
          :steps="steps"
          :menu-list="menuList"
          :current-step-key="currentStepKey"
          @update:opinion-config="val => emit('update:opinionConfig', val)"
          @update:basic-options="val => emit('update:basicOptions', val)"
        />
      </NTabPane>

      <!-- 步骤样式 -->
      <NTabPane name="style" tab="步骤样式">
        <NSpace vertical :size="16">
          <!-- 步骤图标 -->
          <StepIconConfigPanel
            :step-icon-config="stepIconConfig"
            @update:step-icon-config="val => emit('update:stepIconConfig', val)"
          />

          <!-- PC步骤条位置 -->
          <NCard title="PC步骤条设置" size="small">
            <NGrid :cols="2" :x-gap="24">
              <NGi>
                <NFormItem label="显示位置">
                  <NRadioGroup v-model:value="pcStepPosition">
                    <NRadio
                      v-for="option in pcStepPositionList"
                      :key="option.value"
                      :value="option.value"
                    >
                      {{ option.label }}
                    </NRadio>
                  </NRadioGroup>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="步骤条样式">
                  <NRadioGroup v-model:value="pcStepStyle">
                    <NRadio
                      v-for="option in pcStepStyleList"
                      :key="option.value"
                      :value="option.value"
                    >
                      {{ option.label }}
                    </NRadio>
                  </NRadioGroup>
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>

          <!-- 审批意见样式 -->
          <NCard title="审批意见样式" size="small">
            <NFormItem label="意见样式">
              <NRadioGroup v-model:value="opinionStyle">
                <NRadio
                  v-for="option in opinionStyleList"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ option.label }}
                </NRadio>
              </NRadioGroup>
            </NFormItem>
          </NCard>

          <!-- 效率评价设置 -->
          <EfficiencyConfigPanel
            :efficiency-config="efficiencyConfig"
            @update:efficiency-config="val => emit('update:efficiencyConfig', val)"
          />
        </NSpace>
      </NTabPane>

      <!-- 步骤操作 -->
      <NTabPane name="operation" tab="步骤操作">
        <NSpace vertical :size="16">
          <!-- 允许退回 -->
          <NFormItem label="允许退回">
            <NSwitch v-model="config.allowBack" />
          </NFormItem>

          <!-- 允许驳回 -->
          <NFormItem label="允许驳回">
            <NSwitch v-model="config.allowReject" />
          </NFormItem>

          <!-- 驳回详细配置 -->
          <template v-if="config.allowReject">
            <NCard title="驳回配置" size="small" :bordered="false">
              <NGrid :cols="2" :x-gap="24">
                <NGi>
                  <NFormItem label="驳回策略">
                    <NSelect
                      v-model:value="config.rejectStrategy"
                      :options="rejectStrategyOptions"
                      placeholder="请选择驳回策略"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="驳回次数限制">
                    <NInputNumber
                      v-model:value="config.rejectMaxCount"
                      :min="0"
                      :max="10"
                      placeholder="0表示不限制"
                    />
                  </NFormItem>
                </NGi>
              </NGrid>

              <!-- 驳回目标步骤 -->
              <NFormItem label="允许驳回到">
                <NSelect
                  v-model:value="config.rejectTargetSteps"
                  multiple
                  :options="rejectTargetOptions"
                  placeholder="不选择则允许驳回到任意步骤"
                  clearable
                />
              </NFormItem>

              <!-- 驳回原因必填 -->
              <NFormItem label="驳回原因必填">
                <NSwitch v-model="config.rejectReasonRequired" />
              </NFormItem>

              <!-- 驳回后通知 -->
              <NFormItem label="驳回后发送通知">
                <NSwitch v-model="config.rejectNotifyEnabled" />
              </NFormItem>

              <!-- 驳回后返回发起人 -->
              <NFormItem label="驳回到发起人">
                <NSwitch v-model="config.rejectToInitiator" />
              </NFormItem>
            </NCard>
          </template>

          <!-- 允许撤回 -->
          <NFormItem label="允许撤回">
            <NSwitch v-model="config.allowWithdraw" />
          </NFormItem>

          <!-- 撤回配置 -->
          <template v-if="config.allowWithdraw">
            <NCard title="撤回配置" size="small" :bordered="false">
              <NGrid :cols="2" :x-gap="24">
                <NGi>
                  <NFormItem label="撤回条件">
                    <NSelect
                      v-model:value="config.withdrawCondition"
                      :options="withdrawConditionOptions"
                      placeholder="请选择撤回条件"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="撤回次数限制">
                    <NInputNumber
                      v-model:value="config.withdrawMaxCount"
                      :min="0"
                      :max="10"
                      placeholder="0表示不限制"
                    />
                  </NFormItem>
                </NGi>
              </NGrid>
            </NCard>
          </template>

          <!-- 允许转交 -->
          <NFormItem label="允许转交">
            <NSwitch v-model="config.allowDelegate" />
          </NFormItem>

          <!-- 允许转派 -->
          <NFormItem label="允许转派">
            <NSwitch v-model="config.allowTransfer" />
          </NFormItem>

          <!-- 允许加签 -->
          <NFormItem label="允许加签">
            <NSwitch v-model="config.allowAddSign" />
          </NFormItem>

          <!-- 允许会签 -->
          <NFormItem label="允许会签">
            <NSwitch v-model="config.allowCounterSign" />
          </NFormItem>

          <!-- 允许后补意见 -->
          <NFormItem label="允许后补意见">
            <NSwitch v-model="config.allowBackUpOpinion" />
          </NFormItem>

          <!-- 允许打印 -->
          <NFormItem label="允许打印">
            <NSwitch v-model="config.allowPrint" />
          </NFormItem>
        </NSpace>
      </NTabPane>

      <!-- 草稿设置 -->
      <NTabPane name="draft" tab="草稿设置">
        <NSpace vertical :size="16">
          <NFormItem label="启用草稿">
            <NSwitch v-model="config.draftEnabled" />
          </NFormItem>

          <template v-if="config.draftEnabled">
            <NFormItem label="自动保存间隔(秒)">
              <NInputNumber v-model:value="config.draftInterval" :min="10" :max="300" />
            </NFormItem>

            <NFormItem label="草稿保存方式">
              <NRadioGroup v-model:value="config.draftSaveType">
                <NRadio value="local">本地保存</NRadio>
                <NRadio value="server">服务器保存</NRadio>
              </NRadioGroup>
            </NFormItem>
          </template>
        </NSpace>
      </NTabPane>

      <!-- 可见性配置 -->
      <NTabPane name="visibility" tab="可见性配置">
        <VisibilityConfigPanel
          :visibility-config="visibilityConfig"
          :steps="steps"
          :current-step-key="currentStepKey"
          @update:visibility-config="val => emit('update:visibilityConfig', val)"
        />
      </NTabPane>

      <!-- 限时配置 -->
      <NTabPane name="timeLimit" tab="限时配置">
        <TimeLimitConfigPanel
          :time-limit-config="timeLimitConfig"
          :steps="steps"
          @update:time-limit-config="val => emit('update:timeLimitConfig', val)"
        />
      </NTabPane>

      <!-- 公共附件权限 -->
      <NTabPane name="publicAtt" tab="公共附件权限">
        <PublicAttAuthorityPanel
          :public-att-authority="publicAttAuthority"
          :steps="steps"
          @update:public-att-authority="val => emit('update:publicAttAuthority', val)"
        />
      </NTabPane>

      <!-- 按钮配置 -->
      <NTabPane name="buttonConfig" tab="按钮配置">
        <ButtonConfigPanel
          :button-function-config="buttonFunctionConfig"
          :step-list="steps"
          @update:button-function-config="val => emit('update:buttonFunctionConfig', val)"
        />
      </NTabPane>
    </NTabs>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import {
  NTabs,
  NTabPane,
  NSpace,
  NFormItem,
  NButton,
  NGrid,
  NGi,
  NCard,
  NRadioGroup,
  NRadio,
  NInputNumber,
  NInput,
  NSelect,
} from 'naive-ui';
import OpinionConfigPanel from './OpinionConfigPanel.vue';
import VisibilityConfigPanel from './VisibilityConfigPanel.vue';
import TimeLimitConfigPanel from './TimeLimitConfigPanel.vue';
import PublicAttAuthorityPanel from './PublicAttAuthorityPanel.vue';
import EfficiencyConfigPanel from './EfficiencyConfigPanel.vue';
import StepIconConfigPanel from './StepIconConfigPanel.vue';
import ButtonConfigPanel from './ButtonConfigPanel.vue';
import type {
  BasicOptions,
  OpinionConfig,
  VisibilityConfig,
  TimeLimitConfig,
  PublicAttAuthority,
  EfficiencyConfig,
  StepIconConfig,
  ButtonFunctionConfig,
  StepInfo
} from '../types';

interface BasicConfig {
  icon?: string;
  color?: string;
  showInTimeline?: boolean;
  allowBack?: boolean;
  allowReject?: boolean;
  allowWithdraw?: boolean;
  allowDelegate?: boolean;
  allowTransfer?: boolean;
  allowAddSign?: boolean;
  allowCounterSign?: boolean;
  allowBackUpOpinion?: boolean;
  allowPrint?: boolean;
  draftEnabled?: boolean;
  draftInterval?: number;
  draftSaveType?: string;
  titleSize?: number;
  descSize?: number;
  customStyle?: string;
  // 驳回配置
  rejectStrategy?: string;
  rejectMaxCount?: number;
  rejectTargetSteps?: string[];
  rejectReasonRequired?: boolean;
  rejectNotifyEnabled?: boolean;
  rejectToInitiator?: boolean;
  // 撤回配置
  withdrawCondition?: string;
  withdrawMaxCount?: number;
}

const props = defineProps<{
  modelValue?: BasicConfig;
  basicOptions?: BasicOptions;
  opinionConfig?: OpinionConfig;
  visibilityConfig?: VisibilityConfig;
  timeLimitConfig?: TimeLimitConfig;
  publicAttAuthority?: PublicAttAuthority;
  efficiencyConfig?: EfficiencyConfig;
  stepIconConfig?: StepIconConfig;
  buttonFunctionConfig?: ButtonFunctionConfig;
  pcStepPosition?: string;
  pcStepStyle?: string;
  opinionStyle?: string;
  menuTypeId?: string;
  steps?: StepInfo[];
  pcStepPositionList?: Array<{ label: string; value: string }>;
  pcStepStyleList?: Array<{ label: string; value: string }>;
  opinionStyleList?: Array<{ label: string; value: string }>;
  menuList?: Array<{ id: string; name: string }>;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: BasicConfig): void;
  (e: 'update:basicOptions', value: BasicOptions): void;
  (e: 'update:opinionConfig', value: OpinionConfig): void;
  (e: 'update:visibilityConfig', value: VisibilityConfig): void;
  (e: 'update:timeLimitConfig', value: TimeLimitConfig): void;
  (e: 'update:publicAttAuthority', value: PublicAttAuthority): void;
  (e: 'update:efficiencyConfig', value: EfficiencyConfig): void;
  (e: 'update:stepIconConfig', value: StepIconConfig): void;
  (e: 'update:buttonFunctionConfig', value: ButtonFunctionConfig): void;
  (e: 'update:pcStepPosition', value: string): void;
  (e: 'update:pcStepStyle', value: string): void;
  (e: 'update:opinionStyle', value: string): void;
  (e: 'update:menuTypeId', value: string): void;
}>();

const config = ref<BasicConfig>({
  icon: 'check-circle',
  color: '#1890ff',
  showInTimeline: true,
  allowBack: true,
  allowReject: true,
  allowWithdraw: true,
  allowDelegate: true,
  allowTransfer: false,
  allowAddSign: false,
  allowCounterSign: false,
  allowBackUpOpinion: false,
  allowPrint: true,
  draftEnabled: true,
  draftInterval: 30,
  draftSaveType: 'local',
  titleSize: 14,
  descSize: 12,
});

const pcStepPosition = ref('top');
const pcStepStyle = ref('default');
const opinionStyle = ref('default');

const currentStepKey = computed(() => {
  return props.steps?.[0]?.key || '';
});

const pcStepPositionList = [
  { label: '顶部', value: 'top' },
  { label: '底部', value: 'bottom' },
  { label: '左侧', value: 'left' },
  { label: '右侧', value: 'right' }
];

const pcStepStyleList = [
  { label: '默认', value: 'default' },
  { label: '简洁', value: 'simple' },
  { label: '详细', value: 'detail' }
];

const opinionStyleList = [
  { label: '默认', value: 'default' },
  { label: '紧凑', value: 'compact' },
  { label: '展开', value: 'expand' }
];

/** 驳回策略选项 */
const rejectStrategyOptions = [
  { label: '驳回到上一步', value: 'prev' },
  { label: '驳回到任意步骤', value: 'any' },
  { label: '驳回到发起人', value: 'initiator' },
  { label: '驳回到指定步骤', value: 'specific' }
];

/** 撤回条件选项 */
const withdrawConditionOptions = [
  { label: '仅发起人可撤回', value: 'initiator' },
  { label: '未处理前可撤回', value: 'unprocessed' },
  { label: '任意时刻可撤回', value: 'anytime' }
];

/** 驳回目标步骤选项（从steps构建） */
const rejectTargetOptions = computed(() => {
  return (props.steps || []).map(step => ({
    label: step.label || step.key,
    value: step.key
  }));
});

watch(() => props.modelValue, (val) => {
  if (val) {
    config.value = { ...config.value, ...val };
  }
}, { immediate: true, deep: true });

watch(config, (val) => {
  emit('update:modelValue', val);
}, { deep: true });

watch(pcStepPosition, (val) => {
  emit('update:pcStepPosition', val);
});

watch(pcStepStyle, (val) => {
  emit('update:pcStepStyle', val);
});

watch(opinionStyle, (val) => {
  emit('update:opinionStyle', val);
});
</script>

<style scoped>
.basic-config {
  padding: 16px;
}

.config-tabs {
  height: 100%;
}

.config-tabs :deep(.n-tabs-pane-wrapper) {
  padding-top: 16px;
}
</style>
